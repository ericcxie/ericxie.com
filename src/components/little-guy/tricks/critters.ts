import { HOME, LINE_END } from "../figure";
import { type Pt, aimAt, clamp, mix, pose } from "../rig";
import { SEATED } from "../sitting";
import { type Act, seat } from "./scene";

// Little things that fly to me: a butterfly that lands on my head, a bird
// that hops up beside me on the line, and a dragonfly that darts right up
// to my face. Each is one act, scripted by the millisecond. Their wings
// flap by the clock, so only where they are and what they're doing is here.
export type Critter = {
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
export const critter = (
  kind: Critter["kind"],
  x: number,
  y: number,
  o: Partial<Critter> = {},
): Critter => ({ kind, x, y, rot: 0, alpha: 1, ...o });
export const fadeOut = (u: number, from: number) =>
  u > from ? (1 - u) / (1 - from) : 1;
// Me, seated, looking at a point (in the viewBox's units)
export const seatedAt = (x: number, y: number) => aimAt(x, y, SEATED, HOME, -1);

export const BUTTERFLY_MS = 9800;
export const ON_MY_HEAD: Pt = [HOME - 0.3, 4];
export const planButterfly = (): Act[] => [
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
export const BIRD_MS = 9200;
export const planBird = (perch: number): Act[] => {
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
export const DART_TO: [number, number, number][] = [
  [120, -34, 0],
  [78.5, -14, 500],
  [44.5, -24, 400],
  [10.5, 9, 1600],
  [0.5, -4, 300],
  [-157.5, -60, 0],
];
export const DART_MS = 260;
export const ZIP_MS = 700;
export const DRAGONFLY_MS =
  DART_TO.slice(1, -1).reduce((a, [, , hover]) => a + DART_MS + hover, 0) +
  ZIP_MS;
export const LEAN_BACK = pose({ ...SEATED, lean: SEATED.lean - 6 });
export const planDragonfly = (): Act[] => [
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
