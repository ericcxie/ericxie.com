"use client";

import {
  AnimatePresence,
  motion,
  useIsPresent,
  useReducedMotion,
} from "framer-motion";
import { useTheme } from "next-themes";
import { Fragment, useEffect, useRef } from "react";

import { useZen } from "@/lib/useZen";

import { canCapture, createCapture, type Capture } from "./pondCapture";
import {
  createWater,
  PAGE_SHIFT,
  type Water,
  type WaterMode,
} from "./pondWater";

// One koi per this much viewport area
const PX_PER_KOI = 170_000;
const MIN_KOI = 3;
const MAX_KOI = 9;

// A koi is a chain of points: the head swims, the rest is pulled along behind
const NODES = 14;
// The body is this much of the length; the tail fin is the rest
const BODY = 0.78;
// Half the body's widest point, as a share of the length
const GIRTH = 0.11;

// Koi turn away from a moving pointer inside this radius
const SHY_REACH = 150;
// A pointer that sweeps right over a koi startles it: it flicks round and
// darts off, and the fright passes to its neighbours within this distance.
// How close counts as "over" it grows with how fast the pointer moves.
const STARTLE_SPEED = 120;
const STARTLE_SPREAD = 130;
// How long a fright takes to pass: it halves in about this many seconds
const CALM_DOWN = 0.7;
// Koi glide under the surface without marking it, but now and then one
// rises to gulp air: every this many seconds or so. The gulp presses into the
// water gently rather than all at once, then it settles with a couple of
// softer pulses, so the rings keep coming for a moment: each pulse's time,
// width and strength, in seconds and how hard it presses each second
const RISE_EVERY = [6, 16];
const GULP = [
  { at: 0.25, width: 0.25, strength: 0.4 },
  { at: 0.9, width: 0.22, strength: 0.2 },
  { at: 1.5, width: 0.2, strength: 0.11 },
];
const GULP_LENGTH = 1.7;
// Now and then a koi gets curious about the little guy, swims over and
// lingers by him for a while before going back to its business. Only one at a
// time, and only while he's sitting still: every this many seconds or so,
// for this long, as close as this
const LITTLE_GUY = "[data-little-guy] [data-root]";
const VISIT_EVERY = [14, 30];
const VISIT_FOR = [3.5, 6];
const VISIT_CLOSE = 34;

// The page's content sits in the pond like stones: koi steer round whatever is
// inside the element marked data-pond-stones
const STONES = "[data-pond-stones] > *";
// Breathing room kept around a stone
const STONE_PAD = 16;
// Koi only steer round the content if that leaves them water to swim in: this
// much room beside it, or this much of the viewport clear of it
const MIN_CHANNEL = 120;
const MIN_OPEN_WATER = 0.5;
// How much of itself a koi keeps while it's under the content, where there's
// no way round (a phone) or the page was scrolled over it
const UNDER_STONE = 0.45;

// A click on the water throws in a handful of pellets, which float for a while
// and then sink
const HANDFUL = [4, 6];
const THROW_SPREAD = 30;
const MAX_PELLETS = 24;
const PELLET_LIFE = 14;
const PELLET_SINK = 4;
// How far off a koi notices food
const SMELL_REACH = 520;
// Clicks on these are for the page, not the pond
const NOT_WATER = "a, button, input, textarea, select, label, [role='button']";

// A hand trailed through the water: how wide its wake is, and how deep it
// pushes at full speed (px per second)
const WAKE_REACH = 18;
const WAKE_DEPTH = 0.22;
const WAKE_FULL_SPEED = 1400;

const SKIN = {
  white: "243, 238, 229",
  red: "216, 70, 42",
  orange: "236, 122, 45",
  gold: "237, 170, 62",
  black: "34, 32, 31",
};

// The koi are kept soft, as if a little way under the surface. White koi need
// an outline to show on the light page. A shadow can't darken the dark page,
// so there each koi gets a faint pool of light on the pond floor for its
// shadow to fall across.
const LOOKS = {
  dark: {
    opacity: 0.6,
    outline: null,
    shadow: "rgba(0, 0, 0, 0.75)",
    pool: "255, 255, 255",
    ripple: "205, 228, 232",
    pellet: "214, 168, 104",
    water: {
      blend: "normal" as const,
      tint: "255, 255, 255",
      caustic: "200, 232, 238",
      causticAlpha: 0.75,
      shadeAlpha: 0.9,
      glint: "240, 248, 250",
      glintAlpha: 1,
      sheen: 1,
      vignette: 0.3,
    },
  },
  light: {
    opacity: 0.8,
    outline: "rgba(60, 50, 40, 0.22)",
    shadow: "rgba(40, 50, 60, 0.1)",
    pool: null,
    ripple: "70, 100, 112",
    pellet: "150, 104, 52",
    water: {
      blend: "multiply" as const,
      tint: "246, 251, 252",
      caustic: "255, 255, 255",
      causticAlpha: 0,
      shadeAlpha: 0,
      glint: "255, 255, 255",
      glintAlpha: 1,
      sheen: 1,
      vignette: 0.05,
    },
  },
};

type Point = { x: number; y: number };
type Box = { left: number; top: number; right: number; bottom: number };

type Pellet = {
  x: number;
  y: number;
  // A slow drift once it's floating
  vx: number;
  vy: number;
  age: number;
  // It's in the air until this age, and koi can't eat it yet
  landAt: number;
  landed: boolean;
};

// A marking: where along the spine, how far to one side, and how big
type Patch = { node: number; side: number; size: number; color: string };

type Koi = {
  spine: Point[];
  length: number;
  heading: number;
  turn: number;
  speed: number;
  cruise: number;
  // Tail-beat phase
  beat: number;
  // Wandering: a gentle turn that's re-rolled every few seconds
  drift: number;
  driftFor: number;
  // Where it heads back to after swimming off the edge
  home: Point;
  // How hurried it is, 0 to 1: up near the pointer, easing back down
  rush: number;
  // Seconds until it next rises for air
  rise: number;
  // How long ago it started gulping air, or -1 when it isn't
  gulp: number;
  // How frightened it is, 0 to 1, and what of
  scare: number;
  scaredOf: Point;
  // The pellet it's going for. It sticks with one, so a second handful
  // doesn't yank it around.
  food: Pellet | null;
  // Fades down while it's under the page's content
  alpha: number;
  skin: string;
  patches: Patch[];
};

type Ripple = {
  x: number;
  y: number;
  age: number;
  life: number;
  reach: number;
  rings: number;
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
// The shortest way round from one angle to another
const turnTo = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

// Half-width along the body, 0 at the head to 1 at the tail: a blunt head,
// widest at the shoulders, tapering to the tail stalk
const girth = (s: number) =>
  s < 0.25
    ? 0.6 + 0.4 * Math.sin((s / 0.25) * (Math.PI / 2))
    : 1 - 0.86 * Math.pow((s - 0.25) / 0.75, 1.3);

const paint = (): Pick<Koi, "skin" | "patches"> => {
  const patch = (color: string, size: number, node = rand(1, 10)): Patch => ({
    node: Math.round(node),
    side: rand(-0.7, 0.7),
    size,
    color,
  });
  const some = (count: number, make: () => Patch) =>
    Array.from({ length: Math.round(count) }, make);
  const warm = Math.random() < 0.5 ? SKIN.red : SKIN.orange;

  const kind = Math.random();
  // Kohaku: white with red
  if (kind < 0.4) {
    return {
      skin: SKIN.white,
      patches: some(rand(3, 5), () => patch(warm, rand(0.7, 1.3))),
    };
  }
  // Sanke: white with red and a few flecks of black
  if (kind < 0.65) {
    return {
      skin: SKIN.white,
      patches: [
        ...some(rand(2, 4), () => patch(warm, rand(0.7, 1.2))),
        ...some(rand(2, 4), () => patch(SKIN.black, rand(0.25, 0.5))),
      ],
    };
  }
  // Tancho: white with a single red spot on the head
  if (kind < 0.8) {
    return {
      skin: SKIN.white,
      patches: [{ node: 1, side: 0, size: 0.55, color: SKIN.red }],
    };
  }
  // Ogon: one solid colour
  return { skin: Math.random() < 0.5 ? SKIN.gold : SKIN.orange, patches: [] };
};

const inside = (box: Box, x: number, y: number, pad = 0) =>
  x > box.left - pad &&
  x < box.right + pad &&
  y > box.top - pad &&
  y < box.bottom + pad;

// A random spot in the viewport, clear of the stones if a few tries find one
const openWater = (width: number, height: number, stones: Box[]): Point => {
  let spot = { x: 0, y: 0 };
  for (let tries = 0; tries < 12; tries++) {
    spot = { x: width * rand(0.05, 0.95), y: height * rand(0.05, 0.95) };
    if (!stones.some((stone) => inside(stone, spot.x, spot.y, 40))) break;
  }
  return spot;
};

const spawn = (head: Point, scale: number): Koi => {
  // Mostly grown koi, with the odd young one
  const length = (Math.random() < 0.25 ? rand(55, 75) : rand(90, 150)) * scale;
  const heading = rand(0, Math.PI * 2);
  const gap = (length * BODY) / (NODES - 1);
  const cruise = rand(16, 30);
  return {
    spine: Array.from({ length: NODES }, (_, i) => ({
      x: head.x - Math.cos(heading) * gap * i,
      y: head.y - Math.sin(heading) * gap * i,
    })),
    length,
    heading,
    turn: 0,
    speed: cruise,
    cruise,
    beat: rand(0, Math.PI * 2),
    drift: 0,
    driftFor: 0,
    home: head,
    rush: 0,
    rise: RISE_EVERY[0] + Math.random() * (RISE_EVERY[1] - RISE_EVERY[0]),
    gulp: -1,
    scare: 0,
    scaredOf: { x: 0, y: 0 },
    food: null,
    alpha: 1,
    ...paint(),
  };
};

// A closed curve through the midpoints of a ring of points (x, y, x, y, …),
// which rounds every corner off
const smooth = (ring: number[]) => {
  const path = new Path2D();
  const count = ring.length / 2;
  const mid = (i: number, j: number) =>
    [
      (ring[i * 2] + ring[j * 2]) / 2,
      (ring[i * 2 + 1] + ring[j * 2 + 1]) / 2,
    ] as const;
  path.moveTo(...mid(count - 1, 0));
  for (let i = 0; i < count; i++) {
    path.quadraticCurveTo(
      ring[i * 2],
      ring[i * 2 + 1],
      ...mid(i, (i + 1) % count),
    );
  }
  path.closePath();
  return path;
};

const BEND_FILTER = "pond-bend";
// The page, which is drawn into the pond's canvas where the browser can
const PAGE = "[data-pond-page]";
// How long the pond takes to fade in or out
const FADE_SECONDS = 1.6;

// How hard each colour is bent, and the matrix that keeps only that colour.
// Each keeps its alpha too, or the filter drops its colour as transparent;
// the three alphas add up past opaque and are clamped back.
const DISPERSION = [
  {
    channel: "red",
    bend: 0.9,
    keep: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  },
  {
    channel: "green",
    bend: 1,
    keep: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  },
  {
    channel: "blue",
    bend: 1.14,
    keep: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
  },
];

// SVG filters behind an element are Chromium's alone. Elsewhere the property
// may parse and then draw nothing, so it goes by the browser, not CSS.supports.
const canBendPage = () => {
  const brands =
    (
      navigator as Navigator & {
        userAgentData?: { brands: { brand: string }[] };
      }
    ).userAgentData?.brands ?? [];
  return brands.some(({ brand }) => brand === "Chromium");
};

const PondCanvas = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waterRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  const bendRef = useRef<HTMLDivElement>(null);
  const bendMapRef = useRef<SVGFEImageElement>(null);
  const { resolvedTheme } = useTheme();
  // A ref, so switching theme restyles the pond without restarting it
  const look = useRef<(typeof LOOKS)[keyof typeof LOOKS]>(LOOKS.dark);
  look.current = resolvedTheme === "light" ? LOOKS.light : LOOKS.dark;
  // Whether the pond is coming or going, for what fades by hand
  const isPresent = useIsPresent();
  const present = useRef(isPresent);
  present.current = isPresent;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // The koi are drawn here, then shown through the water on top. Without
    // WebGL2 there's no surface, and the koi canvas is shown as it is.
    const surface = waterRef.current;
    const light = lightRef.current;
    // Chrome can draw the page into a canvas, where the water bends it,
    // koi and light and all, in one go. Other Chromium browsers can bend it
    // through an SVG filter on what's behind an element. Elsewhere only the
    // koi are bent.
    const page = document.querySelector<HTMLElement>(PAGE);
    const bend = bendRef.current;
    const bendMap = bendMapRef.current;
    const fallback: WaterMode =
      bend && bendMap && canBendPage() ? "filter" : "koi";
    let mode: WaterMode = page && canCapture() ? "capture" : fallback;
    // Phones can't bend the page (every iPhone browser is Safari inside), and
    // water floating over text that doesn't move looks off, so they just get
    // the koi
    const touchFirst = matchMedia("(pointer: coarse)").matches;
    let water: Water | null =
      surface && light && !touchFirst
        ? createWater(surface, light, mode)
        : null;
    let capture: Capture | null = null;
    // If the page can't be taken into the canvas, or that goes wrong later,
    // it's bent the next best way instead
    const fallBack = () => {
      capture = null;
      water?.dispose();
      mode = fallback;
      water = surface && light ? createWater(surface, light, mode) : null;
      if (water && width) water.resize(width, height);
      showSurface(!!water);
    };
    // The page map is decoded off the main thread and swapped into the
    // filter once it's ready, one at a time. The last couple stay alive in
    // case the filter reloads its picture.
    let bending = "";
    let decoding = false;
    let disposed = false;
    const mapUrls: string[] = [];
    const showSurface = (on: boolean) => {
      // The koi are shown through the under layer or drawn with the page in
      // the canvas, unless the SVG filter bends them where they are. The
      // canvas draws its own light.
      canvas.style.visibility = on && mode !== "filter" ? "hidden" : "";
      if (surface)
        surface.style.display = on && mode !== "capture" ? "" : "none";
      if (light) light.style.display = on && mode !== "capture" ? "" : "none";
    };
    showSurface(!!water);
    const onLost = () => {
      water = null;
      showSurface(false);
    };
    surface?.addEventListener("webglcontextlost", onLost);
    light?.addEventListener("webglcontextlost", onLost);

    let width = 0;
    let height = 0;
    const school: Koi[] = [];
    const ripples: Ripple[] = [];
    let pellets: Pellet[] = [];

    // With a surface, something breaking it is a dimple in the water;
    // without, it's drawn as rings
    const ring = (x: number, y: number, reach: number, rings = 2) => {
      if (water) water.disturb(x, y, 0.05 + reach / 400, reach * 0.4);
      else ripples.push({ x, y, age: 0, life: 2 + reach / 60, reach, rings });
    };

    // Pages come and go, so the list of stones is re-read now and then. They
    // move as the page scrolls, so they're measured every frame.
    let stoneEls: Element[] = [];
    let stones: Box[] = [];
    // Whether there's enough water left around the stones to swim round them
    let roundStones = false;
    const findStones = () => {
      stoneEls = Array.from(document.querySelectorAll(STONES));
    };
    const measure = () => {
      stones = [];
      let covered = 0;
      let channel = Infinity;
      for (const el of stoneEls) {
        const rect = el.getBoundingClientRect();
        const left = Math.max(rect.left, 0);
        const right = Math.min(rect.right, width);
        const top = Math.max(rect.top, 0);
        const bottom = Math.min(rect.bottom, height);
        if (right <= left || bottom <= top) continue;
        stones.push({
          left: rect.left - STONE_PAD,
          top: rect.top - STONE_PAD,
          right: rect.right + STONE_PAD,
          bottom: rect.bottom + STONE_PAD,
        });
        covered += (right - left) * (bottom - top);
        channel = Math.min(channel, Math.max(left, width - right));
      }
      roundStones =
        channel >= MIN_CHANNEL ||
        covered < width * height * (1 - MIN_OPEN_WATER);
    };

    // The push a point feels from the stones near it: away from an edge within
    // `reach`, or out through the nearest edge if it's inside one
    const push = (x: number, y: number, reach: number, out: Point) => {
      for (const stone of stones) {
        const dx = x - clamp(x, stone.left, stone.right);
        const dy = y - clamp(y, stone.top, stone.bottom);
        const distance = Math.hypot(dx, dy);
        if (distance > reach) continue;
        if (distance > 0) {
          const near = 1 - distance / reach;
          out.x += (dx / distance) * near;
          out.y += (dy / distance) * near;
          continue;
        }
        const exits = [
          x - stone.left,
          stone.right - x,
          y - stone.top,
          stone.bottom - y,
        ];
        const nearest = exits.indexOf(Math.min(...exits));
        out.x += nearest === 0 ? -1 : nearest === 1 ? 1 : 0;
        out.y += nearest === 2 ? -1 : nearest === 3 ? 1 : 0;
      }
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      water?.resize(width, height);
      capture?.resize();

      const count = clamp(
        Math.round((width * height) / PX_PER_KOI),
        MIN_KOI,
        MAX_KOI,
      );
      // Smaller koi on a phone, so they don't crowd it
      const scale = clamp(width / 1100, 0.6, 1);
      measure();
      while (school.length < count) {
        school.push(spawn(openWater(width, height, stones), scale));
      }
      school.length = count;
      // Big ones last, so the young swim underneath them
      school.sort((a, b) => a.length - b.length);
    };
    // The little guy, where he is, and whether he's held still since the last
    // look: a koi only visits while he's sitting, not while he's being
    // carried or falling
    let guy: Point | null = null;
    let guySettled = false;
    const findGuy = () => {
      const el = document.querySelector(LITTLE_GUY);
      const rect = el?.getBoundingClientRect();
      const seen =
        rect && rect.width > 0 && rect.bottom > 0 && rect.top < height
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : null;
      guySettled =
        !!seen && !!guy && Math.hypot(seen.x - guy.x, seen.y - guy.y) < 2;
      guy = seen;
    };
    // The open water beside him a koi comes to: round the stones if it's
    // keeping to the water, otherwise right by him
    const besideGuy = (at: Point): Point => {
      if (!roundStones) return { x: at.x, y: at.y + VISIT_CLOSE };
      for (let r = VISIT_CLOSE; r < 260; r += 12) {
        for (let k = 0; k < 16; k++) {
          const a = (k / 16) * Math.PI * 2;
          const x = at.x + Math.cos(a) * r;
          const y = at.y + Math.sin(a) * r;
          if (x < 20 || x > width - 20 || y < 20 || y > height - 20) continue;
          if (!stones.some((stone) => inside(stone, x, y, 50))) return { x, y };
        }
      }
      return { x: at.x, y: at.y + VISIT_CLOSE };
    };
    // The koi visiting him, if any, where it's headed, whether it's arrived,
    // and how long it has left
    let visit: {
      koi: Koi;
      spot: Point;
      // Where he was when the spot was picked
      anchor: Point;
      arrived: boolean;
      left: number;
      gulped: boolean;
    } | null = null;
    let nextVisit = rand(6, 12);
    let guyCheck = 0;
    const visits = (dt: number) => {
      guyCheck -= dt;
      if (guyCheck <= 0) {
        guyCheck = 0.5;
        findGuy();
      }
      if (visit) {
        const { koi } = visit;
        visit.left -= dt;
        const done =
          !guy ||
          !guySettled ||
          koi.scare > 0.3 ||
          koi.food ||
          visit.left <= 0 ||
          !school.includes(koi);
        if (done) {
          visit = null;
          nextVisit = rand(VISIT_EVERY[0], VISIT_EVERY[1]);
          koi.home = openWater(width, height, roundStones ? stones : []);
          koi.driftFor = rand(2, 4);
        } else {
          // The spot follows him as the page scrolls, but not his fidgets
          const { anchor } = visit;
          if (Math.hypot(guy!.x - anchor.x, guy!.y - anchor.y) > 8) {
            visit.spot = besideGuy(guy!);
            visit.anchor = guy!;
          }
        }
        return;
      }
      nextVisit -= dt;
      if (nextVisit > 0 || !guy || !guySettled) return;
      const spot = besideGuy(guy);
      let nearest: Koi | null = null;
      let best = Infinity;
      for (const koi of school) {
        if (koi.scare > 0.1 || koi.food) continue;
        const d = Math.hypot(koi.spine[0].x - spot.x, koi.spine[0].y - spot.y);
        if (d < best) {
          best = d;
          nearest = koi;
        }
      }
      if (!nearest) {
        nextVisit = 3;
        return;
      }
      // Long enough to get there, and then to linger
      visit = {
        koi: nearest,
        spot,
        anchor: guy,
        arrived: false,
        left: Math.min(6 + best / 20, 30),
        gulped: false,
      };
    };

    findStones();
    resize();
    if (water && page && mode === "capture") {
      capture = createCapture(page, canvas, water, fallBack);
      if (!capture) fallBack();
    }
    window.addEventListener("resize", resize);
    const findTimer = setInterval(findStones, 1000);

    // Where the pointer (or a finger) is, when it last moved and how fast
    const pointer = { x: 0, y: 0, time: -Infinity, speed: 0 };
    const point = (x: number, y: number) => {
      const time = performance.now();
      const gap = time - pointer.time;
      const moved = Math.hypot(x - pointer.x, y - pointer.y);
      // Eased, so one jumpy event doesn't count as a lunge
      const speed = gap < 200 ? moved / Math.max(gap / 1000, 1 / 240) : 0;
      pointer.speed += (speed - pointer.speed) * 0.5;
      Object.assign(pointer, { x, y, time });
    };
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") point(e.clientX, e.clientY);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    // Moving through the water leaves a wake: dimples laid along the way,
    // deeper the faster it goes. A pause starts a fresh stroke.
    const hand = { x: 0, y: 0, time: -Infinity };
    const trail = (x: number, y: number) => {
      const time = performance.now();
      const gap = time - hand.time;
      const from = { ...hand };
      Object.assign(hand, { x, y, time });
      if (!water || gap > 120) return;
      const distance = Math.hypot(x - from.x, y - from.y);
      if (distance < 1) return;
      const speed = distance / Math.max(gap / 1000, 1 / 240);
      const depth = WAKE_DEPTH * Math.min(1, speed / WAKE_FULL_SPEED);
      const steps = Math.ceil(distance / 6);
      for (let i = 1; i <= steps; i++) {
        water.disturb(
          from.x + ((x - from.x) * i) / steps,
          from.y + ((y - from.y) * i) / steps,
          depth / Math.sqrt(steps),
          WAKE_REACH,
        );
      }
    };
    const onMouseMove = (e: PointerEvent) => {
      if (e.pointerType !== "touch") trail(e.clientX, e.clientY);
    };
    // Touch goes by touchmove, which keeps coming while the page scrolls
    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      point(touch.clientX, touch.clientY);
      trail(touch.clientX, touch.clientY);
    };
    window.addEventListener("pointermove", onMouseMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });

    // A click or tap on the water throws in a handful of food. Links, buttons
    // and text being selected are left alone, and so is the content itself
    // where koi can't get to it.
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      if (target?.closest(NOT_WATER)) return;
      if (document.querySelector("[aria-modal='true']")) return;
      if (window.getSelection()?.toString()) return;
      const { clientX: x, clientY: y } = e;
      if (roundStones && stones.some((stone) => inside(stone, x, y))) return;

      ring(x, y, 46);
      const [min, max] = HANDFUL;
      // A full pond takes no more, rather than dropping pellets koi are after
      const count = Math.min(
        Math.round(rand(min, max)),
        MAX_PELLETS - pellets.length,
      );
      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const far = Math.sqrt(Math.random()) * THROW_SPREAD;
        const drift = rand(2, 5);
        pellets.push({
          x: x + Math.cos(angle) * far,
          y: y + Math.sin(angle) * far,
          vx: Math.cos(angle) * drift,
          vy: Math.sin(angle) * drift,
          age: 0,
          landAt: rand(0.1, 0.45),
          landed: false,
        });
      }
    };
    window.addEventListener("click", onClick);

    const float = (dt: number) => {
      const slow = Math.exp(-dt * 0.3);
      pellets = pellets.filter((pellet) => {
        pellet.age += dt;
        if (!pellet.landed && pellet.age >= pellet.landAt) {
          pellet.landed = true;
          ring(pellet.x, pellet.y, 12, 1);
        }
        if (pellet.landed) {
          pellet.vx *= slow;
          pellet.vy *= slow;
          pellet.x += pellet.vx * dt;
          pellet.y += pellet.vy * dt;
        }
        return pellet.age < PELLET_LIFE;
      });
    };

    // The nearest pellet it can smell, keeping to the one it's already after
    const smell = (koi: Koi) => {
      if (koi.food && pellets.includes(koi.food)) return koi.food;
      const [head] = koi.spine;
      let nearest: Pellet | null = null;
      let reach = SMELL_REACH;
      for (const pellet of pellets) {
        if (!pellet.landed) continue;
        const distance = Math.hypot(pellet.x - head.x, pellet.y - head.y);
        if (distance < reach) {
          reach = distance;
          nearest = pellet;
        }
      }
      return (koi.food = nearest);
    };

    // A fright, and the fainter fright it gives the koi nearby
    const startle = (koi: Koi, of: Point, scare: number) => {
      if (scare <= koi.scare + 0.1) return;
      koi.scare = scare;
      koi.scaredOf = { x: of.x, y: of.y };
      koi.food = null;
      // A quick flick of the tail as it goes
      koi.beat += Math.PI * 0.6;
      if (scare < 0.4) return;
      const [head] = koi.spine;
      for (const other of school) {
        if (other === koi) continue;
        const [h] = other.spine;
        if (Math.hypot(h.x - head.x, h.y - head.y) < STARTLE_SPREAD) {
          startle(other, of, scare * 0.55);
        }
      }
    };

    const swim = (koi: Koi, dt: number, now: number) => {
      const [head] = koi.spine;

      koi.driftFor -= dt;
      if (koi.driftFor <= 0) {
        koi.drift = rand(-0.3, 0.3);
        koi.driftFor = rand(2, 6);
        koi.home = openWater(width, height, roundStones ? stones : []);
      }
      let steer = koi.drift;

      // Let it slip off the edge a little, then bring it back round
      const margin = koi.length * 0.4;
      if (
        head.x < -margin ||
        head.x > width + margin ||
        head.y < -margin ||
        head.y > height + margin
      ) {
        const back = Math.atan2(koi.home.y - head.y, koi.home.x - head.x);
        steer = clamp(turnTo(koi.heading, back) * 1.5, -0.8, 0.8);
      }

      // Food comes before wandering: it turns for the pellet, and only speeds
      // up once it's pointing at it, so it doesn't circle one it can't reach.
      // A frightened koi forgets about food for a moment.
      const food = koi.scare < 0.3 ? smell(koi) : null;
      let hunger = 0;
      if (food) {
        const to = Math.atan2(food.y - head.y, food.x - head.x);
        const off = turnTo(koi.heading, to);
        steer = clamp(off * 3, -2.4, 2.4);
        hunger = Math.max(0, Math.cos(off));

        const mouth = koi.length * 0.1 + 6;
        if (Math.hypot(food.x - head.x, food.y - head.y) < mouth) {
          pellets = pellets.filter((pellet) => pellet !== food);
          koi.food = null;
          ring(head.x, head.y, 26);
        }
      }

      // Visiting the little guy: it heads for the water beside him, slowing
      // as it nears, then idles there, turning lazily to keep him in view
      let idle = 1;
      if (visit?.koi === koi && !food) {
        const { spot } = visit;
        const d = Math.hypot(spot.x - head.x, spot.y - head.y);
        const to = Math.atan2(spot.y - head.y, spot.x - head.x);
        if (!visit.arrived && d < VISIT_CLOSE) {
          visit.arrived = true;
          visit.left = rand(VISIT_FOR[0], VISIT_FOR[1]);
        }
        if (visit.arrived) {
          // Circles back if it drifts off, otherwise just faces him
          const look = guy ? Math.atan2(guy.y - head.y, guy.x - head.x) : to;
          const aim = d > VISIT_CLOSE * 1.6 ? to : look;
          steer = clamp(turnTo(koi.heading, aim) * 1.2, -0.9, 0.9);
          idle = 0.25;
          // It might come up for a gulp of air right by him
          if (!visit.gulped && visit.left < 2.5) {
            visit.gulped = true;
            if (Math.random() < 0.6 && koi.gulp < 0) koi.gulp = 0;
          }
        } else {
          steer = clamp(turnTo(koi.heading, to) * 2, -1.6, 1.6);
          // Purposeful while it's far off, easing in as it arrives
          idle = clamp(d / 60, 0.5, 1.6);
        }
      }

      // Round the stones. It feels for them at its head and a little way ahead,
      // so it starts to turn before it arrives.
      if (roundStones) {
        const reach = koi.length * 0.35 + 20;
        const look = koi.length * 0.5;
        const away = { x: 0, y: 0 };
        push(head.x, head.y, reach, away);
        push(
          head.x + Math.cos(koi.heading) * look,
          head.y + Math.sin(koi.heading) * look,
          reach,
          away,
        );
        const force = Math.min(1, Math.hypot(away.x, away.y));
        if (force > 0) {
          const out = Math.atan2(away.y, away.x);
          // A visiting koi brushes up to the edge rather than shying off it
          const shy = visit?.koi === koi ? 0.3 : 1;
          steer += clamp(turnTo(koi.heading, out) * 2.5, -2, 2) * force * shy;
        }
      }

      // Under a stone it fades, by how much of it is under
      let under = 0;
      for (let i = 0; i < NODES; i += 2) {
        const { x, y } = koi.spine[i];
        if (stones.some((stone) => inside(stone, x, y, -STONE_PAD))) under++;
      }
      const alpha = 1 - (1 - UNDER_STONE) * (under / (NODES / 2));
      koi.alpha += (alpha - koi.alpha) * Math.min(1, dt * 2.5);

      // Shy of a pointer that's moving nearby, but not of one left parked, and
      // not when there's food about
      const fromPointer = Math.hypot(head.x - pointer.x, head.y - pointer.y);
      if (!food && now - pointer.time < 1500 && fromPointer < SHY_REACH) {
        const near = 1 - fromPointer / SHY_REACH;
        const away = Math.atan2(head.y - pointer.y, head.x - pointer.x);
        steer += clamp(turnTo(koi.heading, away) * 2, -1.4, 1.4) * near;
        koi.rush = Math.max(koi.rush, near * 0.35);
      }
      koi.rush = Math.max(koi.rush * Math.exp(-dt * 1.1), hunger * 0.3);

      // A pointer sweeping across its body startles it, food or not
      if (now - pointer.time < 120 && pointer.speed > STARTLE_SPEED) {
        const reach =
          koi.length * GIRTH * 2 + 14 + Math.min(pointer.speed * 0.03, 40);
        const over = koi.spine.some(
          ({ x, y }, i) =>
            i % 2 === 0 && Math.hypot(x - pointer.x, y - pointer.y) < reach,
        );
        if (over) startle(koi, pointer, 1);
      }

      // Frightened, it whips round and bolts directly away
      if (koi.scare > 0.02) {
        const away = Math.atan2(
          head.y - koi.scaredOf.y,
          head.x - koi.scaredOf.x,
        );
        const flee = clamp(turnTo(koi.heading, away) * 5, -5, 5);
        steer = steer * (1 - koi.scare) + flee * koi.scare;
        koi.rush = Math.max(koi.rush, koi.scare);
        koi.scare *= Math.exp((-dt * Math.LN2) / CALM_DOWN);
        // Its tail churns the water as it goes
        if (water && koi.scare > 0.15) {
          const tail = koi.spine[NODES - 3];
          water.disturb(tail.x, tail.y, 0.05 * koi.scare, koi.length * 0.14);
        }
      }

      // Eased, so it never jerks into a turn or a sprint, except when it's
      // frightened and flicks round
      const snap = 3 + koi.scare * 12;
      koi.turn += (steer - koi.turn) * Math.min(1, dt * snap);
      koi.heading += koi.turn * dt;
      const pace = koi.cruise * (idle + koi.rush * 4 + koi.scare * 3);
      koi.speed += (pace - koi.speed) * Math.min(1, dt * 4);
      // Small koi beat their tails faster
      koi.beat += dt * (2 + koi.speed * 0.09) * Math.sqrt(110 / koi.length);

      head.x += Math.cos(koi.heading) * koi.speed * dt;
      head.y += Math.sin(koi.heading) * koi.speed * dt;

      // Now and then it rises and gulps a little air at the surface, unless
      // something has just frightened it
      koi.rise -= dt;
      if (koi.rise <= 0) {
        koi.rise =
          RISE_EVERY[0] + Math.random() * (RISE_EVERY[1] - RISE_EVERY[0]);
        if (koi.scare < 0.2) koi.gulp = 0;
      }
      if (koi.gulp >= 0) {
        let press = 0;
        for (const { at, width, strength } of GULP) {
          const t = 1 - ((koi.gulp - at) / width) ** 2;
          if (t > 0) press += strength * t * t;
        }
        if (water && press > 0) {
          water.disturb(
            head.x,
            head.y,
            press * dt * (koi.length / 110),
            koi.length * 0.22,
          );
        }
        koi.gulp += dt;
        if (koi.gulp > GULP_LENGTH || koi.scare >= 0.2) koi.gulp = -1;
      }

      const gap = (koi.length * BODY) / (NODES - 1);
      for (let i = 1; i < NODES; i++) {
        const lead = koi.spine[i - 1];
        const node = koi.spine[i];
        const dx = node.x - lead.x;
        const dy = node.y - lead.y;
        const stretch = gap / (Math.hypot(dx, dy) || 1);
        node.x = lead.x + dx * stretch;
        node.y = lead.y + dy * stretch;
      }
    };

    const draw = (koi: Koi) => {
      const { outline, shadow, pool } = look.current;
      const half = koi.length * GIRTH;

      // Each node's position once the swimming wave is added, the way it's
      // facing (fx, fy) and its left-hand side (nx, ny)
      const xs: number[] = [];
      const ys: number[] = [];
      const fxs: number[] = [];
      const fys: number[] = [];
      for (let i = 0; i < NODES; i++) {
        const ahead = koi.spine[Math.max(i - 1, 0)];
        const behind = koi.spine[Math.min(i + 1, NODES - 1)];
        const dx = ahead.x - behind.x;
        const dy = ahead.y - behind.y;
        const d = Math.hypot(dx, dy) || 1;
        const fx = dx / d;
        const fy = dy / d;
        // The wave travels down the body and grows towards the tail
        const s = i / (NODES - 1);
        const wave =
          Math.sin(koi.beat - i * 0.45) * koi.length * 0.05 * Math.pow(s, 1.6);
        xs.push(koi.spine[i].x - fy * wave);
        ys.push(koi.spine[i].y + fx * wave);
        fxs.push(fx);
        fys.push(fy);
      }
      // A point on the body: `along` the facing and `across` to the left
      const at = (i: number, along: number, across: number) =>
        [
          xs[i] + fxs[i] * along - fys[i] * across,
          ys[i] + fys[i] * along + fxs[i] * across,
        ] as const;

      // Up the left side from the nose, round the tail stalk, back down the right
      const ring: number[] = [...at(0, half * 0.9, 0)];
      for (let i = 0; i < NODES; i++) {
        ring.push(...at(i, 0, half * girth(i / (NODES - 1))));
      }
      for (let i = NODES - 1; i >= 0; i--) {
        ring.push(...at(i, 0, -half * girth(i / (NODES - 1))));
      }
      const body = smooth(ring);

      // A fin: a leaf from `root` pointing along `angle`
      const fins = new Path2D();
      const fin = (
        root: readonly [number, number],
        angle: number,
        long: number,
        wide: number,
      ) => {
        const x = root[0] + (Math.cos(angle) * long) / 2;
        const y = root[1] + (Math.sin(angle) * long) / 2;
        fins.moveTo(
          x + Math.cos(angle) * (long / 2),
          y + Math.sin(angle) * (long / 2),
        );
        fins.ellipse(x, y, long / 2, wide / 2, angle, 0, Math.PI * 2);
      };
      const facing = (i: number) => Math.atan2(fys[i], fxs[i]);
      // Pectorals at the shoulders, sculling with the tail; pelvics further back
      const scull = Math.sin(koi.beat) * 0.18;
      for (const side of [-1, 1]) {
        fin(
          at(3, 0, side * half * 0.8),
          facing(3) + Math.PI - side * (0.95 + side * scull),
          half * 1.9,
          half * 0.85,
        );
        fin(
          at(8, 0, side * half * 0.45),
          facing(8) + Math.PI - side * 0.6,
          half * 0.95,
          half * 0.4,
        );
      }

      // The tail fin: two lobes that trail the wave by a beat
      const last = NODES - 1;
      const swing = Math.sin(koi.beat - last * 0.45 - 0.7) * 0.45;
      const back = facing(last) + Math.PI + swing;
      const tailLength = koi.length * (1 - BODY) * 1.25;
      const lobe = (angle: number, reach: number) =>
        [
          xs[last] + Math.cos(back + angle) * tailLength * reach,
          ys[last] + Math.sin(back + angle) * tailLength * reach,
        ] as const;
      const stalk = half * girth(1);
      fins.moveTo(...at(last, 0, stalk));
      fins.quadraticCurveTo(...lobe(0.75, 0.55), ...lobe(0.42, 1));
      fins.quadraticCurveTo(...lobe(0.12, 0.7), ...lobe(0, 0.5));
      fins.quadraticCurveTo(...lobe(-0.12, 0.7), ...lobe(-0.42, 1));
      fins.quadraticCurveTo(...lobe(-0.75, 0.55), ...at(last, 0, -stalk));
      fins.closePath();

      ctx.globalAlpha = koi.alpha;

      // The shadow on the pond floor
      ctx.save();
      ctx.translate(koi.length * 0.05, koi.length * 0.08);
      if (pool) {
        const mid = Math.floor(NODES / 2);
        const glow = ctx.createRadialGradient(
          xs[mid],
          ys[mid],
          0,
          xs[mid],
          ys[mid],
          koi.length * 0.8,
        );
        glow.addColorStop(0, `rgba(${pool}, 0.1)`);
        glow.addColorStop(1, `rgba(${pool}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(xs[mid], ys[mid], koi.length * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = shadow;
      ctx.fill(body);
      ctx.restore();

      ctx.fillStyle = `rgba(${koi.skin}, 0.5)`;
      ctx.fill(fins);
      ctx.fillStyle = `rgb(${koi.skin})`;
      ctx.fill(body);
      if (outline) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = 1;
        ctx.stroke(fins);
        ctx.stroke(body);
      }

      // Markings are painted on the skin, so they bend with the body
      ctx.save();
      ctx.clip(body);
      for (const { node, side, size, color } of koi.patches) {
        const [x, y] = at(node, 0, side * half * girth(node / (NODES - 1)));
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          size * half * 1.5,
          size * half,
          facing(node),
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = `rgb(${color})`;
        ctx.fill();
      }
      ctx.restore();

      // The dorsal fin, as a soft ridge down the back
      ctx.beginPath();
      ctx.moveTo(xs[4], ys[4]);
      for (let i = 5; i <= 9; i++) ctx.lineTo(xs[i], ys[i]);
      ctx.strokeStyle = "rgba(0, 0, 0, 0.14)";
      ctx.lineWidth = half * 0.16;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.beginPath();
      for (const side of [-1, 1]) {
        const [x, y] = at(0, half * 0.3, side * half * 0.5);
        ctx.moveTo(x, y);
        ctx.arc(x, y, Math.max(1, half * 0.09), 0, Math.PI * 2);
      }
      ctx.fillStyle = "rgba(20, 20, 20, 0.85)";
      ctx.fill();
    };

    let frame = 0;
    let fade = 0;
    let last = performance.now();
    // Now and then something breaks the surface on its own
    let nextDrop = 2;
    const tick = (now: number) => {
      // Capped, so koi don't leap after the tab has been in the background
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.clearRect(0, 0, width, height);

      measure();
      visits(dt);
      float(dt);
      for (const koi of school) {
        swim(koi, dt, now);
        draw(koi);
      }
      ctx.globalAlpha = 1;

      // Pellets fade as they sink
      for (const pellet of pellets) {
        if (!pellet.landed) continue;
        const left = (PELLET_LIFE - pellet.age) / PELLET_SINK;
        ctx.beginPath();
        ctx.arc(pellet.x, pellet.y, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${look.current.pellet}, ${Math.min(1, left)})`;
        ctx.fill();
      }

      // The surface is left still unless something stirs it
      if (water) water.render(canvas, dt, look.current.water);

      // The pond fades in and out over the page in the canvas by hand
      fade = Math.min(
        1,
        Math.max(0, fade + (present.current ? dt : -dt) / FADE_SECONDS),
      );
      capture?.frame(look.current.water, look.current.opacity * fade, fade);

      // The page is only run through the filter while there are waves to
      // bend it, so still water leaves it crisp and costs nothing
      if (water && mode === "filter" && bend && bendMap) {
        let moving = water.moving();
        if (moving && !decoding) {
          const map = water.pageMap();
          if (!map) moving = false;
          else {
            decoding = true;
            const url = URL.createObjectURL(map.image);
            const img = new Image();
            img.src = url;
            img
              .decode()
              .then(() => {
                if (disposed) return URL.revokeObjectURL(url);
                // Only the patch of page under the moving water is bent
                const { left, top, width, height } = map;
                Object.assign(bend.style, {
                  transform: `translate(${left}px, ${top}px)`,
                  width: `${width}px`,
                  height: `${height}px`,
                });
                bendMap.setAttribute("href", url);
                bendMap.setAttribute("width", String(width));
                bendMap.setAttribute("height", String(height));
                mapUrls.push(url);
                while (mapUrls.length > 2)
                  URL.revokeObjectURL(mapUrls.shift()!);
              })
              .catch(() => URL.revokeObjectURL(url))
              .finally(() => {
                decoding = false;
              });
          }
        }
        // Not until there's a map to bend by: without one, the filter would
        // throw the whole page off to one side
        const filter =
          moving && mapUrls.length > 0 ? `url(#${BEND_FILTER})` : "";
        if (filter !== bending) {
          bending = filter;
          bend.style.backdropFilter = filter;
        }
      }

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      clearInterval(findTimer);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("click", onClick);
      window.removeEventListener("pointermove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      surface?.removeEventListener("webglcontextlost", onLost);
      light?.removeEventListener("webglcontextlost", onLost);
      capture?.dispose();
      water?.dispose();
      disposed = true;
      mapUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const fade = {
    initial: { opacity: 0 },
    exit: { opacity: 0 },
    transition: { duration: FADE_SECONDS },
  };

  return (
    <>
      <motion.div
        aria-hidden
        // Behind the page, so the koi swim under the text
        className="pointer-events-none fixed inset-0 -z-10"
        animate={{ opacity: look.current.opacity }}
        {...fade}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        <canvas ref={waterRef} className="absolute inset-0 h-full w-full" />
      </motion.div>
      {/* Bends the page behind it, text and all, while the water moves */}
      <svg aria-hidden className="pointer-events-none fixed h-0 w-0">
        <filter
          id={BEND_FILTER}
          x="0"
          y="0"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            ref={bendMapRef}
            x="0"
            y="0"
            preserveAspectRatio="none"
            result="map"
          />
          {/* Each colour bends a little differently, blue the most, so the
              steep folds fringe with colour the way light through water does */}
          {DISPERSION.map(({ channel, bend, keep }) => (
            <Fragment key={channel}>
              <feDisplacementMap
                in="SourceGraphic"
                in2="map"
                scale={PAGE_SHIFT * 2 * bend}
                xChannelSelector="R"
                yChannelSelector="G"
                result={`${channel}-bent`}
              />
              <feColorMatrix
                in={`${channel}-bent`}
                type="matrix"
                values={keep}
                result={channel}
              />
            </Fragment>
          ))}
          <feComposite
            in="red"
            in2="green"
            operator="arithmetic"
            k2="1"
            k3="1"
            result="red-green"
          />
          <feComposite
            in="red-green"
            in2="blue"
            operator="arithmetic"
            k2="1"
            k3="1"
          />
        </filter>
      </svg>
      <div
        ref={bendRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[79]"
      />
      <motion.canvas
        ref={lightRef}
        aria-hidden
        // Over the page, so the cards and text are under the water too. Below
        // the snow and the command palette, which are above the pond.
        className="pointer-events-none fixed inset-0 z-[80] h-full w-full"
        style={{ mixBlendMode: look.current.water.blend }}
        animate={{ opacity: 1 }}
        {...fade}
      />
    </>
  );
};

// Typing w (outside a text field) dives in or climbs out. Unadvertised.
const useZenKey = (toggle: () => void) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "w" || e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector("[aria-modal='true']")) return;
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);
};

// Easter egg: a koi pond behind the whole page, toggled from the command
// palette or with w. The koi swim round the content, and a click on the water feeds them.
export const KoiPond = () => {
  const { isZen, toggle } = useZen();
  const reduceMotion = useReducedMotion();
  useZenKey(toggle);

  return (
    <AnimatePresence>
      {isZen && !reduceMotion && <PondCanvas />}
    </AnimatePresence>
  );
};
