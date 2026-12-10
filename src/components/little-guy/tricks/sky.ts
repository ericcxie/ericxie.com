import { HOME, LINE_END } from "../figure";
import { type Pt, aimAt, deg } from "../rig";
import { SEATED } from "../sitting";
import { plane } from "./plane";
import { type Act, type Scene } from "./scene";

// Things in the sky: a shooting star by night, a propeller plane by day.

// A shooting star: in high on the right, down to the left, burning out
// before my name. I keep looking where it went for a moment.
export const STAR_FROM: Pt = [LINE_END + 80, -44];
export const STAR_BY: Pt = [-560, 60];
export const STAR_TAIL = deg(Math.atan2(-STAR_BY[1], -STAR_BY[0]));
export const starAt = (u: number) =>
  plane(
    STAR_FROM[0] + STAR_BY[0] * u,
    STAR_FROM[1] + STAR_BY[1] * u,
    STAR_TAIL,
    {
      alpha: u < 0.1 ? u / 0.1 : u > 0.75 ? Math.max(0, (1 - u) / 0.25) : 1,
    },
  );
export const planStar = (): Act[] => {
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

// By day, sometimes a little propeller plane instead: in from behind me on a
// gentle arc, over my head, and off past my name (`far`, from my box)
export const FLYBY_FROM: Pt = [LINE_END + 50, -36];
export const FLYBY_SPEED = 115;
export const flybyAt = (u: number, far: number) =>
  plane(
    FLYBY_FROM[0] + (far - FLYBY_FROM[0]) * u,
    FLYBY_FROM[1] - 6 * Math.sin(Math.PI * u),
    -2 + 3 * u,
    {
      alpha: u < 0.06 ? u / 0.06 : u > 0.82 ? Math.max(0, (1 - u) / 0.18) : 1,
    },
  );
export const planFlyby = (far: number): Act[] => {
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
  const ms = ((FLYBY_FROM[0] - far) / FLYBY_SPEED) * 1000;
  const gone = flybyAt(0.85, far);
  return [
    [ms, (u) => sat({ flyby: flybyAt(u, far) })],
    [700, () => sat({ look: aimAt(gone.x, gone.y, SEATED, HOME, -1) })],
  ];
};
export const isNight = () => {
  const h = new Date().getHours();
  return h >= 20 || h < 6;
};
