import { HOME } from "../figure";
import { type Front } from "../front";
import { STROLL_SPEED } from "../haul";
import {
  AHEAD,
  type Look,
  type Pose,
  STAND,
  clamp,
  smooth,
  walking,
} from "../rig";
import { SEATED, SIT_END, sampleSit } from "../sitting";
import { type Critter } from "./critters";
import { type Ladder, type Prod } from "./explore";

// What every visit and trick is made of. A trick is a list of acts, each a
// length of time and the scene at each moment of it: my pose, where I am,
// which way I face and look, and whatever else is out (a plane, the car, a
// butterfly). Plus the moves most tricks share: getting up, wandering over
// somewhere, and coming back to sit down.

// A thing in the air, in the viewBox's units
export type Thing = {
  x: number;
  y: number;
  rot: number;
  flip: boolean; // nose to the right
  behind: boolean; // behind me, in my far hand
  alpha: number;
};
export type Scene = {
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
export type Act = [number, (u: number) => Scene];
// The toy car: the middle of it and its wheels' bottom, in the viewBox's
// units, how far its wheels have turned (degrees), how faded in it is, and
// which way it faces (1 nose to the left, -1 to the right, in between while
// it's being turned round)
export type Car = {
  x: number;
  y: number;
  roll: number;
  alpha: number;
  face: number;
};

// Where a link is, in the viewBox's units: its right edge and the middle of
// its height
export type Spot = { right: number; mid: number };
export const DOWNISH: Look = { view: "ahead", tilt: 10, ex: 0.2, ey: 0.4 };
export const UP_AT: Look = { view: "front", tilt: -8, ex: 0, ey: -0.2 };

export const seat = (o: Partial<Scene>): Scene => ({
  pose: SEATED,
  hip: HOME,
  dir: -1,
  seated: true,
  look: AHEAD,
  plane: null,
  star: null,
  ...o,
});
export const afoot = (o: Partial<Scene>) => seat({ seated: false, ...o });
// Getting up, wandering over to `to`, and later back again to sit down
export const getUp = (look: (p: Pose) => Look): Act => [
  1700,
  (u) => {
    const p = sampleSit(SIT_END * (1 - u));
    return afoot({ pose: p, look: look(p) });
  },
];
export const wander = (from: number, to: number, look: Look): Act => [
  (Math.abs(to - from) / STROLL_SPEED) * 1000,
  (u) =>
    afoot({
      pose: walking((Math.abs(to - from) / 40) * u),
      hip: from + (to - from) * smooth(u),
      dir: to < from ? -1 : 1,
      look,
    }),
];
export const backToSit = (from: number): Act[] => [
  [300, () => afoot({ pose: STAND, hip: from, dir: 1 })],
  wander(from, HOME, AHEAD),
  [350, () => afoot({ pose: STAND })],
  [SIT_END, (u) => afoot({ pose: sampleSit(u * SIT_END) })],
];

export const sampleActs = (acts: Act[], ms: number): Scene | null => {
  let t = ms;
  for (const [dur, fn] of acts) {
    if (t < dur) return fn(clamp(t / dur, 0, 1));
    t -= dur;
  }
  return null;
};
