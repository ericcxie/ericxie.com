"use client";

import { useReducedMotion } from "framer-motion";
import {
  type RefObject,
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
} from "react";

import {
  CARDS_EVENT,
  VISITOR_EVENT,
  type Visitor,
  takeVisitorRequest,
} from "@/lib/visitors";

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

const fill = "fill-background-light dark:fill-background-dark";
const OUTLINE = 2.3;
const ARM_OUTLINE = 2;
const DETAIL = 0.8;

// The skeleton, in seated coordinates
const HIP = { x: 15.6, y: 37.4 };
const SHOULDER = { x: 15.4, y: 21.8 };
const THIGH_LEN = 12;
const SHIN_LEN = 10.5;
const UPPER_ARM_LEN = 8.6;
// The far leg and arm sit a little behind the near ones
const FAR_HIP_DX = -1.4;
const FAR_SHOULDER_DX = -1.2;
// Where the head turns and tilts
const NECK_PIVOT = { x: 15.3, y: 16.8 };

// Limbs, drawn hanging straight down from their joint at (0, 0), +x in front
const THIGH =
  "M-2.6 -1.5 C-2.6 3 -2.45 7.5 -2.25 11.6 Q-1.9 14.4 0 14.4 Q1.9 14.4 2.25 11.6 C2.45 7.5 2.6 3 2.6 -1.5 Z";
const SHIN =
  "M-2.2 -0.6 Q0 -2.2 2.2 -0.6 C2.1 3 1.95 7 1.8 9.8 L-1.8 9.8 C-1.95 7 -2.1 3 -2.2 -0.6 Z";
const SHOE =
  "M-2.1 8.6 C-2.6 10.6 -2.1 12 -0.6 12 L4.6 12 C5.9 11.9 6.1 10.8 5.1 10.2 C4 9.6 2.9 9.3 2 8.3 Z";
const CUFF = "M-1.9 7.4 C-0.6 7.7 0.6 7.7 1.9 7.3";
const UPPER_ARM =
  "M-1.2 -0.8 C-1.28 3 -1.12 6 -1.04 8.8 Q0 10.3 1.04 8.8 C1.12 6 1.28 3 1.2 -0.8 Q0 -2 -1.2 -0.8 Z";
const SLEEVE = "M-1.16 4.9 C-0.4 5.1 0.4 5.1 1.16 4.8";
const FOREARM =
  "M-0.92 -0.4 Q0 -1.6 0.92 -0.4 C0.88 2.8 0.84 5.2 0.8 6.8 C1.28 7.3 1.36 8.4 0.96 8.8 C0.96 9.6 0.56 10.1 0 10.1 C-0.72 10 -1.04 9.2 -0.96 8.2 C-0.92 5.4 -0.92 2.8 -0.92 -0.4 Z";

// The upper body, at seated height
const NECK =
  "M14.15 16.2 C14.15 17.6 13.99 19.1 13.91 20.6 L16.39 20.6 C16.23 19.1 16.15 17.6 16.23 16 Z";
const SHIRT =
  "M13.07 20.3 C14.32 19.2 16.47 19.1 17.51 20.5 C18.17 23.4 18.39 27.9 18.54 31.9 C18.69 34.8 18.69 37.8 18.54 40 L11.96 40 C11.73 36 11.66 31.2 11.88 27.2 C12.03 24.1 12.33 21.6 13.07 20.3 Z";
const WAIST = "M11.96 36.2 C14.03 36.7 16.25 36.6 18.62 36.1";

// The head from each angle, before it's lowered onto the neck
type View = "ahead" | "three" | "front" | "back" | "behind";
const VIEWS: View[] = ["ahead", "three", "front", "back", "behind"];
const HEAD_AHEAD =
  "M15.2 5.4 C18 5.3 19.4 7.2 19.4 9.3 C19.5 10.1 20.4 10.7 20.3 11.3 C20.2 11.8 19.5 11.9 19.4 12.4 C19.3 14 18.4 15.4 16.4 15.6 C13.8 15.9 11.1 14.4 10.8 11 C10.5 7.6 12.4 5.5 15.2 5.4 Z";
const HAIR_AHEAD =
  "M10.6 11.6 C9.6 9.4 10.1 6.7 11.9 5.4 C12.6 4.1 14.6 3.5 15.8 4.1 C17 3.5 18.9 4.3 19.3 5.6 C20.1 6.2 20.1 7.6 19.2 8 C18.4 8.6 17.5 7.8 16.8 8.2 C16 8.6 15.8 9.6 15 9.8 C14.6 10.4 14.6 11.4 14 11.8 C13.2 12.4 12.6 11.4 12.2 12.6 C11.8 13.2 11 12.6 10.6 11.6 Z";
const TUFT_AHEAD = "M15 6.8 Q15.4 4.4 17.8 4.6";
const HEAD_THREE =
  "M15.2 5.4 C18.2 5.3 19.8 7.4 19.8 10 C19.9 10.7 20.3 11.1 20.2 11.6 C20.1 12 19.7 12.1 19.6 12.5 C19.2 14.4 17.7 15.7 15.6 15.7 C13 15.8 10.9 14 10.8 10.8 C10.7 7.6 12.5 5.5 15.2 5.4 Z";
const HAIR_THREE =
  "M10.6 11.4 C9.8 8.8 10.6 5.8 13 4.9 C15 4.1 18.4 4.4 19.6 6.4 C20.2 7.4 20 8.4 19.5 8.6 C18.6 8 17.4 8.2 16.4 8.6 C15.4 8.2 14.4 8.6 13.8 9.4 C13.4 10 13.2 10.6 12.8 10.4 C12.2 10.8 11.8 11.8 11.4 12.4 C11 12.2 10.8 11.8 10.6 11.4 Z";
const EAR_THREE = "M13 10.5 C11.7 10.3 11.6 12.6 13 12.4";
const TUFT_THREE = "M15.8 6.2 Q16.4 4.3 18.6 4.8";
const HEAD_FRONT =
  "M15.3 5.4 C18 5.4 19.7 7.4 19.7 10.4 C19.7 13.6 17.8 15.7 15.3 15.7 C12.8 15.7 10.9 13.6 10.9 10.4 C10.9 7.4 12.6 5.4 15.3 5.4 Z";
// The back of my head, from behind: mostly hair, down to the nape
const HAIR_BEHIND =
  "M10.95 11.7 C10.7 7.6 12.6 5.4 15.3 5.4 C18 5.4 19.9 7.6 19.65 11.7 C18.5 13.1 16.9 12.9 15.3 13.4 C13.7 12.9 12.1 13.1 10.95 11.7 Z";
const HAIR_FRONT =
  "M10.6 10.8 C10.2 7.2 12.2 4.5 15.3 4.5 C18.4 4.5 20.4 7.2 20 10.8 C19.6 9.4 19.2 8.6 18.4 8.2 C17 8.8 15.4 8.6 14.4 7.6 C13.6 8.6 12.4 9 11.6 8.8 C11.1 9.4 10.8 10 10.6 10.8 Z";
const EAR_LEFT = "M11 10.4 C10 10.3 10 12.3 11 12.2";
const EAR_RIGHT = "M19.6 10.4 C20.6 10.3 20.6 12.3 19.6 12.2";

// A pose. Angles are degrees, clockwise, 0 = hanging straight down (so a
// negative angle swings forward, toward the way I'm facing). Ankles are
// where each foot is put; toes are the shoe's angle, 0 = flat on the ground.
type Pose = {
  hx: number; // hip offset from the seated hip
  hy: number;
  lean: number; // upper body, forward is positive
  sh: number; // near upper arm, absolute
  el: number; // near forearm, relative to the upper arm
  fsh: number; // far arm
  fel: number;
  ax: number; // near ankle
  ay: number;
  toe: number;
  fax: number; // far ankle
  fay: number;
  ftoe: number;
};

const STAND: Pose = {
  hx: 0,
  hy: -21.4,
  lean: 0,
  sh: 3,
  el: -10,
  fsh: 3,
  fel: -10,
  ax: 15.5,
  ay: 38.5,
  toe: 0,
  fax: 12.9,
  fay: 38.5,
  ftoe: 0,
};
const pose = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });

// Climbing up, facing you. The front-on body is drawn fresh each frame from
// where its joints are, in seated coordinates; `ty` lifts the torso and head.
type Pt = [number, number];
type Pair = [Pt, Pt];
type Front = {
  ty: number;
  tilt: number;
  head: View;
  hand: Pair;
  elb: Pair;
  knee: Pair;
  ank: Pair;
};
const FRONT_SHOULDERS: Pt = [11.9, 18.7];
const FRONT_HIPS: Pt = [13, 17.6];
const FRONT_SHOULDER_Y = 21.8;
const FRONT_HIP_Y = 37.4;
const SHIRT_FRONT =
  "M11.9 20.5 C13.6 19.6 17 19.6 18.7 20.5 C19.4 21.1 19.4 22.4 19.3 24 C19.2 29 19.3 34.5 19.4 40 L11.2 40 C11.3 34.5 11.4 29 11.3 24 C11.2 22.4 11.3 21 11.9 20.5 Z";
const WAIST_FRONT = "M11.2 36.2 C13.8 36.7 16.8 36.7 19.4 36.2";
const COLLAR = "M13.8 20.1 Q15.3 21.3 16.8 20.1";

// Hanging just below the line: hands holding on out of sight
const hang = (ty: number, o: Partial<Front> = {}): Front => ({
  ty,
  tilt: 0,
  head: "front",
  hand: [
    [8.8, ty + 20],
    [21.8, ty + 20],
  ],
  elb: [
    [7.4, ty + 28],
    [23.2, ty + 28],
  ],
  knee: [
    [12.8, ty + 48.4],
    [17.8, ty + 48.4],
  ],
  ank: [
    [12.7, ty + 59.4],
    [17.9, ty + 59.4],
  ],
  ...o,
});
const GRIP: Pair = [
  [7.6, 38.7],
  [23, 38.7],
];
// Stood up, feet apart so the legs don't merge
const STOOD: Front = {
  ty: -21.4,
  tilt: 0,
  head: "front",
  hand: [
    [10.2, 17.4],
    [20.4, 17.4],
  ],
  elb: [
    [10.7, 9],
    [19.9, 9],
  ],
  knee: [
    [12.2, 27],
    [18.7, 27],
  ],
  ank: [
    [12, 38.4],
    [18.9, 38.4],
  ],
};

// Peeking and climbing, as [ms, pose]
const CLIMB: [number, Front][] = [
  // The top of my head comes up over the line
  [0, hang(31.5)],
  // Peek over
  [450, hang(26)],
  // Duck a little, hands slap onto the edge
  [
    1250,
    hang(29, {
      hand: GRIP,
      elb: [
        [5.8, 42],
        [24.8, 42],
      ],
    }),
  ],
  // Pull up, elbows out
  [
    1600,
    hang(17, {
      hand: GRIP,
      elb: [
        [3.6, 35],
        [27, 35],
      ],
    }),
  ],
  // Push up on straight arms
  [
    1900,
    hang(5, {
      hand: [
        [8.6, 38.7],
        [22, 38.7],
      ],
      elb: [
        [9.6, 32.4],
        [21, 32.4],
      ],
    }),
  ],
  // A knee up onto the ledge
  [
    2240,
    {
      ty: -5,
      tilt: -4,
      head: "front",
      hand: [
        [11.4, 35],
        [21.4, 38.7],
      ],
      elb: [
        [9.4, 27],
        [21.6, 29],
      ],
      knee: [
        [12.2, 38.6],
        [17.8, 48],
      ],
      ank: [
        [12.4, 44],
        [18, 58],
      ],
    },
  ],
  // The other foot up, hands on knees
  [
    2540,
    {
      ty: -10,
      tilt: 3,
      head: "front",
      hand: [
        [12.2, 33.6],
        [19.8, 30.4],
      ],
      elb: [
        [9, 23],
        [22.4, 21],
      ],
      knee: [
        [12.2, 38.6],
        [20.2, 29.6],
      ],
      ank: [
        [12.4, 44],
        [19.2, 38.5],
      ],
    },
  ],
  // Stand up
  [2880, STOOD],
  // Up on the ledge, a look to the left along the line, then to the right
  [3200, { ...STOOD, head: "three", tilt: -3 }],
  [3800, { ...STOOD, head: "three", tilt: -3 }],
  [4100, { ...STOOD, head: "back", tilt: 3 }],
  [4700, { ...STOOD, head: "back", tilt: 3 }],
];
const CLIMB_END = CLIMB[CLIMB.length - 1][0];
// Then straight on to turning side-on, toward the end of the line
export const CLIMB_MS = CLIMB_END + 60;
// Stood up on the line, before the look along it: you can grab me from here
const CLIMB_STOOD = CLIMB.find(([, fr]) => fr === STOOD)![0];

// Sitting down, as [ms, pose]
const SIT: [number, Pose][] = [
  [0, STAND],
  // A glance down at the ledge
  [200, pose({ hy: -21.2, lean: 6, sh: 5, el: -12 })],
  // Knees bend, the arms drift back
  [
    440,
    pose({
      hy: -19.6,
      lean: 10,
      sh: 12,
      el: -8,
      fsh: 8,
      fel: -10,
      ax: 15.8,
      fax: 13.2,
    }),
  ],
  // Sinking into a squat
  [
    680,
    pose({
      hy: -15,
      lean: 17,
      sh: 18,
      el: -4,
      fsh: 14,
      fel: -6,
      ax: 16,
      fax: 13.4,
    }),
  ],
  // Deep crouch, a hand reaching back
  [
    920,
    pose({
      hy: -9.5,
      lean: 22,
      sh: 24,
      el: -2,
      fsh: 20,
      fel: -4,
      ax: 17,
      fax: 14.4,
    }),
  ],
  // The hand lands behind me
  [
    1120,
    pose({
      hy: -6,
      lean: 20,
      sh: 28,
      el: 0,
      fsh: 24,
      fel: -2,
      ax: 19,
      fax: 16.4,
    }),
  ],
  // Weight onto the hand
  [
    1320,
    pose({
      hy: -2.6,
      lean: 12,
      sh: 24,
      el: 0,
      fsh: 22,
      fel: 0,
      ax: 21.5,
      fax: 18.9,
    }),
  ],
  // Bottom on the ledge, knees up
  [
    1560,
    pose({
      hy: 0,
      lean: -2,
      sh: 22,
      el: 0,
      fsh: 20,
      fel: 0,
      ax: 24,
      fax: 21.4,
    }),
  ],
  // Feet slide over the edge
  [
    1800,
    pose({
      hy: 0,
      lean: -6,
      sh: 21,
      el: 0,
      fsh: 19,
      fel: 0,
      ax: 26.2,
      ay: 41.5,
      toe: 8,
      fax: 23.6,
      fay: 41.5,
      ftoe: 8,
    }),
  ],
  // Legs drop, leaning back on the hand
  [
    2040,
    pose({
      hy: 0,
      lean: -7,
      sh: 19,
      el: 0,
      fsh: 18,
      fel: 0,
      ax: 27.5,
      ay: 47.9,
      toe: 14,
      fax: 24.9,
      fay: 47.9,
      ftoe: 14,
    }),
  ],
  // Sit up, the hand comes off the ledge
  [
    2320,
    pose({
      hy: 0,
      lean: -2,
      sh: 4,
      el: -24,
      fsh: 6,
      fel: -20,
      ax: 27.5,
      ay: 47.9,
      toe: 12,
      fax: 24.9,
      fay: 47.9,
      ftoe: 12,
    }),
  ],
  // Hands on my lap
  [
    2600,
    pose({
      hy: 0,
      lean: 1,
      sh: -12,
      el: -43,
      fsh: -10,
      fel: -40,
      ax: 27.5,
      ay: 47.9,
      toe: 10,
      fax: 24.9,
      fay: 47.9,
      ftoe: 12,
    }),
  ],
];
const SEATED = SIT[SIT.length - 1][1];
const SIT_END = SIT[SIT.length - 1][0];

const SWING_PERIOD = 1800;
const SWING_DEG = 14;

// Looking at the cursor: how close it has to be, and how far the head tilts
const LOOK_PX = 180;
const MAX_TILT = 22;

const KEYS = Object.keys(STAND) as (keyof Pose)[];
const deg = (r: number) => (r * 180) / Math.PI;
const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

// A smooth curve through the keyframes, so motion doesn't stop at each one
const catmull = (p0: number, p1: number, p2: number, p3: number, u: number) =>
  0.5 *
  (2 * p1 +
    (p2 - p0) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
    (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);

const curve = (p0: Pose, p1: Pose, p2: Pose, p3: Pose, u: number) => {
  const out = {} as Pose;
  for (const k of KEYS) out[k] = catmull(p0[k], p1[k], p2[k], p3[k], u);
  return out;
};

const sampleSit = (ms: number): Pose => {
  if (ms <= 0) return STAND;
  if (ms >= SIT_END) return SEATED;
  const i = SIT.findIndex(([t], k) => ms >= t && ms < SIT[k + 1][0]);
  const [t1, p1] = SIT[i];
  const [t2, p2] = SIT[i + 1];
  const p0 = SIT[Math.max(0, i - 1)][1];
  const p3 = SIT[Math.min(SIT.length - 1, i + 2)][1];
  // Ease within the first and last stretch, so it starts and ends gently
  let u = (ms - t1) / (t2 - t1);
  if (i === 0) u = u * u;
  if (i === SIT.length - 2) u = 1 - (1 - u) * (1 - u);
  return curve(p0, p1, p2, p3, u);
};

// Front poses as plain numbers, so they can be curved through like the rest
const PARTS = ["hand", "elb", "knee", "ank"] as const;
const frontNums = (q: Front) => [
  q.ty,
  q.tilt,
  ...PARTS.flatMap((k) => [...q[k][0], ...q[k][1]]),
];
const fromNums = (n: number[], head: View): Front => {
  const pair = (i: number): Pair => [
    [n[i], n[i + 1]],
    [n[i + 2], n[i + 3]],
  ];
  return {
    ty: n[0],
    tilt: n[1],
    head,
    hand: pair(2),
    elb: pair(6),
    knee: pair(10),
    ank: pair(14),
  };
};

// Both ankles at least this high, and I'm up on the line
const FEET_UP = 39.5;
const sampleClimb = (ms: number): Front => {
  if (ms <= 0) return CLIMB[0][1];
  if (ms >= CLIMB_END) return CLIMB[CLIMB.length - 1][1];
  const i = CLIMB.findIndex(([t], k) => ms >= t && ms < CLIMB[k + 1][0]);
  const [t1, a] = CLIMB[i];
  const [t2, b] = CLIMB[i + 1];
  const [p0, p1, p2, p3] = [
    CLIMB[Math.max(0, i - 1)][1],
    a,
    b,
    CLIMB[Math.min(CLIMB.length - 1, i + 2)][1],
  ].map(frontNums);
  const u = (ms - t1) / (t2 - t1);
  const e = u * u * (3 - 2 * u);
  // The face swaps drawings early in each move
  return fromNums(
    p1.map((_, k) => catmull(p0[k], p1[k], p2[k], p3[k], e)),
    u < 0.35 ? a.head : b.head,
  );
};

// Thigh and shin angles that put the ankle at (ax, ay), knee bending forward
const solveLeg = (hx: number, hy: number, ax: number, ay: number) => {
  const dx = ax - hx;
  const dy = ay - hy;
  const d = clamp(
    Math.hypot(dx, dy),
    Math.abs(THIGH_LEN - SHIN_LEN) + 0.01,
    THIGH_LEN + SHIN_LEN - 0.001,
  );
  const cos =
    (THIGH_LEN * THIGH_LEN + d * d - SHIN_LEN * SHIN_LEN) / (2 * THIGH_LEN * d);
  const knee = Math.atan2(dy, dx) - Math.acos(clamp(cos, -1, 1));
  const kx = hx + THIGH_LEN * Math.cos(knee);
  const ky = hy + THIGH_LEN * Math.sin(knee);
  const thigh = deg(Math.atan2(-(kx - hx), ky - hy));
  const shin = deg(Math.atan2(-(ax - kx), ay - ky));
  return { thigh, shin };
};

// Hauling my links out. Once I'm up, I reach round behind the end of the
// line, take hold of the row of links and haul it out like a couch: facing
// it, leaning back, walking backwards, glancing over my shoulder now and then.
// I overshoot a little, push it back into place, brush my hands off once,
// then stroll back to the end and sit down.
//
// Everything here is in the viewBox's units, measured across the page from
// the left of my box, so 40 is the end of the line.
const LINE_END = 40;
const HOME = LINE_END - HIP.x;
const FOREARM_REACH = 8.8;
const rad = (d: number) => (d * Math.PI) / 180;
const smooth = (u: number) => u * u * (3 - 2 * u);
const mix = (a: Pose, b: Pose, u: number): Pose => {
  const out = {} as Pose;
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * u;
  return out;
};

const shoulderAt = (p: Pose, dx: number): Pt => {
  const a = rad(p.lean);
  const ox = SHOULDER.x + dx - HIP.x;
  const oy = SHOULDER.y - HIP.y;
  return [
    HIP.x + p.hx + ox * Math.cos(a) - oy * Math.sin(a),
    HIP.y + p.hy + ox * Math.sin(a) + oy * Math.cos(a),
  ];
};

// Arm angles that put a hand at (tx, ty), the elbow bending down
const armTo = (p: Pose, dx: number, [tx, ty]: Pt): [number, number] => {
  const [sx, sy] = shoulderAt(p, dx);
  const vx = tx - sx;
  const vy = ty - sy;
  const d = clamp(Math.hypot(vx, vy), 1, UPPER_ARM_LEN + FOREARM_REACH - 0.01);
  const a = UPPER_ARM_LEN;
  const b = FOREARM_REACH;
  const base = deg(Math.atan2(-vx, vy));
  const al = deg(
    Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)),
  );
  const be = deg(
    Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)),
  );
  return [base + al, -(180 - be)];
};

// Where a hand is (the near one, or the far one), in my own coordinates
const handAt = (p: Pose, far = false): Pt => {
  const [sx, sy] = shoulderAt(p, far ? FAR_SHOULDER_DX : 0);
  const r1 = rad(far ? p.fsh : p.sh);
  const r2 = rad(far ? p.fsh + p.fel : p.sh + p.el);
  const ex = sx - UPPER_ARM_LEN * Math.sin(r1);
  const ey = sy + UPPER_ARM_LEN * Math.cos(r1);
  return [ex - FOREARM_REACH * Math.sin(r2), ey + FOREARM_REACH * Math.cos(r2)];
};

const withHands = (o: Partial<Pose>, near: Pt, far?: Pt): Pose => {
  const p = pose(o);
  [p.sh, p.el] = armTo(p, 0, near);
  if (far) [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, far);
  return p;
};

// A walk cycle; `ph` counts strides, and running it backwards walks backwards
const walking = (ph: number, o: Partial<Pose> = {}) => {
  const s = Math.sin(2 * Math.PI * ph);
  const c = Math.cos(2 * Math.PI * ph);
  return pose({
    hy: -20.1 - 0.5 * Math.abs(c),
    ax: 15.5 + 7 * s,
    fax: 12.9 - 7 * s,
    ay: 38.5 - 2.4 * Math.max(0, c),
    fay: 38.5 - 2.4 * Math.max(0, -c),
    toe: -8 * s,
    ftoe: 8 * s,
    sh: 3 - 11 * s,
    el: -14,
    fsh: 3 + 11 * s,
    fel: -14,
    ...o,
  });
};

// Leaning back, both hands on the row, walking backwards
const hauling = (ph: number) => {
  const p = walking(-ph * 0.8, { lean: -10 });
  [p.sh, p.el] = armTo(p, 0, [26, 13.5]);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [25, 13.8]);
  return p;
};
// Leaning in, small steps forward
const pushing = (ph: number) => {
  const p = walking(ph * 0.5, { lean: 10 });
  [p.sh, p.el] = armTo(p, 0, [27.5, 13.5]);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [26.5, 13.8]);
  return p;
};
// Palms together in front of my chest; 1 is one hand brushed down the other
const brushing = (k: number) => {
  const d = (k * 2 - 1) * 4.2;
  return withHands(
    { lean: 5, hy: -21.2 },
    [24.6, 5.6 + d],
    [23.6, 5.6 - d * 0.8],
  );
};
const REACH_ROUND = withHands(
  { lean: 24, hy: -20.6, ax: 19, fax: 10.5, fay: 38.5 },
  [33, 11],
);

// One moment: my pose, where my hip is, which way I face, where the row's
// left edge is (null while it's still out of sight), and which way I look
type Beat = {
  pose: Pose;
  hip: number;
  dir: 1 | -1;
  row: number | null;
  view: View;
};
type Step = [number, (u: number) => Beat];

// The row's left edge, held in my hand while I face it
const rowIn = (p: Pose, hip: number) => hip + handAt(p)[0] - HIP.x + 1;

// Walking speeds, in units per second
const HAUL_SPEED = 56;
const STROLL_SPEED = 53;
const OVERSHOOT = 10;

// The whole haul, for a row whose left edge belongs at `home`
const planHaul = (home: number): Step[] => {
  const start = HOME - 6;
  const over = home - OVERSHOOT - rowIn(hauling(0), 0);
  const set = home - rowIn(pushing(0), 0);
  const haulMs = (Math.max(start - over, 20) / HAUL_SPEED) * 1000;
  const strollMs = (Math.max(HOME - set, 20) / STROLL_SPEED) * 1000;
  const strides = (haulMs / 1000) * 0.9;
  const at = (
    p: Pose,
    hip: number,
    dir: 1 | -1,
    row: number | null,
    view: View = "ahead",
  ): Beat => ({ pose: p, hip, dir, row, view });
  const held = (p: Pose, hip: number, view: View = "ahead") =>
    at(p, hip, 1, rowIn(p, hip), view);
  // Two glances back over my shoulder on the way
  const glance = (u: number): View =>
    (u > 0.28 && u < 0.4) || (u > 0.66 && u < 0.78) ? "back" : "ahead";
  return [
    // Already looking that way: turn to the end and reach behind it
    [
      380,
      (u) =>
        at(mix(STAND, REACH_ROUND, smooth(u)), HOME - 6 * smooth(u), 1, null),
    ],
    // Get both hands on it
    [
      300,
      (u) => {
        const p = mix(REACH_ROUND, hauling(0), smooth(u));
        return u < 0.5 ? at(p, start, 1, null) : held(p, start);
      },
    ],
    // Haul it out
    [
      haulMs,
      (u) => {
        const hip = start + (over - start) * smooth(u);
        return held(hauling(u * strides), hip, glance(u));
      },
    ],
    // A bit too far: stop and look back
    [450, (u) => held(hauling(strides), over, u > 0.2 ? "back" : "ahead")],
    [250, (u) => held(mix(hauling(strides), pushing(0), smooth(u)), over)],
    // Push it back into place
    [
      800,
      (u) => {
        const hip = over + (set - over) * smooth(u);
        return held(pushing(u * 1.5), hip);
      },
    ],
    // Let go, one brush of the hands
    [350, (u) => at(mix(pushing(1.5), STAND, smooth(u)), set, 1, home)],
    [200, (u) => at(mix(STAND, brushing(0.5), smooth(u)), set, 1, home)],
    [200, (u) => at(brushing(0.5 + 0.5 * smooth(u)), set, 1, home)],
    [250, (u) => at(mix(brushing(1), STAND, smooth(u)), set, 1, home)],
    [350, () => at(STAND, set, 1, home)],
    // Stroll back to the end
    [
      strollMs,
      (u) =>
        at(
          walking((strollMs / 1000) * 0.85 * u),
          set + (HOME - set) * smooth(u),
          1,
          home,
        ),
    ],
    [350, () => at(STAND, HOME, -1, home)],
  ];
};

const sampleHaul = (steps: Step[], ms: number): Beat | null => {
  let t = ms;
  for (const [dur, fn] of steps) {
    if (t < dur) return fn(clamp(t / dur, 0, 1));
    t -= dur;
  }
  return null;
};
const haulLength = (steps: Step[]) => steps.reduce((a, [d]) => a + d, 0);

// Where the head points, and the eyes inside it
type Look = {
  view: View;
  tilt: number;
  ex: number;
  ey: number;
  // Eyes shut (asleep, yawning, blinking) or wide (woken with a start)
  shut?: boolean;
  wide?: boolean;
};
const AHEAD: Look = { view: "ahead", tilt: 0, ex: 0, ey: 0 };

// Looking toward something `dx` in front of my eyes and `dy` below them
const aim = (dx: number, dy: number): Look => {
  const dist = Math.hypot(dx, dy);
  if (dist < 1) return AHEAD;
  const across = dx / dist;
  const view: View =
    across > 0.6
      ? "ahead"
      : across > 0.2
        ? "three"
        : across > -0.25
          ? "front"
          : "back";
  let tilt = clamp(
    deg(Math.atan2(dy, Math.max(Math.abs(dx), 4))),
    -MAX_TILT,
    MAX_TILT,
  );
  if (view === "front") tilt = clamp((dy / dist) * 8, -8, 8);
  if (view === "back") tilt = -tilt;
  return {
    view,
    tilt,
    ex: clamp((dx / dist) * 0.5, -0.5, 0.5),
    ey: clamp((dy / dist) * 0.5, -0.5, 0.5),
  };
};

// Between my own coordinates and the viewBox's, standing at `hip` facing `dir`
const toBox = (x: number, hip: number, dir: 1 | -1) =>
  dir < 0 ? hip + HIP.x - x : x + hip - HIP.x;
const fromBox = (x: number, hip: number, dir: 1 | -1) =>
  dir < 0 ? hip + HIP.x - x : x - hip + HIP.x;
const aimAt = (x: number, y: number, p: Pose, hip: number, dir: 1 | -1) =>
  aim(fromBox(x, hip, dir) - (HIP.x + p.hx), y - (NECK_PIVOT.y - 4 + p.hy));

// Visitors. Once I'm sitting, now and then a paper plane drifts in from
// behind me. It noses up a touch, glides down, lands just past my
// links, and I go and fetch it: crouch, pick it up, turn round and throw it
// back overhand, with my right hand (the far one, behind my head). Then I
// stroll back and sit down again. At night, by the visitor's clock, it's
// sometimes a shooting star instead, and I just follow it with my head.

// A thing in the air, in the viewBox's units
type Thing = {
  x: number;
  y: number;
  rot: number;
  flip: boolean; // nose to the right
  behind: boolean; // behind me, in my far hand
  alpha: number;
};
type Scene = {
  pose: Pose;
  hip: number;
  dir: 1 | -1;
  seated: boolean;
  // Where I look: fixed, or following the plane or the star
  look: Look | "thing";
  plane: Thing | null;
  star: Thing | null;
  // The propeller plane, by day
  flyby?: Thing | null;
  // When I'm bored: how far the X is turned (degrees), and how far
  // LinkedIn hops when I knock on it (px, up is negative)
  spin?: number;
  knock?: number;
  // A butterfly, a bird or a dragonfly
  critter?: Critter | null;
  // Off exploring: how far below the line I am, front-on on the ladder,
  // the ladder itself, whether I'm on the cards (so I ride along if they
  // move), and the drawing I'm poking and where
  y?: number;
  front?: Front | null;
  ladder?: Ladder | null;
  onCards?: boolean;
  prod?: Prod | null;
  // The toy car
  car?: Car | null;
};
type Act = [number, (u: number) => Scene];
// The toy car: the middle of it and its wheels' bottom, in the viewBox's
// units, how far its wheels have turned (degrees), how faded in it is, and
// which way it faces (1 nose to the left, -1 to the right, in between while
// it's being turned round)
type Car = {
  x: number;
  y: number;
  roll: number;
  alpha: number;
  face: number;
};

const CROUCH = withHands(
  { hy: -12, lean: 30, ax: 19, fax: 12.5 },
  [30.5, 37.2],
  [29, 37.6],
);
const HOLD = withHands({ lean: 2 }, [23, 9]);
// Holding it in my far hand: up behind my head, a small pull back, then
// pushed forward and let go
const inFarHand = (o: Partial<Pose>, hand: Pt) => {
  const p = pose(o);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, hand);
  return p;
};
const HOLD_HAND: Pt = [23, 9];
const RAISE_HAND: Pt = [19, -14];
const BACK_HAND: Pt = [11, -14];
const OUT_HAND: Pt = [33, -12];
const HOLD_FAR = inFarHand({ lean: 2 }, HOLD_HAND);
const RAISED = inFarHand({}, RAISE_HAND);
const WINDUP = inFarHand({ lean: -8, hy: -21, sh: -14, el: -20 }, BACK_HAND);
const RELEASE = inFarHand(
  { lean: 12, hy: -21, ax: 18, fax: 10.5, sh: 12, el: -30 },
  OUT_HAND,
);
// The far hand moving in a straight line, so the throw goes over the top
const farHandTo = (a: Pose, b: Pose, from: Pt, to: Pt, u: number) => {
  const p = mix(a, b, u);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [
    from[0] + (to[0] - from[0]) * u,
    from[1] + (to[1] - from[1]) * u,
  ]);
  return p;
};

// The plane resting on the line, its keel on it
const PLANE_REST_Y = LINE_END - 3.4;
const PLANE_START: Pt = [LINE_END + 46, -12];
const GLIDE_SPEED = 115;
const FETCH_SPEED = 75;
const RETURN_SPEED = 58;
// Where it lands, past the links, and where I stand to pick it up
const LAND_PAST = 46;
const PICK_REACH = 30.5 - HIP.x;

// The glide, as it covers `s` of the way, like a paper plane someone threw
// over: level at first, nosing up a touch as it slows, then a long shallow
// glide that flattens out as it touches down
const glideAt = (s: number, land: number): Pt => {
  const x = PLANE_START[0] + (land - PLANE_START[0]) * s;
  const v = clamp((s - 0.15) / 0.85, 0, 1);
  const glide = v * v * (2.4 - 1.4 * v);
  const rise = -4 * Math.sin(Math.PI * Math.min(1, s / 0.5)) ** 2;
  return [x, PLANE_START[1] + (PLANE_REST_Y - PLANE_START[1]) * glide + rise];
};
// Nose along the way it's going (it flies nose-left)
const noseAt = (s: number, land: number) => {
  const [x1, y1] = glideAt(Math.max(0, s - 0.01), land);
  const [x2, y2] = glideAt(Math.min(1, s + 0.01), land);
  return clamp(deg(Math.atan2(-(y2 - y1), -(x2 - x1))), -12, 12);
};
// Thrown back, `u` of the way: a gentle climb that levels off as it slows
const throwBackAt = (u: number, from: Pt): Pt => {
  const k = 1 - (1 - u) ** 1.7;
  return [from[0] + 480 * k, from[1] - 24 * k + 20 * k * k];
};

const plane = (x: number, y: number, rot = 0, more: Partial<Thing> = {}) => ({
  x,
  y,
  rot,
  flip: false,
  behind: false,
  alpha: 1,
  ...more,
});

// The whole paper plane visit. `home` is the left edge of my links
const planPlane = (home: number): Act[] => {
  const land = home - LAND_PAST;
  const rest = land - 6;
  const pick = rest + PICK_REACH;
  const glideMs = ((PLANE_START[0] - land) / GLIDE_SPEED) * 1000;
  const fetchMs = ((HOME - pick) / FETCH_SPEED) * 1000;
  const returnMs = ((HOME - pick) / RETURN_SPEED) * 1000;
  const lying = plane(rest, PLANE_REST_Y);
  const sat = (o: Partial<Scene>): Scene => ({
    pose: SEATED,
    hip: HOME,
    dir: -1,
    seated: true,
    look: "thing",
    plane: null,
    star: null,
    ...o,
  });
  const up = (o: Partial<Scene>) => sat({ seated: false, ...o });
  const down: Look = { view: "ahead", tilt: 8, ex: 0, ey: 0.3 };
  const up8: Look = { view: "ahead", tilt: -8, ex: 0.4, ey: -0.3 };
  const up10: Look = { view: "ahead", tilt: -10, ex: 0.4, ey: -0.4 };
  // The plane in my hand: near hand while I face left, far hand after
  const held = (p: Pose, dir: 1 | -1, look: Look): Scene => {
    const far = dir > 0;
    const [hx, hy] = handAt(p, far);
    const raised = p.hy < -20.9;
    return up({
      pose: p,
      hip: pick,
      dir,
      look,
      plane: plane(
        toBox(hx, pick, dir) + (far ? 3 : -2),
        hy - (raised ? 3.5 : 1.5),
        far ? (raised ? 6 : -10) : 8,
        { flip: far, behind: far },
      ),
    });
  };
  const [rx, ry] = handAt(RELEASE, true);
  const thrown: Pt = [toBox(rx, pick, 1) + 3, ry - 3.5];
  return [
    // It glides in from behind me
    [
      glideMs,
      (u) => {
        const s = 1 - (1 - u) * (1 - u) * 0.35 - 0.65 * (1 - u);
        const [x, y] = glideAt(s, land);
        return sat({ plane: plane(x, y, noseAt(s, land)) });
      },
    ],
    // Touches down and skids to a stop
    [400, (u) => sat({ plane: plane(land - 6 * smooth(u), PLANE_REST_Y) })],
    [700, () => sat({ plane: lying })],
    // I get up (the sit-down, backwards) and go and fetch it
    [
      1700,
      (u) =>
        up({ pose: sampleSit(SIT_END * (1 - u)), look: down, plane: lying }),
    ],
    [
      fetchMs,
      (u) =>
        up({
          pose: walking(((HOME - pick) / 38) * u),
          hip: HOME + (pick - HOME) * smooth(u),
          look: down,
          plane: lying,
        }),
    ],
    [
      450,
      (u) =>
        up({
          pose: mix(STAND, CROUCH, smooth(u)),
          hip: pick,
          look: down,
          plane: lying,
        }),
    ],
    [250, () => held(CROUCH, -1, down)],
    [500, (u) => held(mix(CROUCH, HOLD, smooth(u)), -1, down)],
    // Turn round, swapping it to my right hand
    [
      350,
      (u) =>
        u < 0.5
          ? held(HOLD, -1, { view: "three", tilt: 0, ex: 0, ey: 0 })
          : held(HOLD_FAR, 1, up8),
    ],
    // Up behind my head, a small pull back, and throw
    [
      350,
      (u) =>
        held(
          farHandTo(HOLD_FAR, RAISED, HOLD_HAND, RAISE_HAND, smooth(u)),
          1,
          up8,
        ),
    ],
    [
      300,
      (u) =>
        held(
          farHandTo(RAISED, WINDUP, RAISE_HAND, BACK_HAND, smooth(u)),
          1,
          up10,
        ),
    ],
    [
      180,
      (u) =>
        held(farHandTo(WINDUP, RELEASE, BACK_HAND, OUT_HAND, u * u), 1, up10),
    ],
    // It sails off the way it came; I watch it go
    [
      1800,
      (u) => {
        const [x, y] = throwBackAt(u, thrown);
        const [x2, y2] = throwBackAt(Math.min(1, u + 0.01), thrown);
        const path = clamp(deg(Math.atan2(y2 - y, x2 - x)) * 3, -12, 12);
        return up({
          pose: mix(RELEASE, STAND, smooth(Math.min(1, u * 2.5))),
          hip: pick,
          dir: 1,
          plane: plane(x, y, 6 + (path - 6) * smooth(Math.min(1, u * 5)), {
            flip: true,
            alpha: u > 0.7 ? (1 - u) / 0.3 : 1,
          }),
        });
      },
    ],
    // Stroll back to the end and sit down again
    [
      returnMs,
      (u) =>
        up({
          pose: walking(((HOME - pick) / 45) * u),
          hip: pick + (HOME - pick) * smooth(u),
          dir: 1,
          look: AHEAD,
        }),
    ],
    [350, () => up({ pose: STAND, look: AHEAD })],
    [SIT_END, (u) => up({ pose: sampleSit(u * SIT_END), look: AHEAD })],
  ];
};

// A shooting star: in high on the right, down to the left, burning out
// before my name. I keep looking where it went for a moment.
const STAR_FROM: Pt = [LINE_END + 80, -44];
const STAR_BY: Pt = [-560, 60];
const STAR_TAIL = deg(Math.atan2(-STAR_BY[1], -STAR_BY[0]));
const starAt = (u: number) =>
  plane(
    STAR_FROM[0] + STAR_BY[0] * u,
    STAR_FROM[1] + STAR_BY[1] * u,
    STAR_TAIL,
    {
      alpha: u < 0.1 ? u / 0.1 : u > 0.75 ? Math.max(0, (1 - u) / 0.25) : 1,
    },
  );
const planStar = (): Act[] => {
  const sat = (o: Partial<Scene>): Scene => ({
    pose: SEATED,
    hip: HOME,
    dir: -1,
    seated: true,
    look: "thing",
    plane: null,
    star: null,
    ...o,
  });
  const gone = starAt(0.8);
  return [
    [1500, (u) => sat({ star: starAt(u) })],
    [900, () => sat({ look: aimAt(gone.x, gone.y, SEATED, HOME, -1) })],
  ];
};

// By day, sometimes a little propeller plane instead: in from behind me on a
// gentle arc, over my head, and off past my name (`far`, from my box)
const FLYBY_FROM: Pt = [LINE_END + 50, -36];
const FLYBY_SPEED = 115;
const flybyAt = (u: number, far: number) =>
  plane(
    FLYBY_FROM[0] + (far - FLYBY_FROM[0]) * u,
    FLYBY_FROM[1] - 6 * Math.sin(Math.PI * u),
    -2 + 3 * u,
    {
      alpha: u < 0.06 ? u / 0.06 : u > 0.82 ? Math.max(0, (1 - u) / 0.18) : 1,
    },
  );
const planFlyby = (far: number): Act[] => {
  const sat = (o: Partial<Scene>): Scene => ({
    pose: SEATED,
    hip: HOME,
    dir: -1,
    seated: true,
    look: "thing",
    plane: null,
    star: null,
    ...o,
  });
  const ms = ((FLYBY_FROM[0] - far) / FLYBY_SPEED) * 1000;
  const gone = flybyAt(0.85, far);
  return [
    [ms, (u) => sat({ flyby: flybyAt(u, far) })],
    [700, () => sat({ look: aimAt(gone.x, gone.y, SEATED, HOME, -1) })],
  ];
};

// When I'm bored, now and then I find something to do: go and flick the X
// so it spins, knock on LinkedIn (nobody's home), or have a big stretch.
// `Spot` is where a link is, in the viewBox's units: its right edge and the
// middle of its height.
type Spot = { right: number; mid: number };
const DOWNISH: Look = { view: "ahead", tilt: 10, ex: 0.2, ey: 0.4 };
const COCK = withHands({ lean: -3 }, [20.5, 2]);
const FLICK = withHands({ lean: 7 }, [29, 15]);
const PROUD = pose({ lean: -4 });
const FIST = withHands({}, [25.5, 6]);
const RAP = withHands({ lean: 3 }, [28, 6.5]);
const LISTEN = withHands({ lean: 6 }, [25, 6]);
const SHRUG = withHands({ lean: -2, hy: -21.9 }, [22, 3], [9, 3]);
const STRETCH_LEGS: Partial<Pose> = {
  hy: 0,
  ax: 29,
  ay: 46,
  toe: 18,
  fax: 26.5,
  fay: 46,
  ftoe: 18,
};
const STRETCH = withHands({ ...STRETCH_LEGS, lean: -7 }, [19, -15], [15, -16]);
const STRETCH_MORE = withHands(
  { ...STRETCH_LEGS, lean: -9 },
  [18.5, -16],
  [14.5, -17],
);
const UP_AT: Look = { view: "front", tilt: -8, ex: 0, ey: -0.2 };

const seat = (o: Partial<Scene>): Scene => ({
  pose: SEATED,
  hip: HOME,
  dir: -1,
  seated: true,
  look: AHEAD,
  plane: null,
  star: null,
  ...o,
});
const afoot = (o: Partial<Scene>) => seat({ seated: false, ...o });
// Getting up, wandering over to `to`, and later back again to sit down
const getUp = (look: (p: Pose) => Look): Act => [
  1700,
  (u) => {
    const p = sampleSit(SIT_END * (1 - u));
    return afoot({ pose: p, look: look(p) });
  },
];
const wander = (from: number, to: number, look: Look): Act => [
  (Math.abs(to - from) / STROLL_SPEED) * 1000,
  (u) =>
    afoot({
      pose: walking((Math.abs(to - from) / 40) * u),
      hip: from + (to - from) * smooth(u),
      dir: to < from ? -1 : 1,
      look,
    }),
];
const backToSit = (from: number): Act[] => [
  [300, () => afoot({ pose: STAND, hip: from, dir: 1 })],
  wander(from, HOME, AHEAD),
  [350, () => afoot({ pose: STAND })],
  [SIT_END, (u) => afoot({ pose: sampleSit(u * SIT_END) })],
];

// Wandering over to the X and flicking it round, twice, slowing down
const planSpin = (x: Spot): Act[] => {
  const at = x.right + 12.4;
  const eyeOn = (p: Pose, hip = HOME) => aimAt(x.right - 6, x.mid, p, hip, -1);
  return [
    [1200, (u) => seat({ look: u < 0.25 ? AHEAD : eyeOn(SEATED) })],
    getUp((p) => eyeOn(p)),
    wander(HOME, at, DOWNISH),
    [
      260,
      (u) =>
        afoot({ pose: mix(STAND, COCK, smooth(u)), hip: at, look: DOWNISH }),
    ],
    [
      130,
      (u) => afoot({ pose: mix(COCK, FLICK, u * u), hip: at, look: DOWNISH }),
    ],
    [
      1500,
      (u) =>
        afoot({
          pose: mix(FLICK, PROUD, smooth(Math.min(1, u * 3))),
          hip: at,
          look: DOWNISH,
          spin: 720 * (1 - (1 - u) ** 3),
        }),
    ],
    [
      500,
      (u) =>
        afoot({
          pose: PROUD,
          hip: at,
          look: { ...DOWNISH, tilt: 10 + 6 * Math.sin(Math.PI * u) },
        }),
    ],
    ...backToSit(at),
  ];
};

// Knocking twice on LinkedIn, listening, and shrugging: nobody's home
const planKnock = (li: Spot): Act[] => {
  const at = li.right + 11.4;
  const hop = (u: number) => -2 * Math.sin(Math.PI * u);
  const rap = (): Act[] => [
    [110, (u) => afoot({ pose: mix(FIST, RAP, u * u), hip: at })],
    [
      170,
      (u) => afoot({ pose: mix(RAP, FIST, smooth(u)), hip: at, knock: hop(u) }),
    ],
  ];
  return [
    [
      1200,
      (u) =>
        seat({
          look:
            u < 0.25 ? AHEAD : aimAt(li.right - 25, li.mid, SEATED, HOME, -1),
        }),
    ],
    getUp(() => DOWNISH),
    wander(HOME, at, AHEAD),
    [220, (u) => afoot({ pose: mix(STAND, FIST, smooth(u)), hip: at })],
    ...rap(),
    ...rap(),
    [
      900,
      (u) =>
        afoot({
          pose: mix(FIST, LISTEN, smooth(Math.min(1, u * 3))),
          hip: at,
          look: { view: "three", tilt: 8, ex: -0.2, ey: 0.2 },
        }),
    ],
    [
      700,
      (u) =>
        afoot({
          pose: mix(LISTEN, SHRUG, smooth(Math.min(1, u * 2.5))),
          hip: at,
          look: { view: "front", tilt: 0, ex: 0, ey: 0.2 },
        }),
    ],
    ...backToSit(at),
  ];
};

// Arms up, legs out, a lean back, and back to my lap
// Playing with the toy car. It rolls in from the left end of the line,
// nose first, and stops in front of me. I get up, kneel by it, lift it a
// little and turn it round, set it down and give it a push, and it rolls
// back the way it came and away. `far` is the
// line's left end.
// Kneeling with a hand on its roof, and the push
const CAR_SET = withHands({ hy: -12, lean: 30, ax: 19, fax: 12.5 }, [31, 29.5]);
const CAR_PUSH = withHands(
  { hy: -12, lean: 38, ax: 19, fax: 12.5 },
  [35.5, 30],
);
// Lifted a little off the line, to turn it round
const CAR_LIFT = withHands({ hy: -12, lean: 24, ax: 19, fax: 12.5 }, [31, 24]);
// Where it stops, in front of my feet, and how far it fades in and out over
// at the end of the line
const CAR_STOP = -17;
const CAR_FADE = 40;

const planCar = (far: number): Act[] => {
  const half = (CAR_LEN * CAR_SCALE) / 2;
  const from = Math.min(far + half, CAR_STOP - 60);
  const fade = (x: number) => clamp((x - from) / CAR_FADE, 0, 1);
  const rolled = (x: number) => ((x - from) / CAR_WHEEL_R) * (180 / Math.PI);
  const toy = (x: number, face = 1, y = LINE_END): Car => ({
    x,
    y,
    roll: rolled(x),
    alpha: fade(x),
    face,
  });
  // In, slowing to a stop
  const comeIn = CAR_STOP - from;
  const inMs = clamp(comeIn / 180, 2, 4.5) * 1000;
  // It comes in nose first, facing right
  const stopped = toy(CAR_STOP, -1);
  const lift = handAt(CAR_SET)[1] - handAt(CAR_LIFT)[1];
  const lifted = (u: number, face: number) =>
    toy(CAR_STOP, face, LINE_END - lift * u);
  // Where I kneel, with my hand on its roof
  const kneel = CAR_STOP - HIP.x + handAt(CAR_SET)[0];
  const pushed = CAR_STOP - (handAt(CAR_PUSH)[0] - handAt(CAR_SET)[0]);
  // Out again, still rolling as it goes
  const goOut = pushed - from;
  const outMs = clamp(goOut / 150, 1.8, 5) * 1000;
  const eyeOn = (x: number, p: Pose, hip: number) =>
    aimAt(x, LINE_END - 4, p, hip, -1);
  return [
    [
      inMs,
      (u) => {
        const x = from + comeIn * (1 - (1 - u) * (1 - u));
        return seat({ look: eyeOn(x, SEATED, HOME), car: toy(x, -1) });
      },
    ],
    [700, () => seat({ look: eyeOn(CAR_STOP, SEATED, HOME), car: stopped })],
    [
      1700,
      (u) => {
        const p = sampleSit(SIT_END * (1 - u));
        return afoot({ pose: p, look: eyeOn(CAR_STOP, p, HOME), car: stopped });
      },
    ],
    [
      ((HOME - kneel) / STROLL_SPEED) * 1000,
      (u) =>
        afoot({
          pose: walking(((HOME - kneel) / 40) * u),
          hip: HOME + (kneel - HOME) * smooth(u),
          look: DOWNISH,
          car: stopped,
        }),
    ],
    [
      450,
      (u) =>
        afoot({
          pose: mix(STAND, CAR_SET, smooth(u)),
          hip: kneel,
          look: DOWNISH,
          car: stopped,
        }),
    ],
    [
      200,
      () => afoot({ pose: CAR_SET, hip: kneel, look: DOWNISH, car: stopped }),
    ],
    // Lift it a little, turn it round, and set it back down
    [
      400,
      (u) =>
        afoot({
          pose: mix(CAR_SET, CAR_LIFT, smooth(u)),
          hip: kneel,
          look: DOWNISH,
          car: lifted(smooth(u), -1),
        }),
    ],
    [
      700,
      (u) =>
        afoot({
          pose: CAR_LIFT,
          hip: kneel,
          look: DOWNISH,
          car: lifted(1, -Math.cos(Math.PI * smooth(u))),
        }),
    ],
    [
      400,
      (u) =>
        afoot({
          pose: mix(CAR_LIFT, CAR_SET, smooth(u)),
          hip: kneel,
          look: DOWNISH,
          car: lifted(1 - smooth(u), 1),
        }),
    ],
    [
      200,
      () =>
        afoot({ pose: CAR_SET, hip: kneel, look: DOWNISH, car: toy(CAR_STOP) }),
    ],
    // A gentle push
    [
      240,
      (u) => {
        const p = mix(CAR_SET, CAR_PUSH, smooth(u));
        return afoot({
          pose: p,
          hip: kneel,
          look: DOWNISH,
          car: toy(CAR_STOP + (pushed - CAR_STOP) * smooth(u)),
        });
      },
    ],
    // Off it goes, and I stand up to watch it go
    [
      outMs,
      (u) => {
        const x = pushed - goOut * (1.5 * u - 0.5 * u * u);
        const t = u * outMs;
        const p = mix(CAR_PUSH, STAND, smooth(clamp((t - 250) / 650, 0, 1)));
        return afoot({
          pose: p,
          hip: kneel,
          look: eyeOn(x, p, kneel),
          car: toy(x),
        });
      },
    ],
    [500, () => afoot({ pose: STAND, hip: kneel })],
    ...backToSit(kneel),
  ];
};

const planStretch = (): Act[] => [
  [600, () => seat({})],
  [
    700,
    (u) =>
      seat({
        pose: mix(SEATED, STRETCH, smooth(u)),
        look: { ...UP_AT, tilt: -8 * smooth(u) },
      }),
  ],
  [
    1100,
    (u) =>
      seat({
        pose: mix(STRETCH, STRETCH_MORE, Math.sin(Math.PI * u)),
        look: UP_AT,
      }),
  ],
  [
    800,
    (u) =>
      seat({
        pose: mix(STRETCH, SEATED, smooth(u)),
        look: { ...UP_AT, tilt: -8 * (1 - smooth(u)), ey: -0.2 + 0.2 * u },
      }),
  ],
];

// Going exploring. Now and then, when I'm bored, I fetch a folding ladder
// from behind the end of the line, carry it along to above the project
// cards, let it down onto them and climb down, my back to you. Down there I
// tap a drawing so it plays, sit on a card's edge with my legs dangling, and
// hop the gap to the next card. Then I climb back up, pull the ladder up
// after me, put it away and sit back down.

// The ladder: its middle, its top and its bottom, in the viewBox's units
type Ladder = { x: number; top: number; bottom: number; alpha: number };
// Half its width, between rungs, its length folded, how far it stands up
// past the line, and how fast I climb (units a second)
const RAIL = 5.4;
const RUNG = 7;
const FOLDED = 16;
const ABOVE_LINE = 7;
const CLIMB_SPEED = 24;
type Span = [number, number];
// Where things are, measured as I set off: the ladder's middle, the cards'
// top edge, and for the card the ladder stands on and the one to its left
// (if I can hop to it), all of the card and the part I can walk on
type Walk = {
  ladder: number;
  floor: number;
  landing: { card: Span; walk: Span };
  next: { card: Span; walk: Span } | null;
  // Whether I'll jump down to the work section at the end, not climb back
  down: boolean;
};
// Poking a drawing: which card (0 is the landing, 1 the next) and where on
// it, as fractions of its width and height
type Prod = { card: 0 | 1; x: number; y: number };

// On the ladder, back to you, `dy` below standing on the line. Hands and
// feet take turns on the rungs as I go.
const onLadder = (dy: number): Front => {
  const s = Math.sin((dy / (2 * RUNG)) * 2 * Math.PI);
  const up0 = Math.max(0, s) * 4.5;
  const up1 = Math.max(0, -s) * 4.5;
  return {
    ty: -21.4 + dy,
    tilt: 0,
    head: "behind",
    hand: [
      [10.1, dy - 1.5 + 2.5 * s],
      [20.9, dy - 1.5 - 2.5 * s],
    ],
    elb: [
      [7.2, dy + 6.5 + 1.2 * s],
      [23.6, dy + 6.5 - 1.2 * s],
    ],
    knee: [
      [11.4 - up0 * 0.3, dy + 27.5 - up0],
      [19.2 + up1 * 0.3, dy + 27.5 - up1],
    ],
    ank: [
      [12.4, dy + 38.4 - up0],
      [18.2, dy + 38.4 - up1],
    ],
  };
};
// Standing, back to you, `dy` below the line
const backTo = (dy: number): Front => {
  const n = frontNums({ ...STOOD, head: "behind" });
  // ty, then the y of each point
  return fromNums(
    n.map((v, k) => (k === 0 || (k >= 2 && k % 2 === 1) ? v + dy : v)),
    "behind",
  );
};
const mixFront = (a: Front, b: Front, u: number): Front => {
  const na = frontNums(a);
  const nb = frontNums(b);
  return fromNums(
    na.map((v, k) => v + (nb[k] - v) * u),
    u < 0.5 ? a.head : b.head,
  );
};

// Picked up and dropped. Held up by one hand under your cursor, the other
// arm and my legs dangling and kicking a little; arms and legs everywhere as I fall; and
// a squat as I land, front-on.
// Where my hand is when I'm held, in the front body's own units, and how
// far I hang over to get my middle under it
const HELD_GRIP: Pt = [8.4, -16.2];
const HELD_LEAN = 10.5;
const held = (k: number): Front => {
  const a = Math.sin(k);
  const b = Math.sin(k + 2.2);
  return {
    ty: -21.4,
    tilt: 0,
    head: "front",
    hand: [
      [8.4, -16.2],
      [21.4 + 0.6 * b, 17.4],
    ],
    elb: [
      [9.2, -7.6],
      [20.4 + 0.3 * b, 9],
    ],
    knee: [
      [12.7 + 0.4 * a, 27.4 - Math.max(0, a)],
      [18.1 + 0.4 * b, 27.4 - Math.max(0, b)],
    ],
    ank: [
      [13.2 + 0.9 * a, 39 - 1.8 * Math.max(0, a)],
      [17.5 + 0.9 * b, 39 - 1.8 * Math.max(0, b)],
    ],
  };
};
const flailing = (k: number): Front => {
  const s = Math.sin(k);
  const c = Math.cos(k * 1.3);
  return {
    ty: -21.4,
    tilt: 0,
    head: "front",
    hand: [
      [3.6 + s, -12.6 + 2 * c],
      [27 - s, -12.6 - 2 * c],
    ],
    elb: [
      [6.5, -4.6 + s],
      [24.1, -4.6 - s],
    ],
    knee: [
      [11.4 - c, 26.6 + s],
      [19.2 + c, 26.6 - s],
    ],
    ank: [
      [12.2 + s, 37.4 - c],
      [18.4 - s, 37.4 + c],
    ],
  };
};
const SQUAT: Front = {
  ty: -16.6,
  tilt: 0,
  head: "front",
  hand: [
    [9.4, 21.6],
    [21.2, 21.6],
  ],
  elb: [
    [8.6, 13.6],
    [22, 13.6],
  ],
  knee: [
    [10.4, 30.4],
    [20.2, 30.4],
  ],
  ank: [
    [12, 38.4],
    [18.9, 38.4],
  ],
};

// Holding the folded ladder down by my side, reaching out to it where it
// stands, crouching to tap a card, and hopping
const CARRY = withHands({}, [19, 22]);
const carrying = (ph: number) => {
  const p = walking(ph);
  [p.sh, p.el] = armTo(p, 0, [19, 22]);
  return p;
};
const PLANT = withHands({ lean: 10 }, [24.2, 34]);
const PULL_UP = withHands({ lean: 3 }, [23, 14]);
const TAP_UP = withHands(
  { hy: -14, lean: 24, ax: 18.5, fax: 12.5 },
  [28.5, 34.5],
);
const TAP_DOWN = withHands(
  { hy: -14, lean: 26, ax: 18.5, fax: 12.5 },
  [29.5, 38.4],
);
const HOP_CROUCH = pose({ hy: -18.2, lean: 9, ax: 16.5, fax: 13.5 });
// Kneeling on a logo's tile, back on my heels, then folded right over to
// get a hand down onto the logo's top edge, and the flick along it
const KNEEL_LEGS: Partial<Pose> = {
  hy: -2.6,
  ax: 16.4,
  ay: 38.9,
  toe: 50,
  fax: 15,
  fay: 38.9,
  ftoe: 50,
};
const KNEEL = pose({ ...KNEEL_LEGS, lean: 30 });
const LOGO_HAND_DX = 14;
const LOGO_HAND_Y = 50.6;
const logoReach = (dx: number) =>
  withHands({ ...KNEEL_LEGS, lean: 82 }, [
    HIP.x + LOGO_HAND_DX + dx,
    LOGO_HAND_Y,
  ]);
const HOP_AIR = withHands(
  {
    hy: -22,
    lean: 4,
    ax: 18,
    ay: 35.5,
    fax: 11.5,
    fay: 36.8,
    toe: -10,
    ftoe: 6,
  },
  [22, 12],
  [9, 13],
);
// The folded ladder in my near hand, hanging down
const carriedLadder = (p: Pose, hip: number, dir: 1 | -1, y = 0): Ladder => {
  const [hx, hy] = handAt(p);
  return {
    x: toBox(hx, hip, dir),
    top: hy - 2 + y,
    bottom: hy - 2 + y + FOLDED,
    alpha: 1,
  };
};
const mixLadder = (a: Ladder, b: Ladder, u: number): Ladder => ({
  x: a.x + (b.x - a.x) * u,
  top: a.top + (b.top - a.top) * u,
  bottom: a.bottom + (b.bottom - a.bottom) * u,
  alpha: a.alpha + (b.alpha - a.alpha) * u,
});
// Three clacks as it unfolds: quick at each, still between
const clacks = (u: number) => {
  const n = Math.min(2, Math.floor(u * 3));
  return (n + smooth(clamp((u * 3 - n) * 1.6, 0, 1))) / 3;
};

// Up the ladder at `S`, standing on something at `floor`, onto the line;
// then the ladder pulled up after me, carried back and put away round the
// end, and me sat down again. Long climbs go quicker.
const ladderHome = (S: number, floor: number): Act[] => {
  const line = LINE_END;
  const D = floor - line;
  const beside = S + 9;
  const fetchAt = HOME - 6;
  const standing = (bottom: number): Ladder => ({
    x: S,
    top: line - ABOVE_LINE,
    bottom,
    alpha: 1,
  });
  const down = standing(floor);
  const short = line - ABOVE_LINE + FOLDED;
  const carried = carriedLadder;
  const between = mixLadder;
  const onCard = (o: Partial<Scene>) =>
    afoot({ y: D, onCards: true, ladder: down, ...o });
  const climbMs = (D / Math.max(CLIMB_SPEED, D / 6)) * 1000;
  return [
    [300, () => onCard({ pose: STAND, hip: S, dir: 1 })],
    [
      350,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(backTo(D), onLadder(D), smooth(u)),
          ladder: down,
        }),
    ],
    [
      climbMs,
      (u) => afoot({ hip: S, front: onLadder(D * (1 - u)), ladder: down }),
    ],
    [
      400,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(onLadder(0), backTo(0), smooth(u)),
          ladder: down,
        }),
    ],
    // Step off to the side, and pull it up after me
    [
      260,
      (u) =>
        afoot({
          pose: walking(0.25 * u),
          hip: S + (beside - S) * smooth(u),
          dir: 1,
          ladder: down,
        }),
    ],
    [200, () => afoot({ pose: STAND, hip: beside, ladder: down })],
    [
      300,
      (u) =>
        afoot({
          pose: mix(STAND, PLANT, smooth(u)),
          hip: beside,
          ladder: down,
        }),
    ],
    [
      900,
      (u) =>
        afoot({
          pose: PLANT,
          hip: beside,
          ladder: standing(floor + (short - floor) * smooth(u)),
          look: { ...DOWNISH, tilt: 18 },
        }),
    ],
    [
      450,
      (u) => {
        const p = mix(PLANT, CARRY, smooth(u));
        return afoot({
          pose: p,
          hip: beside,
          ladder: between(
            standing(short),
            carried(CARRY, beside, -1),
            smooth(u),
          ),
        });
      },
    ],
    // Carry it back, and put it away round the end
    [
      200,
      () =>
        afoot({
          pose: CARRY,
          hip: beside,
          dir: 1,
          ladder: carried(CARRY, beside, 1),
        }),
    ],
    [
      (Math.abs(fetchAt - beside) / STROLL_SPEED) * 1000,
      (u) => {
        const p = carrying((Math.abs(fetchAt - beside) / 40) * u);
        const hip = beside + (fetchAt - beside) * smooth(u);
        return afoot({
          pose: p,
          hip,
          dir: 1,
          ladder: carried(p, hip, 1),
          look: AHEAD,
        });
      },
    ],
    [
      600,
      (u) => {
        const p = mix(CARRY, REACH_ROUND, smooth(u));
        const l = carried(p, fetchAt, 1, 14 * smooth(u));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: { ...l, alpha: clamp((1 - u) * 3, 0, 1) },
        });
      },
    ],
    [
      400,
      (u) =>
        afoot({
          pose: mix(REACH_ROUND, STAND, smooth(u)),
          hip: fetchAt,
          dir: 1,
        }),
    ],
    ...backToSit(fetchAt),
  ];
};

// Off somewhere and done exploring: the ladder from behind my back, stood
// up beside me at `S` and run up to the line, ready to climb
const ladderUp = (S: number, floor: number): Act[] => {
  const D = floor - LINE_END;
  const at = S + 9;
  const on = (o: Partial<Scene>) => afoot({ y: D, ...o });
  const stood = (top: number): Ladder => ({
    x: S,
    top,
    bottom: floor,
    alpha: 1,
  });
  return [
    [300, () => on({ pose: STAND, hip: at, dir: 1 })],
    [
      450,
      (u) => on({ pose: mix(STAND, REACH_ROUND, smooth(u)), hip: at, dir: 1 }),
    ],
    [
      650,
      (u) => {
        const p = mix(REACH_ROUND, PULL_UP, smooth(u));
        const l = carriedLadder(p, at, 1, D + 14 * (1 - smooth(u)));
        return on({
          pose: p,
          hip: at,
          dir: 1,
          ladder: { ...l, alpha: clamp(u * 3, 0, 1) },
        });
      },
    ],
    [
      350,
      (u) => {
        const p = mix(PULL_UP, CARRY, smooth(u));
        return on({
          pose: p,
          hip: at,
          dir: 1,
          ladder: carriedLadder(p, at, 1, D),
        });
      },
    ],
    [
      200,
      () =>
        on({ pose: CARRY, hip: at, ladder: carriedLadder(CARRY, at, -1, D) }),
    ],
    [
      500,
      (u) =>
        on({
          pose: mix(CARRY, PLANT, smooth(u)),
          hip: at,
          ladder: mixLadder(
            carriedLadder(CARRY, at, -1, D),
            stood(floor - FOLDED),
            smooth(u),
          ),
          look: DOWNISH,
        }),
    ],
    [
      1400,
      (u) =>
        on({
          pose: PLANT,
          hip: at,
          ladder: stood(
            floor -
              FOLDED +
              (LINE_END - ABOVE_LINE - floor + FOLDED) * clacks(u),
          ),
          look: { view: "ahead", tilt: -14, ex: 0.2, ey: -0.4 },
        }),
    ],
    [
      300,
      (u) =>
        on({
          pose: mix(PLANT, STAND, smooth(u)),
          hip: at,
          ladder: stood(LINE_END - ABOVE_LINE),
        }),
    ],
    [
      260,
      (u) =>
        on({
          pose: walking(0.25 * u),
          hip: at + (S - at) * smooth(u),
          ladder: stood(LINE_END - ABOVE_LINE),
        }),
    ],
  ];
};

const planExplore = (w: Walk): Act[] => {
  const line = LINE_END;
  const D = w.floor - line;
  const S = w.ladder;
  // Where I stand beside it on the line, and where I keep it, round the end
  const beside = S + 9;
  const fetchAt = HOME - 6;
  const standing = (bottom: number): Ladder => ({
    x: S,
    top: line - ABOVE_LINE,
    bottom,
    alpha: 1,
  });
  const down = standing(w.floor);
  const short = line - ABOVE_LINE + FOLDED;
  const carried = carriedLadder;
  const between = mixLadder;
  const onCard = (o: Partial<Scene>) =>
    afoot({ y: D, onCards: true, ladder: down, ...o });

  // Walking along the cards
  const walkTo = (from: number, to: number, look: Look = AHEAD): Act => [
    (Math.abs(to - from) / STROLL_SPEED) * 1000,
    (u) =>
      onCard({
        pose: walking((Math.abs(to - from) / 40) * u),
        hip: from + (to - from) * smooth(u),
        dir: to < from ? -1 : 1,
        look,
      }),
  ];
  // Hopping from one card to the next, facing the way I'm going
  const hop = (from: number, to: number): Act[] => {
    const dir = to < from ? -1 : 1;
    return [
      [
        240,
        (u) =>
          onCard({
            pose: mix(STAND, HOP_CROUCH, smooth(u)),
            hip: from,
            dir,
            look: DOWNISH,
          }),
      ],
      [
        460,
        (u) =>
          onCard({
            pose: mix(
              HOP_AIR,
              STAND,
              u < 0.5 ? 0 : smooth((u - 0.5) * 2) * 0.6,
            ),
            hip: from + (to - from) * u,
            y: D - 11 * Math.sin(Math.PI * u),
            dir,
            look: DOWNISH,
          }),
      ],
      [
        320,
        (u) =>
          onCard({
            pose: mix(HOP_CROUCH, STAND, smooth(u)),
            hip: to,
            dir,
            look: AHEAD,
          }),
      ],
    ];
  };
  // Tapping the card three times at `at`, then watching the drawing play.
  // The pointer I'm making sweeps across it so it answers.
  const poke = (card: 0 | 1, span: Span, at: number): Act[] => {
    const hip = at + 13.9;
    const fx = clamp((at - span[0]) / (span[1] - span[0]), 0.1, 0.9);
    const sweep = (t: number): Prod => ({
      card,
      x: clamp(fx + 0.3 * Math.sin(t * 2.2), 0.08, 0.92),
      y: 0.5 + 0.18 * Math.sin(t * 1.3),
    });
    const tap = (k: number): Act[] => [
      [
        120,
        (u) =>
          onCard({
            pose: mix(TAP_UP, TAP_DOWN, u * u),
            hip,
            look: DOWNISH,
            prod: sweep(k),
          }),
      ],
      [
        150,
        (u) =>
          onCard({
            pose: mix(TAP_DOWN, TAP_UP, smooth(u)),
            hip,
            look: DOWNISH,
            prod: sweep(k + 0.3),
          }),
      ],
    ];
    return [
      [
        350,
        (u) =>
          onCard({ pose: mix(STAND, TAP_UP, smooth(u)), hip, look: DOWNISH }),
      ],
      ...tap(0),
      ...tap(0.6),
      ...tap(1.2),
      [
        450,
        (u) =>
          onCard({
            pose: mix(TAP_UP, STAND, smooth(u)),
            hip,
            look: DOWNISH,
            prod: sweep(1.5 + u * 0.4),
          }),
      ],
      [
        2200,
        (u) =>
          onCard({
            pose: STAND,
            hip,
            look: { ...DOWNISH, tilt: 16 },
            prod: sweep(1.9 + u * 2.6),
          }),
      ],
    ];
  };
  // Sitting on the edge, legs dangling into the card, looking down at it
  const sitAt = (at: number): Act[] => [
    [300, () => onCard({ pose: STAND, hip: at })],
    [SIT_END, (u) => onCard({ pose: sampleSit(u * SIT_END), hip: at })],
    [
      4200,
      (u) =>
        onCard({
          pose: SEATED,
          hip: at,
          seated: true,
          look:
            u < 0.7 ? AT_MY_FEET : { view: "front", tilt: 0, ex: 0, ey: 0.1 },
        }),
    ],
    [1700, (u) => onCard({ pose: sampleSit(SIT_END * (1 - u)), hip: at })],
  ];

  // Down there: what I'll do, and where I'll go
  const A = w.landing;
  const B = w.next;
  const mid = (sp: Span) => (sp[0] + sp[1]) / 2;
  const trip: Act[] = [];
  let at = S;
  const go = (to: number, list = trip) => {
    if (Math.abs(to - at) > 1) list.push(walkTo(at, to));
    at = to;
  };
  // Somewhere on a span, clear of its ends
  const inside = (sp: Span, x: number) => clamp(x, sp[0] + 12, sp[1] - 12);
  if (w.down) {
    // Pull the ladder down after me and put it away, then off the left
    // edge of the left-most card, and down to the work section
    if (!B || Math.random() < 0.6) {
      const tapAt = inside(A.walk, mid(A.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(0, A.card, tapAt));
    }
    go(beside);
    const folded = w.floor - FOLDED;
    trip.push(
      [300, () => onCard({ pose: STAND, hip: beside, look: AHEAD })],
      [
        300,
        (u) => onCard({ pose: mix(STAND, PULL_UP, smooth(u)), hip: beside }),
      ],
      [
        1000,
        (u) =>
          onCard({
            pose: mix(PULL_UP, PLANT, smooth(clamp(u * 1.4 - 0.4, 0, 1))),
            hip: beside,
            ladder: {
              ...down,
              top: down.top + (folded - down.top) * clacks(u),
            },
            look: { ...DOWNISH, tilt: 14 },
          }),
      ],
      [
        450,
        (u) =>
          onCard({
            pose: mix(PLANT, CARRY, smooth(u)),
            hip: beside,
            ladder: between(
              { ...down, top: folded },
              carried(CARRY, beside, -1, D),
              smooth(u),
            ),
          }),
      ],
      [
        600,
        (u) => {
          const p = mix(CARRY, REACH_ROUND, smooth(u));
          const l = carried(p, beside, -1, D + 14 * smooth(u));
          return onCard({
            pose: p,
            hip: beside,
            ladder: { ...l, alpha: clamp((1 - u) * 3, 0, 1) },
          });
        },
      ],
    );
    const rest: Act[] = [
      [
        400,
        (u) =>
          onCard({ pose: mix(REACH_ROUND, STAND, smooth(u)), hip: beside }),
      ],
    ];
    const from = (sp: { card: Span; walk: Span }) =>
      Math.max(sp.card[0] + 7, sp.walk[0]);
    let edge = from(A);
    go(edge, rest);
    if (B) {
      const edgeB = B.card[1] - 7;
      rest.push(...hop(edge, edgeB));
      at = edgeB;
      edge = from(B);
      go(edge, rest);
    }
    // A look over the edge, and crouch to jump
    rest.push(
      [
        900,
        () => onCard({ pose: STAND, hip: edge, dir: -1, look: AT_MY_FEET }),
      ],
      [
        280,
        (u) =>
          onCard({
            pose: mix(STAND, HOP_CROUCH, smooth(u)),
            hip: edge,
            dir: -1,
            look: DOWNISH,
          }),
      ],
    );
    // The ladder's gone by now
    trip.push(
      ...rest.map(([ms, fn]): Act => [ms, (u) => ({ ...fn(u), ladder: null })]),
    );
  } else if (B) {
    let poked = false;
    if (Math.random() < 0.5) {
      const tapAt = inside(A.walk, mid(A.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(0, A.card, tapAt));
      poked = true;
    }
    // To the left edge, and over the gap
    const edgeA = A.card[0] + 7;
    const edgeB = B.card[1] - 7;
    go(edgeA);
    trip.push(...hop(edgeA, edgeB));
    at = edgeB;
    if (poked || Math.random() < 0.5) {
      const sitHere = inside(B.walk, edgeB - 30);
      go(sitHere);
      trip.push(...sitAt(sitHere));
    } else {
      const tapAt = inside(B.walk, mid(B.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(1, B.card, tapAt));
    }
    // Back over, and to the ladder
    go(edgeB);
    trip.push(...hop(edgeB, edgeA));
    at = edgeA;
    go(S);
  } else {
    const tapAt = inside(A.walk, mid(A.card) - 13.9);
    go(tapAt + 13.9);
    trip.push(...poke(0, A.card, tapAt));
    const sitHere = inside(A.walk, at - 40);
    go(sitHere);
    trip.push(...sitAt(sitHere));
    go(S);
  }

  const climbMs = (D / CLIMB_SPEED) * 1000;
  const climbBack = ladderHome(S, w.floor);
  return [
    // Bored; up, and round behind the end of the line for the ladder
    [1200, (u) => seat({ look: u < 0.4 ? AHEAD : DOWNISH })],
    getUp(() => AHEAD),
    [250, () => afoot({ pose: STAND, dir: 1 })],
    [
      450,
      (u) =>
        afoot({
          pose: mix(STAND, REACH_ROUND, smooth(u)),
          hip: HOME - 6 * smooth(u),
          dir: 1,
        }),
    ],
    [
      650,
      (u) => {
        const p = mix(REACH_ROUND, PULL_UP, smooth(u));
        const l = carried(p, fetchAt, 1, 14 * (1 - smooth(u)));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: { ...l, alpha: clamp(u * 3, 0, 1) },
        });
      },
    ],
    [
      350,
      (u) => {
        const p = mix(PULL_UP, CARRY, smooth(u));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: carried(p, fetchAt, 1),
        });
      },
    ],
    // Turn, and carry it along the line
    [
      200,
      () =>
        afoot({
          pose: CARRY,
          hip: fetchAt,
          dir: -1,
          ladder: carried(CARRY, fetchAt, -1),
        }),
    ],
    [
      (Math.abs(fetchAt - beside) / STROLL_SPEED) * 1000,
      (u) => {
        const p = carrying((Math.abs(fetchAt - beside) / 40) * u);
        const hip = fetchAt + (beside - fetchAt) * smooth(u);
        return afoot({
          pose: p,
          hip,
          dir: -1,
          ladder: carried(p, hip, -1),
          look: AHEAD,
        });
      },
    ],
    // Stand it on the line and let it down onto the cards: clack, clack, clack
    [
      500,
      (u) => {
        const p = mix(CARRY, PLANT, smooth(u));
        return afoot({
          pose: p,
          hip: beside,
          ladder: between(
            carried(CARRY, beside, -1),
            standing(short),
            smooth(u),
          ),
          look: DOWNISH,
        });
      },
    ],
    [
      1200,
      (u) =>
        afoot({
          pose: PLANT,
          hip: beside,
          ladder: standing(short + (w.floor - short) * clacks(u)),
          look: { ...DOWNISH, tilt: 18 },
        }),
    ],
    [
      300,
      (u) =>
        afoot({
          pose: mix(PLANT, STAND, smooth(u)),
          hip: beside,
          ladder: down,
        }),
    ],
    // Onto it, and down, back to you
    [
      260,
      (u) =>
        afoot({
          pose: walking(0.25 * u),
          hip: beside + (S - beside) * smooth(u),
          ladder: down,
        }),
    ],
    [
      400,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(backTo(0), onLadder(0), smooth(u)),
          ladder: down,
        }),
    ],
    [climbMs, (u) => afoot({ hip: S, front: onLadder(D * u), ladder: down })],
    [
      350,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(onLadder(D), backTo(D), smooth(u)),
          ladder: down,
        }),
    ],
    // Off the bottom rung, a look along the cards
    [500, () => onCard({ pose: STAND, hip: S, look: AHEAD })],
    ...trip,
    ...(w.down ? [] : climbBack),
  ];
};

// Little things that fly to me: a butterfly that lands on my head, a bird
// that hops up beside me on the line, and a dragonfly that darts right up
// to my face. Each is one act, scripted by the millisecond. Their wings
// flap by the clock, so only where they are and what they're doing is here.
type Critter = {
  kind: "butterfly" | "bird" | "dragonfly";
  x: number;
  y: number;
  rot: number;
  alpha: number;
  // The butterfly resting, wings slow
  rest?: boolean;
  // The bird: flying or perched, which way it faces, its head tilt
  fly?: boolean;
  face?: 1 | -1;
  tilt?: number;
};
const critter = (
  kind: Critter["kind"],
  x: number,
  y: number,
  o: Partial<Critter> = {},
): Critter => ({ kind, x, y, rot: 0, alpha: 1, ...o });
const fadeOut = (u: number, from: number) =>
  u > from ? (1 - u) / (1 - from) : 1;
// Me, seated, looking at a point (in the viewBox's units)
const seatedAt = (x: number, y: number) => aimAt(x, y, SEATED, HOME, -1);

const BUTTERFLY_MS = 9800;
const ON_MY_HEAD: Pt = [HOME - 0.3, 4];
const planButterfly = (): Act[] => [
  [
    BUTTERFLY_MS,
    (u) => {
      const ms = u * BUTTERFLY_MS;
      // Wandering in, zig-zagging less as it gets close
      if (ms < 3800) {
        const v = ms / 3800;
        const e = 1 - (1 - v) ** 2;
        const x = 112.5 + (ON_MY_HEAD[0] - 112.5) * e;
        const y = -30 + (ON_MY_HEAD[1] + 30) * e;
        const px = x + 9 * (1 - e) * Math.sin(v * 2 * Math.PI * 1.6);
        const py =
          y +
          7 * (1 - e) * Math.sin(v * 2 * Math.PI * 2.3 + 1) -
          1.5 * Math.sin(v * 2 * Math.PI * 9);
        return seat({
          look: seatedAt(px, py),
          critter: critter("butterfly", px, py, {
            rot: 10 * Math.sin(v * 2 * Math.PI * 2),
          }),
        });
      }
      // Resting on my head; I look up and keep very still
      if (ms < 6900)
        return seat({
          look:
            ms < 4300
              ? seatedAt(...ON_MY_HEAD)
              : { view: "front", tilt: -8, ex: 0, ey: -0.5 },
          critter: critter("butterfly", ...ON_MY_HEAD, { rest: true }),
        });
      // Off over the links
      const v = (ms - 6900) / 2900;
      const px = ON_MY_HEAD[0] - 150 * v * v - 20 * v;
      const py = ON_MY_HEAD[1] - 38 * v + 5 * Math.sin(v * 2 * Math.PI * 2.5);
      return seat({
        look: seatedAt(px, py),
        critter: critter("butterfly", px, py, {
          rot: -8,
          alpha: fadeOut(v, 0.7),
        }),
      });
    },
  ],
];

// The bird lands on the line just past the X (`perch`), feet on the line
const BIRD_MS = 9200;
const planBird = (perch: number): Act[] => {
  const feet = LINE_END - 4.6;
  return [
    [
      BIRD_MS,
      (u) => {
        const ms = u * BIRD_MS;
        // Swooping down onto the line
        if (ms < 1700) {
          const v = ms / 1700;
          const e = 1 - (1 - v) ** 2;
          const x = 112.5 + (perch - 112.5) * e;
          const drop =
            v < 0.7 ? (v / 0.7) ** 2 * 0.9 : 0.9 + (0.1 * (v - 0.7)) / 0.3;
          const y = -34 + (feet + 34) * drop;
          const fly = v < 0.92;
          return seat({
            look: seatedAt(x, y - 3),
            critter: critter("bird", x, y, { fly, rot: fly ? -8 : 0 }),
          });
        }
        // Turning round to face me, two hops closer, and a head tilt each
        const r = ms - 1700;
        let x = perch;
        let y = feet;
        const hop = (t0: number) => {
          if (r <= t0) return;
          const k = clamp((r - t0) / 260, 0, 1);
          x += 2.6 * k;
          y -= 2.4 * Math.sin(Math.PI * k);
        };
        hop(1200);
        hop(1800);
        const k =
          r > 3000 && r < 4600 ? Math.sin(Math.PI * ((r - 3000) / 1600)) : 0;
        if (r < 5800) {
          const look = seatedAt(x, y - 3);
          return seat({
            look: { ...look, tilt: look.tilt + 14 * k },
            critter: critter("bird", x, y, {
              face: r < 350 ? -1 : 1,
              tilt: -22 * k,
            }),
          });
        }
        // Off it goes, up over the links
        const v = (r - 5800) / (BIRD_MS - 1700 - 5800);
        const fx = x - 260 * v * v - 30 * v;
        const fy = y - 6 - 36 * Math.sqrt(v);
        return seat({
          look: seatedAt(fx, fy),
          critter: critter("bird", fx, fy, {
            fly: true,
            rot: 6,
            alpha: fadeOut(v, 0.7),
          }),
        });
      },
    ],
  ];
};

// The dragonfly darts between these and hovers at each for a while (ms).
// The fourth stop is right in front of my face, and I lean back from it.
const DART_TO: [number, number, number][] = [
  [120, -34, 0],
  [78.5, -14, 500],
  [44.5, -24, 400],
  [10.5, 9, 1600],
  [0.5, -4, 300],
  [-157.5, -60, 0],
];
const DART_MS = 260;
const ZIP_MS = 700;
const DRAGONFLY_MS =
  DART_TO.slice(1, -1).reduce((a, [, , hover]) => a + DART_MS + hover, 0) +
  ZIP_MS;
const LEAN_BACK = pose({ ...SEATED, lean: SEATED.lean - 6 });
const planDragonfly = (): Act[] => [
  [
    DRAGONFLY_MS,
    (u) => {
      let t = u * DRAGONFLY_MS;
      for (let i = 1; i < DART_TO.length; i++) {
        const [ax, ay] = DART_TO[i - 1];
        const [bx, by, hover] = DART_TO[i];
        const last = i === DART_TO.length - 1;
        const dart = last ? ZIP_MS : DART_MS;
        // How far I'm leaning back from it, easing in and out
        const back =
          i === 4
            ? 1 - clamp(t / 200, 0, 1)
            : i === 3
              ? clamp(t / 200, 0, 1)
              : 0;
        if (t < dart) {
          const v = t / dart;
          const e = last ? v * v : 1 - (1 - v) ** 3;
          const x = ax + (bx - ax) * e;
          const y = ay + (by - ay) * e;
          return seat({
            pose: mix(SEATED, LEAN_BACK, i === 4 ? back : 0),
            look: seatedAt(x, y),
            critter: critter("dragonfly", x, y, {
              rot: last ? -25 : 0,
              alpha: last ? fadeOut(v, 0.6) : 1,
            }),
          });
        }
        t -= dart;
        if (t < hover) {
          const x = bx + 0.5 * Math.sin(t / 90);
          const y = by + 0.8 * Math.sin(t / 130);
          return seat({
            pose: mix(SEATED, LEAN_BACK, i === 3 ? clamp(t / 250, 0, 1) : 0),
            look: seatedAt(x, y),
            critter: critter("dragonfly", x, y),
          });
        }
        t -= hover;
      }
      return seat({});
    },
  ],
];

const sampleActs = (acts: Act[], ms: number): Scene | null => {
  let t = ms;
  for (const [dur, fn] of acts) {
    if (t < dur) return fn(clamp(t / dur, 0, 1));
    t -= dur;
  }
  return null;
};

// Sitting about, like people do. Now and then I shift to another way of
// sitting, every few seconds I glance somewhere, and once in a while my legs
// go still while I look down at them. The cursor, pokes and visitors all
// come first.
const SEATED_LEGS: Partial<Pose> = {
  hy: 0,
  ax: 27.5,
  ay: 47.9,
  toe: 10,
  fax: 24.9,
  fay: 47.9,
  ftoe: 12,
};
const LEANING_BACK = withHands(
  { ...SEATED_LEGS, lean: -15 },
  [5.5, 39],
  [4, 39],
);
const ON_THE_EDGE = withHands(
  { ...SEATED_LEGS, lean: 4 },
  [19.5, 39.6],
  [18, 39.6],
);
// Each way of sitting, and where I look while I'm sitting like that
const SITTINGS: [Pose, Look][] = [
  [SEATED, AHEAD],
  [LEANING_BACK, { view: "ahead", tilt: -6, ex: 0.3, ey: -0.2 }],
  [ON_THE_EDGE, AHEAD],
];
const GLANCES: Look[] = [
  // Along the line, at my name
  { view: "ahead", tilt: 4, ex: 0.5, ey: 0.1 },
  // Up at the sky
  { view: "three", tilt: -18, ex: 0.2, ey: -0.5 },
  // Out at you
  { view: "front", tilt: 0, ex: 0, ey: 0.1 },
  // Over my shoulder
  { view: "back", tilt: -4, ex: -0.4, ey: 0 },
];
const AT_MY_FEET: Look = { view: "ahead", tilt: 20, ex: 0.2, ey: 0.5 };
const SITTING_EVERY: Pt = [15000, 30000];
// Leaning back on my hands is my favourite: I pick it most, and stay longer
const SITTING_ODDS = [0.3, 0.55, 0.15];
const LEANING_BACK_FOR: Pt = [25000, 45000];
// Another way of sitting than the one I'm in
const nextSitting = (current: number) => {
  const odds = SITTING_ODDS.map((w, i) => (i === current ? 0 : w));
  let r = Math.random() * odds.reduce((a, w) => a + w, 0);
  return Math.max(
    0,
    odds.findIndex((w) => (r -= w) < 0),
  );
};
const GLANCE_EVERY: Pt = [5000, 12000];
const GLANCE_FOR: Pt = [1500, 3000];
const STILL_EVERY: Pt = [18000, 30000];
const STILL_FOR = 3000;
const SHIFT_MS = 800;
const between = ([lo, hi]: Pt) => lo + Math.random() * (hi - lo);

// Napping. When nobody's done anything for a while (no mouse, scrolling,
// keys or taps), I yawn and stretch, settle with my hands in my lap and
// nod off, chin on my chest, breathing slowly, z's floating up. Now and
// then my head dips lower and jerks back up. A click or a scroll wakes me:
// I jolt awake looking right at you, blink, and get back to swinging my legs.
const NAP_AFTER_MS = 90000;
const YAWN = withHands({ ...SEATED_LEGS, lean: -6 }, [19, -14], [15, -15]);
const SLUMP = pose({
  ...SEATED_LEGS,
  lean: 7,
  sh: -14,
  el: -40,
  fsh: -12,
  fel: -38,
});
const STARTLED = withHands(
  { ...SEATED_LEGS, lean: -5, hy: -1.4 },
  [24, 30],
  [22, 31],
);
const ASLEEP: Look = { view: "ahead", tilt: 24, ex: 0, ey: 0, shut: true };
const YAWNING: Look = { view: "front", tilt: -8, ex: 0, ey: 0, shut: true };
const WIDE_AWAKE: Look = { view: "front", tilt: 0, ex: 0, ey: 0, wide: true };
const NOD_OFF_MS = 3200;
const BREATH_MS = 3200;
const NOD_EVERY_MS = 7000;
const WAKE_MS = 2400;
// Left alone, I sleep for a while and wake up by myself, slowly
const SLEEP_FOR: Pt = [8000, 15000];
const STIR_MS = 3000;
// Nodding off and asleep, `ms` after I start; from however I was sitting
type Napping = { pose: Pose; look: Look; swing: number; zs: boolean };
const napAt = (ms: number, from: Pose): Napping => {
  if (ms < 900)
    return {
      pose: mix(from, SEATED, smooth(ms / 900)),
      look: AHEAD,
      swing: 1,
      zs: false,
    };
  if (ms < 1300) {
    const u = smooth((ms - 900) / 400);
    return {
      pose: mix(SEATED, YAWN, u),
      look: YAWNING,
      swing: 1 - u,
      zs: false,
    };
  }
  if (ms < 2100) return { pose: YAWN, look: YAWNING, swing: 0, zs: false };
  if (ms < NOD_OFF_MS) {
    const u = smooth((ms - 2100) / (NOD_OFF_MS - 2100));
    return {
      pose: mix(YAWN, SLUMP, u),
      look: { ...ASLEEP, tilt: 24 * u - 8 * (1 - u) },
      swing: 0,
      zs: false,
    };
  }
  // Asleep: slow breaths, and every so often a nod
  const t = ms - NOD_OFF_MS;
  const breath = Math.sin((t / BREATH_MS) * 2 * Math.PI);
  const c = t % NOD_EVERY_MS;
  const tilt =
    c > 4000 && c < 5000
      ? 24 + 8 * smooth((c - 4000) / 1000)
      : c >= 5000 && c < 5150
        ? 32 - 18 * ((c - 5000) / 150)
        : c >= 5150 && c < 6400
          ? 14 + 10 * smooth((c - 5150) / 1250)
          : 24;
  return {
    pose: {
      ...SLUMP,
      lean: SLUMP.lean + 1.2 * breath,
      hy: SLUMP.hy - 0.35 * ((breath + 1) / 2),
    },
    look: { ...ASLEEP, tilt },
    swing: 0,
    zs: true,
  };
};
// Woken, `ms` after the click
const wakeAt = (ms: number, from: Pose): Napping => {
  const at = (pose: Pose, look: Look, swing = 0) => ({
    pose,
    look,
    swing,
    zs: false,
  });
  if (ms < 140) return at(mix(from, STARTLED, ms / 140), WIDE_AWAKE);
  if (ms < 1000)
    return at(mix(STARTLED, SEATED, smooth((ms - 140) / 860)), WIDE_AWAKE);
  if (ms < 1130) return at(SEATED, { ...WIDE_AWAKE, wide: false, shut: true });
  if (ms < 1700) return at(SEATED, { view: "front", tilt: 0, ex: 0, ey: 0.1 });
  return at(SEATED, AHEAD, smooth((ms - 1700) / 700));
};

// Waking up by myself, `ms` after I stir: my head comes up slowly, a
// couple of sleepy blinks, a small stretch, and my legs start swinging
const SMALL_STRETCH = mix(SEATED, YAWN, 0.6);
const stirAt = (ms: number, from: Pose): Napping => {
  const at = (pose: Pose, look: Look, swing = 0) => ({
    pose,
    look,
    swing,
    zs: false,
  });
  if (ms < 900) {
    const u = smooth(ms / 900);
    return at(mix(from, SEATED, u), { ...ASLEEP, tilt: 24 - 22 * u });
  }
  const blink = (ms > 1050 && ms < 1170) || (ms > 1500 && ms < 1620);
  if (ms < 1650) return at(SEATED, { ...AHEAD, tilt: 2, shut: blink });
  if (ms < 2450) {
    const k = Math.sin(Math.PI * ((ms - 1650) / 800));
    return at(
      mix(SEATED, SMALL_STRETCH, k),
      k > 0.5 ? YAWNING : { ...AHEAD, tilt: -4 * k },
    );
  }
  return at(SEATED, AHEAD, smooth((ms - 2450) / (STIR_MS - 2450)));
};

// How often visitors come, once I'm sitting
const FIRST_VISIT_MS = 12000;
// Exploring: now and then when I'm bored, at most every minute and a half
const EXPLORE_EVERY_MS = 90000;
const EXPLORE_ODDS = 0.35;
// How often a trip ends with me jumping down to the work section
const DOWN_ODDS = 0.4;
// Falling, in px a second (squared)
const GRAVITY = 2600;
const MAX_FALL = 1500;
// Out of sight this long on a perch, and I go home
const GONE_FROM_PERCH_MS = 1500;
// Away from home: how often I get up to something, when I might nod off,
// and when I might head home
const STAND_EVERY: Pt = [2500, 6000];
const SIT_EVERY: Pt = [6000, 12000];
// How far off I notice your cursor, away from home
const AWAY_LOOK_PX = 220;
const LEAVE_MS = 350;
const AWAY_NAP_AFTER_MS = 60000;
const AWAY_SLEEP_FOR: Pt = [5000, 10000];
const HOME_AFTER_MS = 60000;
const VISIT_EVERY_MS: Pt = [30000, 45000];
const isNight = () => {
  const h = new Date().getHours();
  return h >= 20 || h < 6;
};

// Pokes. Tap me once and I rock on my seat; again and I rock harder and hang
// on to the edge; a third time and I slip off, and have to climb back up.
type Poked = { pose: Pose; look: Look; drop: number };
const AT_YOU: Look = { view: "front", tilt: 0, ex: 0, ey: 0.3 };
const LOOK_DOWN: Look = { view: "ahead", tilt: 18, ex: 0.2, ey: 0.5 };
// Hands off my lap and onto the edge beside me
const BRACE = withHands(
  { hy: 0, ax: 27.5, ay: 47.9, toe: 10, fax: 24.9, fay: 47.9, ftoe: 12 },
  [20.5, 39.4],
  [10.5, 39.4],
);
// Hips sliding off the front, hands still on the edge
const SLIP = withHands(
  {
    hx: 4.5,
    hy: 3,
    lean: -2,
    ax: 25,
    ay: 57,
    toe: 4,
    fax: 22.5,
    fay: 57.5,
    ftoe: 4,
  },
  [19.5, 40.2],
  [11.5, 40.2],
);
// Dropping: legs hanging, hands let go
const DROP = withHands(
  {
    hx: 5,
    hy: 3.5,
    lean: -5,
    ax: 21.5,
    ay: 61.5,
    toe: -6,
    fax: 19,
    fay: 61.5,
    ftoe: -6,
  },
  [21.5, 17],
  [11.5, 15.5],
);
// A rock on my seat that dies away: forward first, then back
const rock = (t: number, amp: number, period: number, decay: number) =>
  amp * Math.exp(-t / decay) * Math.sin(((2 * Math.PI) / period) * t);
// Leaning one way, my legs shift the other a touch to balance
const balanced = (p: Pose, lean: number): Pose => ({
  ...p,
  lean: p.lean + lean,
  ax: p.ax - lean * 0.14,
  fax: p.fax - lean * 0.14,
  ay: p.ay + lean * 0.06,
  fay: p.fay + lean * 0.06,
});
const lookWith = (lean: number): Look => ({
  view: "ahead",
  tilt: clamp(lean * 1.3, -6, 16),
  ex: 0.25,
  ey: 0.2 + clamp(lean * 0.03, 0, 0.3),
});
// A wobble, `amp` degrees at first. With `grip` my hands stay on the edge
// till it's over; after `glanceAt` I look at you.
const wobble =
  (amp: number, ms: number, grip: boolean, glanceAt: number) =>
  (t: number): Poked | null => {
    if (t >= ms) return null;
    const lean = rock(t, amp, 620, amp > 7 ? 520 : 380);
    const on = clamp(t / 110, 0, 1);
    const off = grip
      ? clamp((ms - t) / 350, 0, 1)
      : Math.exp(-Math.max(0, t - 250) / 260);
    return {
      pose: balanced(mix(SEATED, BRACE, smooth(on * off)), lean),
      look: t > glanceAt ? AT_YOU : lookWith(lean),
      drop: 0,
    };
  };
// Tipping forward, overbalancing, slipping off and dropping out of sight
const FALL_MS = 1150;
const fall = (t: number): Poked | null => {
  if (t >= FALL_MS) return null;
  if (t < 280) {
    const lean = 13 * smooth(t / 280);
    return {
      pose: balanced(mix(SEATED, BRACE, clamp(t / 90, 0, 1)), lean),
      look: lookWith(lean),
      drop: 0,
    };
  }
  if (t < 540) {
    const u = smooth((t - 280) / 260);
    return {
      pose: mix(balanced(BRACE, 13), SLIP, u),
      look: u < 0.35 ? LOOK_DOWN : AT_YOU,
      drop: 0,
    };
  }
  const s = (t - 540) / 1000;
  return {
    pose: mix(SLIP, DROP, smooth(clamp(s * 5, 0, 1))),
    look: AT_YOU,
    drop: 300 * s * s,
  };
};
const POKES = [wobble(5, 1500, false, 850), wobble(10, 2200, true, 1100), fall];
// Taps this close together count up
const POKE_WINDOW_MS = 3000;
// Gone this long after falling, before I peek back over
const GONE_MS = 700;
const OUT_OF_SIGHT = hang(60);

type Joints = Record<string, string>;

// Rounded, so the server and the browser write the same numbers
const f = (n: number) => Number(n.toFixed(2));

// Standing at a spot on the line, facing one way
const placeAt = (hip: number, dir: 1 | -1) =>
  dir < 0
    ? `translate(${f(hip + HIP.x)} 0) scale(-1 1)`
    : `translate(${f(hip - HIP.x)} 0)`;
const PLACE_HOME = placeAt(HOME, -1);

// Every joint's transform for a pose. `swing` is added to each shin once
// seated, out of step between the legs.
const jointsFor = (p: Pose, swing = 0): Joints => {
  const hipX = HIP.x + p.hx;
  const hipY = HIP.y + p.hy;
  const leg = (dx: number, ax: number, ay: number, toe: number, s: number) => {
    const { thigh, shin } = solveLeg(hipX + dx, hipY, ax, ay);
    const shinAbs = shin + s;
    return {
      thigh: `translate(${f(hipX + dx)} ${f(hipY)}) rotate(${f(thigh)})`,
      shin: `translate(0 ${f(THIGH_LEN)}) rotate(${f(shinAbs - thigh)})`,
      foot: `rotate(${f(toe + s * 0.4 - shinAbs)} 0 ${f(SHIN_LEN)})`,
    };
  };
  const arm = (dx: number, sh: number, el: number) => ({
    sh: `translate(${f(SHOULDER.x + dx)} ${f(SHOULDER.y)}) rotate(${f(sh - p.lean)})`,
    el: `translate(0 ${f(UPPER_ARM_LEN)}) rotate(${f(el)})`,
  });
  const near = leg(0, p.ax, p.ay, p.toe, swing);
  const far = leg(FAR_HIP_DX, p.fax, p.fay, p.ftoe, -swing);
  const nArm = arm(0, p.sh, p.el);
  const fArm = arm(FAR_SHOULDER_DX, p.fsh, p.fel);
  return {
    upper: `translate(${f(p.hx)} ${f(p.hy)}) rotate(${f(p.lean)} ${f(HIP.x)} ${f(HIP.y)})`,
    nSh: nArm.sh,
    nEl: nArm.el,
    fSh: fArm.sh,
    fEl: fArm.el,
    nThigh: near.thigh,
    nShin: near.shin,
    nFoot: near.foot,
    fThigh: far.thigh,
    fShin: far.shin,
    fFoot: far.foot,
  };
};

const INITIAL = jointsFor(STAND);
// The joints drawn before any script runs: standing, unless told otherwise
const Initial = createContext<Joints>(INITIAL);

// A limb from one point to another, round at both ends and tapering
const limb = (a: Pt, b: Pt, ra: number, rb: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
  const nx = -(b[1] - a[1]) / l;
  const ny = (b[0] - a[0]) / l;
  const at = (q: Pt, r: number, s: number) =>
    `${f(q[0] + nx * r * s)} ${f(q[1] + ny * r * s)}`;
  return `M${at(a, ra, 1)} L${at(b, rb, 1)} A${rb} ${rb} 0 0 0 ${at(b, rb, -1)} L${at(a, ra, -1)} A${ra} ${ra} 0 0 0 ${at(a, ra, 1)} Z`;
};
// A T-shirt sleeve: round over the shoulder, a flat hem
const sleeve = (a: Pt, b: Pt, ra: number, rb: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
  const nx = -(b[1] - a[1]) / l;
  const ny = (b[0] - a[0]) / l;
  const at = (q: Pt, r: number, s: number) =>
    `${f(q[0] + nx * r * s)} ${f(q[1] + ny * r * s)}`;
  return `M${at(a, ra, 1)} L${at(b, rb, 1)} L${at(b, rb, -1)} L${at(a, ra, -1)} A${ra} ${ra} 0 0 0 ${at(a, ra, 1)} Z`;
};

// Every front-on part's outline, and where the torso and head sit
const frontFor = (q: Front) => {
  const d: Record<string, string> = {};
  [0, 1].forEach((i) => {
    const hip: Pt = [FRONT_HIPS[i], FRONT_HIP_Y + q.ty];
    const sh: Pt = [FRONT_SHOULDERS[i], FRONT_SHOULDER_Y + q.ty];
    const [k, a, e, h] = [q.knee[i], q.ank[i], q.elb[i], q.hand[i]];
    const out = i ? 1 : -1;
    d[`th${i}`] = limb(hip, k, 2, 1.7);
    d[`sh${i}`] = limb(k, a, 1.7, 1.4);
    d[`shoe${i}`] = limb(
      [a[0] - out * 0.6, a[1] + 0.6],
      [a[0] + out * 1.6, a[1] + 0.9],
      1.3,
      1.4,
    );
    d[`ua${i}`] = limb(sh, e, 1.25, 1.05);
    d[`fa${i}`] = limb(e, h, 0.95, 0.85);
    d[`hand${i}`] = limb(h, h, 1.2, 1.2);
    d[`sl${i}`] = sleeve(
      [sh[0] - out * 0.6, sh[1] + 0.2],
      [sh[0] + (e[0] - sh[0]) * 0.5, sh[1] + (e[1] - sh[1]) * 0.5],
      2,
      1.8,
    );
  });
  return {
    d,
    torso: `translate(0 ${f(q.ty)})`,
    head: `translate(0 ${f(q.ty + 1.6)}) rotate(${f(q.tilt)} ${NECK_PIVOT.x} ${NECK_PIVOT.y - 1.6})`,
  };
};
const INITIAL_FRONT = frontFor(CLIMB[0][1]);

// Drawing passes: the silhouette stroke behind, or the fill on top
type Pass = "outline" | "fill";
const Part = ({
  d,
  pass,
  width = OUTLINE,
}: {
  d: string;
  pass: Pass;
  width?: number;
}) =>
  pass === "outline" ? (
    <path d={d} strokeWidth={width} />
  ) : (
    <path d={d} className={fill} stroke="none" />
  );

const Detail = ({ d, pass }: { d: string; pass: Pass }) =>
  pass === "fill" ? <path d={d} strokeWidth={DETAIL} /> : null;

const Leg = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => {
  const at = useContext(Initial);
  return (
    <g data-j={`${side}Thigh`} transform={at[`${side}Thigh`]}>
      <Part d={THIGH} pass={pass} />
      <g data-j={`${side}Shin`} transform={at[`${side}Shin`]}>
        <Part d={SHIN} pass={pass} />
        <g data-j={`${side}Foot`} transform={at[`${side}Foot`]}>
          <Part d={SHOE} pass={pass} />
          <Detail d={CUFF} pass={pass} />
        </g>
      </g>
    </g>
  );
};

const Arm = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => {
  const at = useContext(Initial);
  return (
    <g data-j={`${side}Sh`} transform={at[`${side}Sh`]}>
      <g data-j={`${side}El`} transform={at[`${side}El`]}>
        <Part d={FOREARM} pass={pass} width={ARM_OUTLINE} />
      </g>
      {/* The upper arm over the elbow */}
      <Part d={UPPER_ARM} pass={pass} width={ARM_OUTLINE} />
      <Detail d={SLEEVE} pass={pass} />
    </g>
  );
};

const Upper = ({ children }: { children: React.ReactNode }) => (
  <g data-j="upper" transform={useContext(Initial).upper}>
    {children}
  </g>
);

// Eyes are tiny strokes; they blink, and drift toward what I'm looking at
const Eyes = ({ at }: { at: [number, number][] }) => (
  <g data-eyes>
    <g
      data-open
      className="sitting-me-eyes"
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    >
      {at.map(([x, y]) => (
        <path
          key={x}
          d={`M${x - 0.1} ${y - 0.1} L${x + 0.1} ${y + 0.1}`}
          strokeWidth={1.2}
        />
      ))}
    </g>
    {/* Shut: little arcs */}
    <g data-shut display="none">
      {at.map(([x, y]) => (
        <path
          key={x}
          d={`M${x - 0.7} ${y - 0.1} Q${x} ${y + 0.6} ${x + 0.7} ${y - 0.1}`}
          strokeWidth={0.7}
        />
      ))}
    </g>
  </g>
);

const ThreeQuarter = () => (
  <>
    <path d={HEAD_THREE} className={fill} strokeWidth={1.1} />
    <path d={HAIR_THREE} fill="currentColor" stroke="none" />
    <path d={EAR_THREE} className={fill} strokeWidth={0.9} />
    <path d={TUFT_THREE} strokeWidth={DETAIL} />
    <Eyes
      at={[
        [15.8, 11.1],
        [18.3, 11.1],
      ]}
    />
  </>
);

// One drawing per angle; only the one I'm looking from is shown
const Head = ({
  kind,
  view,
  transform,
}: {
  kind: "side" | "front";
  view: View;
  transform: string;
}) => (
  <g data-head={kind} transform={transform}>
    <g data-view="ahead" display={view === "ahead" ? undefined : "none"}>
      <path d={HEAD_AHEAD} className={fill} strokeWidth={1.1} />
      <path d={HAIR_AHEAD} fill="currentColor" stroke="none" />
      <path d={TUFT_AHEAD} strokeWidth={DETAIL} />
      <Eyes at={[[18.2, 10.5]]} />
    </g>
    <g data-view="three" display={view === "three" ? undefined : "none"}>
      <ThreeQuarter />
    </g>
    <g data-view="front" display={view === "front" ? undefined : "none"}>
      <path d={EAR_LEFT} className={fill} strokeWidth={1} />
      <path d={EAR_RIGHT} className={fill} strokeWidth={1} />
      <path d={HEAD_FRONT} className={fill} strokeWidth={1.1} />
      <path d={HAIR_FRONT} fill="currentColor" stroke="none" />
      <Eyes
        at={[
          [13.6, 11.3],
          [17, 11.3],
        ]}
      />
    </g>
    {/* From behind, on the ladder */}
    <g data-view="behind" display={view === "behind" ? undefined : "none"}>
      <path d={EAR_LEFT} className={fill} strokeWidth={1} />
      <path d={EAR_RIGHT} className={fill} strokeWidth={1} />
      <path d={HEAD_FRONT} className={fill} strokeWidth={1.1} />
      <path d={HAIR_BEHIND} fill="currentColor" stroke="none" />
    </g>
    {/* Looking back over my shoulder: the three-quarter view, mirrored */}
    <g data-view="back" display={view === "back" ? undefined : "none"}>
      <g transform="translate(30.6 0) scale(-1 1)">
        <ThreeQuarter />
      </g>
    </g>
  </g>
);

// Me side-on, facing right (flip the group to face left). Anything I'm
// holding goes in `children`, drawn in front of me.
export const SideBody = ({
  initial,
  children,
}: {
  initial?: Pose;
  children?: React.ReactNode;
}) => (
  <Initial.Provider value={initial ? jointsFor(initial) : INITIAL}>
    {/* The far arm and leg, whole, behind everything */}
    <Upper>
      <Arm side="f" pass="outline" />
      <Arm side="f" pass="fill" />
    </Upper>
    <Leg side="f" pass="outline" />
    <Leg side="f" pass="fill" />

    {/* Every silhouette stroke, then every fill, so they merge */}
    <Leg side="n" pass="outline" />
    <Upper>
      <Part d={NECK} pass="outline" />
      <Part d={SHIRT} pass="outline" />
    </Upper>
    <Leg side="n" pass="fill" />
    <Upper>
      <Part d={NECK} pass="fill" />
      <Part d={SHIRT} pass="fill" />
      <path d={WAIST} strokeWidth={DETAIL} />

      {/* The near arm, over the body */}
      <Arm side="n" pass="outline" />
      <Arm side="n" pass="fill" />

      <Head kind="side" view="ahead" transform="translate(0 1.6)" />
    </Upper>
    {children}
  </Initial.Provider>
);

// Posing a drawn <SideBody />, for the little cameos around the site: set
// its joints, and where it's looking
export const sideRig = (root: Element) => {
  const nodes = new Map<string, Element[]>();
  root.querySelectorAll("[data-j]").forEach((el) => {
    const key = el.getAttribute("data-j")!;
    nodes.set(key, [...(nodes.get(key) ?? []), el]);
  });
  const head = root.querySelector('[data-head="side"]')!;
  const views = new Map(
    VIEWS.map((v) => [v, head.querySelector(`[data-view="${v}"]`)!]),
  );
  const eyes = head.querySelectorAll("[data-eyes]");
  const openEyes = head.querySelectorAll("[data-open]");
  const shutEyes = head.querySelectorAll("[data-shut]");
  return {
    pose: (p: Pose, swing = 0) => {
      const joints = jointsFor(p, swing);
      nodes.forEach((els, key) =>
        els.forEach((el) => el.setAttribute("transform", joints[key])),
      );
    },
    look: (l: Look) => {
      head.setAttribute(
        "transform",
        `translate(0 1.6) rotate(${f(l.tilt)} ${NECK_PIVOT.x} ${NECK_PIVOT.y - 1.6})`,
      );
      views.forEach((el, v) =>
        v === l.view
          ? el.removeAttribute("display")
          : el.setAttribute("display", "none"),
      );
      eyes.forEach((el) =>
        el.setAttribute("transform", `translate(${f(l.ex)} ${f(l.ey)})`),
      );
      openEyes.forEach((el) =>
        el.setAttribute("display", l.shut ? "none" : "inline"),
      );
      shutEyes.forEach((el) =>
        el.setAttribute("display", l.shut ? "inline" : "none"),
      );
    },
  };
};
export {
  AHEAD,
  Head,
  HIP,
  SEATED,
  SEATED_LEGS,
  SWING_DEG,
  SWING_PERIOD,
  fill as FIGURE_FILL,
  handAt,
  mix,
  pose,
  smooth,
  withHands,
};
export type { Look, Pose };

// The front-on body, for climbing up
const FrontPart = ({
  k,
  pass,
  width = OUTLINE,
}: {
  k: string;
  pass: Pass;
  width?: number;
}) =>
  pass === "outline" ? (
    <path data-fp={k} d={INITIAL_FRONT.d[k]} strokeWidth={width} />
  ) : (
    <path data-fp={k} d={INITIAL_FRONT.d[k]} className={fill} stroke="none" />
  );

const FrontTorso = ({ pass }: { pass: Pass }) => (
  <g data-ft transform={INITIAL_FRONT.torso}>
    <Part d={NECK} pass={pass} />
    <Part d={SHIRT_FRONT} pass={pass} />
    {pass === "fill" && (
      <>
        <path d={WAIST_FRONT} strokeWidth={DETAIL} />
        <path d={COLLAR} strokeWidth={DETAIL} />
      </>
    )}
  </g>
);

const FrontBody = () => (
  <g data-body="front">
    {[0, 1].map((i) =>
      ["th", "sh", "shoe"].map((p) => (
        <FrontPart key={p + i} k={p + i} pass="outline" />
      )),
    )}
    {/* Arms at my sides, behind the shirt */}
    {[0, 1].map((i) => (
      <g key={i}>
        <FrontPart k={`ua${i}`} pass="outline" width={ARM_OUTLINE} />
        <FrontPart k={`fa${i}`} pass="outline" width={ARM_OUTLINE} />
        <FrontPart k={`hand${i}`} pass="outline" width={1.6} />
        <FrontPart k={`ua${i}`} pass="fill" />
        <FrontPart k={`fa${i}`} pass="fill" />
        <FrontPart k={`hand${i}`} pass="fill" />
      </g>
    ))}
    {/* The T-shirt, sleeves and all, merged into one shape */}
    <FrontPart k="sl0" pass="outline" />
    <FrontPart k="sl1" pass="outline" />
    <FrontTorso pass="outline" />
    {[0, 1].map((i) =>
      ["th", "sh", "shoe"].map((p) => (
        <FrontPart key={p + i} k={p + i} pass="fill" />
      )),
    )}
    <FrontPart k="sl0" pass="fill" />
    <FrontPart k="sl1" pass="fill" />
    <FrontTorso pass="fill" />
    <Head kind="front" view="front" transform={INITIAL_FRONT.head} />
  </g>
);

// The paper plane, nose to the left, drawn like me: outline behind, fill on top
const PLANE_WING = "M-11 0 L11 -5.2 L5 0 Z";
const PLANE_KEEL = "M-11 0 L5 0 L9 3.4 Z";
const PaperPlane = () => (
  <>
    <path d={PLANE_KEEL} strokeWidth={1.9} />
    <path d={PLANE_WING} strokeWidth={1.9} />
    <path d={PLANE_KEEL} className={fill} stroke="none" />
    <path d={PLANE_WING} className={fill} stroke="none" />
    <path d="M-11 0 L5 0" strokeWidth={DETAIL} />
  </>
);

// The toy car: a 911 Turbo S, nose to the left, drawn 120 long in its own
// units with its wheels on y = CAR_GROUND. `data-wheel` turns as it rolls.
const CAR_SCALE = 0.36;
const CAR_LEN = 120;
const CAR_GROUND = 44.3;
const CAR_TALL = (CAR_GROUND - 10) * CAR_SCALE;
const CAR_WHEEL_R = 8.9 * CAR_SCALE;
const CAR_BODY =
  "M4 40.2 C1.5 40.2 0.2 39.6 0 38.4 C-0.2 36.8 -0.1 35.4 0.4 34.4 C2.6 31.2 6 28.4 9.6 26.6 C12.4 25 14.6 23.2 17 22.6 C24 21.8 32 21 39 20.1 C45.5 17.2 51.5 13.6 57.4 11.4 C61 10.3 63.5 10 66 10 C72 10 78 10.8 83 12.1 C92 14.4 103 18.3 112 21.4 C115 22.4 117.6 23.4 118.8 24.6 C119.8 27 120.2 30.5 120 33.5 C119.9 36 119.6 38.2 118.6 39.6 C117 39.9 110 39.8 103.64 39.8 A10.6 10.6 0 1 0 84.36 39.8 L35.03 40.2 A10.4 10.4 0 1 0 16.57 40.2 Z";
const CAR_LINES = [
  "M46.6 20.9 C50 17.6 53.5 14.4 57.4 12.6 C61 11.4 64 11.2 67 11.3 C74 11.6 82 13.4 88 15.8 C90 16.6 91.6 17.6 92.2 18.6 C88 19.1 80 19.5 74 19.8 Z",
  "M75.4 12.4 L74.2 19.8",
  "M47.6 21.4 C46.6 26 46.4 32 46.8 38.2",
  "M75.2 20.2 C76.4 25 76.2 30.5 74 34.4 C72.6 36.6 70.6 37.9 68.6 38.3 L46.8 38.4",
  "M67.8 25.2 L72.4 24.9",
  "M13.2 30.3 L16.8 30.2",
  "M97.8 24.6 C100.6 23.6 103.6 23.3 106 23.4",
  "M110.4 35.4 L118.4 34.2 L118 38.2 L111 38.4 Z",
  "M1.2 35.6 L5.6 35.7 L6 38.6 L1.4 38.6 Z",
];
const CAR_WHEELS: Pt[] = [
  [25.8, 35.4],
  [94, 35.4],
];
const CAR_SPOKES =
  "M0.00 -1.90L0.00 -6.90 M1.12 -1.54L4.06 -5.58 M1.81 -0.59L6.56 -2.13 M1.81 0.59L6.56 2.13 M1.12 1.54L4.06 5.58 M0.00 1.90L0.00 6.90 M-1.12 1.54L-4.06 5.58 M-1.81 0.59L-6.56 2.13 M-1.81 -0.59L-6.56 -2.13 M-1.12 -1.54L-4.06 -5.58";
const ToyCar = () => (
  <g strokeWidth={2.6}>
    <path d={CAR_BODY} className={fill} />
    <g strokeWidth={1.4}>
      {CAR_LINES.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M36.2 39.3 L84 39.1" strokeWidth={1} />
      <path d="M106.4 23.8 C110 23.9 114 24.1 117.8 24.6" strokeWidth={2} />
      <path d="M1.9 37.1 L5.7 37.2" strokeWidth={0.8} />
    </g>
    <ellipse
      cx={34.2}
      cy={23.6}
      rx={2.5}
      ry={1.6}
      strokeWidth={1.2}
      className={fill}
    />
    <ellipse
      cx={13.6}
      cy={26.6}
      rx={3.9}
      ry={2.2}
      transform="rotate(-26 13.6 26.6)"
      strokeWidth={1.4}
      className={fill}
    />
    <path
      d="M47.2 22.6 C46.6 21 47.4 19.2 49.6 18.8 C51.6 18.5 53.6 19.2 53.8 20.6 C53.9 21.8 52.4 22.6 50.4 22.6 Z"
      strokeWidth={1.3}
      className={fill}
    />
    {CAR_WHEELS.map(([x, y]) => (
      <g key={x} data-wheel={`${x} ${y}`} transform={`translate(${x} ${y})`}>
        <circle r={8.9} className={fill} />
        <circle r={7.1} strokeWidth={1.1} />
        <path d={CAR_SPOKES} strokeWidth={0.75} />
        <circle r={1.7} strokeWidth={0.9} />
      </g>
    ))}
  </g>
);

// A little propeller plane, nose to the left, with a faint trail behind it
// and its propeller a blur of two blades
const FLYBY_BODY =
  "M-12 0 C-12 -2.4 -9 -3.2 -4.5 -3.2 L6.5 -2.6 L10.4 -7.4 L12.6 -7.4 L11.8 -1.8 C11.8 0.4 10.2 1.2 7 1.2 L-7.5 1.7 C-10.3 1.7 -12 1.2 -12 0 Z";
const FLYBY_WING = "M-4 0.4 L2 0.4 L4.8 4.6 L2.6 4.6 Z";
const FLYBY_TAIL = "M7.4 -1.6 L11 -1.6 L12.4 0.4 L10.4 0.4 Z";
const Flyby = () => (
  <>
    <path
      d="M13 -1 L73 -2.4"
      strokeWidth={0.7}
      strokeDasharray="1.2 3"
      opacity={0.45}
    />
    <path d={FLYBY_TAIL} strokeWidth={2} />
    <path d={FLYBY_BODY} strokeWidth={2} />
    <path d={FLYBY_WING} strokeWidth={2} />
    <path d={FLYBY_TAIL} className={fill} stroke="none" />
    <path d={FLYBY_BODY} className={fill} stroke="none" />
    <path d={FLYBY_WING} className={fill} stroke="none" />
    <path d="M-6.4 -3.1 C-5.4 -5.4 -2 -5.6 -0.6 -3.1" strokeWidth={DETAIL} />
    <path d="M-2 -0.8 h.1 M1 -0.9 h.1 M4 -1 h.1" strokeWidth={1.1} />
    <path data-blade="long" d="M-12.8 -4.2 L-12.8 4.2" strokeWidth={1} />
    <path
      data-blade="short"
      d="M-12.8 -1.6 L-12.8 1.6"
      strokeWidth={1}
      display="none"
    />
  </>
);

// The butterfly: wings fold and open (scaled across), fast in flight and
// slowly at rest
const WING_UP = "M0 0 C1.6 -4.2 6.2 -6 6.8 -2.6 C7.1 -0.6 3.4 0.4 0 0 Z";
const WING_LOW = "M0 0.3 C3 0.6 5 2.6 4 4.3 C2.8 5.6 0.8 3 0 0.3 Z";
const ButterflyWing = ({ side }: { side: "r" | "l" }) => (
  <g data-wing={side}>
    <path d={WING_UP} strokeWidth={1.3} />
    <path d={WING_LOW} strokeWidth={1.3} />
    <path d={WING_UP} className={fill} stroke="none" />
    <path d={WING_LOW} className={fill} stroke="none" />
    <path d="M2.6 -2.2 h.1" strokeWidth={1.1} />
  </g>
);
const Butterfly = () => (
  <g transform="scale(0.8)">
    <ButterflyWing side="r" />
    <ButterflyWing side="l" />
    <path d="M0 -2 L0 3.4" strokeWidth={1.5} />
    <path
      d="M0 -2 Q-.6 -4.4 -1.8 -5 M0 -2 Q.6 -4.4 1.8 -5"
      strokeWidth={0.55}
    />
  </g>
);

// The bird, side on with its beak to the left. Perched it has legs and a
// folded wing; flying, a wing that beats.
const BIRD_BODY =
  "M-1.2 -1.4 C1.2 -2.6 4 -2 5 -0.4 L8.2 -1.4 L7.6 0.6 L5 0.8 C3.6 2.8 -0.4 3 -2 1.6 C-3 0.6 -2.6 -0.6 -1.2 -1.4 Z";
const BIRD_HEAD =
  "M-3.2 -5.6 C-1.4 -5.8 -0.2 -4.6 -0.2 -3.2 C-0.2 -1.8 -1.4 -0.8 -3 -0.8 C-4.6 -0.8 -5.4 -2 -5.3 -3.3 C-5.2 -4.6 -4.4 -5.5 -3.2 -5.6 Z";
const Bird = () => (
  <g data-bird-body>
    <path
      data-bird-perched
      d="M0.6 2.4 L0.3 4.6 M2 2.4 L2.2 4.6"
      strokeWidth={DETAIL}
    />
    <path d={BIRD_BODY} strokeWidth={1.5} />
    <path d={BIRD_HEAD} strokeWidth={1.5} />
    <path d={BIRD_BODY} className={fill} stroke="none" />
    <path d={BIRD_HEAD} className={fill} stroke="none" />
    <path
      data-bird-perched
      d="M0 -0.6 C1.4 -1.8 3.6 -1.4 4.8 0.2"
      strokeWidth={DETAIL}
    />
    <g data-bird-flying>
      <path data-bird-wing strokeWidth={1.3} />
      <path data-bird-wing className={fill} stroke="none" />
    </g>
    <g data-bird-head>
      <path
        d="M-5.2 -3.6 L-7 -3 L-5.2 -2.5"
        strokeWidth={0.9}
        fill="currentColor"
      />
      <path d="M-3.4 -3.6 h.1" strokeWidth={1.2} />
    </g>
  </g>
);

// The dragonfly: a long thin body and glassy wings that flicker
const Dragonfly = () => (
  <g transform="scale(0.85)">
    {[-1.6, -0.2].map((cx) => (
      <ellipse
        key={cx}
        data-dragonfly-wing={cx}
        cx={0}
        cy={-4.2}
        rx={1.3}
        ry={4.4}
        strokeWidth={0.6}
        fill="currentColor"
        fillOpacity={0.12}
      />
    ))}
    <path d="M-4 0 L8.5 0.4" strokeWidth={1.4} />
    <circle cx={-5.2} cy={0} r={1.6} className={fill} strokeWidth={1} />
  </g>
);

// The z's floating up while I nap
const Zs = () => (
  <g data-zs display="none" fill="currentColor" stroke="none">
    {[0, 1, 2].map((i) => (
      <text key={i} data-z className="font-semibold">
        z
      </text>
    ))}
  </g>
);

// A shooting star: a bright point, its tail fading back the way it came
const ShootingStar = ({ tail }: { tail: string }) => (
  <>
    <path d="M0 -0.8 L70 0 L0 0.8 Z" fill={`url(#${tail})`} stroke="none" />
    <path d="M-3.2 0 L3.2 0 M0 -3.2 L0 3.2" strokeWidth={0.9} />
    <circle r={1.3} fill="currentColor" stroke="none" />
  </>
);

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
      const ledge = row?.current?.parentElement;
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!ledge || !scale) return -560;
      return (ledge.getBoundingClientRect().left - box.left) / scale - 30;
    };
    // The first logo in the work section that's below `y` and on screen
    const firstTile = (y: number) =>
      Array.from(
        document.querySelectorAll<HTMLElement>('[data-perch="tile"]'),
      ).find((el) => {
        const t = el.getBoundingClientRect();
        return t.width > 0 && t.top > y && t.bottom < window.innerHeight - 10;
      }) ?? null;
    // Exploring: the project cards, held still while I'm down there
    const holdCards = (on: boolean) =>
      window.dispatchEvent(new CustomEvent(CARDS_EVENT, { detail: on }));
    // The drawings I might poke, and one card's left edge when I set off,
    // so I can ride along if they're dragged while I'm on them
    let walkStages: (HTMLElement | null)[] = [];
    let walkRef: { el: HTMLElement; left: number } | null = null;
    const measureWalk = (): Walk | null => {
      const cardsEl = document.querySelector<HTMLElement>("[data-cards]");
      const box = svg.getBoundingClientRect();
      const scale = box.width / LINE_END;
      if (!cardsEl || !scale) return null;
      const r = cardsEl.getBoundingClientRect();
      // Only when the cards are on screen with me
      if (box.top < 64 || r.top > window.innerHeight - 80) return null;
      const X = (px: number) => (px - box.left) / scale;
      // Not where the carousel fades out at its edges
      const zone: Span = [
        X(r.left + r.width * 0.2),
        X(r.right - r.width * 0.2),
      ];
      const cards = Array.from(
        cardsEl.querySelectorAll<HTMLElement>("[data-hairline]"),
      )
        .map((stage) => ({ stage, card: stage.parentElement! }))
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

    // The X and LinkedIn, for when I'm bored. I move the box each one sits
    // in, so the link itself still works while it spins or hops.
    const linkNamed = (name: string) => {
      const a = Array.from(row?.current?.querySelectorAll("a") ?? []).find(
        (el) => el.textContent?.trim() === name,
      );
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
    const xLink = () => linkNamed("X");
    const liLink = () => linkNamed("LinkedIn");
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
    // and never smaller than a fingertip
    const followHit = () => {
      const on = pokeable || grabbable;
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
      const ledge = row?.current?.parentElement;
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
      const cardsEl = document.querySelector<HTMLElement>("[data-cards]");
      if (cardsEl) {
        const z = cardsEl.getBoundingClientRect();
        const lo = z.left + z.width * 0.2;
        const hi = z.right - z.width * 0.2;
        cardsEl
          .querySelectorAll<HTMLElement>("[data-hairline]")
          .forEach((stage) => {
            const el = stage.parentElement!;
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
      document.querySelectorAll<HTMLElement>("[data-perch]").forEach((el) => {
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
    hit.addEventListener("pointerdown", onDown);
    hit.addEventListener("pointermove", onDrag);
    hit.addEventListener("pointerup", onUp);
    hit.addEventListener("pointercancel", onUp);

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
          document.querySelectorAll<HTMLElement>(
            "[data-cards] [data-hairline]",
          ),
        )
          .map((st) => st.parentElement!)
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
      const z = document.querySelector("[data-cards]")?.getBoundingClientRect();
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
        const z = document
          .querySelector("[data-cards]")
          ?.getBoundingClientRect();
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
      const ledge = row?.current?.parentElement;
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
      if (a.el.matches('[data-perch="tile"]')) {
        const logo = a.el.querySelector<HTMLElement>('[role="img"]');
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
          document.querySelectorAll<HTMLElement>('[data-perch="tile"]'),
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
        const stage = a.el.querySelector<HTMLElement>("[data-hairline]");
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
        .querySelector('[data-perch="footer"]')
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
      hit.removeEventListener("pointermove", onDrag);
      hit.removeEventListener("pointerup", onUp);
      hit.removeEventListener("pointercancel", onUp);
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
