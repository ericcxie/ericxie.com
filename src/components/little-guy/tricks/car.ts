import { CAR_LEN, CAR_SCALE, CAR_WHEEL_R } from "../drawings/props";
import { HIP, HOME, LINE_END } from "../figure";
import { STROLL_SPEED } from "../haul";
import {
  type Pose,
  STAND,
  aimAt,
  clamp,
  handAt,
  mix,
  smooth,
  walking,
  withHands,
} from "../rig";
import { SEATED, SIT_END, sampleSit } from "../sitting";
import { type Act, type Car, DOWNISH, afoot, backToSit, seat } from "./scene";

// Playing with the toy car. It rolls in from the left end of the line,
// nose first, and stops in front of me. I get up, kneel by it, lift it a
// little and turn it round, set it down and give it a push, and it rolls
// back the way it came and away. `far` is the
// line's left end.
// Kneeling with a hand on its roof, and the push
export const CAR_SET = withHands(
  { hy: -12, lean: 30, ax: 19, fax: 12.5 },
  [31, 29.5],
);
export const CAR_PUSH = withHands(
  { hy: -12, lean: 38, ax: 19, fax: 12.5 },
  [35.5, 30],
);
// Lifted a little off the line, to turn it round
export const CAR_LIFT = withHands(
  { hy: -12, lean: 24, ax: 19, fax: 12.5 },
  [31, 24],
);
// Where it stops, in front of my feet, and how far it fades in and out over
// at the end of the line
export const CAR_STOP = -17;
export const CAR_FADE = 40;

export const planCar = (far: number): Act[] => {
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
