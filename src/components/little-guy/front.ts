import { type View } from "./figure";
import { type Pair, type Pt, catmull } from "./rig";

// Front-on, facing you: the climb up over the line, keyframe by keyframe.
export type Front = {
  ty: number;
  tilt: number;
  head: View;
  hand: Pair;
  elb: Pair;
  knee: Pair;
  ank: Pair;
};
export const FRONT_SHOULDERS: Pt = [11.9, 18.7];
export const FRONT_HIPS: Pt = [13, 17.6];
export const FRONT_SHOULDER_Y = 21.8;
export const FRONT_HIP_Y = 37.4;
export const SHIRT_FRONT =
  "M11.9 20.5 C13.6 19.6 17 19.6 18.7 20.5 C19.4 21.1 19.4 22.4 19.3 24 C19.2 29 19.3 34.5 19.4 40 L11.2 40 C11.3 34.5 11.4 29 11.3 24 C11.2 22.4 11.3 21 11.9 20.5 Z";
export const WAIST_FRONT = "M11.2 36.2 C13.8 36.7 16.8 36.7 19.4 36.2";
export const COLLAR = "M13.8 20.1 Q15.3 21.3 16.8 20.1";

// Hanging just below the line: hands holding on out of sight
export const hang = (ty: number, o: Partial<Front> = {}): Front => ({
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
export const GRIP: Pair = [
  [7.6, 38.7],
  [23, 38.7],
];
// Stood up, feet apart so the legs don't merge
export const STOOD: Front = {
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
export const CLIMB: [number, Front][] = [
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
export const CLIMB_END = CLIMB[CLIMB.length - 1][0];
// Then straight on to turning side-on, toward the end of the line
export const CLIMB_MS = CLIMB_END + 60;
// Stood up on the line, before the look along it: you can grab me from here
export const CLIMB_STOOD = CLIMB.find(([, fr]) => fr === STOOD)![0];

// Front poses as plain numbers, so they can be curved through like the rest
export const PARTS = ["hand", "elb", "knee", "ank"] as const;
export const frontNums = (q: Front) => [
  q.ty,
  q.tilt,
  ...PARTS.flatMap((k) => [...q[k][0], ...q[k][1]]),
];
export const fromNums = (n: number[], head: View): Front => {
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
export const FEET_UP = 39.5;
export const sampleClimb = (ms: number): Front => {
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
