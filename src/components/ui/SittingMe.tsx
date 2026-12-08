"use client";

import { useReducedMotion } from "framer-motion";
import { type RefObject, useEffect, useId, useRef } from "react";

import {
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
type View = "ahead" | "three" | "front" | "back";
const VIEWS: View[] = ["ahead", "three", "front", "back"];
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
  // Look one way, then the other
  [1100, hang(26, { head: "three", tilt: -3 })],
  [1750, hang(26, { head: "back", tilt: 3 })],
  // Duck a little, hands slap onto the edge
  [
    2350,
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
    2700,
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
    3000,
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
    3340,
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
    3640,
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
  [3980, STOOD],
  // Turn my head toward the links
  [4280, { ...STOOD, head: "three" }],
];
const CLIMB_END = CLIMB[CLIMB.length - 1][0];
// Then a beat before turning side-on
export const CLIMB_MS = CLIMB_END + 260;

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
    [400, () => at(STAND, HOME, -1, null)],
    // Turn round to the end and reach behind it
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
type Look = { view: View; tilt: number; ex: number; ey: number };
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
};
type Act = [number, (u: number) => Scene];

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

const sampleActs = (acts: Act[], ms: number): Scene | null => {
  let t = ms;
  for (const [dur, fn] of acts) {
    if (t < dur) return fn(clamp(t / dur, 0, 1));
    t -= dur;
  }
  return null;
};

// How often visitors come, once I'm sitting
const FIRST_VISIT_MS = 12000;
const VISIT_EVERY_MS: Pt = [45000, 60000];
const isNight = () => {
  const h = new Date().getHours();
  return h >= 20 || h < 6;
};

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

const Leg = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => (
  <g data-j={`${side}Thigh`} transform={INITIAL[`${side}Thigh`]}>
    <Part d={THIGH} pass={pass} />
    <g data-j={`${side}Shin`} transform={INITIAL[`${side}Shin`]}>
      <Part d={SHIN} pass={pass} />
      <g data-j={`${side}Foot`} transform={INITIAL[`${side}Foot`]}>
        <Part d={SHOE} pass={pass} />
        <Detail d={CUFF} pass={pass} />
      </g>
    </g>
  </g>
);

const Arm = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => (
  <g data-j={`${side}Sh`} transform={INITIAL[`${side}Sh`]}>
    <g data-j={`${side}El`} transform={INITIAL[`${side}El`]}>
      <Part d={FOREARM} pass={pass} width={ARM_OUTLINE} />
    </g>
    {/* The upper arm over the elbow */}
    <Part d={UPPER_ARM} pass={pass} width={ARM_OUTLINE} />
    <Detail d={SLEEVE} pass={pass} />
  </g>
);

const Upper = ({ children }: { children: React.ReactNode }) => (
  <g data-j="upper" transform={INITIAL.upper}>
    {children}
  </g>
);

// Eyes are tiny strokes; they blink, and drift toward what I'm looking at
const Eyes = ({ at }: { at: [number, number][] }) => (
  <g data-eyes>
    <g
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
    {/* Looking back over my shoulder: the three-quarter view, mirrored */}
    <g data-view="back" display={view === "back" ? undefined : "none"}>
      <g transform="translate(30.6 0) scale(-1 1)">
        <ThreeQuarter />
      </g>
    </g>
  </g>
);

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
  // The row of links I haul out. It should sit on the line, ending left of
  // my box; I move it (transform and clip-path) while I haul it, and leave
  // it where it belongs.
  row?: RefObject<HTMLElement | null>;
  // Called once, when the row first comes into sight
  onRowShown?: () => void;
  className?: string;
};

export const SittingMe = ({ climbing, row, onRowShown, className }: Props) => {
  const reduceMotion = useReducedMotion();
  const svgRef = useRef<SVGSVGElement>(null);
  const clipId = `sitting-me-${useId().replace(/:/g, "")}`;
  const climbStart = useRef<number | null>(null);
  const shown = useRef(onRowShown);
  shown.current = onRowShown;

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
    const setFront = (on: boolean) => {
      if (on === showingFront) return;
      showingFront = on;
      front.setAttribute("display", on ? "inline" : "none");
      side.setAttribute("display", on ? "none" : "inline");
      if (on) root.setAttribute("clip-path", `url(#${clipId})`);
      else root.removeAttribute("clip-path");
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
    const lookAt = (p: Pose): Look => {
      const ctm = place.getScreenCTM();
      if (!pointer || !ctm) return AHEAD;
      const pt = svg.createSVGPoint();
      pt.x = HIP.x + p.hx;
      pt.y = NECK_PIVOT.y - 4 + p.hy;
      const centre = pt.matrixTransform(ctm);
      if (Math.hypot(pointer.x - centre.x, pointer.y - centre.y) > LOOK_PX)
        return AHEAD;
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
    let visit: { start: number; acts: Act[] } | null = null;
    let nextVisit: number | null = null;
    // One asked for from the command palette, waiting for its turn
    let wanted: Visitor | null = takeVisitorRequest();
    const onSummon = () => {
      wanted = takeVisitorRequest() ?? wanted;
    };
    window.addEventListener(VISITOR_EVENT, onSummon);
    const startVisit = (now: number) => {
      const kind =
        wanted ?? (isNight() && Math.random() < 0.5 ? "star" : "plane");
      wanted = null;
      if (kind === "star") return { start: now, acts: planStar() };
      return { start: now, acts: planPlane(measureLinks()) };
    };
    let swingAmp = 0;

    let frame = 0;
    const tick = () => {
      const now = performance.now();
      const climbed =
        climbStart.current === null ? null : now - climbStart.current;

      // Peeking and climbing up, front-on
      if (climbed === null || climbed < CLIMB_MS) {
        setFront(true);
        applyFront(sampleClimb(climbed ?? 0));
        frame = requestAnimationFrame(tick);
        return;
      }
      setFront(false);

      if (!geom) {
        geom = measure();
        steps = geom ? planHaul(geom.home) : [];
        haulEnd = haulLength(steps);
      }
      const t = climbed - CLIMB_MS;
      const beat = t < haulEnd ? sampleHaul(steps, t) : null;

      if (beat) {
        // Hauling the links out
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
      settleRow();
      const since = t - haulEnd;
      const settled = since > SIT_END;

      // Now and then, once I'm settled, a visitor
      let scene: Scene | null = null;
      if (settled && !visit) {
        if (wanted || (nextVisit !== null && now >= nextVisit))
          visit = startVisit(now);
        else if (nextVisit === null) nextVisit = now + FIRST_VISIT_MS;
      }
      if (visit) {
        scene = sampleActs(visit.acts, now - visit.start);
        if (!scene) {
          visit = null;
          const [lo, hi] = VISIT_EVERY_MS;
          nextVisit = now + lo + Math.random() * (hi - lo);
        }
      }

      const pose = scene ? scene.pose : sampleSit(since);
      place.setAttribute(
        "transform",
        scene ? placeAt(scene.hip, scene.dir) : PLACE_HOME,
      );
      // Legs swing while I'm sitting with nothing to watch, and settle while
      // I'm watching something
      const watching = scene !== null;
      swingAmp += ((settled && !watching ? 1 : 0) - swingAmp) * 0.03;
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

      // Looking at whatever's flying past, or at the cursor once I'm
      // settled. The face swaps drawings at once, the tilt and eyes ease.
      const thing = scene?.star ?? plane;
      const target: Look = scene
        ? scene.look === "thing"
          ? thing
            ? aimAt(thing.x, thing.y, pose, scene.hip, scene.dir)
            : AHEAD
          : scene.look
        : settled
          ? lookAt(pose)
          : AHEAD;
      const ease = scene?.star ? 0.35 : 0.15;
      look.view = target.view;
      look.tilt += (target.tilt - look.tilt) * ease;
      look.ex += (target.ex - look.ex) * 0.2;
      look.ey += (target.ey - look.ey) * 0.2;
      showLook();

      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(VISITOR_EVENT, onSummon);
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
      <g data-root clipPath={`url(#${clipId})`}>
        <g data-thing="plane-back" display="none">
          <PaperPlane />
        </g>
        <g data-place transform={PLACE_HOME}>
          <FrontBody />
          <g data-body="side" display="none">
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
          </g>
        </g>
        <g data-thing="plane-front" display="none">
          <PaperPlane />
        </g>
      </g>
    </svg>
  );
};
