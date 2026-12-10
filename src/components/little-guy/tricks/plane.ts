import { FAR_SHOULDER_DX, HIP, HOME, LINE_END } from "../figure";
import { held } from "../held";
import {
  AHEAD,
  type Look,
  type Pose,
  type Pt,
  STAND,
  armTo,
  clamp,
  deg,
  handAt,
  mix,
  pose,
  smooth,
  toBox,
  walking,
  withHands,
} from "../rig";
import { SEATED, SIT_END, sampleSit } from "../sitting";
import { type Act, type Scene, type Thing } from "./scene";

// Visitors. Once I'm sitting, now and then a paper plane drifts in from
// behind me. It noses up a touch, glides down, lands just past my
// links, and I go and fetch it: crouch, pick it up, turn round and throw it
// back overhand, with my right hand (the far one, behind my head). Then I
// stroll back and sit down again. At night, by the visitor's clock, it's
// sometimes a shooting star instead, and I just follow it with my head.

export const CROUCH = withHands(
  { hy: -12, lean: 30, ax: 19, fax: 12.5 },
  [30.5, 37.2],
  [29, 37.6],
);
export const HOLD = withHands({ lean: 2 }, [23, 9]);
// Holding it in my far hand: up behind my head, a small pull back, then
// pushed forward and let go
export const inFarHand = (o: Partial<Pose>, hand: Pt) => {
  const p = pose(o);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, hand);
  return p;
};
export const HOLD_HAND: Pt = [23, 9];
export const RAISE_HAND: Pt = [19, -14];
export const BACK_HAND: Pt = [11, -14];
export const OUT_HAND: Pt = [33, -12];
export const HOLD_FAR = inFarHand({ lean: 2 }, HOLD_HAND);
export const RAISED = inFarHand({}, RAISE_HAND);
export const WINDUP = inFarHand(
  { lean: -8, hy: -21, sh: -14, el: -20 },
  BACK_HAND,
);
export const RELEASE = inFarHand(
  { lean: 12, hy: -21, ax: 18, fax: 10.5, sh: 12, el: -30 },
  OUT_HAND,
);
// The far hand moving in a straight line, so the throw goes over the top
export const farHandTo = (a: Pose, b: Pose, from: Pt, to: Pt, u: number) => {
  const p = mix(a, b, u);
  [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, [
    from[0] + (to[0] - from[0]) * u,
    from[1] + (to[1] - from[1]) * u,
  ]);
  return p;
};

// The plane resting on the line, its keel on it
export const PLANE_REST_Y = LINE_END - 3.4;
export const PLANE_START: Pt = [LINE_END + 46, -12];
export const GLIDE_SPEED = 115;
export const FETCH_SPEED = 75;
export const RETURN_SPEED = 58;
// Where it lands, past the links, and where I stand to pick it up
export const LAND_PAST = 46;
export const PICK_REACH = 30.5 - HIP.x;

// The glide, as it covers `s` of the way, like a paper plane someone threw
// over: level at first, nosing up a touch as it slows, then a long shallow
// glide that flattens out as it touches down
export const glideAt = (s: number, land: number): Pt => {
  const x = PLANE_START[0] + (land - PLANE_START[0]) * s;
  const v = clamp((s - 0.15) / 0.85, 0, 1);
  const glide = v * v * (2.4 - 1.4 * v);
  const rise = -4 * Math.sin(Math.PI * Math.min(1, s / 0.5)) ** 2;
  return [x, PLANE_START[1] + (PLANE_REST_Y - PLANE_START[1]) * glide + rise];
};
// Nose along the way it's going (it flies nose-left)
export const noseAt = (s: number, land: number) => {
  const [x1, y1] = glideAt(Math.max(0, s - 0.01), land);
  const [x2, y2] = glideAt(Math.min(1, s + 0.01), land);
  return clamp(deg(Math.atan2(-(y2 - y1), -(x2 - x1))), -12, 12);
};
// Thrown back, `u` of the way: a gentle climb that levels off as it slows
export const throwBackAt = (u: number, from: Pt): Pt => {
  const k = 1 - (1 - u) ** 1.7;
  return [from[0] + 480 * k, from[1] - 24 * k + 20 * k * k];
};

export const plane = (
  x: number,
  y: number,
  rot = 0,
  more: Partial<Thing> = {},
) => ({
  x,
  y,
  rot,
  flip: false,
  behind: false,
  alpha: 1,
  ...more,
});

// The whole paper plane visit. `home` is the left edge of my links
export const planPlane = (home: number): Act[] => {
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
