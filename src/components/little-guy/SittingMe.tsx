"use client";

import {
  CARDS_EVENT,
  VISITOR_EVENT,
  type Visitor,
  takeVisitorRequest,
} from "@/lib/visitors";
import { useReducedMotion } from "framer-motion";
import { type RefObject, useEffect, useId, useRef } from "react";

import { FrontBody, SideBody, frontFor } from "./drawings/Body";
import {
  CARDS,
  CARD_DRAWING,
  HEADER_PX,
  type LinkTrick,
  PERCH,
  TILE_LOGO,
  cardOf,
  lineOf,
  perchOf,
  trickLink,
} from "./page";
import {
  Bird,
  Butterfly,
  CAR_GROUND,
  CAR_LEN,
  CAR_SCALE,
  Dragonfly,
  Flyby,
  PaperPlane,
  ShootingStar,
  ToyCar,
  Zs,
} from "./drawings/props";
import { HIP, HOME, LINE_END, NECK_PIVOT, VIEWS, type View } from "./figure";
import {
  CLIMB_MS,
  CLIMB_STOOD,
  FEET_UP,
  type Front,
  STOOD,
  sampleClimb,
} from "./front";
import {
  STROLL_SPEED,
  type Step,
  haulLength,
  hauling,
  planHaul,
  sampleHaul,
} from "./haul";
import { HELD_GRIP, HELD_LEAN, flailing, held } from "./held";
import {
  AT_YOU,
  GONE_MS,
  OUT_OF_SIGHT,
  POKES,
  POKE_WINDOW_MS,
  type Poked,
} from "./pokes";
import {
  AHEAD,
  type Joints,
  LOOK_PX,
  type Look,
  PLACE_HOME,
  type Pose,
  STAND,
  aim,
  aimAt,
  clamp,
  deg,
  f,
  jointsFor,
  mix,
  placeAt,
  pose,
  rad,
  smooth,
  walking,
} from "./rig";
import {
  AT_MY_FEET,
  GLANCES,
  GLANCE_EVERY,
  GLANCE_FOR,
  LEANING_BACK_FOR,
  NAP_AFTER_MS,
  NOD_OFF_MS,
  type Napping,
  SEATED,
  SHIFT_MS,
  SITTINGS,
  SITTING_EVERY,
  SIT_END,
  SLEEP_FOR,
  STILL_EVERY,
  STILL_FOR,
  STIR_MS,
  SWING_DEG,
  SWING_PERIOD,
  WAKE_MS,
  between,
  napAt,
  nextSitting,
  sampleSit,
  stirAt,
  wakeAt,
} from "./sitting";
import {
  AWAY_LOOK_PX,
  AWAY_NAP_AFTER_MS,
  AWAY_SLEEP_FOR,
  DOWN_ODDS,
  EXPLORE_EVERY_MS,
  EXPLORE_ODDS,
  FIRST_VISIT_MS,
  GONE_FROM_PERCH_MS,
  GRAVITY,
  HOME_AFTER_MS,
  LEAVE_MS,
  MAX_FALL,
  SIT_EVERY,
  STAND_EVERY,
  VISIT_EVERY_MS,
} from "./timing";
import { planKnock, planSpin, planStretch } from "./tricks/bored";
import { planCar } from "./tricks/car";
import {
  type Critter,
  planBird,
  planButterfly,
  planDragonfly,
} from "./tricks/critters";
import {
  HOP_AIR,
  HOP_CROUCH,
  KNEEL,
  LOGO_HAND_DX,
  type Ladder,
  type Prod,
  RAIL,
  RUNG,
  SQUAT,
  type Span,
  TAP_DOWN,
  TAP_UP,
  type Walk,
  ladderHome,
  ladderUp,
  logoReach,
  mixFront,
  planExplore,
} from "./tricks/explore";
import { planPlane, plane } from "./tricks/plane";
import {
  type Act,
  type Car,
  DOWNISH,
  type Scene,
  type Spot,
  type Thing,
  afoot,
  backToSit,
  sampleActs,
} from "./tricks/scene";
import { isNight, planFlyby, planStar } from "./tricks/sky";

// A little hand-drawn me. I peek over a line from below, look around, climb
// up onto it facing you, then turn side-on. I haul my links out from behind
// the end of the line, stroll back, and sit down on it the way people sit on
// a ledge: glance down, squat, reach a hand back, lower onto it, swing my
// legs over the edge, then settle with a hand on my lap and my legs
// swinging. When the cursor comes close, my head turns to look at it.
// The line is at y = 40 in the viewBox, and I stand at its right end, facing
// left.
//
// The hand-drawn look: each part is drawn twice, a thick stroke behind and a
// background fill on top, so overlapping parts merge into one bold silhouette,
// with a few thin lines inside (waist, sleeves, cuffs).
//
// It's a little rig: each leg is thigh + shin + shoe, each arm is upper arm +
// forearm, and the upper body leans around the hip. Each frame a pose is
// sampled from keyframes, the knees are solved so the feet land where the
// pose puts them, and the joints' transforms are written straight to the DOM.

type Props = {
  // Start peeking and climbing up, then haul the links out and sit down
  climbing: boolean;
  // Haul the links out once I'm up (or they're out already, and I just sit)
  haul?: boolean;
  // The row of links I haul out. It should sit on the line, ending left of
  // my box; I move it (transform and clip-path) while I haul it, and leave
  // it where it belongs.
  row?: RefObject<HTMLElement | null>;
  // Called once, when the row first comes into sight
  onRowShown?: () => void;
  className?: string;
};

export const SittingMe = ({
  climbing,
  haul = true,
  row,
  onRowShown,
  className,
}: Props) => {
  const reduceMotion = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const clipId = `sitting-me-${useId().replace(/:/g, "")}`;
  const climbStart = useRef<number | null>(null);
  const shown = useRef(onRowShown);
  shown.current = onRowShown;
  const hauling = useRef(haul);
  hauling.current = haul;

  useEffect(() => {
    if (climbing && climbStart.current === null)
      climbStart.current = performance.now();
  }, [climbing]);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const nodes = new Map<string, Element[]>();
    svg.querySelectorAll("[data-j]").forEach((el) => {
      const key = el.getAttribute("data-j")!;
      nodes.set(key, [...(nodes.get(key) ?? []), el]);
    });
    const apply = (joints: Joints) =>
      nodes.forEach((els, key) =>
        els.forEach((el) => el.setAttribute("transform", joints[key])),
      );
    const viewsOf = (head: Element) =>
      new Map(VIEWS.map((v) => [v, head.querySelector(`[data-view="${v}"]`)!]));
    const showView = (views: Map<View, Element>, view: View) =>
      views.forEach((el, v) =>
        v === view
          ? el.removeAttribute("display")
          : el.setAttribute("display", "none"),
      );
    const head = svg.querySelector('[data-head="side"]')!;
    const views = viewsOf(head);
    const eyes = head.querySelectorAll("[data-eyes]");
    const openEyes = head.querySelectorAll<SVGElement>("[data-open]");
    const shutEyes = head.querySelectorAll("[data-shut]");
    const openDots = head.querySelectorAll<SVGElement>("[data-open] path");
    const zs = svg.querySelector("[data-zs]")!;
    const zEls = svg.querySelectorAll("[data-z]");
    // The z's drift up and to the right from above my head, growing and
    // fading, one after another
    const showZs = (on: boolean, now: number) => {
      if (!on) {
        zs.setAttribute("display", "none");
        return;
      }
      zs.removeAttribute("display");
      zEls.forEach((el, i) => {
        const age = (now / 1400 + i / 3) % 1;
        const x = HOME - 2 + 10 * age + 1.5 * Math.sin(age * 2 * Math.PI);
        const y = -2 - 22 * age;
        el.setAttribute("x", `${f(x)}`);
        el.setAttribute("y", `${f(y)}`);
        el.setAttribute("font-size", `${f(3 + 4 * age)}`);
        el.setAttribute(
          "opacity",
          `${f(age < 0.15 ? age / 0.15 : 1 - (age - 0.15) / 0.85)}`,
        );
      });
    };

    // Front-on while climbing, side-on after; the line hides what's below it
    // until I'm up
    const root = svg.querySelector("[data-root]")!;
    const place = svg.querySelector("[data-place]") as SVGGElement;
    const side = svg.querySelector('[data-body="side"]')!;
    const front = svg.querySelector('[data-body="front"]')!;
    const frontHead = front.querySelector("[data-head]")!;
    const frontViews = viewsOf(frontHead);
    const frontParts = new Map<string, Element[]>();
    front.querySelectorAll("[data-fp]").forEach((el) => {
      const key = el.getAttribute("data-fp")!;
      frontParts.set(key, [...(frontParts.get(key) ?? []), el]);
    });
    const torsos = front.querySelectorAll("[data-ft]");
    let showingFront = true;
    let clipped = true;
    // Front-on for climbing; the line hides what's below it, except on the
    // ladder
    const setFront = (on: boolean, clip = on) => {
      if (on !== showingFront) {
        showingFront = on;
        front.setAttribute("display", on ? "inline" : "none");
        side.setAttribute("display", on ? "none" : "inline");
      }
      if (clip !== clipped) {
        clipped = clip;
        if (clip) root.setAttribute("clip-path", `url(#${clipId})`);
        else root.removeAttribute("clip-path");
      }
    };
    const applyFront = (q: Front) => {
      const out = frontFor(q);
      frontParts.forEach((els, key) =>
        els.forEach((el) => el.setAttribute("d", out.d[key])),
      );
      torsos.forEach((el) => el.setAttribute("transform", out.torso));
      frontHead.setAttribute("transform", out.head);
      showView(frontViews, q.head);
    };

    // No motion: just the pose, standing or seated
    if (reduceMotion) {
      setFront(false);
      place.setAttribute("transform", PLACE_HOME);
      apply(jointsFor(SEATED));
      shown.current?.();
      return;
    }

    // Where the cursor is, if this device has one
    let pointer: { x: number; y: number } | null = null;
    const canHover = window.matchMedia("(hover: hover)").matches;
    const onMove = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const onLeave = () => {
      pointer = null;
    };
    if (canHover) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
    }

    // Where the head should look, from where the cursor is
    // Null when there's no cursor near me
    const lookAt = (p: Pose, reach = LOOK_PX): Look | null => {
      const ctm = place.getScreenCTM();
      if (!pointer || !ctm) return null;
      const pt = svg.createSVGPoint();
      pt.x = HIP.x + p.hx;
      pt.y = NECK_PIVOT.y - 4 + p.hy;
      const centre = pt.matrixTransform(ctm);
      if (Math.hypot(pointer.x - centre.x, pointer.y - centre.y) > reach)
        return null;
      // The cursor in my own coordinates, so "in front" survives the flip
      pt.x = pointer.x;
      pt.y = pointer.y;
      const q = pt.matrixTransform(ctm.inverse());
      return aim(q.x - (HIP.x + p.hx), q.y - (NECK_PIVOT.y - 4 + p.hy));
    };

    const look: Look = { ...AHEAD };
    const showLook = () => {
      head.setAttribute(
        "transform",
        `translate(0 1.6) rotate(${f(look.tilt)} ${NECK_PIVOT.x} ${NECK_PIVOT.y - 1.6})`,
      );
      showView(views, look.view);
      eyes.forEach((el) =>
        el.setAttribute("transform", `translate(${f(look.ex)} ${f(look.ey)})`),
      );
      openEyes.forEach((el) =>
        el.setAttribute("display", look.shut ? "none" : "inline"),
      );
      shutEyes.forEach((el) =>
        el.setAttribute("display", look.shut ? "inline" : "none"),
      );
      openDots.forEach((el) => (el.style.strokeWidth = look.wide ? "1.6" : ""));
    };

    // The row of links: where it belongs, measured once I'm up
    type Geom = { home: number; scale: number; end: number };
    let geom: Geom | null = null;
    // Cut each link in the row off at `end` (px from the viewport's left),
    // or uncut them all
    const clipLinks = (el: HTMLElement, end: number | null) => {
      el.querySelectorAll<HTMLElement>("a, button").forEach((link) => {
        if (end === null) {
          link.style.clipPath = "";
          return;
        }
        const past = Math.max(0, link.getBoundingClientRect().right - end);
        link.style.clipPath = `inset(-1em ${f(past)}px -1em -1em)`;
      });
    };
    let steps: Step[] = [];
    let haulEnd = 0;
    let rowSeen = false;
    let rowSettled = false;
    const measure = () => {
      const el = row?.current;
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!el || !scale) return null;
      el.style.transform = "";
      clipLinks(el, null);
      const r = el.getBoundingClientRect();
      return {
        home: (r.left - box.left) / scale,
        scale,
        end: box.right,
      };
    };
    const showRow = () => {
      if (rowSeen) return;
      rowSeen = true;
      shown.current?.();
    };
    // Slide the row so its left edge is at `left`, hiding whatever is still
    // past the end of the line. Each link is cut on its own, so a bubble
    // over one (Email's "Copied") stays whole.
    const moveRow = (left: number) => {
      const el = row?.current;
      if (!el || !geom) return;
      const dx = (left - geom.home) * geom.scale;
      el.style.transform = `translate(${f(dx)}px, 0)`;
      clipLinks(el, geom.end);
      showRow();
    };
    const settleRow = () => {
      if (rowSettled) return;
      rowSettled = true;
      const el = row?.current;
      if (el) {
        el.style.transform = "";
        clipLinks(el, null);
      }
      showRow();
    };

    // Visitors: the paper plane (in front of me, or behind me while it's in
    // my far hand) and the shooting star
    const planeBack = svg.querySelector('[data-thing="plane-back"]')!;
    const planeFront = svg.querySelector('[data-thing="plane-front"]')!;
    const starEl = svg.querySelector('[data-thing="star"]')!;
    const flybyEl = svg.querySelector('[data-thing="flyby"]')!;
    const carEl = svg.querySelector("[data-car]")!;
    const carBody = svg.querySelector("[data-car-body]")!;
    const wheels = Array.from(carEl.querySelectorAll("[data-wheel]"));
    const showCar = (c: Car | null) => {
      if (!c) {
        carEl.setAttribute("display", "none");
        return;
      }
      carEl.removeAttribute("display");
      carEl.setAttribute("opacity", `${f(c.alpha)}`);
      carBody.setAttribute(
        "transform",
        `translate(${f(c.x)} ${f(c.y)}) scale(${f(CAR_SCALE * c.face)} ${CAR_SCALE}) translate(${-CAR_LEN / 2} ${-CAR_GROUND})`,
      );
      wheels.forEach((w) =>
        w.setAttribute(
          "transform",
          `translate(${w.getAttribute("data-wheel")}) rotate(${f(c.face < 0 ? -c.roll : c.roll)})`,
        ),
      );
    };
    const longBlade = flybyEl.querySelector('[data-blade="long"]')!;
    const shortBlade = flybyEl.querySelector('[data-blade="short"]')!;
    const critterEls = {
      butterfly: svg.querySelector('[data-critter="butterfly"]')!,
      bird: svg.querySelector('[data-critter="bird"]')!,
      dragonfly: svg.querySelector('[data-critter="dragonfly"]')!,
    };
    const wingR = svg.querySelector('[data-wing="r"]')!;
    const wingL = svg.querySelector('[data-wing="l"]')!;
    const birdBody = svg.querySelector("[data-bird-body]")!;
    const birdHead = svg.querySelector("[data-bird-head]")!;
    const birdFlying = svg.querySelector("[data-bird-flying]")!;
    const birdWings = svg.querySelectorAll("[data-bird-wing]");
    const birdPerched = svg.querySelectorAll("[data-bird-perched]");
    const flyWings = svg.querySelectorAll("[data-dragonfly-wing]");
    const showCritter = (c: Critter | null, now: number) => {
      for (const [kind, el] of Object.entries(critterEls)) {
        if (!c || c.kind !== kind) {
          el.setAttribute("display", "none");
          continue;
        }
        el.removeAttribute("display");
        el.setAttribute(
          "transform",
          `translate(${f(c.x)} ${f(c.y)}) rotate(${f(c.rot)})`,
        );
        el.setAttribute("opacity", `${f(c.alpha)}`);
      }
      if (!c) return;
      if (c.kind === "butterfly") {
        const k = c.rest
          ? 0.35 + 0.65 * Math.abs(Math.cos((now / 1500) * Math.PI))
          : 0.12 + 0.88 * Math.abs(Math.cos((now / 170) * Math.PI));
        wingR.setAttribute("transform", `scale(${f(k)} 1)`);
        wingL.setAttribute("transform", `scale(${f(-k)} 1)`);
      } else if (c.kind === "bird") {
        birdBody.setAttribute(
          "transform",
          (c.face ?? -1) < 0 ? "" : "scale(-1 1)",
        );
        birdHead.setAttribute("transform", `rotate(${f(c.tilt ?? 0)} -3 -3)`);
        birdFlying.setAttribute("display", c.fly ? "inline" : "none");
        birdPerched.forEach((el) =>
          el.setAttribute("display", c.fly ? "none" : "inline"),
        );
        if (c.fly) {
          const flap = Math.sin((now / 110) * Math.PI);
          const d = `M0.4 -1.4 L4.2 -1.2 L1.6 ${f(-1.3 - 6 * flap)} Z`;
          birdWings.forEach((el) => el.setAttribute("d", d));
        }
      } else {
        const a = Math.sin(now / 28) > 0 ? 18 : -6;
        flyWings.forEach((el, i) =>
          el.setAttribute(
            "transform",
            `translate(${el.getAttribute("data-dragonfly-wing")} 0) rotate(${i ? a : -a})`,
          ),
        );
      }
    };
    const showThing = (el: Element, t: Thing | null) => {
      if (!t) {
        el.setAttribute("display", "none");
        return;
      }
      el.removeAttribute("display");
      el.setAttribute(
        "transform",
        `translate(${f(t.x)} ${f(t.y)}) rotate(${f(t.rot)})${t.flip ? " scale(-1 1)" : ""}`,
      );
      el.setAttribute("opacity", `${f(t.alpha)}`);
    };
    // Where my links start now
    const measureLinks = () => {
      const el = row?.current;
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!el || !scale) return -260;
      return (el.getBoundingClientRect().left - box.left) / scale;
    };
    // A little past the left end of the line, under my name
    const measureFar = () => {
      const ledge = lineOf(row?.current);
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!ledge || !scale) return -560;
      return (ledge.getBoundingClientRect().left - box.left) / scale - 30;
    };
    // The first logo in the work section that's below `y` and on screen
    const firstTile = (y: number) =>
      Array.from(document.querySelectorAll<HTMLElement>(perchOf("tile"))).find(
        (el) => {
          const t = el.getBoundingClientRect();
          return t.width > 0 && t.top > y && t.bottom < window.innerHeight - 10;
        },
      ) ?? null;
    // Exploring: the project cards, held still while I'm down there
    const holdCards = (on: boolean) =>
      window.dispatchEvent(new CustomEvent(CARDS_EVENT, { detail: on }));
    // The drawings I might poke, and one card's left edge when I set off,
    // so I can ride along if they're dragged while I'm on them
    let walkStages: (HTMLElement | null)[] = [];
    let walkRef: { el: HTMLElement; left: number } | null = null;
    const measureWalk = (): Walk | null => {
      const cardsEl = document.querySelector<HTMLElement>(CARDS);
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!cardsEl || !scale) return null;
      const r = cardsEl.getBoundingClientRect();
      // Only when the cards are on screen with me
      if (box.top < HEADER_PX || r.top > window.innerHeight - 80) return null;
      const X = (px: number) => (px - box.left) / scale;
      // Not where the carousel fades out at its edges
      const zone: Span = [
        X(r.left + r.width * 0.2),
        X(r.right - r.width * 0.2),
      ];
      const cards = Array.from(
        cardsEl.querySelectorAll<HTMLElement>(CARD_DRAWING),
      )
        .map((stage) => ({ stage, card: cardOf(stage) }))
        .map((c) => ({ ...c, r: c.card.getBoundingClientRect() }))
        .filter((c) => c.r.width > 0)
        .sort((a, b) => a.r.left - b.r.left);
      if (!cards.length) return null;
      const spans = cards.map((c): Span => [X(c.r.left), X(c.r.right)]);
      const clip = (sp: Span): Span => [
        Math.max(sp[0], zone[0]),
        Math.min(sp[1], zone[1]),
      ];
      const wide = (sp: Span) => sp[1] - sp[0] >= 40;
      // The ladder goes down onto the right-most card I can see clearly
      let i = spans.length - 1;
      while (i >= 0 && !wide(clip(spans[i]))) i--;
      if (i < 0) return null;
      const walk = clip(spans[i]);
      const ladder = walk[1] - 12;
      // And the card to its left, if the gap between them is in the clear
      const j = i - 1;
      const next =
        j >= 0 &&
        wide(clip(spans[j])) &&
        spans[i][0] - 10 > zone[0] &&
        spans[i][0] - spans[j][1] < 40 &&
        ladder - spans[i][0] > 30
          ? { card: spans[j], walk: clip(spans[j]) }
          : null;
      // A logo in the work section below, on screen, to jump down to
      const tile = firstTile(r.bottom);
      walkStages = [cards[i].stage, next ? cards[j].stage : null];
      walkRef = { el: cards[i].card, left: cards[i].r.left };
      return {
        ladder,
        floor: (cards[i].r.top - box.top) / scale - 26,
        landing: { card: spans[i], walk },
        next,
        down: !!tile && Math.random() < DOWN_ODDS,
      };
    };
    // How far the cards have moved since I set off, in my units
    const drift = () => {
      if (!walkRef) return 0;
      const scale = svg.getBoundingClientRect().width / LINE_END;
      return scale
        ? (walkRef.el.getBoundingClientRect().left - walkRef.left) / scale
        : 0;
    };
    // Poking a drawing: a pointer that moves over it, as if you were
    let prodding: HTMLElement | null = null;
    const prod = (p: Prod | null) => {
      const stage = p ? walkStages[p.card] : null;
      if (prodding && prodding !== stage) {
        prodding.dispatchEvent(
          new PointerEvent("pointerleave", { pointerType: "mouse" }),
        );
        prodding = null;
      }
      if (!p || !stage) return;
      prodding = stage;
      const r = stage.getBoundingClientRect();
      stage.dispatchEvent(
        new PointerEvent("pointermove", {
          pointerType: "mouse",
          clientX: r.left + r.width * p.x,
          clientY: r.top + r.height * p.y,
        }),
      );
    };
    const ladderEl = svg.querySelector("[data-ladder]")!;
    const railsEl = svg.querySelector("[data-rails]")!;
    const rungsEl = svg.querySelector("[data-rungs]")!;
    const showLadder = (l: Ladder | null) => {
      if (!l) {
        ladderEl.setAttribute("display", "none");
        return;
      }
      ladderEl.removeAttribute("display");
      ladderEl.setAttribute("opacity", `${f(l.alpha)}`);
      const [a, b] = [f(l.x - RAIL), f(l.x + RAIL)];
      railsEl.setAttribute(
        "d",
        `M${a} ${f(l.top)}V${f(l.bottom)}M${b} ${f(l.top)}V${f(l.bottom)}`,
      );
      let d = "";
      for (let y = l.top + 3; y < l.bottom - 1; y += RUNG)
        d += `M${a} ${f(y)}H${b}`;
      rungsEl.setAttribute("d", d);
    };

    // The links I spin and knock on, for when I'm bored. I move the box each
    // one sits in, so the link itself still works while it spins or hops.
    const linkFor = (t: LinkTrick) => {
      const a = trickLink(row?.current, t);
      return a?.parentElement && a.parentElement !== row?.current
        ? a.parentElement
        : a ?? null;
    };
    const spotOf = (el: HTMLElement | null): Spot | null => {
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!el || !scale) return null;
      const r = el.getBoundingClientRect();
      return {
        right: (r.right - box.left) / scale,
        mid: (r.top + r.height / 2 - box.top) / scale - 26,
      };
    };
    const xLink = () => linkFor("spin");
    const liLink = () => linkFor("knock");
    const moved = new Set<HTMLElement>();
    // The middle of the letters themselves, from the box's top left, so the
    // X turns like a wheel on its own centre (the box is a line tall, with
    // room under the letters for descenders)
    const glyphCentre = (el: HTMLElement) => {
      const link = el.querySelector("a") ?? el;
      const text = link.textContent ?? "";
      const box = el.getBoundingClientRect();
      const r = link.getBoundingClientRect();
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return "50% 50%";
      const css = getComputedStyle(link);
      ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
      const m = ctx.measureText(text);
      // The inline box's top is the font's ascent above the baseline
      const baseline =
        r.top +
        (r.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 +
        m.fontBoundingBoxAscent;
      const middle =
        baseline - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      return `${f(r.left + r.width / 2 - box.left)}px ${f(middle - box.top)}px`;
    };
    const moveLink = (el: HTMLElement | null, transform: string | null) => {
      if (!el) return;
      if (transform === null) {
        if (!moved.has(el)) return;
        moved.delete(el);
        el.style.transform = "";
        return;
      }
      if (!moved.has(el)) {
        moved.add(el);
        el.style.transformOrigin = glyphCentre(el);
      }
      el.style.transform = transform;
    };

    let visit: {
      start: number;
      acts: Act[];
      exploring?: boolean;
      leap?: boolean;
    } | null = null;
    // The last moment of a visit, to jump on from
    let lastScene: Scene | null = null;
    // Not exploring straight away, and not too often
    let exploreAfter = performance.now();
    let nextVisit: number | null = null;
    // One asked for from the command palette, waiting for its turn
    let wanted: Visitor | null = takeVisitorRequest();
    const onSummon = () => {
      wanted = takeVisitorRequest() ?? wanted;
    };
    window.addEventListener(VISITOR_EVENT, onSummon);
    const startVisit = (now: number) => {
      // The paper plane, the sky's own visitor (a shooting star by night, a
      // propeller plane by day), or something to do because I'm bored
      const r = Math.random();
      // Now and then, off exploring instead
      if (
        wanted === "explore" ||
        (!wanted && now >= exploreAfter && Math.random() < EXPLORE_ODDS)
      ) {
        wanted = null;
        holdCards(true);
        const walk = measureWalk();
        if (walk) {
          exploreAfter = now + EXPLORE_EVERY_MS;
          return {
            start: now,
            acts: planExplore(walk),
            exploring: true,
            leap: walk.down,
          };
        }
        holdCards(false);
      }
      const kind: Visitor =
        wanted ??
        (r < 0.18
          ? "plane"
          : r < 0.29
            ? isNight()
              ? "star"
              : "flyby"
            : r < 0.4
              ? "butterfly"
              : r < 0.51
                ? "bird"
                : r < 0.62
                  ? "dragonfly"
                  : r < 0.73
                    ? "spin"
                    : r < 0.84
                      ? "car"
                      : r < 0.92
                        ? "knock"
                        : "stretch");
      wanted = null;
      const spot = spotOf(kind === "knock" ? liLink() : xLink());
      if (kind === "butterfly") return { start: now, acts: planButterfly() };
      if (kind === "dragonfly") return { start: now, acts: planDragonfly() };
      if (kind === "bird")
        return { start: now, acts: planBird((spot?.right ?? -10) + 5) };
      if (kind === "spin" && spot) return { start: now, acts: planSpin(spot) };
      if (kind === "knock" && spot)
        return { start: now, acts: planKnock(spot) };
      if (kind === "spin" || kind === "knock" || kind === "stretch")
        return { start: now, acts: planStretch() };
      if (kind === "car")
        return {
          start: now,
          acts: planCar(measureFar() + 30),
        };
      if (kind === "star") return { start: now, acts: planStar() };
      if (kind === "flyby")
        return { start: now, acts: planFlyby(measureFar()) };
      return { start: now, acts: planPlane(measureLinks()) };
    };
    let swingAmp = 0;
    // Where I was when a visitor came, to ease out of it
    let visitFrom = SEATED;

    // Sitting about: which way I'm sitting (and was, while I shift), where
    // I'm glancing, and when my legs go still
    const idle = {
      sit: 0,
      from: 0,
      shifted: -Infinity,
      nextSit: 0,
      glance: null as Look | null,
      glanceEnd: 0,
      nextGlance: 0,
      stillEnd: 0,
      nextStill: 0,
    };
    // Back to hands in my lap, with everything a while off
    const restIdle = (now: number) => {
      idle.sit = 0;
      idle.from = 0;
      idle.shifted = -Infinity;
      idle.nextSit = now + between(SITTING_EVERY);
      idle.glance = null;
      idle.nextGlance = now + between(GLANCE_EVERY);
      idle.stillEnd = 0;
      idle.nextStill = now + between(STILL_EVERY);
    };
    restIdle(performance.now());
    const sitAbout = (now: number) => {
      if (now >= idle.nextSit) {
        idle.from = idle.sit;
        idle.sit = nextSitting(idle.sit);
        idle.shifted = now;
        idle.nextSit =
          now + between(idle.sit === 1 ? LEANING_BACK_FOR : SITTING_EVERY);
      }
      if (now >= idle.nextGlance) {
        idle.glance = GLANCES[Math.floor(Math.random() * GLANCES.length)];
        idle.glanceEnd = now + between(GLANCE_FOR);
        idle.nextGlance = now + between(GLANCE_EVERY);
      }
      if (idle.glance && now >= idle.glanceEnd) idle.glance = null;
      if (now >= idle.nextStill) {
        idle.stillEnd = now + STILL_FOR;
        idle.nextStill = now + between(STILL_EVERY);
      }
      const still = now < idle.stillEnd;
      const k = smooth(clamp((now - idle.shifted) / SHIFT_MS, 0, 1));
      return {
        pose: mix(SITTINGS[idle.from][0], SITTINGS[idle.sit][0], k),
        look: still ? AT_MY_FEET : idle.glance ?? SITTINGS[idle.sit][1],
        still,
      };
    };

    // Pokes: how many in a row, the one I'm reacting to, and when I fell off
    const hit = svg.querySelector("[data-hit]") as SVGElement;
    let taps = 0;
    let lastTap = -Infinity;
    let poked: { level: number; start: number; from: Pose } | null = null;
    let fellAt: number | null = null;
    let shownPose = SEATED;
    let pokeable = false;
    // Up and done hauling the links out, so you can grab me
    let introDone = false;
    // Napping: when you last did anything, and when I nodded off or was
    // woken (and from how I was sitting)
    let lastActive = performance.now();
    let nap: { start: number; from: Pose; until: number } | null = null;
    // Woken by you (with a start), or waking by myself (slowly)
    let woken: { start: number; from: Pose; gently: boolean } | null = null;
    const onActive = (e: Event) => {
      lastActive = performance.now();
      // Scrolling past wakes me too
      if (nap && (e.type === "scroll" || e.type === "wheel")) wake(lastActive);
      if (
        away?.kind === "perched" &&
        away.nap &&
        (e.type === "scroll" || e.type === "wheel")
      ) {
        away.woken = { start: lastActive, from: shownPose, gently: false };
        away.nap = null;
      }
    };
    const ACTIVITY = [
      "pointermove",
      "pointerdown",
      "keydown",
      "wheel",
      "scroll",
      "touchstart",
    ] as const;
    ACTIVITY.forEach((e) =>
      window.addEventListener(e, onActive, { passive: true }),
    );
    const wake = (now: number) => {
      woken = { start: now, from: shownPose, gently: false };
      nap = null;
      // A moment before any visitor
      if (nextVisit !== null) nextVisit = Math.max(nextVisit, now + 6000);
    };
    const onPoke = () => {
      if (!pokeable) return;
      const now = performance.now();
      // A click while I'm asleep just wakes me
      if (nap) {
        wake(now);
        return;
      }
      taps = now - lastTap < POKE_WINDOW_MS ? taps + 1 : 1;
      lastTap = now;
      // Asleep somewhere else: that wakes me
      if (away?.kind === "perched" && away.nap) {
        away.woken = { start: now, from: shownPose, gently: false };
        away.nap = null;
        return;
      }
      // Poked three times somewhere else, and I fall off
      if (away?.kind === "perched" && taps >= 3) {
        taps = 0;
        knockOff(now);
        return;
      }
      // Standing: I jump
      if (away?.kind === "perched" && away.mode === "stand") {
        const at = feetOn(away);
        if (at) away = startle(away, at, now);
        return;
      }
      poked = { level: Math.min(taps, 3) - 1, start: now, from: shownPose };
      // Give a visitor that's due a moment, so it doesn't arrive mid-wobble
      if (nextVisit !== null) nextVisit = Math.max(nextVisit, now + 4000);
    };
    // You can only poke me (or pick me up) while I'm sitting with nothing
    // going on. Starts off, whatever an earlier run of this effect left it
    // as.
    hit.setAttribute("display", "none");
    // Taps only poke me when I'm sat still; you can grab me whenever I'm
    // in sight, whatever I'm doing
    let grabbable = false;
    let shownHit = false;
    const setPokeable = (on: boolean) => {
      pokeable = on;
    };
    // The bit you can grab follows me about: my drawing, a little bigger,
    // and never smaller than a fingertip. It stays while you're pressing on
    // it, even once I'm neither pokeable nor grabbable (being held, say).
    const followHit = () => {
      const on = pokeable || grabbable || press !== null;
      if (on !== shownHit) {
        shownHit = on;
        hit.setAttribute("display", on ? "inline" : "none");
      }
      if (!on) return;
      const box = svg.getBoundingClientRect();
      const r = place.getBoundingClientRect();
      if (!box.width || !r.width) return;
      const k = box.width / 40;
      const cx = (r.left + r.width / 2 - box.left) / k;
      const cy = (r.top + r.height / 2 - box.top) / k - 26;
      const w = Math.max(30, r.width / k + 8);
      const h = Math.max(50, r.height / k + 8);
      hit.removeAttribute("transform");
      hit.setAttribute("x", String(f(cx - w / 2)));
      hit.setAttribute("y", String(f(cy - h / 2)));
      hit.setAttribute("width", String(f(w)));
      hit.setAttribute("height", String(f(h)));
    };

    // Away from home. You can pick me up and drop me anywhere; I fall till
    // something catches me (the line, a project card, a logo, the footer)
    // and sit there. Nothing does, and I'm gone, and climb back up over the
    // line. Where I am is in px on screen: my hands while I'm held, my feet
    // otherwise.
    type Away =
      | {
          kind: "held";
          x: number;
          y: number;
          px: number;
          py: number;
          vx: number;
          vy: number;
          th: number;
          w: number;
        }
      | {
          kind: "falling";
          x: number;
          y: number;
          vx: number;
          vy: number;
          th: number;
          // Jumping on purpose, side-on, for one thing only; or dropped,
          // falling in front of whatever I was on
          leap: boolean;
          only: HTMLElement | null;
          skip: HTMLElement | null;
          dir: 1 | -1;
        }
      | {
          kind: "perched";
          el: HTMLElement;
          dx: number;
          home: boolean;
          card: boolean;
          leap: boolean;
          dir: 1 | -1;
          since: number;
          gone: number | null;
          // Standing about or sitting; when I next do something; a glance
          // at something; since when you've been behind me; dozing, or
          // waking up
          mode: "stand" | "sit";
          next: number;
          glance: { look: Look; until: number } | null;
          behind: number | null;
          nap: { start: number; from: Pose; until: number } | null;
          woken: { start: number; from: Pose; gently: boolean } | null;
        }
      | {
          // Off on my own: scripted, in the line's units, ending on
          // something new (or back home, for null)
          kind: "trip";
          acts: Act[];
          start: number;
          then: {
            el: HTMLElement;
            card: boolean;
            mode: "stand" | "sit";
          } | null;
          last: Scene | null;
          // A logo I'm spinning
          logo?: HTMLElement | null;
          // Getting off a card before it slides away
          escaping?: boolean;
          // On a moving card: it, and where it was when I set off
          ride: { el: HTMLElement; left: number } | null;
        };
    type Perched = Extract<Away, { kind: "perched" }>;
    let away: Away | null = null;
    // When I was last at home
    let awaySince = 0;
    // The carousel, held still while I'm on a card
    let cardsHeld = false;
    const hold = (on: boolean) => {
      if (on === cardsHeld) return;
      cardsHeld = on;
      holdCards(on);
    };
    type Surface = {
      el: HTMLElement;
      top: number;
      left: number;
      right: number;
      home: boolean;
      card: boolean;
    };
    const units = () => {
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END || 1;
      return {
        X: (px: number) => (px - box.left) / scale,
        Y: (py: number) => (py - box.top) / scale - 26,
        scale,
        box,
      };
    };
    const corners = new WeakMap<HTMLElement, number>();
    // Everything that can catch me: top edges, left to right
    const surfaces = (): Surface[] => {
      const out: Surface[] = [];
      const { box, scale } = units();
      const ledge = lineOf(row?.current);
      if (ledge) {
        const r = ledge.getBoundingClientRect();
        out.push({
          el: ledge,
          top: box.top + (LINE_END + 26) * scale,
          left: r.left,
          right: box.right,
          home: true,
          card: false,
        });
      }
      const cardsEl = document.querySelector<HTMLElement>(CARDS);
      if (cardsEl) {
        const z = cardsEl.getBoundingClientRect();
        const lo = z.left + z.width * 0.2;
        const hi = z.right - z.width * 0.2;
        cardsEl.querySelectorAll<HTMLElement>(CARD_DRAWING).forEach((stage) => {
          const el = cardOf(stage);
          const r = el.getBoundingClientRect();
          const left = Math.max(r.left + 10, lo);
          const right = Math.min(r.right - 10, hi);
          if (right - left > 16)
            out.push({
              el,
              top: r.top,
              left,
              right,
              home: false,
              card: true,
            });
        });
      }
      document.querySelectorAll<HTMLElement>(PERCH).forEach((el) => {
        const r = el.getBoundingClientRect();
        // Clear of rounded corners
        let inset = corners.get(el);
        if (inset === undefined) {
          inset = Math.max(
            3,
            parseFloat(getComputedStyle(el).borderTopLeftRadius) * 0.7 || 0,
          );
          corners.set(el, inset);
        }
        if (r.width > 0)
          out.push({
            el,
            top: r.top,
            left: r.left + inset,
            right: r.right - inset,
            home: false,
            card: false,
          });
      });
      return out;
    };
    // Off whatever I was on
    const leave = () => hold(false);
    // Fading away to go home, since when
    let leavingAt: number | null = null;
    // Turning a logo round, or letting it be
    let spunLogo: HTMLElement | null = null;
    let lastSpun: HTMLElement | null = null;
    const spinLogo = (el: HTMLElement | null, deg: number | null) => {
      if (spunLogo && (spunLogo !== el || deg === null)) {
        spunLogo.style.transform = "";
        spunLogo = null;
      }
      if (el && deg !== null) {
        spunLogo = el;
        el.style.transform = `rotate(${f(deg)}deg)`;
      }
    };
    const home = (now: number) => {
      leave();
      away = null;
      leavingAt = null;
      spinLogo(null, null);
      zs.removeAttribute("transform");
      prod(null);
      showLadder(null);
      hit.removeAttribute("transform");
      place.style.opacity = "";
      restIdle(now);
      lastActive = now;
      if (nextVisit !== null) nextVisit = Math.max(nextVisit, now + 8000);
    };
    // Gone: out of sight a moment, then climbing back up over the line
    const respawn = (now: number) => {
      home(now);
      poked = null;
      taps = 0;
      fellAt = now;
    };
    const drop = (
      x: number,
      y: number,
      o: Partial<Extract<Away, { kind: "falling" }>> = {},
    ) => {
      away = {
        kind: "falling",
        x,
        y,
        vx: 0,
        vy: 0,
        th: 0,
        leap: false,
        only: null,
        skip: null,
        dir: 1,
        ...o,
      };
    };
    // Where my feet are, perched
    const feetOn = (a: Perched) => {
      if (!a.el.isConnected) return null;
      const r = a.el.getBoundingClientRect();
      // A card carries me along wherever it goes
      if (a.card)
        return { x: clamp(r.left + a.dx, r.left + 6, r.right - 6), y: r.top };
      const s = surfaces().find((c) => c.el === a.el);
      if (!s) return null;
      return { x: clamp(r.left + a.dx, s.left, s.right), y: s.top };
    };
    // How far a card I'm riding has moved, in my units
    const rideOf = (ride: { el: HTMLElement; left: number } | null) =>
      ride
        ? (ride.el.getBoundingClientRect().left - ride.left) / units().scale
        : 0;
    const knockOff = (now: number) => {
      if (away?.kind !== "perched") return;
      const at = feetOn(away);
      const el = away.el;
      const dir = away.dir;
      leave();
      lastActive = now;
      if (!at) return respawn(now);
      // Off the front of it, a little hop first
      drop(at.x, at.y, { vx: dir * 40, vy: -320, skip: el });
    };
    // Jumping from the cards down to a logo in the work section
    const leapFrom = (sc: Scene, now: number) => {
      const { box, scale } = units();
      const x = box.left + (sc.hip + (sc.onCards ? drift() : 0)) * scale;
      const y = box.top + (LINE_END + (sc.y ?? 0) + 26) * scale;
      const tile = firstTile(y + 20);
      if (!tile) {
        drop(x, y, { vx: -60, vy: -300, leap: true, dir: -1 });
        return;
      }
      const t = tile.getBoundingClientRect();
      const tx = t.left + t.width / 2;
      // Up a little, then down onto it
      const vy = -Math.sqrt(2 * GRAVITY * 36);
      const time =
        (-vy + Math.sqrt(vy * vy + 2 * GRAVITY * (t.top - y))) / GRAVITY;
      const vx = clamp((tx - x) / time, -1100, 1100);
      drop(x, y, { vx, vy, leap: true, only: tile, dir: vx < 0 ? -1 : 1 });
      lastActive = now;
      awaySince = now;
    };

    // Picking me up: press, and move a little
    let press: { id: number; x: number; y: number } | null = null;
    const pickUp = (x: number, y: number) => {
      const now = performance.now();
      // Whatever I was up to at home stops, and anything that came by goes
      if (visit) {
        if (visit.exploring) {
          holdCards(false);
          walkRef = null;
        }
        visit = null;
        nextVisit = now + between(VISIT_EVERY_MS);
      }
      showThing(planeBack, null);
      showThing(planeFront, null);
      showThing(starEl, null);
      showThing(flybyEl, null);
      showCar(null);
      showCritter(null, now);
      showLadder(null);
      prod(null);
      spinLogo(null, null);
      moveLink(xLink(), null);
      moveLink(liLink(), null);
      leavingAt = null;
      place.style.opacity = "";
      leave();
      nap = null;
      woken = null;
      poked = null;
      taps = 0;
      // Picked up while climbing back after a fall: that's over now
      fellAt = null;
      // Or before I've finished getting up there at all: skip the rest of
      // it, the links straight into place
      if (!introDone) {
        introDone = true;
        geom ??= measure();
        steps = [];
        haulEnd = 0;
        settleRow();
        climbStart.current = now - CLIMB_MS - SIT_END - 1000;
      }
      away = { kind: "held", x, y, px: x, py: y, vx: 0, vy: 0, th: 0, w: 0 };
      awaySince = performance.now();
      hit.style.cursor = "grabbing";
      document.documentElement.style.cursor = "grabbing";
    };
    const letGo = () => {
      if (away?.kind !== "held") return;
      const h = away;
      const { scale } = units();
      // My middle hangs below my hand, swung out as I am; my feet are
      // below that
      const th = h.th + HELD_LEAN;
      const a = rad(th);
      const ox = (15.3 - HELD_GRIP[0]) * scale;
      const oy = (LINE_END - 20 - HELD_GRIP[1]) * scale;
      drop(
        h.x + ox * Math.cos(a) - oy * Math.sin(a),
        h.y + ox * Math.sin(a) + oy * Math.cos(a) + 20 * scale,
        {
          vx: clamp(h.vx, -1200, 1200),
          vy: clamp(h.vy, -1200, 800),
          th,
        },
      );
      hit.style.cursor = "grab";
      document.documentElement.style.cursor = "";
    };
    const onDown = (e: PointerEvent) => {
      if (!(pokeable || grabbable) || e.button > 0) return;
      e.preventDefault();
      press = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try {
        hit.setPointerCapture(e.pointerId);
      } catch {}
    };
    const onDrag = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      if (away?.kind === "held") {
        away.x = e.clientX;
        away.y = e.clientY;
      } else if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6)
        pickUp(e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (!press || e.pointerId !== press.id) return;
      press = null;
      if (away?.kind === "held") letGo();
      else if (e.type === "pointerup" && pokeable) onPoke();
    };
    // Moving and letting go are heard anywhere on the page, so I'm always
    // let go of, even if the browser stops sending them to the bit you grabbed
    hit.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onDrag);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    // Away from home, the things I get up to, scripted in the line's units
    // from where I am: `D` is how far below the line I'm standing
    const awayKit = (a: Perched, at: { x: number; y: number }, now: number) => {
      const { X, Y } = units();
      const x0 = X(at.x);
      const floor = Y(at.y);
      const D = floor - LINE_END;
      const ride = a.card
        ? { el: a.el, left: a.el.getBoundingClientRect().left }
        : null;
      const trip = (
        acts: Act[],
        then: { el: HTMLElement; card: boolean; mode: "stand" | "sit" } | null,
      ): Away => ({ kind: "trip", acts, start: now, then, last: null, ride });
      const on = (o: Partial<Scene>, y = D) => afoot({ y, ...o });
      // Up off my seat, if I'm sitting
      const up = (quick = false): Act[] =>
        a.mode === "sit"
          ? [
              [
                quick ? 600 : 1100,
                (u) =>
                  on({
                    pose: sampleSit(SIT_END * (1 - u)),
                    hip: x0,
                    dir: a.dir,
                  }),
              ],
            ]
          : [];
      const walk = (
        from: number,
        to: number,
        y = D,
        speed = STROLL_SPEED,
      ): Act[] =>
        Math.abs(to - from) < 1
          ? []
          : [
              [
                (Math.abs(to - from) / speed) * 1000,
                (u) =>
                  on(
                    {
                      pose: walking((Math.abs(to - from) / 40) * u),
                      hip: from + (to - from) * smooth(u),
                      dir: to < from ? -1 : 1,
                    },
                    y,
                  ),
              ],
            ];
      const sit = (x: number, dir: 1 | -1, y = D): Act[] => [
        [250, () => on({ pose: STAND, hip: x, dir }, y)],
        [SIT_END, (u) => on({ pose: sampleSit(u * SIT_END), hip: x, dir }, y)],
      ];
      const stand = (
        ms: number,
        x: number,
        dir: 1 | -1,
        look: Look = AHEAD,
        y = D,
      ): Act => [ms, () => on({ pose: STAND, hip: x, dir, look }, y)];
      // A hop from (x1, y1) to (x2, y2), up a little and down
      const hop = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        dir: 1 | -1,
      ): Act[] => [
        [
          240,
          (u) =>
            on(
              {
                pose: mix(STAND, HOP_CROUCH, smooth(u)),
                hip: x1,
                dir,
                look: DOWNISH,
              },
              y1,
            ),
        ],
        [
          420 + Math.max(0, y2 - y1) * 2,
          (u) =>
            on(
              {
                pose: mix(
                  HOP_AIR,
                  STAND,
                  u < 0.5 ? 0 : smooth((u - 0.5) * 2) * 0.6,
                ),
                hip: x1 + (x2 - x1) * u,
                dir,
                look: DOWNISH,
              },
              y1 + (y2 - y1) * u * u - 11 * Math.sin(Math.PI * u),
            ),
        ],
        [
          320,
          (u) =>
            on({ pose: mix(HOP_CROUCH, STAND, smooth(u)), hip: x2, dir }, y2),
        ],
      ];
      // The cards either side of mine, as they are now
      const cardBeside = (way: 1 | -1) => {
        const cards = Array.from(
          document.querySelectorAll<HTMLElement>(`${CARDS} ${CARD_DRAWING}`),
        )
          .map((st) => cardOf(st))
          .sort(
            (p, q) =>
              p.getBoundingClientRect().left - q.getBoundingClientRect().left,
          );
        const k = cards.indexOf(a.el);
        const el = k < 0 ? null : cards[k + way];
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { el, left: X(r.left), right: X(r.right) };
      };
      return { x0, D, floor, trip, on, up, walk, sit, stand, hop, cardBeside };
    };

    // The cards' clear middle, away from the fades at either side
    const safeBand = () => {
      const z = document.querySelector(CARDS)?.getBoundingClientRect();
      if (!z) return null;
      return [z.left + z.width * 0.2 + 36, z.right - z.width * 0.2 - 36];
    };
    // How fast a card's sliding (px a ms, smoothed)
    const slides = new WeakMap<
      HTMLElement,
      { left: number; t: number; v: number }
    >();
    const slideOf = (el: HTMLElement, now: number) => {
      const left = el.getBoundingClientRect().left;
      const p = slides.get(el);
      const v =
        p && now > p.t
          ? p.v * 0.7 + ((left - p.left) / (now - p.t)) * 0.3
          : p?.v ?? 0;
      slides.set(el, { left, t: now, v });
      return v;
    };
    // Which way I should get off, if I'm out of the clear middle and my
    // card isn't bringing me back into it
    const escapeWay = (el: HTMLElement, x: number, now: number): 0 | 1 | -1 => {
      const v = slideOf(el, now);
      const band = safeBand();
      if (!band) return 0;
      if (x < band[0] && v <= 0.002) return 1;
      if (x > band[1] && v >= -0.002) return -1;
      return 0;
    };

    // My card's sliding away: up, along it the other way, and over the gap
    // onto the next one, into its clear middle, a look back once I'm there
    const escapeTrip = (
      a: Perched,
      at: { x: number; y: number },
      now: number,
      way: 1 | -1,
    ): Away | null => {
      const k = awayKit(a, at, now);
      const next = k.cardBeside(way);
      const r = a.el.getBoundingClientRect();
      const { X } = units();
      if (!next) return null;
      const edge = way > 0 ? X(r.right) - 5 : X(r.left) + 5;
      const to = way > 0 ? next.left + 6 : next.right - 6;
      let stop = to + way * 26;
      const band = safeBand();
      if (band) {
        const lo = Math.max(next.left + 6, X(band[0]) + 6);
        const hi = Math.min(next.right - 6, X(band[1]) - 6);
        if (lo <= hi) stop = clamp(stop, lo, hi);
      }
      const t = k.trip(
        [
          ...k.up(true),
          k.stand(350, k.x0, way, { view: "ahead", tilt: 6, ex: 0.4, ey: 0.2 }),
          ...k.walk(k.x0, edge, k.D, 80),
          ...k.hop(edge, k.D, to, k.D, way),
          ...k.walk(to, stop, k.D, 70),
          k.stand(900, stop, way > 0 ? -1 : 1, {
            view: "back",
            tilt: -4,
            ex: -0.4,
            ey: 0,
          }),
        ],
        { el: next.el, card: true, mode: "stand" },
      );
      if (t.kind === "trip") t.escaping = true;
      return t;
    };

    // Jumping when you poke me while I'm standing
    const startle = (a: Perched, at: { x: number; y: number }, now: number) => {
      const k = awayKit(a, at, now);
      const wide: Look = { ...AT_YOU, wide: true };
      return k.trip(
        [
          [
            120,
            (u) =>
              k.on({
                pose: mix(STAND, HOP_CROUCH, u),
                hip: k.x0,
                dir: a.dir,
                look: wide,
              }),
          ],
          [
            300,
            (u) =>
              k.on(
                {
                  pose: mix(HOP_AIR, STAND, u),
                  hip: k.x0,
                  dir: a.dir,
                  look: wide,
                },
                k.D - 7 * Math.sin(Math.PI * u),
              ),
          ],
          [
            500,
            () => k.on({ pose: STAND, hip: k.x0, dir: a.dir, look: AT_YOU }),
          ],
        ],
        { el: a.el, card: a.card, mode: "stand" },
      );
    };

    // Something to do: standing about, I look around, turn, wander, poke a
    // drawing, hop to the next card or down to the next logo, or sit down;
    // sitting, I get up again or doze off. After a while, the ladder home.
    const planAway = (
      a: Perched,
      at: { x: number; y: number },
      now: number,
    ) => {
      const { X, box, scale } = units();
      const sf = a.card
        ? (() => {
            const r = a.el.getBoundingClientRect();
            return { left: r.left + 6, right: r.right - 6 };
          })()
        : surfaces().find((c) => c.el === a.el);
      if (!sf) return null;
      const k = awayKit(a, at, now);
      const { x0, D, floor } = k;
      // Where I can go: on a card, only its part that's in the clear
      let span: Span = [X(sf.left), X(sf.right)];
      if (a.card) {
        const z = document.querySelector(CARDS)?.getBoundingClientRect();
        if (z)
          span = [
            Math.max(span[0], X(z.left + z.width * 0.2 + 50)),
            Math.min(span[1], X(z.right - z.width * 0.2 - 50)),
          ];
      }
      const out = now - awaySince;
      const r = Math.random();
      const anywhere = (sp: Span, from: number) => {
        const lo = sp[0] + 8;
        const hi = sp[1] - 8;
        if (hi - lo < 30) return null;
        for (let n = 0; n < 6; n++) {
          const x = lo + Math.random() * (hi - lo);
          if (Math.abs(x - from) > 22) return x;
        }
        return null;
      };
      const here = { el: a.el, card: a.card };

      // Home, after a while, if I can see the line from here
      const ledge = lineOf(row?.current);
      const lineY = box.top + (LINE_END + 26) * scale;
      if (
        out > HOME_AFTER_MS &&
        r < 0.35 &&
        ledge &&
        lineY > 70 &&
        lineY < window.innerHeight - 60 &&
        D > 30
      ) {
        const lo = X(ledge.getBoundingClientRect().left) + 12;
        const S = clamp(x0 - 9, lo, HOME - 16);
        const xs = S + 9;
        if (xs >= span[0] && xs <= span[1]) {
          // The cards hold still under the ladder
          if (a.card) hold(true);
          return k.trip(
            [
              ...k.up(),
              ...k.walk(x0, xs),
              ...ladderUp(S, floor),
              ...ladderHome(S, floor),
            ],
            null,
          );
        }
      }

      if (a.mode === "sit") {
        if (out > AWAY_NAP_AFTER_MS && r < 0.1) {
          a.nap = {
            start: now,
            from: shownPose,
            until: now + NOD_OFF_MS + between(AWAY_SLEEP_FOR),
          };
          return null;
        }
        // Up again, a stretch of the legs
        if (r < 0.75)
          return k.trip([...k.up(), k.stand(400, x0, a.dir)], {
            ...here,
            mode: "stand",
          });
        return null;
      }

      // Standing about
      // On a logo: give it a spin, or down to the next one if it's on screen
      if (a.el.matches(perchOf("tile"))) {
        const logo = a.el.querySelector<HTMLElement>(TILE_LOGO);
        if (logo && a.el !== lastSpun && r < 0.25) {
          lastSpun = a.el;
          const tr = a.el.getBoundingClientRect();
          const c = X(tr.left + tr.width / 2);
          const dir = a.dir;
          const hip = c - (LOGO_HAND_DX + 3) * dir;
          // The hand's along the top edge, so it turns the way I flick
          const turn = (u: number) => dir * 720 * (1 - (1 - u) ** 3);
          const look = (tilt = 0): Look => ({ ...AT_MY_FEET, tilt: 26 + tilt });
          const t = k.trip(
            [
              ...k.walk(x0, hip),
              k.stand(900, hip, dir, AT_MY_FEET),
              [
                550,
                (u) =>
                  k.on({
                    pose: mix(STAND, KNEEL, smooth(u)),
                    hip,
                    dir,
                    look: look(),
                  }),
              ],
              [
                450,
                (u) =>
                  k.on({
                    pose: mix(KNEEL, logoReach(-3), smooth(u)),
                    hip,
                    dir,
                    look: look(),
                  }),
              ],
              [
                250,
                () => k.on({ pose: logoReach(-3), hip, dir, look: look() }),
              ],
              [
                140,
                (u) =>
                  k.on({
                    pose: mix(logoReach(-3), logoReach(6), u * u),
                    hip,
                    dir,
                    look: look(),
                    spin: turn((u * 140) / 1600),
                  }),
              ],
              [
                1460,
                (u) => {
                  const ms = 140 + u * 1460;
                  return k.on({
                    pose: mix(
                      logoReach(6),
                      KNEEL,
                      smooth(Math.min(1, u * 2.5)),
                    ),
                    hip,
                    dir,
                    look: look(6 * Math.sin(Math.PI * u)),
                    spin: turn(ms / 1600),
                  });
                },
              ],
              [500, () => k.on({ pose: KNEEL, hip, dir, look: look(3) })],
              [
                600,
                (u) => k.on({ pose: mix(KNEEL, STAND, smooth(u)), hip, dir }),
              ],
            ],
            { ...here, mode: "stand" },
          );
          if (t.kind === "trip") t.logo = logo;
          return t;
        }
        const tiles = Array.from(
          document.querySelectorAll<HTMLElement>(perchOf("tile")),
        );
        const next = tiles[tiles.indexOf(a.el) + 1];
        const nr = next?.getBoundingClientRect();
        if (next && nr && nr.bottom < window.innerHeight - 10 && r < 0.6) {
          const x1 = X(nr.left + nr.width / 2);
          const d1 = units().Y(nr.top) - LINE_END;
          return k.trip(
            [
              k.stand(700, x0, a.dir, AT_MY_FEET),
              ...k.hop(x0, D, x1, d1, a.dir),
              k.stand(500, x1, a.dir, AHEAD, d1),
            ],
            { el: next, card: false, mode: "stand" },
          );
        }
      }
      // On a card: tap its drawing, or over the gap to the next one
      if (a.card) {
        const stage = a.el.querySelector<HTMLElement>(CARD_DRAWING);
        if (stage && r < 0.22) {
          walkStages = [stage, null];
          const mid = (span[0] + span[1]) / 2;
          const hip = clamp(
            mid + 13.9 * (Math.random() < 0.5 ? -1 : 1),
            span[0] + 4,
            span[1] - 4,
          );
          const dir: 1 | -1 = hip < mid ? 1 : -1;
          const sweep = (t: number): Prod => ({
            card: 0,
            x: clamp(0.5 + 0.3 * Math.sin(t * 2.2), 0.08, 0.92),
            y: 0.5 + 0.18 * Math.sin(t * 1.3),
          });
          const tap = (n: number): Act[] => [
            [
              120,
              (u) =>
                k.on({
                  pose: mix(TAP_UP, TAP_DOWN, u * u),
                  hip,
                  dir,
                  look: DOWNISH,
                  prod: sweep(n),
                }),
            ],
            [
              150,
              (u) =>
                k.on({
                  pose: mix(TAP_DOWN, TAP_UP, smooth(u)),
                  hip,
                  dir,
                  look: DOWNISH,
                  prod: sweep(n + 0.3),
                }),
            ],
          ];
          return k.trip(
            [
              ...k.walk(x0, hip),
              [
                350,
                (u) =>
                  k.on({
                    pose: mix(STAND, TAP_UP, smooth(u)),
                    hip,
                    dir,
                    look: DOWNISH,
                  }),
              ],
              ...tap(0),
              ...tap(0.6),
              ...tap(1.2),
              [
                450,
                (u) =>
                  k.on({
                    pose: mix(TAP_UP, STAND, smooth(u)),
                    hip,
                    dir,
                    look: DOWNISH,
                    prod: sweep(1.5 + u * 0.4),
                  }),
              ],
              [
                2200,
                (u) =>
                  k.on({
                    pose: STAND,
                    hip,
                    dir,
                    look: { ...DOWNISH, tilt: 16 },
                    prod: sweep(1.9 + u * 2.6),
                  }),
              ],
            ],
            { ...here, mode: "stand" },
          );
        }
        if (r < 0.32) {
          // Over to the right, the way the cards come from
          const next = k.cardBeside(1);
          const cr = a.el.getBoundingClientRect();
          if (next) {
            const edge = X(cr.right) - 5;
            const to = next.left + 6;
            return k.trip(
              [
                ...k.walk(x0, edge),
                k.stand(500, edge, 1, AT_MY_FEET),
                ...k.hop(edge, D, to, D, 1),
                ...k.walk(to, to + 20),
              ],
              { el: next.el, card: true, mode: "stand" },
            );
          }
        }
      }
      // Peeking over the edge of what I'm on
      if (r < 0.45) {
        const edge = Math.random() < 0.5 ? span[0] + 3 : span[1] - 3;
        const dir: 1 | -1 = edge < x0 ? -1 : 1;
        return k.trip(
          [...k.walk(x0, edge), k.stand(1600, edge, dir, AT_MY_FEET)],
          { ...here, mode: "stand" },
        );
      }
      // A wander somewhere else on it
      const to = anywhere(span, x0);
      if (to !== null && r < 0.7)
        return k.trip([...k.walk(x0, to), k.stand(300, to, to < x0 ? -1 : 1)], {
          ...here,
          mode: "stand",
        });
      // A look around
      if (r < 0.82) {
        a.glance = {
          look: GLANCES[Math.floor(Math.random() * GLANCES.length)],
          until: now + between(GLANCE_FOR),
        };
        return null;
      }
      // Or sit down a while
      return k.trip(k.sit(x0, a.dir), { ...here, mode: "sit" });
    };

    const steer = (target: Look, ease = 0.15) => {
      look.view = target.view;
      look.shut = target.shut;
      look.wide = target.wide;
      look.tilt += (target.tilt - look.tilt) * ease;
      look.ex += (target.ex - look.ex) * 0.2;
      look.ey += (target.ey - look.ey) * 0.2;
      showLook();
    };
    // Front-on with my feet at (x, y) in my units, turned `th` degrees
    // about my middle
    const placeFront = (x: number, y: number, th = 0) =>
      `rotate(${f(th)} ${f(x)} ${f(y - 20)}) ${placeAt(x + 0.3, 1)} translate(0 ${f(y - LINE_END)})`;
    const placeSide = (x: number, y: number, dir: 1 | -1) =>
      `${placeAt(x, dir)} translate(0 ${f(y - LINE_END)})`;
    let lastTick = performance.now();
    const awayTick = (now: number, dt: number): void => {
      if (!away) return;
      const { X, Y } = units();
      if (away.kind !== "trip") {
        showLadder(null);
        prod(null);
        spinLogo(null, null);
      }
      showZs(false, now);
      if (away.kind === "trip") {
        const a = away;
        const sc = sampleActs(a.acts, now - a.start);
        if (!sc) {
          prod(null);
          showLadder(null);
          spinLogo(null, null);
          const last = a.last;
          if (!a.then || !last) return home(now);
          const { box, scale } = units();
          const r = a.then.el.getBoundingClientRect();
          hold(false);
          restIdle(now);
          away = {
            kind: "perched",
            el: a.then.el,
            dx: box.left + (last.hip + rideOf(a.ride)) * scale - r.left,
            home: false,
            card: a.then.card,
            leap: false,
            dir: last.dir,
            // Already on my feet: no landing
            since: now - 1000,
            gone: null,
            mode: a.then.mode,
            next:
              now + between(a.then.mode === "sit" ? SIT_EVERY : STAND_EVERY),
            glance: null,
            behind: null,
            nap: null,
            woken: null,
          };
          return awayTick(now, 0);
        }
        // Busy on a card that's sliding off into the fade: I stop what I'm
        // doing and get off it
        if (a.ride && a.then?.el === a.ride.el && !a.escaping && !sc.front) {
          const { box, scale } = units();
          const el = a.ride.el;
          const px = box.left + (sc.hip + rideOf(a.ride)) * scale;
          const way = escapeWay(el, px, now);
          if (way) {
            const r = el.getBoundingClientRect();
            const on: Perched = {
              kind: "perched",
              el,
              dx: px - r.left,
              home: false,
              card: true,
              leap: false,
              dir: sc.dir,
              since: now - 1000,
              gone: null,
              mode: "stand",
              next: now + between(STAND_EVERY),
              glance: null,
              behind: null,
              nap: null,
              woken: null,
            };
            prod(null);
            spinLogo(null, null);
            const trip = escapeTrip(on, { x: px, y: r.top }, now, way);
            if (trip) {
              away = trip;
              return awayTick(now, 0);
            }
            leave();
            drop(px, r.top - 1, { skip: el });
            return;
          }
        }
        a.last = sc;
        const ride = rideOf(a.ride);
        const hip = sc.hip + ride;
        const below = ` translate(0 ${f(sc.y ?? 0)})`;
        if (sc.front) {
          setFront(true, false);
          applyFront(sc.front);
          place.setAttribute("transform", placeAt(hip, 1) + below);
        } else {
          setFront(false, false);
          apply(jointsFor(sc.pose));
          place.setAttribute("transform", placeAt(hip, sc.dir) + below);
        }
        showLadder(sc.ladder ? { ...sc.ladder, x: sc.ladder.x + ride } : null);
        prod(sc.prod ?? null);
        spinLogo(a.logo ?? null, sc.spin ?? null);
        // Looking about as I go, at you if you're near
        steer(
          sc.look === "thing" || sc.look === AHEAD
            ? (!sc.front && lookAt(sc.pose, AWAY_LOOK_PX)) || AHEAD
            : sc.look,
        );
        setPokeable(false);
        return;
      }
      if (away.kind === "held") {
        const a = away;
        if (dt > 0) {
          a.vx += ((a.x - a.px) / dt - a.vx) * 0.35;
          a.vy += ((a.y - a.py) / dt - a.vy) * 0.35;
        }
        a.px = a.x;
        a.py = a.y;
        // Swinging under your hand like a pendulum
        const to = clamp(a.vx / 22, -60, 60);
        a.w += ((to - a.th) * 90 - a.w * 9) * dt;
        a.th += a.w * dt;
        const gx = X(a.x);
        const gy = Y(a.y);
        setFront(true, false);
        applyFront(held(now / 130));
        place.setAttribute(
          "transform",
          `rotate(${f(a.th + HELD_LEAN)} ${f(gx)} ${f(gy)}) ${placeAt(gx - HELD_GRIP[0] + 15.6, 1)} translate(0 ${f(gy - HELD_GRIP[1])})`,
        );
        lastActive = now;
        return;
      }
      if (away.kind === "falling") {
        const a = away;
        const y0 = a.y;
        a.vy = Math.min(MAX_FALL, a.vy + GRAVITY * dt);
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (!a.leap) a.vx *= 1 - 0.8 * dt;
        a.th += (0 - a.th) * Math.min(1, dt * 7);
        setPokeable(false);
        // Caught by the highest thing I cross, going down
        if (a.vy > 0) {
          const caught = surfaces()
            .filter(
              (c) =>
                (a.only ? c.el === a.only : c.el !== a.skip) &&
                y0 <= c.top + 0.5 &&
                a.y >= c.top &&
                a.x >= c.left &&
                a.x <= c.right,
            )
            .sort((p, q) => p.top - q.top)[0];
          if (caught) {
            const r = caught.el.getBoundingClientRect();
            away = {
              kind: "perched",
              el: caught.el,
              dx: a.x - r.left,
              home: caught.home,
              card: caught.card,
              leap: a.leap,
              // Facing into the page
              dir: a.leap ? a.dir : a.x < window.innerWidth / 2 ? 1 : -1,
              since: now,
              gone: null,
              mode: "stand",
              next: now + 900 + between(STAND_EVERY),
              glance: null,
              behind: null,
              nap: null,
              woken: null,
            };
            return awayTick(now, 0);
          }
        }
        // Past the bottom of the screen, and gone
        if (a.y > window.innerHeight + 80) return respawn(now);
        const x = X(a.x);
        const y = Y(a.y);
        if (a.leap) {
          setFront(false, false);
          const u = clamp(a.vy / 900, 0, 1);
          apply(jointsFor(mix(HOP_AIR, STAND, u * 0.5)));
          place.setAttribute("transform", placeSide(x, y, a.dir));
          steer(DOWNISH);
        } else {
          setFront(true, false);
          applyFront(flailing(now / 70));
          place.setAttribute("transform", placeFront(x, y, a.th));
        }
        return;
      }
      // Perched: landed, up, and sat down (or home along the line)
      const a = away;
      const at = feetOn(a);
      if (!at) {
        const r = a.el.isConnected ? a.el.getBoundingClientRect() : null;
        leave();
        if (!r) return respawn(now);
        drop(r.left + a.dx, r.top, { skip: a.el });
        return;
      }
      // Scrolled out of sight for a bit: back home
      if (at.y < -40 || at.y > window.innerHeight + 40) {
        a.gone ??= now;
        if (now - a.gone > GONE_FROM_PERCH_MS) return respawn(now);
      } else a.gone = null;
      const x = X(at.x);
      const y = Y(at.y);
      const t = now - a.since;
      // Dropped: a squat, front-on, and up
      if (!a.leap && t < 300) {
        setFront(true, false);
        applyFront(
          mixFront(SQUAT, STOOD, t < 100 ? 0 : smooth((t - 100) / 200)),
        );
        place.setAttribute("transform", placeFront(x, y));
        setPokeable(false);
        return;
      }
      setFront(false, false);
      const t2 = t - (a.leap ? 0 : 300);
      if (a.leap && t2 < 320) {
        apply(jointsFor(mix(HOP_CROUCH, STAND, smooth(t2 / 320))));
        place.setAttribute("transform", placeSide(x, y, a.dir));
        steer(AHEAD);
        setPokeable(false);
        return;
      }
      const t3 = t2 - (a.leap ? 320 : 0);
      if (a.home) {
        // On my own line: along it to my spot, and sit
        const sc = sampleActs(backToSit(x), t3);
        if (!sc) return home(now);
        apply(jointsFor(sc.pose));
        place.setAttribute("transform", placeAt(sc.hip, sc.dir));
        steer(sc.look === "thing" ? AHEAD : sc.look);
        setPokeable(false);
        return;
      }
      // Somewhere else: I stand about, look around, wander, sit a while
      const { box, scale } = units();
      // On a card that's about to slide away under the fade: off it,
      // onto the next one
      if (a.card) {
        const way = escapeWay(a.el, at.x, now);
        if (way) {
          a.nap = null;
          a.woken = null;
          const trip = escapeTrip(a, at, now, way);
          if (trip) {
            away = trip;
            return awayTick(now, 0);
          }
          // Nowhere to go: off I jump
          leave();
          drop(at.x, at.y - 1, { skip: a.el });
          return;
        }
      }
      const seated = a.mode === "sit";
      // Dozing, and waking
      let napping: Napping | null = null;
      if (seated && a.nap) {
        napping = napAt(now - a.nap.start, a.nap.from);
        if (now >= a.nap.until) {
          a.woken = { start: now, from: shownPose, gently: true };
          a.nap = null;
        }
      }
      if (a.woken) {
        const wt = now - a.woken.start;
        if (wt > (a.woken.gently ? STIR_MS : WAKE_MS)) {
          a.woken = null;
          a.next = now + between(SIT_EVERY);
        } else napping = (a.woken.gently ? stirAt : wakeAt)(wt, a.woken.from);
      }
      const about = seated && !napping ? sitAbout(now) : null;
      // Standing, a slow breath
      const p = seated
        ? about?.pose ?? SEATED
        : pose({ hy: STAND.hy + 0.25 * Math.sin(now / 900) });
      let poke: Poked | null = null;
      if (poked) {
        const pt = now - poked.start;
        poke = POKES[poked.level](pt);
        if (poke && pt < 90)
          poke = { ...poke, pose: mix(poked.from, poke.pose, smooth(pt / 90)) };
        if (!poke) poked = null;
      }
      const shown = poke ? poke.pose : napping ? napping.pose : p;
      shownPose = shown;
      swingAmp +=
        ((napping ? napping.swing : seated && !poke && !about?.still ? 1 : 0) -
          swingAmp) *
        (poke ? 0.2 : napping ? 0.06 : 0.03);
      const swing =
        swingAmp * SWING_DEG * Math.sin((t3 / SWING_PERIOD) * 2 * Math.PI);
      // Standing, I turn round to you if you're behind me a moment
      if (!seated && pointer) {
        const px = box.left + x * scale;
        if (
          (pointer.x - px) * a.dir < -30 &&
          Math.abs(pointer.x - px) < AWAY_LOOK_PX
        ) {
          a.behind ??= now;
          if (now - a.behind > 600) {
            a.dir = a.dir > 0 ? -1 : 1;
            a.behind = null;
          }
        } else a.behind = null;
      }
      apply(jointsFor(shown, seated ? swing : 0));
      place.setAttribute("transform", placeSide(x, y, a.dir));
      if (napping?.zs) {
        zs.setAttribute(
          "transform",
          `translate(${f(x - HOME)} ${f(y - LINE_END)})`,
        );
        showZs(true, now);
      }
      setPokeable(true);
      if (a.glance && now > a.glance.until) a.glance = null;
      steer(
        poke
          ? poke.look
          : napping
            ? napping.look
            : lookAt(shown, AWAY_LOOK_PX) ??
              a.glance?.look ??
              (seated ? about?.look ?? AHEAD : AHEAD),
        poke ? 0.35 : 0.15,
      );
      // Asked for something from the command palette: exploring, I get on
      // with it; anything else happens at home, so I fade away and climb
      // back up there (quicker than the ladder)
      if (wanted && !poke && !poked && a.gone === null) {
        a.nap = null;
        a.woken = null;
        if (wanted === "explore") {
          wanted = null;
          a.next = now;
        } else {
          leavingAt ??= now;
          const u = (now - leavingAt) / LEAVE_MS;
          if (u >= 1) return respawn(now);
          place.style.opacity = String(1 - smooth(u));
          return;
        }
      }
      // Now and then, something to do
      if (
        !poke &&
        !poked &&
        !a.nap &&
        !a.woken &&
        now >= a.next &&
        a.gone === null
      ) {
        a.next = now + between(seated ? SIT_EVERY : STAND_EVERY);
        const trip = planAway(a, at, now);
        if (trip) {
          away = trip;
          return awayTick(now, 0);
        }
      }
    };

    let frame = 0;
    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastTick) / 1000);
      lastTick = now;
      // Where I was last frame, for grabbing
      grabbable = away
        ? away.kind !== "held" && leavingAt === null
        : // Once I've stood up on the line, after the first climb or after a
          // fall
          (introDone ||
            (climbStart.current !== null &&
              now - climbStart.current >= CLIMB_STOOD)) &&
          (fellAt === null || now - fellAt - GONE_MS >= CLIMB_STOOD) &&
          !(poked && poked.level === POKES.length - 1);
      followHit();
      if (away) {
        awayTick(now, dt);
        frame = requestAnimationFrame(tick);
        return;
      }
      const climbed =
        climbStart.current === null ? null : now - climbStart.current;

      // Reacting to a poke; the last one ends with me falling off
      let poke: Poked | null = null;
      if (poked) {
        const t = now - poked.start;
        poke = POKES[poked.level](t);
        // Ease in from wherever I was when you tapped
        if (poke && t < 90)
          poke = { ...poke, pose: mix(poked.from, poke.pose, smooth(t / 90)) };
        if (!poke) {
          if (poked.level === POKES.length - 1) fellAt = now;
          poked = null;
        }
      }
      // After falling: out of sight a moment, then climbing back up
      const back = fellAt === null ? null : now - fellAt - GONE_MS;

      // Peeking and climbing up, front-on
      if (
        climbed === null ||
        climbed < CLIMB_MS ||
        (back !== null && back < CLIMB_MS)
      ) {
        const up =
          back === null
            ? sampleClimb(climbed ?? 0)
            : back < 0
              ? OUT_OF_SIGHT
              : sampleClimb(back);
        // The line hides whatever of me is still below it, until both feet
        // are up on it (then my shoes' soles hang a touch below the line)
        setFront(true, Math.max(up.ank[0][1], up.ank[1][1]) > FEET_UP);
        if (back !== null) {
          place.setAttribute("transform", PLACE_HOME);
          place.style.opacity = "";
        }
        applyFront(up);
        setPokeable(false);
        frame = requestAnimationFrame(tick);
        return;
      }

      if (!geom) {
        geom = measure();
        steps = geom && hauling.current ? planHaul(geom.home) : [];
        haulEnd = haulLength(steps);
      }
      const t = climbed - CLIMB_MS;
      const beat = t < haulEnd ? sampleHaul(steps, t) : null;

      if (beat) {
        // Hauling the links out
        setFront(false);
        place.setAttribute("transform", placeAt(beat.hip, beat.dir));
        apply(jointsFor(beat.pose));
        if (beat.row !== null) {
          if (beat.row === geom?.home) settleRow();
          else moveRow(beat.row);
        }
        look.view = beat.view;
        look.tilt += (0 - look.tilt) * 0.2;
        look.ex += (0 - look.ex) * 0.2;
        look.ey += (0 - look.ey) * 0.2;
        showLook();
        frame = requestAnimationFrame(tick);
        return;
      }

      // Back at the end: sit down, then swing my legs
      introDone = true;
      settleRow();
      // How far into sitting down I am: after the haul, or after climbing
      // back up from a fall
      const resit = back === null ? null : back - CLIMB_MS;
      if (resit !== null && resit > SIT_END) {
        fellAt = null;
        // A moment to myself before any visitor
        if (nextVisit !== null) nextVisit = Math.max(nextVisit, now + 8000);
      }
      const since = fellAt !== null && resit !== null ? resit : t - haulEnd;
      const settled = since > SIT_END;

      // Now and then, once I'm settled, a visitor
      let scene: Scene | null = null;
      // Nodding off when nobody's around, and waking
      if (
        settled &&
        !visit &&
        !poked &&
        !nap &&
        !woken &&
        fellAt === null &&
        now - lastActive > NAP_AFTER_MS
      )
        nap = {
          start: now,
          from: shownPose,
          until: now + NOD_OFF_MS + between(SLEEP_FOR),
        };
      // Slept long enough: I wake up by myself, and you'll have to be away
      // a while again before I nod off
      if (nap && now >= nap.until) {
        woken = { start: now, from: shownPose, gently: true };
        nap = null;
        lastActive = now;
      }
      // Asked for a visitor while I'm asleep: that wakes me too
      if (nap && wanted) wake(now);
      if (woken && now - woken.start > (woken.gently ? STIR_MS : WAKE_MS))
        woken = null;
      const napping = nap
        ? napAt(now - nap.start, nap.from)
        : woken
          ? (woken.gently ? stirAt : wakeAt)(now - woken.start, woken.from)
          : null;

      if (settled && !visit && !poked && !napping) {
        if (wanted || (nextVisit !== null && now >= nextVisit)) {
          visit = startVisit(now);
          visitFrom = shownPose;
        } else if (nextVisit === null) nextVisit = now + FIRST_VISIT_MS;
      }
      if (visit) {
        scene = sampleActs(visit.acts, now - visit.start);
        if (scene) lastScene = scene;
        if (!scene) {
          // Off the end of the cards, down to the work section
          if (visit.leap && lastScene) {
            leapFrom(lastScene, now);
            holdCards(false);
            walkRef = null;
            visit = null;
            awayTick(now, 0);
            frame = requestAnimationFrame(tick);
            return;
          }
          if (visit.exploring) {
            holdCards(false);
            walkRef = null;
          }
          visit = null;
          const [lo, hi] = VISIT_EVERY_MS;
          nextVisit = now + lo + Math.random() * (hi - lo);
        }
      }

      // Sitting about, once I'm settled with nothing else going on
      const resting =
        settled && !scene && !poke && !napping ? sitAbout(now) : null;
      if (!resting) restIdle(now);
      // A visitor starts from however I was sitting
      const sinceVisit = visit ? now - visit.start : Infinity;
      const pose = poke
        ? poke.pose
        : napping
          ? napping.pose
          : scene
            ? sinceVisit < 500
              ? mix(visitFrom, scene.pose, smooth(sinceVisit / 500))
              : scene.pose
            : resting?.pose ?? sampleSit(since);
      shownPose = pose;
      // On the ladder I'm front-on; on the cards I ride along if they move
      setFront(!!scene?.front, false);
      if (scene?.front) applyFront(scene.front);
      const hip = scene ? scene.hip + (scene.onCards ? drift() : 0) : HOME;
      const below = scene?.y ? ` translate(0 ${f(scene.y)})` : "";
      place.setAttribute(
        "transform",
        scene
          ? (scene.front ? placeAt(hip, 1) : placeAt(hip, scene.dir)) + below
          : poke?.drop
            ? `${PLACE_HOME} translate(0 ${f(poke.drop)})`
            : PLACE_HOME,
      );
      // Fading as I drop away
      place.style.opacity = poke?.drop
        ? `${f(clamp(1 - (poke.drop - 12) / 40, 0, 1))}`
        : "";
      setPokeable(settled && !visit && fellAt === null && poked?.level !== 2);
      // Legs swing while I'm sitting with nothing to watch, and settle while
      // I'm watching something (or quickly, when I'm poked)
      const watching = scene !== null || poke !== null;
      const swingTo = napping
        ? napping.swing
        : settled && !watching && !resting?.still
          ? 1
          : 0;
      swingAmp += (swingTo - swingAmp) * (poke ? 0.2 : napping ? 0.06 : 0.03);
      const swing =
        !scene || scene.seated
          ? swingAmp *
            SWING_DEG *
            Math.sin(((since - SIT_END) / SWING_PERIOD) * 2 * Math.PI)
          : 0;
      apply(jointsFor(pose, swing));

      const plane = scene?.plane ?? null;
      showThing(planeBack, plane?.behind ? plane : null);
      showThing(planeFront, plane && !plane.behind ? plane : null);
      showThing(starEl, scene?.star ?? null);
      showThing(flybyEl, scene?.flyby ?? null);
      showCar(scene?.car ?? null);
      showCritter(scene?.critter ?? null, now);
      showLadder(scene?.ladder ?? null);
      prod(scene?.prod ?? null);
      showZs(!!napping?.zs, now);
      moveLink(xLink(), scene?.spin ? `rotate(${f(scene.spin)}deg)` : null);
      moveLink(
        liLink(),
        scene?.knock ? `translateY(${f(scene.knock)}px)` : null,
      );
      if (scene?.flyby) {
        // The propeller spinning
        const long = Math.sin(now / 18) > 0;
        longBlade.setAttribute("display", long ? "inline" : "none");
        shortBlade.setAttribute("display", long ? "none" : "inline");
      }

      // Looking at whatever's flying past, or at the cursor once I'm
      // settled. The face swaps drawings at once, the tilt and eyes ease.
      const thing = scene?.star ?? scene?.flyby ?? plane;
      const target: Look = poke
        ? poke.look
        : napping
          ? napping.look
          : scene
            ? scene.look === "thing"
              ? thing
                ? aimAt(thing.x, thing.y, pose, hip, scene.dir)
                : AHEAD
              : scene.look
            : settled
              ? lookAt(pose) ?? resting?.look ?? AHEAD
              : AHEAD;
      const ease = scene?.star || poke ? 0.35 : 0.15;
      look.view = target.view;
      look.shut = target.shut;
      look.wide = target.wide;
      look.tilt +=
        (target.tilt - look.tilt) * (woken && !woken.gently ? 0.4 : ease);
      look.ex += (target.ex - look.ex) * 0.2;
      look.ey += (target.ey - look.ey) * 0.2;
      showLook();

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    // Safari draws the sliding cards on a layer of their own, and works out
    // what's over them from each thing's box. Mine is small and I'm drawn
    // well outside it, so I'd go behind the cards on my way past. So I get
    // a layer of my own, held open over the page (an empty box from the top
    // of the page down to the footer), so it's drawn above them.
    const holder = svg.parentElement;
    const reach = document.createElement("div");
    reach.setAttribute("aria-hidden", "true");
    reach.style.cssText = "position:absolute;pointer-events:none;";
    const sizeReach = () => {
      if (!holder) return;
      const b = holder.getBoundingClientRect();
      const end = document
        .querySelector(perchOf("footer"))
        ?.getBoundingClientRect();
      reach.style.left = `${-b.left}px`;
      reach.style.top = `${-(b.top + window.scrollY)}px`;
      reach.style.width = `${b.right}px`;
      reach.style.height = `${(end ? end.bottom : b.bottom) + window.scrollY}px`;
    };
    let reachObserver: ResizeObserver | null = null;
    if (holder) {
      holder.appendChild(reach);
      holder.style.willChange = "transform";
      sizeReach();
      reachObserver = new ResizeObserver(sizeReach);
      reachObserver.observe(document.body);
      window.addEventListener("resize", sizeReach);
    }

    return () => {
      reachObserver?.disconnect();
      window.removeEventListener("resize", sizeReach);
      reach.remove();
      if (holder) holder.style.willChange = "";
      cancelAnimationFrame(frame);
      if (visit?.exploring) holdCards(false);
      prod(null);
      window.removeEventListener(VISITOR_EVENT, onSummon);
      moved.forEach((el) => (el.style.transform = ""));
      hit.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      leave();
      document.documentElement.style.cursor = "";
      ACTIVITY.forEach((e) => window.removeEventListener(e, onActive));
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [reduceMotion, clipId, row]);

  return (
    <svg
      ref={svgRef}
      // The koi in zen mode come and look at me
      data-little-guy
      viewBox="0 -26 40 86"
      aria-hidden
      className={className}
      // Only I take pointer events in here, and a finger on me drags me,
      // not the page (SVG shapes don't get touch-action of their own)
      style={{ touchAction: "none" }}
      overflow="visible"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        {/* Everything above the line */}
        <clipPath id={clipId}>
          <rect x={-60} y={-80} width={160} height={120.6} />
        </clipPath>
        <linearGradient id={`${clipId}-tail`}>
          <stop offset="0" stopColor="currentColor" stopOpacity={0.9} />
          <stop offset="1" stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>
      <g data-thing="star" display="none">
        <ShootingStar tail={`${clipId}-tail`} />
      </g>
      <g data-thing="flyby" display="none">
        <Flyby />
      </g>
      <g data-root clipPath={`url(#${clipId})`}>
        {/* The ladder, behind me */}
        <g data-ladder display="none">
          <path data-rails strokeWidth={1.3} />
          <path data-rungs strokeWidth={0.9} />
        </g>
        <g data-thing="plane-back" display="none">
          <PaperPlane />
        </g>
        <g data-place transform={PLACE_HOME}>
          <FrontBody />
          <g data-body="side" display="none">
            <SideBody />
          </g>
        </g>
        <g data-thing="plane-front" display="none">
          <PaperPlane />
        </g>
      </g>
      <g data-car display="none">
        <g data-car-body>
          <ToyCar />
        </g>
      </g>
      <Zs />
      {/* Little things that fly to me, in front of me */}
      <g data-critter="butterfly" display="none">
        <Butterfly />
      </g>
      <g data-critter="bird" display="none">
        <Bird />
      </g>
      <g data-critter="dragonfly" display="none">
        <Dragonfly />
      </g>
      {/* Where you can poke me: a little bigger than me, for fingers */}
      <rect
        data-hit
        display="none"
        x={2}
        y={-4}
        width={42}
        height={60}
        fill="none"
        stroke="none"
        pointerEvents="all"
        style={{ cursor: "grab", touchAction: "none" }}
      />
    </svg>
  );
};
