import { type Front } from "./front";
import { type Pt } from "./rig";

// Picked up and dropped. Held up by one hand under your cursor, the other
// arm and my legs dangling and kicking a little; arms and legs everywhere as I fall; and
// a squat as I land, front-on.
// Where my hand is when I'm held, in the front body's own units, and how
// far I hang over to get my middle under it
export const HELD_GRIP: Pt = [8.4, -16.2];
export const HELD_LEAN = 10.5;
export const held = (k: number): Front => {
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
export const flailing = (k: number): Front => {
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
