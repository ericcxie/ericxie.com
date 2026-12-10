import { HOME } from "../figure";
import {
  AHEAD,
  type Pose,
  STAND,
  aimAt,
  mix,
  pose,
  smooth,
  withHands,
} from "../rig";
import { SEATED } from "../sitting";
import {
  type Act,
  DOWNISH,
  type Spot,
  UP_AT,
  afoot,
  backToSit,
  getUp,
  seat,
  wander,
} from "./scene";

// When I'm bored, now and then I find something to do: go and flick the X
// so it spins, knock on LinkedIn (nobody's home), or have a big stretch.
export const COCK = withHands({ lean: -3 }, [20.5, 2]);
export const FLICK = withHands({ lean: 7 }, [29, 15]);
export const PROUD = pose({ lean: -4 });
export const FIST = withHands({}, [25.5, 6]);
export const RAP = withHands({ lean: 3 }, [28, 6.5]);
export const LISTEN = withHands({ lean: 6 }, [25, 6]);
export const SHRUG = withHands({ lean: -2, hy: -21.9 }, [22, 3], [9, 3]);
export const STRETCH_LEGS: Partial<Pose> = {
  hy: 0,
  ax: 29,
  ay: 46,
  toe: 18,
  fax: 26.5,
  fay: 46,
  ftoe: 18,
};
export const STRETCH = withHands(
  { ...STRETCH_LEGS, lean: -7 },
  [19, -15],
  [15, -16],
);
export const STRETCH_MORE = withHands(
  { ...STRETCH_LEGS, lean: -9 },
  [18.5, -16],
  [14.5, -17],
);

// Wandering over to the X and flicking it round, twice, slowing down
export const planSpin = (x: Spot): Act[] => {
  const at = x.right + 12.4;
  const eyeOn = (p: Pose, hip = HOME) => aimAt(x.right - 6, x.mid, p, hip, -1);
  return [
    [1200, (u) => seat({ look: u < 0.25 ? AHEAD : eyeOn(SEATED) })],
    getUp((p) => eyeOn(p)),
    wander(HOME, at, DOWNISH),
    [
      260,
      (u) =>
        afoot({ pose: mix(STAND, COCK, smooth(u)), hip: at, look: DOWNISH }),
    ],
    [
      130,
      (u) => afoot({ pose: mix(COCK, FLICK, u * u), hip: at, look: DOWNISH }),
    ],
    [
      1500,
      (u) =>
        afoot({
          pose: mix(FLICK, PROUD, smooth(Math.min(1, u * 3))),
          hip: at,
          look: DOWNISH,
          spin: 720 * (1 - (1 - u) ** 3),
        }),
    ],
    [
      500,
      (u) =>
        afoot({
          pose: PROUD,
          hip: at,
          look: { ...DOWNISH, tilt: 10 + 6 * Math.sin(Math.PI * u) },
        }),
    ],
    ...backToSit(at),
  ];
};

// Knocking twice on LinkedIn, listening, and shrugging: nobody's home
export const planKnock = (li: Spot): Act[] => {
  const at = li.right + 11.4;
  const hop = (u: number) => -2 * Math.sin(Math.PI * u);
  const rap = (): Act[] => [
    [110, (u) => afoot({ pose: mix(FIST, RAP, u * u), hip: at })],
    [
      170,
      (u) => afoot({ pose: mix(RAP, FIST, smooth(u)), hip: at, knock: hop(u) }),
    ],
  ];
  return [
    [
      1200,
      (u) =>
        seat({
          look:
            u < 0.25 ? AHEAD : aimAt(li.right - 25, li.mid, SEATED, HOME, -1),
        }),
    ],
    getUp(() => DOWNISH),
    wander(HOME, at, AHEAD),
    [220, (u) => afoot({ pose: mix(STAND, FIST, smooth(u)), hip: at })],
    ...rap(),
    ...rap(),
    [
      900,
      (u) =>
        afoot({
          pose: mix(FIST, LISTEN, smooth(Math.min(1, u * 3))),
          hip: at,
          look: { view: "three", tilt: 8, ex: -0.2, ey: 0.2 },
        }),
    ],
    [
      700,
      (u) =>
        afoot({
          pose: mix(LISTEN, SHRUG, smooth(Math.min(1, u * 2.5))),
          hip: at,
          look: { view: "front", tilt: 0, ex: 0, ey: 0.2 },
        }),
    ],
    ...backToSit(at),
  ];
};

// Arms up, legs out, a lean back, and back to my lap
export const planStretch = (): Act[] => [
  [600, () => seat({})],
  [
    700,
    (u) =>
      seat({
        pose: mix(SEATED, STRETCH, smooth(u)),
        look: { ...UP_AT, tilt: -8 * smooth(u) },
      }),
  ],
  [
    1100,
    (u) =>
      seat({
        pose: mix(STRETCH, STRETCH_MORE, Math.sin(Math.PI * u)),
        look: UP_AT,
      }),
  ],
  [
    800,
    (u) =>
      seat({
        pose: mix(STRETCH, SEATED, smooth(u)),
        look: { ...UP_AT, tilt: -8 * (1 - smooth(u)), ey: -0.2 + 0.2 * u },
      }),
  ],
];
