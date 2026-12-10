import { hang } from "./front";
import { type Look, type Pose, clamp, mix, smooth, withHands } from "./rig";
import { SEATED } from "./sitting";

// Pokes. Tap me once and I rock on my seat; again and I rock harder and hang
// on to the edge; a third time and I slip off, and have to climb back up.
export type Poked = { pose: Pose; look: Look; drop: number };
export const AT_YOU: Look = { view: "front", tilt: 0, ex: 0, ey: 0.3 };
export const LOOK_DOWN: Look = { view: "ahead", tilt: 18, ex: 0.2, ey: 0.5 };
// Hands off my lap and onto the edge beside me
export const BRACE = withHands(
  { hy: 0, ax: 27.5, ay: 47.9, toe: 10, fax: 24.9, fay: 47.9, ftoe: 12 },
  [20.5, 39.4],
  [10.5, 39.4],
);
// Hips sliding off the front, hands still on the edge
export const SLIP = withHands(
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
export const DROP = withHands(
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
export const rock = (t: number, amp: number, period: number, decay: number) =>
  amp * Math.exp(-t / decay) * Math.sin(((2 * Math.PI) / period) * t);
// Leaning one way, my legs shift the other a touch to balance
export const balanced = (p: Pose, lean: number): Pose => ({
  ...p,
  lean: p.lean + lean,
  ax: p.ax - lean * 0.14,
  fax: p.fax - lean * 0.14,
  ay: p.ay + lean * 0.06,
  fay: p.fay + lean * 0.06,
});
export const lookWith = (lean: number): Look => ({
  view: "ahead",
  tilt: clamp(lean * 1.3, -6, 16),
  ex: 0.25,
  ey: 0.2 + clamp(lean * 0.03, 0, 0.3),
});
// A wobble, `amp` degrees at first. With `grip` my hands stay on the edge
// till it's over; after `glanceAt` I look at you.
export const wobble =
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
export const FALL_MS = 1150;
export const fall = (t: number): Poked | null => {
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
export const POKES = [
  wobble(5, 1500, false, 850),
  wobble(10, 2200, true, 1100),
  fall,
];
// Taps this close together count up
export const POKE_WINDOW_MS = 3000;
// Gone this long after falling, before I peek back over
export const GONE_MS = 700;
export const OUT_OF_SIGHT = hang(60);
