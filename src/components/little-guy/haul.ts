import { FAR_SHOULDER_DX, HIP, HOME, type View } from "./figure";
import { held } from "./held";
import {
  type Pose,
  STAND,
  armTo,
  clamp,
  handAt,
  mix,
  smooth,
  walking,
  withHands,
} from "./rig";

// The first visit of the day: once I'm up, I haul my links out from behind
// the end of the line.

// Leaning back, both hands on the row, walking backwards
export const hauling = (ph: number) => {
  const p = walking(-ph * 0.8, { lean: -10 });
  [p.sh, p.el] = armTo(p, 0, [26, 13.5]);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [25, 13.8]);
  return p;
};
// Leaning in, small steps forward
export const pushing = (ph: number) => {
  const p = walking(ph * 0.5, { lean: 10 });
  [p.sh, p.el] = armTo(p, 0, [27.5, 13.5]);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [26.5, 13.8]);
  return p;
};
// Palms together in front of my chest; 1 is one hand brushed down the other
export const brushing = (k: number) => {
  const d = (k * 2 - 1) * 4.2;
  return withHands(
    { lean: 5, hy: -21.2 },
    [24.6, 5.6 + d],
    [23.6, 5.6 - d * 0.8],
  );
};
export const REACH_ROUND = withHands(
  { lean: 24, hy: -20.6, ax: 19, fax: 10.5, fay: 38.5 },
  [33, 11],
);

// One moment: my pose, where my hip is, which way I face, where the row's
// left edge is (null while it's still out of sight), and which way I look
export type Beat = {
  pose: Pose;
  hip: number;
  dir: 1 | -1;
  row: number | null;
  view: View;
};
export type Step = [number, (u: number) => Beat];

// The row's left edge, held in my hand while I face it
export const rowIn = (p: Pose, hip: number) => hip + handAt(p)[0] - HIP.x + 1;

// Walking speeds, in units per second
export const HAUL_SPEED = 56;
export const STROLL_SPEED = 53;
export const OVERSHOOT = 10;

// The whole haul, for a row whose left edge belongs at `home`
export const planHaul = (home: number): Step[] => {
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

export const sampleHaul = (steps: Step[], ms: number): Beat | null => {
  let t = ms;
  for (const [dur, fn] of steps) {
    if (t < dur) return fn(clamp(t / dur, 0, 1));
    t -= dur;
  }
  return null;
};
export const haulLength = (steps: Step[]) => steps.reduce((a, [d]) => a + d, 0);
