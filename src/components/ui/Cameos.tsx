"use client";

// Little appearances of me around the site, away from the home page's
// ledge: reading at the end of a post, taking pictures on /photos, and
// programming on /projects. Quiet on purpose; easy to miss.
import { useReducedMotion } from "framer-motion";
import { type RefObject, useEffect, useRef, useState } from "react";
import {
  AHEAD,
  FIGURE_FILL,
  type Look,
  type Pose,
  SEATED_LEGS,
  SWING_DEG,
  SWING_PERIOD,
  SideBody,
  handAt,
  mix,
  sideRig,
  withHands,
} from "@/components/ui/SittingMe";

const INK = "text-text-light-body dark:text-text-dark-headerDark";
// Sitting on the right-hand end of a line, facing left, as on the ledge;
// or on the left-hand end, facing right
const FACING = { left: "translate(40 0) scale(-1 1)", right: undefined };

type Frame = { pose: Pose; look: Look; swing: number };

// Runs a figure: each frame, eases toward where `at` says I should be.
// Only while I'm on screen; just the first frame when motion is reduced.
const useFigure = (
  ref: RefObject<SVGSVGElement>,
  at: (now: number) => Frame,
  after?: (now: number, p: Pose) => void,
) => {
  const reduceMotion = useReducedMotion();
  const step = useRef(at);
  step.current = at;
  const then = useRef(after);
  then.current = after;

  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const rig = sideRig(svg);
    let pose = step.current(performance.now()).pose;
    const look = { ...AHEAD };
    let amp = 0;
    let raf = 0;
    let last = performance.now();
    const draw = (now: number, k: number) => {
      const want = step.current(now);
      pose = mix(pose, want.pose, k);
      amp += (want.swing - amp) * k;
      look.view = want.look.view;
      look.shut = want.look.shut;
      look.tilt += (want.look.tilt - look.tilt) * k;
      look.ex += (want.look.ex - look.ex) * k;
      look.ey += (want.look.ey - look.ey) * k;
      const swing =
        amp * SWING_DEG * Math.sin((now / SWING_PERIOD) * 2 * Math.PI);
      rig.pose(pose, swing);
      rig.look(look);
      then.current?.(now, pose);
    };
    draw(performance.now(), 1);
    if (reduceMotion) return;
    const tick = (now: number) => {
      draw(now, 1 - Math.exp(-(now - last) / 140));
      last = now;
      raf = requestAnimationFrame(tick);
    };
    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    seen.observe(svg);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref, reduceMotion]);
};

const Figure = ({
  svgRef,
  initial,
  facing = "left",
  children,
  className = "",
}: {
  svgRef: RefObject<SVGSVGElement>;
  // How I'm sitting in the first paint, before any script runs
  initial: Pose;
  facing?: keyof typeof FACING;
  children?: React.ReactNode;
  className?: string;
}) => (
  <svg
    ref={svgRef}
    viewBox="0 -26 40 86"
    aria-hidden
    overflow="visible"
    fill="none"
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`pointer-events-none absolute w-8 ${INK} ${className}`}
  >
    <g transform={FACING[facing]}>
      <SideBody initial={initial}>{children}</SideBody>
    </g>
  </svg>
);

// ---------------------------------------------------------------------------
// The end of a post: I sit on the closing rule reading a book. When you get
// to the end too, I look up at you, then shut the book in my lap.

const READING = withHands(
  { ...SEATED_LEGS, lean: 6 },
  [22.8, 27.6],
  [22, 28.4],
);
const READ_DONE = withHands(
  { ...SEATED_LEGS, lean: 1 },
  [22.5, 35.2],
  [21.4, 35.4],
);
const NOSE_IN_BOOK: Look = { view: "ahead", tilt: 22, ex: 0.3, ey: 0.5 };
const GLANCE_UP: Look = { view: "three", tilt: 4, ex: 0, ey: 0 };
const AT_YOU: Look = { view: "front", tilt: 0, ex: 0, ey: 0 };

export const PostEnd = () => {
  const svg = useRef<SVGSVGElement>(null);
  const line = useRef<HTMLDivElement>(null);
  // When you reached the end
  const reached = useRef<number | null>(null);
  const [shut, setShut] = useState(false);
  const wasShut = useRef(false);

  useEffect(() => {
    const el = line.current;
    if (!el) return;
    let timer = 0;
    const seen = new IntersectionObserver(
      ([e]) => {
        window.clearTimeout(timer);
        if (e.isIntersecting && reached.current === null)
          timer = window.setTimeout(() => {
            reached.current = performance.now();
          }, 700);
      },
      { threshold: 1 },
    );
    seen.observe(el);
    return () => {
      seen.disconnect();
      window.clearTimeout(timer);
    };
  }, []);

  useFigure(
    svg,
    (now) => {
      const t = reached.current === null ? -1 : now - reached.current;
      if (t < 0)
        return {
          pose: READING,
          look: {
            ...NOSE_IN_BOOK,
            // Reading along a line, then the next
            ex: 0.3 + 0.15 * Math.sin(now / 900),
            tilt: 22 + 1.5 * Math.sin(now / 2600),
          },
          swing: 0.35,
        };
      if (t < 1500) return { pose: READING, look: GLANCE_UP, swing: 0 };
      if (t < 5500) return { pose: READ_DONE, look: AT_YOU, swing: 0 };
      return { pose: READ_DONE, look: AHEAD, swing: 1 };
    },
    (now) => {
      const t = reached.current === null ? -1 : now - reached.current;
      const done = t > 1800;
      if (done !== wasShut.current) setShut((wasShut.current = done));
    },
  );

  return (
    <div
      ref={line}
      className="relative mt-6 h-14 border-b border-line-light dark:border-neutral-800"
    >
      <Figure
        svgRef={svg}
        initial={READING}
        className="bottom-[-16.5px] right-0"
      >
        {shut ? (
          <rect
            x={18.6}
            y={34.2}
            width={6.8}
            height={1.8}
            rx={0.4}
            transform="rotate(-6 22 35)"
            className={FIGURE_FILL}
            strokeWidth={0.9}
          />
        ) : (
          <>
            <path
              d="M20.9 29.9 L23.2 19.4 L25.6 19.9 L23.3 30.4 Z"
              className={FIGURE_FILL}
              strokeWidth={0.9}
            />
            <path d="M22.1 30.1 L24.4 19.6" strokeWidth={0.45} />
          </>
        )}
      </Figure>
    </div>
  );
};

// ---------------------------------------------------------------------------
// /photos: I sit on top of the pictures with a camera. Every so often I
// raise it, take a shot (a little flash), and look down to check it. Tap
// me and I take one right away.

const CAMERA_IDLE = withHands(
  { ...SEATED_LEGS, lean: 2 },
  [22.6, 33.2],
  [21.6, 33.6],
);
const CAMERA_UP = withHands(
  { ...SEATED_LEGS, lean: -2 },
  [21.2, 12.8],
  [22.4, 13.4],
);
const CAMERA_CHECK = withHands(
  { ...SEATED_LEGS, lean: 4 },
  [22.2, 27],
  [21.4, 27.6],
);
const LINING_UP: Look = { view: "ahead", tilt: -2, ex: 0.3, ey: 0 };
const CHECKING: Look = { view: "ahead", tilt: 16, ex: 0.2, ey: 0.5 };
// From raising the camera: lined up, the shot, a look at it, put away
const SHOT = { up: 700, snap: 1500, flash: 160, check: 1900, away: 3800 };
const SHOT_MS = 4600;
const SHOOT_EVERY: [number, number] = [9000, 16000];

// The camera stays in my hand, turning: level at my eye, tipped toward me
// to check, flat in my lap otherwise
const cameraIn = (p: Pose) => {
  const [hx, hy] = handAt(p);
  const up = (hy - 33) / (12.8 - 33);
  const check = Math.max(0, 1 - Math.abs(hy - 27) / 5);
  const tip = 40 * check * (1 - up);
  return `translate(${(hx + 0.8 * up).toFixed(2)} ${(hy - 2.2).toFixed(2)}) rotate(${tip.toFixed(1)})`;
};

export const PhotoTaker = () => {
  const svg = useRef<SVGSVGElement>(null);
  const camera = useRef<SVGGElement>(null);
  const flash = useRef<SVGGElement>(null);
  const shot = useRef<number | null>(null);
  const next = useRef(0);

  useEffect(() => {
    next.current = performance.now() + 3000;
  }, []);

  useFigure(
    svg,
    (now) => {
      if (shot.current === null && next.current && now > next.current)
        shot.current = now;
      const t = shot.current === null ? -1 : now - shot.current;
      if (t > SHOT_MS) {
        shot.current = null;
        next.current =
          now +
          SHOOT_EVERY[0] +
          Math.random() * (SHOOT_EVERY[1] - SHOOT_EVERY[0]);
      }
      if (t < 0 || t > SHOT.away)
        return { pose: CAMERA_IDLE, look: AHEAD, swing: 1 };
      if (t < SHOT.check)
        return {
          pose: CAMERA_UP,
          look: {
            ...LINING_UP,
            shut: t > SHOT.snap && t < SHOT.snap + SHOT.flash + 60,
          },
          swing: 0,
        };
      return { pose: CAMERA_CHECK, look: CHECKING, swing: 0 };
    },
    (now, p) => {
      camera.current?.setAttribute("transform", cameraIn(p));
      const t = shot.current === null ? -1 : now - shot.current;
      flash.current?.setAttribute(
        "display",
        t > SHOT.snap && t < SHOT.snap + SHOT.flash ? "inline" : "none",
      );
    },
  );

  const takeOne = () => {
    if (shot.current === null) shot.current = performance.now() - SHOT.up;
  };

  return (
    <>
      <Figure
        svgRef={svg}
        initial={CAMERA_IDLE}
        className="right-5 top-[-52.8px] z-10"
      >
        <g ref={camera} transform={cameraIn(CAMERA_IDLE)}>
          <rect
            x={-2.3}
            y={-1.9}
            width={4.6}
            height={3.8}
            rx={0.7}
            className={FIGURE_FILL}
            strokeWidth={0.9}
          />
          <circle
            cx={2.9}
            cy={0}
            r={1.1}
            className={FIGURE_FILL}
            strokeWidth={0.8}
          />
          <g ref={flash} display="none" strokeWidth={0.7}>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
              const r = (a * Math.PI) / 180;
              const [cx, c, s] = [4.6, Math.cos(r), Math.sin(r)];
              return (
                <path
                  key={a}
                  d={`M${(cx + 1.8 * c).toFixed(2)} ${(1.8 * s).toFixed(2)} L${(cx + 3.6 * c).toFixed(2)} ${(3.6 * s).toFixed(2)}`}
                />
              );
            })}
          </g>
        </g>
      </Figure>
      {/* Somewhere to tap me */}
      <button
        type="button"
        aria-label="Take a photo"
        tabIndex={-1}
        onClick={takeOne}
        className="absolute right-5 top-[-44px] z-10 h-11 w-7 cursor-pointer"
      />
    </>
  );
};

// ---------------------------------------------------------------------------
// /projects: on the left end of the first project, facing the other way,
// programming on a laptop. Now and then I lean back and stare up to think,
// then get back to it, and sometimes it works: a little ding.

const TYPING = [
  withHands({ ...SEATED_LEGS, lean: 5 }, [22.6, 33.4], [24.2, 33.2]),
  withHands({ ...SEATED_LEGS, lean: 5 }, [23.4, 33.1], [23.2, 33.5]),
];
const PONDERING = withHands(
  { ...SEATED_LEGS, lean: -3 },
  [21.8, 34.2],
  [22.8, 34.4],
);
const AT_THE_SCREEN: Look = { view: "ahead", tilt: 16, ex: 0.3, ey: 0.4 };
const UP_IN_THOUGHT: Look = { view: "ahead", tilt: -10, ex: 0.3, ey: -0.4 };
const KEY_MS = 170;
const THINK_EVERY: [number, number] = [10000, 18000];
const THINK_MS = 2600;
const DING_MS = 700;

export const Programmer = () => {
  const svg = useRef<SVGSVGElement>(null);
  const ding = useRef<SVGGElement>(null);
  // When I next stop to think, and when I last did
  const think = useRef({ next: 0, at: -Infinity });

  useEffect(() => {
    think.current.next = performance.now() + 6000;
  }, []);

  useFigure(
    svg,
    (now) => {
      const t = think.current;
      if (t.next && now > t.next) {
        t.at = now;
        t.next =
          now +
          THINK_MS +
          THINK_EVERY[0] +
          Math.random() * (THINK_EVERY[1] - THINK_EVERY[0]);
      }
      if (now - t.at < THINK_MS)
        return { pose: PONDERING, look: UP_IN_THOUGHT, swing: 0.4 };
      // Typing: hands patter, with the odd pause between words
      const key = Math.floor(now / KEY_MS);
      const pause = key % 11 > 8;
      return {
        pose: TYPING[pause ? 0 : key % 2],
        look: AT_THE_SCREEN,
        swing: 0,
      };
    },
    (now) => {
      // Sorted it: a ding, just after getting back to it
      const since = now - think.current.at - THINK_MS - 1400;
      ding.current?.setAttribute(
        "display",
        since > 0 && since < DING_MS ? "inline" : "none",
      );
    },
  );

  return (
    <Figure
      svgRef={svg}
      initial={TYPING[0]}
      facing="right"
      className="left-6 top-[-52.8px] z-10"
    >
      {/* The laptop on my lap: keyboard, and the screen on its hinge */}
      <path
        d="M18.6 33.8 L27.6 33.8 L27.6 35 L18.6 35 Z"
        className={FIGURE_FILL}
        strokeWidth={0.8}
      />
      <path
        d="M27.2 34 L29.4 25.2 L30.6 25.5 L28.4 34.3 Z"
        className={FIGURE_FILL}
        strokeWidth={0.8}
      />
      <g ref={ding} display="none" strokeWidth={0.7}>
        <path d="M31.4 23.2 l1.6 -1.4 M32.2 25.6 l2 -.1 M31 21 l.5 -1.8" />
      </g>
    </Figure>
  );
};
