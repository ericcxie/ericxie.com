import {
  FAR_HIP_DX,
  FAR_SHOULDER_DX,
  FOREARM_REACH,
  HIP,
  HOME,
  NECK_PIVOT,
  SHIN_LEN,
  SHOULDER,
  THIGH_LEN,
  UPPER_ARM_LEN,
  type View,
} from "./figure";

// Posing me: the Pose type, blending between poses, putting a hand or a foot
// somewhere (arm and leg angles to reach it), walking, where I look, and the
// joint transforms that draw a pose.

// A pose. Angles are degrees, clockwise, 0 = hanging straight down (so a
// negative angle swings forward, toward the way I'm facing). Ankles are
// where each foot is put; toes are the shoe's angle, 0 = flat on the ground.
export type Pose = {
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

export const STAND: Pose = {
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
export const pose = (o: Partial<Pose>): Pose => ({ ...STAND, ...o });

// Climbing up, facing you. The front-on body is drawn fresh each frame from
// where its joints are, in seated coordinates; `ty` lifts the torso and head.
export type Pt = [number, number];
export type Pair = [Pt, Pt];

// Looking at the cursor: how close it has to be, and how far the head tilts
export const LOOK_PX = 180;
export const MAX_TILT = 22;

export const KEYS = Object.keys(STAND) as (keyof Pose)[];
export const deg = (r: number) => (r * 180) / Math.PI;
export const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

// A smooth curve through the keyframes, so motion doesn't stop at each one
export const catmull = (
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  u: number,
) =>
  0.5 *
  (2 * p1 +
    (p2 - p0) * u +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u +
    (3 * p1 - p0 - 3 * p2 + p3) * u * u * u);

export const curve = (p0: Pose, p1: Pose, p2: Pose, p3: Pose, u: number) => {
  const out = {} as Pose;
  for (const k of KEYS) out[k] = catmull(p0[k], p1[k], p2[k], p3[k], u);
  return out;
};

// Thigh and shin angles that put the ankle at (ax, ay), knee bending forward
export const solveLeg = (hx: number, hy: number, ax: number, ay: number) => {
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
export const rad = (d: number) => (d * Math.PI) / 180;
export const smooth = (u: number) => u * u * (3 - 2 * u);
export const mix = (a: Pose, b: Pose, u: number): Pose => {
  const out = {} as Pose;
  for (const k of KEYS) out[k] = a[k] + (b[k] - a[k]) * u;
  return out;
};

export const shoulderAt = (p: Pose, dx: number): Pt => {
  const a = rad(p.lean);
  const ox = SHOULDER.x + dx - HIP.x;
  const oy = SHOULDER.y - HIP.y;
  return [
    HIP.x + p.hx + ox * Math.cos(a) - oy * Math.sin(a),
    HIP.y + p.hy + ox * Math.sin(a) + oy * Math.cos(a),
  ];
};

// Arm angles that put a hand at (tx, ty), the elbow bending down
export const armTo = (p: Pose, dx: number, [tx, ty]: Pt): [number, number] => {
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
export const handAt = (p: Pose, far = false): Pt => {
  const [sx, sy] = shoulderAt(p, far ? FAR_SHOULDER_DX : 0);
  const r1 = rad(far ? p.fsh : p.sh);
  const r2 = rad(far ? p.fsh + p.fel : p.sh + p.el);
  const ex = sx - UPPER_ARM_LEN * Math.sin(r1);
  const ey = sy + UPPER_ARM_LEN * Math.cos(r1);
  return [ex - FOREARM_REACH * Math.sin(r2), ey + FOREARM_REACH * Math.cos(r2)];
};

export const withHands = (o: Partial<Pose>, near: Pt, far?: Pt): Pose => {
  const p = pose(o);
  [p.sh, p.el] = armTo(p, 0, near);
  if (far) [p.fsh, p.fel] = armTo(p, FAR_SHOULDER_DX, far);
  return p;
};

// A walk cycle; `ph` counts strides, and running it backwards walks backwards
export const walking = (ph: number, o: Partial<Pose> = {}) => {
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

// Where the head points, and the eyes inside it
export type Look = {
  view: View;
  tilt: number;
  ex: number;
  ey: number;
  // Eyes shut (asleep, yawning, blinking) or wide (woken with a start)
  shut?: boolean;
  wide?: boolean;
};
export const AHEAD: Look = { view: "ahead", tilt: 0, ex: 0, ey: 0 };

// Looking toward something `dx` in front of my eyes and `dy` below them
export const aim = (dx: number, dy: number): Look => {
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
export const toBox = (x: number, hip: number, dir: 1 | -1) =>
  dir < 0 ? hip + HIP.x - x : x + hip - HIP.x;
export const fromBox = (x: number, hip: number, dir: 1 | -1) =>
  dir < 0 ? hip + HIP.x - x : x - hip + HIP.x;
export const aimAt = (
  x: number,
  y: number,
  p: Pose,
  hip: number,
  dir: 1 | -1,
) => aim(fromBox(x, hip, dir) - (HIP.x + p.hx), y - (NECK_PIVOT.y - 4 + p.hy));

export type Joints = Record<string, string>;

// Rounded, so the server and the browser write the same numbers
export const f = (n: number) => Number(n.toFixed(2));

// Standing at a spot on the line, facing one way
export const placeAt = (hip: number, dir: 1 | -1) =>
  dir < 0
    ? `translate(${f(hip + HIP.x)} 0) scale(-1 1)`
    : `translate(${f(hip - HIP.x)} 0)`;
export const PLACE_HOME = placeAt(HOME, -1);

// Every joint's transform for a pose. `swing` is added to each shin once
// seated, out of step between the legs.
export const jointsFor = (p: Pose, swing = 0): Joints => {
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
