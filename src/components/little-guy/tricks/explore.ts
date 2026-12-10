import { HIP, HOME, LINE_END } from "../figure";
import { type Front, STOOD, fromNums, frontNums } from "../front";
import { REACH_ROUND, STROLL_SPEED } from "../haul";
import {
  AHEAD,
  type Look,
  type Pose,
  STAND,
  armTo,
  clamp,
  handAt,
  mix,
  pose,
  smooth,
  toBox,
  walking,
  withHands,
} from "../rig";
import { AT_MY_FEET, SEATED, SIT_END, between, sampleSit } from "../sitting";
import {
  type Act,
  DOWNISH,
  type Scene,
  afoot,
  backToSit,
  getUp,
  seat,
} from "./scene";

// Going exploring. Now and then, when I'm bored, I fetch a folding ladder
// from behind the end of the line, carry it along to above the project
// cards, let it down onto them and climb down, my back to you. Down there I
// tap a drawing so it plays, sit on a card's edge with my legs dangling, and
// hop the gap to the next card. Then I climb back up, pull the ladder up
// after me, put it away and sit back down.

// The ladder: its middle, its top and its bottom, in the viewBox's units
export type Ladder = { x: number; top: number; bottom: number; alpha: number };
// Half its width, between rungs, its length folded, how far it stands up
// past the line, and how fast I climb (units a second)
export const RAIL = 5.4;
export const RUNG = 7;
export const FOLDED = 16;
export const ABOVE_LINE = 7;
export const CLIMB_SPEED = 24;
export type Span = [number, number];
// Where things are, measured as I set off: the ladder's middle, the cards'
// top edge, and for the card the ladder stands on and the one to its left
// (if I can hop to it), all of the card and the part I can walk on
export type Walk = {
  ladder: number;
  floor: number;
  landing: { card: Span; walk: Span };
  next: { card: Span; walk: Span } | null;
  // Whether I'll jump down to the work section at the end, not climb back
  down: boolean;
};
// Poking a drawing: which card (0 is the landing, 1 the next) and where on
// it, as fractions of its width and height
export type Prod = { card: 0 | 1; x: number; y: number };

// On the ladder, back to you, `dy` below standing on the line. Hands and
// feet take turns on the rungs as I go.
export const onLadder = (dy: number): Front => {
  const s = Math.sin((dy / (2 * RUNG)) * 2 * Math.PI);
  const up0 = Math.max(0, s) * 4.5;
  const up1 = Math.max(0, -s) * 4.5;
  return {
    ty: -21.4 + dy,
    tilt: 0,
    head: "behind",
    hand: [
      [10.1, dy - 1.5 + 2.5 * s],
      [20.9, dy - 1.5 - 2.5 * s],
    ],
    elb: [
      [7.2, dy + 6.5 + 1.2 * s],
      [23.6, dy + 6.5 - 1.2 * s],
    ],
    knee: [
      [11.4 - up0 * 0.3, dy + 27.5 - up0],
      [19.2 + up1 * 0.3, dy + 27.5 - up1],
    ],
    ank: [
      [12.4, dy + 38.4 - up0],
      [18.2, dy + 38.4 - up1],
    ],
  };
};
// Standing, back to you, `dy` below the line
export const backTo = (dy: number): Front => {
  const n = frontNums({ ...STOOD, head: "behind" });
  // ty, then the y of each point
  return fromNums(
    n.map((v, k) => (k === 0 || (k >= 2 && k % 2 === 1) ? v + dy : v)),
    "behind",
  );
};
export const mixFront = (a: Front, b: Front, u: number): Front => {
  const na = frontNums(a);
  const nb = frontNums(b);
  return fromNums(
    na.map((v, k) => v + (nb[k] - v) * u),
    u < 0.5 ? a.head : b.head,
  );
};
export const SQUAT: Front = {
  ty: -16.6,
  tilt: 0,
  head: "front",
  hand: [
    [9.4, 21.6],
    [21.2, 21.6],
  ],
  elb: [
    [8.6, 13.6],
    [22, 13.6],
  ],
  knee: [
    [10.4, 30.4],
    [20.2, 30.4],
  ],
  ank: [
    [12, 38.4],
    [18.9, 38.4],
  ],
};

// Holding the folded ladder down by my side, reaching out to it where it
// stands, crouching to tap a card, and hopping
export const CARRY = withHands({}, [19, 22]);
export const carrying = (ph: number) => {
  const p = walking(ph);
  [p.sh, p.el] = armTo(p, 0, [19, 22]);
  return p;
};
export const PLANT = withHands({ lean: 10 }, [24.2, 34]);
export const PULL_UP = withHands({ lean: 3 }, [23, 14]);
export const TAP_UP = withHands(
  { hy: -14, lean: 24, ax: 18.5, fax: 12.5 },
  [28.5, 34.5],
);
export const TAP_DOWN = withHands(
  { hy: -14, lean: 26, ax: 18.5, fax: 12.5 },
  [29.5, 38.4],
);
export const HOP_CROUCH = pose({ hy: -18.2, lean: 9, ax: 16.5, fax: 13.5 });
// Kneeling on a logo's tile, back on my heels, then folded right over to
// get a hand down onto the logo's top edge, and the flick along it
export const KNEEL_LEGS: Partial<Pose> = {
  hy: -2.6,
  ax: 16.4,
  ay: 38.9,
  toe: 50,
  fax: 15,
  fay: 38.9,
  ftoe: 50,
};
export const KNEEL = pose({ ...KNEEL_LEGS, lean: 30 });
export const LOGO_HAND_DX = 14;
export const LOGO_HAND_Y = 50.6;
export const logoReach = (dx: number) =>
  withHands({ ...KNEEL_LEGS, lean: 82 }, [
    HIP.x + LOGO_HAND_DX + dx,
    LOGO_HAND_Y,
  ]);
export const HOP_AIR = withHands(
  {
    hy: -22,
    lean: 4,
    ax: 18,
    ay: 35.5,
    fax: 11.5,
    fay: 36.8,
    toe: -10,
    ftoe: 6,
  },
  [22, 12],
  [9, 13],
);
// The folded ladder in my near hand, hanging down
export const carriedLadder = (
  p: Pose,
  hip: number,
  dir: 1 | -1,
  y = 0,
): Ladder => {
  const [hx, hy] = handAt(p);
  return {
    x: toBox(hx, hip, dir),
    top: hy - 2 + y,
    bottom: hy - 2 + y + FOLDED,
    alpha: 1,
  };
};
export const mixLadder = (a: Ladder, b: Ladder, u: number): Ladder => ({
  x: a.x + (b.x - a.x) * u,
  top: a.top + (b.top - a.top) * u,
  bottom: a.bottom + (b.bottom - a.bottom) * u,
  alpha: a.alpha + (b.alpha - a.alpha) * u,
});
// Three clacks as it unfolds: quick at each, still between
export const clacks = (u: number) => {
  const n = Math.min(2, Math.floor(u * 3));
  return (n + smooth(clamp((u * 3 - n) * 1.6, 0, 1))) / 3;
};

// Up the ladder at `S`, standing on something at `floor`, onto the line;
// then the ladder pulled up after me, carried back and put away round the
// end, and me sat down again. Long climbs go quicker.
export const ladderHome = (S: number, floor: number): Act[] => {
  const line = LINE_END;
  const D = floor - line;
  const beside = S + 9;
  const fetchAt = HOME - 6;
  const standing = (bottom: number): Ladder => ({
    x: S,
    top: line - ABOVE_LINE,
    bottom,
    alpha: 1,
  });
  const down = standing(floor);
  const short = line - ABOVE_LINE + FOLDED;
  const carried = carriedLadder;
  const between = mixLadder;
  const onCard = (o: Partial<Scene>) =>
    afoot({ y: D, onCards: true, ladder: down, ...o });
  const climbMs = (D / Math.max(CLIMB_SPEED, D / 6)) * 1000;
  return [
    [300, () => onCard({ pose: STAND, hip: S, dir: 1 })],
    [
      350,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(backTo(D), onLadder(D), smooth(u)),
          ladder: down,
        }),
    ],
    [
      climbMs,
      (u) => afoot({ hip: S, front: onLadder(D * (1 - u)), ladder: down }),
    ],
    [
      400,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(onLadder(0), backTo(0), smooth(u)),
          ladder: down,
        }),
    ],
    // Step off to the side, and pull it up after me
    [
      260,
      (u) =>
        afoot({
          pose: walking(0.25 * u),
          hip: S + (beside - S) * smooth(u),
          dir: 1,
          ladder: down,
        }),
    ],
    [200, () => afoot({ pose: STAND, hip: beside, ladder: down })],
    [
      300,
      (u) =>
        afoot({
          pose: mix(STAND, PLANT, smooth(u)),
          hip: beside,
          ladder: down,
        }),
    ],
    [
      900,
      (u) =>
        afoot({
          pose: PLANT,
          hip: beside,
          ladder: standing(floor + (short - floor) * smooth(u)),
          look: { ...DOWNISH, tilt: 18 },
        }),
    ],
    [
      450,
      (u) => {
        const p = mix(PLANT, CARRY, smooth(u));
        return afoot({
          pose: p,
          hip: beside,
          ladder: between(
            standing(short),
            carried(CARRY, beside, -1),
            smooth(u),
          ),
        });
      },
    ],
    // Carry it back, and put it away round the end
    [
      200,
      () =>
        afoot({
          pose: CARRY,
          hip: beside,
          dir: 1,
          ladder: carried(CARRY, beside, 1),
        }),
    ],
    [
      (Math.abs(fetchAt - beside) / STROLL_SPEED) * 1000,
      (u) => {
        const p = carrying((Math.abs(fetchAt - beside) / 40) * u);
        const hip = beside + (fetchAt - beside) * smooth(u);
        return afoot({
          pose: p,
          hip,
          dir: 1,
          ladder: carried(p, hip, 1),
          look: AHEAD,
        });
      },
    ],
    [
      600,
      (u) => {
        const p = mix(CARRY, REACH_ROUND, smooth(u));
        const l = carried(p, fetchAt, 1, 14 * smooth(u));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: { ...l, alpha: clamp((1 - u) * 3, 0, 1) },
        });
      },
    ],
    [
      400,
      (u) =>
        afoot({
          pose: mix(REACH_ROUND, STAND, smooth(u)),
          hip: fetchAt,
          dir: 1,
        }),
    ],
    ...backToSit(fetchAt),
  ];
};

// Off somewhere and done exploring: the ladder from behind my back, stood
// up beside me at `S` and run up to the line, ready to climb
export const ladderUp = (S: number, floor: number): Act[] => {
  const D = floor - LINE_END;
  const at = S + 9;
  const on = (o: Partial<Scene>) => afoot({ y: D, ...o });
  const stood = (top: number): Ladder => ({
    x: S,
    top,
    bottom: floor,
    alpha: 1,
  });
  return [
    [300, () => on({ pose: STAND, hip: at, dir: 1 })],
    [
      450,
      (u) => on({ pose: mix(STAND, REACH_ROUND, smooth(u)), hip: at, dir: 1 }),
    ],
    [
      650,
      (u) => {
        const p = mix(REACH_ROUND, PULL_UP, smooth(u));
        const l = carriedLadder(p, at, 1, D + 14 * (1 - smooth(u)));
        return on({
          pose: p,
          hip: at,
          dir: 1,
          ladder: { ...l, alpha: clamp(u * 3, 0, 1) },
        });
      },
    ],
    [
      350,
      (u) => {
        const p = mix(PULL_UP, CARRY, smooth(u));
        return on({
          pose: p,
          hip: at,
          dir: 1,
          ladder: carriedLadder(p, at, 1, D),
        });
      },
    ],
    [
      200,
      () =>
        on({ pose: CARRY, hip: at, ladder: carriedLadder(CARRY, at, -1, D) }),
    ],
    [
      500,
      (u) =>
        on({
          pose: mix(CARRY, PLANT, smooth(u)),
          hip: at,
          ladder: mixLadder(
            carriedLadder(CARRY, at, -1, D),
            stood(floor - FOLDED),
            smooth(u),
          ),
          look: DOWNISH,
        }),
    ],
    [
      1400,
      (u) =>
        on({
          pose: PLANT,
          hip: at,
          ladder: stood(
            floor -
              FOLDED +
              (LINE_END - ABOVE_LINE - floor + FOLDED) * clacks(u),
          ),
          look: { view: "ahead", tilt: -14, ex: 0.2, ey: -0.4 },
        }),
    ],
    [
      300,
      (u) =>
        on({
          pose: mix(PLANT, STAND, smooth(u)),
          hip: at,
          ladder: stood(LINE_END - ABOVE_LINE),
        }),
    ],
    [
      260,
      (u) =>
        on({
          pose: walking(0.25 * u),
          hip: at + (S - at) * smooth(u),
          ladder: stood(LINE_END - ABOVE_LINE),
        }),
    ],
  ];
};

export const planExplore = (w: Walk): Act[] => {
  const line = LINE_END;
  const D = w.floor - line;
  const S = w.ladder;
  // Where I stand beside it on the line, and where I keep it, round the end
  const beside = S + 9;
  const fetchAt = HOME - 6;
  const standing = (bottom: number): Ladder => ({
    x: S,
    top: line - ABOVE_LINE,
    bottom,
    alpha: 1,
  });
  const down = standing(w.floor);
  const short = line - ABOVE_LINE + FOLDED;
  const carried = carriedLadder;
  const between = mixLadder;
  const onCard = (o: Partial<Scene>) =>
    afoot({ y: D, onCards: true, ladder: down, ...o });

  // Walking along the cards
  const walkTo = (from: number, to: number, look: Look = AHEAD): Act => [
    (Math.abs(to - from) / STROLL_SPEED) * 1000,
    (u) =>
      onCard({
        pose: walking((Math.abs(to - from) / 40) * u),
        hip: from + (to - from) * smooth(u),
        dir: to < from ? -1 : 1,
        look,
      }),
  ];
  // Hopping from one card to the next, facing the way I'm going
  const hop = (from: number, to: number): Act[] => {
    const dir = to < from ? -1 : 1;
    return [
      [
        240,
        (u) =>
          onCard({
            pose: mix(STAND, HOP_CROUCH, smooth(u)),
            hip: from,
            dir,
            look: DOWNISH,
          }),
      ],
      [
        460,
        (u) =>
          onCard({
            pose: mix(
              HOP_AIR,
              STAND,
              u < 0.5 ? 0 : smooth((u - 0.5) * 2) * 0.6,
            ),
            hip: from + (to - from) * u,
            y: D - 11 * Math.sin(Math.PI * u),
            dir,
            look: DOWNISH,
          }),
      ],
      [
        320,
        (u) =>
          onCard({
            pose: mix(HOP_CROUCH, STAND, smooth(u)),
            hip: to,
            dir,
            look: AHEAD,
          }),
      ],
    ];
  };
  // Tapping the card three times at `at`, then watching the drawing play.
  // The pointer I'm making sweeps across it so it answers.
  const poke = (card: 0 | 1, span: Span, at: number): Act[] => {
    const hip = at + 13.9;
    const fx = clamp((at - span[0]) / (span[1] - span[0]), 0.1, 0.9);
    const sweep = (t: number): Prod => ({
      card,
      x: clamp(fx + 0.3 * Math.sin(t * 2.2), 0.08, 0.92),
      y: 0.5 + 0.18 * Math.sin(t * 1.3),
    });
    const tap = (k: number): Act[] => [
      [
        120,
        (u) =>
          onCard({
            pose: mix(TAP_UP, TAP_DOWN, u * u),
            hip,
            look: DOWNISH,
            prod: sweep(k),
          }),
      ],
      [
        150,
        (u) =>
          onCard({
            pose: mix(TAP_DOWN, TAP_UP, smooth(u)),
            hip,
            look: DOWNISH,
            prod: sweep(k + 0.3),
          }),
      ],
    ];
    return [
      [
        350,
        (u) =>
          onCard({ pose: mix(STAND, TAP_UP, smooth(u)), hip, look: DOWNISH }),
      ],
      ...tap(0),
      ...tap(0.6),
      ...tap(1.2),
      [
        450,
        (u) =>
          onCard({
            pose: mix(TAP_UP, STAND, smooth(u)),
            hip,
            look: DOWNISH,
            prod: sweep(1.5 + u * 0.4),
          }),
      ],
      [
        2200,
        (u) =>
          onCard({
            pose: STAND,
            hip,
            look: { ...DOWNISH, tilt: 16 },
            prod: sweep(1.9 + u * 2.6),
          }),
      ],
    ];
  };
  // Sitting on the edge, legs dangling into the card, looking down at it
  const sitAt = (at: number): Act[] => [
    [300, () => onCard({ pose: STAND, hip: at })],
    [SIT_END, (u) => onCard({ pose: sampleSit(u * SIT_END), hip: at })],
    [
      4200,
      (u) =>
        onCard({
          pose: SEATED,
          hip: at,
          seated: true,
          look:
            u < 0.7 ? AT_MY_FEET : { view: "front", tilt: 0, ex: 0, ey: 0.1 },
        }),
    ],
    [1700, (u) => onCard({ pose: sampleSit(SIT_END * (1 - u)), hip: at })],
  ];

  // Down there: what I'll do, and where I'll go
  const A = w.landing;
  const B = w.next;
  const mid = (sp: Span) => (sp[0] + sp[1]) / 2;
  const trip: Act[] = [];
  let at = S;
  const go = (to: number, list = trip) => {
    if (Math.abs(to - at) > 1) list.push(walkTo(at, to));
    at = to;
  };
  // Somewhere on a span, clear of its ends
  const inside = (sp: Span, x: number) => clamp(x, sp[0] + 12, sp[1] - 12);
  if (w.down) {
    // Pull the ladder down after me and put it away, then off the left
    // edge of the left-most card, and down to the work section
    if (!B || Math.random() < 0.6) {
      const tapAt = inside(A.walk, mid(A.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(0, A.card, tapAt));
    }
    go(beside);
    const folded = w.floor - FOLDED;
    trip.push(
      [300, () => onCard({ pose: STAND, hip: beside, look: AHEAD })],
      [
        300,
        (u) => onCard({ pose: mix(STAND, PULL_UP, smooth(u)), hip: beside }),
      ],
      [
        1000,
        (u) =>
          onCard({
            pose: mix(PULL_UP, PLANT, smooth(clamp(u * 1.4 - 0.4, 0, 1))),
            hip: beside,
            ladder: {
              ...down,
              top: down.top + (folded - down.top) * clacks(u),
            },
            look: { ...DOWNISH, tilt: 14 },
          }),
      ],
      [
        450,
        (u) =>
          onCard({
            pose: mix(PLANT, CARRY, smooth(u)),
            hip: beside,
            ladder: between(
              { ...down, top: folded },
              carried(CARRY, beside, -1, D),
              smooth(u),
            ),
          }),
      ],
      [
        600,
        (u) => {
          const p = mix(CARRY, REACH_ROUND, smooth(u));
          const l = carried(p, beside, -1, D + 14 * smooth(u));
          return onCard({
            pose: p,
            hip: beside,
            ladder: { ...l, alpha: clamp((1 - u) * 3, 0, 1) },
          });
        },
      ],
    );
    const rest: Act[] = [
      [
        400,
        (u) =>
          onCard({ pose: mix(REACH_ROUND, STAND, smooth(u)), hip: beside }),
      ],
    ];
    const from = (sp: { card: Span; walk: Span }) =>
      Math.max(sp.card[0] + 7, sp.walk[0]);
    let edge = from(A);
    go(edge, rest);
    if (B) {
      const edgeB = B.card[1] - 7;
      rest.push(...hop(edge, edgeB));
      at = edgeB;
      edge = from(B);
      go(edge, rest);
    }
    // A look over the edge, and crouch to jump
    rest.push(
      [
        900,
        () => onCard({ pose: STAND, hip: edge, dir: -1, look: AT_MY_FEET }),
      ],
      [
        280,
        (u) =>
          onCard({
            pose: mix(STAND, HOP_CROUCH, smooth(u)),
            hip: edge,
            dir: -1,
            look: DOWNISH,
          }),
      ],
    );
    // The ladder's gone by now
    trip.push(
      ...rest.map(([ms, fn]): Act => [ms, (u) => ({ ...fn(u), ladder: null })]),
    );
  } else if (B) {
    let poked = false;
    if (Math.random() < 0.5) {
      const tapAt = inside(A.walk, mid(A.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(0, A.card, tapAt));
      poked = true;
    }
    // To the left edge, and over the gap
    const edgeA = A.card[0] + 7;
    const edgeB = B.card[1] - 7;
    go(edgeA);
    trip.push(...hop(edgeA, edgeB));
    at = edgeB;
    if (poked || Math.random() < 0.5) {
      const sitHere = inside(B.walk, edgeB - 30);
      go(sitHere);
      trip.push(...sitAt(sitHere));
    } else {
      const tapAt = inside(B.walk, mid(B.card) - 13.9);
      go(tapAt + 13.9);
      trip.push(...poke(1, B.card, tapAt));
    }
    // Back over, and to the ladder
    go(edgeB);
    trip.push(...hop(edgeB, edgeA));
    at = edgeA;
    go(S);
  } else {
    const tapAt = inside(A.walk, mid(A.card) - 13.9);
    go(tapAt + 13.9);
    trip.push(...poke(0, A.card, tapAt));
    const sitHere = inside(A.walk, at - 40);
    go(sitHere);
    trip.push(...sitAt(sitHere));
    go(S);
  }

  const climbMs = (D / CLIMB_SPEED) * 1000;
  const climbBack = ladderHome(S, w.floor);
  return [
    // Bored; up, and round behind the end of the line for the ladder
    [1200, (u) => seat({ look: u < 0.4 ? AHEAD : DOWNISH })],
    getUp(() => AHEAD),
    [250, () => afoot({ pose: STAND, dir: 1 })],
    [
      450,
      (u) =>
        afoot({
          pose: mix(STAND, REACH_ROUND, smooth(u)),
          hip: HOME - 6 * smooth(u),
          dir: 1,
        }),
    ],
    [
      650,
      (u) => {
        const p = mix(REACH_ROUND, PULL_UP, smooth(u));
        const l = carried(p, fetchAt, 1, 14 * (1 - smooth(u)));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: { ...l, alpha: clamp(u * 3, 0, 1) },
        });
      },
    ],
    [
      350,
      (u) => {
        const p = mix(PULL_UP, CARRY, smooth(u));
        return afoot({
          pose: p,
          hip: fetchAt,
          dir: 1,
          ladder: carried(p, fetchAt, 1),
        });
      },
    ],
    // Turn, and carry it along the line
    [
      200,
      () =>
        afoot({
          pose: CARRY,
          hip: fetchAt,
          dir: -1,
          ladder: carried(CARRY, fetchAt, -1),
        }),
    ],
    [
      (Math.abs(fetchAt - beside) / STROLL_SPEED) * 1000,
      (u) => {
        const p = carrying((Math.abs(fetchAt - beside) / 40) * u);
        const hip = fetchAt + (beside - fetchAt) * smooth(u);
        return afoot({
          pose: p,
          hip,
          dir: -1,
          ladder: carried(p, hip, -1),
          look: AHEAD,
        });
      },
    ],
    // Stand it on the line and let it down onto the cards: clack, clack, clack
    [
      500,
      (u) => {
        const p = mix(CARRY, PLANT, smooth(u));
        return afoot({
          pose: p,
          hip: beside,
          ladder: between(
            carried(CARRY, beside, -1),
            standing(short),
            smooth(u),
          ),
          look: DOWNISH,
        });
      },
    ],
    [
      1200,
      (u) =>
        afoot({
          pose: PLANT,
          hip: beside,
          ladder: standing(short + (w.floor - short) * clacks(u)),
          look: { ...DOWNISH, tilt: 18 },
        }),
    ],
    [
      300,
      (u) =>
        afoot({
          pose: mix(PLANT, STAND, smooth(u)),
          hip: beside,
          ladder: down,
        }),
    ],
    // Onto it, and down, back to you
    [
      260,
      (u) =>
        afoot({
          pose: walking(0.25 * u),
          hip: beside + (S - beside) * smooth(u),
          ladder: down,
        }),
    ],
    [
      400,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(backTo(0), onLadder(0), smooth(u)),
          ladder: down,
        }),
    ],
    [climbMs, (u) => afoot({ hip: S, front: onLadder(D * u), ladder: down })],
    [
      350,
      (u) =>
        afoot({
          hip: S,
          front: mixFront(onLadder(D), backTo(D), smooth(u)),
          ladder: down,
        }),
    ],
    // Off the bottom rung, a look along the cards
    [500, () => onCard({ pose: STAND, hip: S, look: AHEAD })],
    ...trip,
    ...(w.down ? [] : climbBack),
  ];
};
