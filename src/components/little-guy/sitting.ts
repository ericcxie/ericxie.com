import {
  AHEAD,
  type Look,
  type Pose,
  type Pt,
  STAND,
  curve,
  mix,
  pose,
  smooth,
  withHands,
} from "./rig";

// Sitting: the sit-down, the ways I sit about and glance around while I'm
// sat, and napping (nodding off, sleeping, waking).

// Sitting down, as [ms, pose]
export const SIT: [number, Pose][] = [
  [0, STAND],
  // A glance down at the ledge
  [200, pose({ hy: -21.2, lean: 6, sh: 5, el: -12 })],
  // Knees bend, the arms drift back
  [
    440,
    pose({
      hy: -19.6,
      lean: 10,
      sh: 12,
      el: -8,
      fsh: 8,
      fel: -10,
      ax: 15.8,
      fax: 13.2,
    }),
  ],
  // Sinking into a squat
  [
    680,
    pose({
      hy: -15,
      lean: 17,
      sh: 18,
      el: -4,
      fsh: 14,
      fel: -6,
      ax: 16,
      fax: 13.4,
    }),
  ],
  // Deep crouch, a hand reaching back
  [
    920,
    pose({
      hy: -9.5,
      lean: 22,
      sh: 24,
      el: -2,
      fsh: 20,
      fel: -4,
      ax: 17,
      fax: 14.4,
    }),
  ],
  // The hand lands behind me
  [
    1120,
    pose({
      hy: -6,
      lean: 20,
      sh: 28,
      el: 0,
      fsh: 24,
      fel: -2,
      ax: 19,
      fax: 16.4,
    }),
  ],
  // Weight onto the hand
  [
    1320,
    pose({
      hy: -2.6,
      lean: 12,
      sh: 24,
      el: 0,
      fsh: 22,
      fel: 0,
      ax: 21.5,
      fax: 18.9,
    }),
  ],
  // Bottom on the ledge, knees up
  [
    1560,
    pose({
      hy: 0,
      lean: -2,
      sh: 22,
      el: 0,
      fsh: 20,
      fel: 0,
      ax: 24,
      fax: 21.4,
    }),
  ],
  // Feet slide over the edge
  [
    1800,
    pose({
      hy: 0,
      lean: -6,
      sh: 21,
      el: 0,
      fsh: 19,
      fel: 0,
      ax: 26.2,
      ay: 41.5,
      toe: 8,
      fax: 23.6,
      fay: 41.5,
      ftoe: 8,
    }),
  ],
  // Legs drop, leaning back on the hand
  [
    2040,
    pose({
      hy: 0,
      lean: -7,
      sh: 19,
      el: 0,
      fsh: 18,
      fel: 0,
      ax: 27.5,
      ay: 47.9,
      toe: 14,
      fax: 24.9,
      fay: 47.9,
      ftoe: 14,
    }),
  ],
  // Sit up, the hand comes off the ledge
  [
    2320,
    pose({
      hy: 0,
      lean: -2,
      sh: 4,
      el: -24,
      fsh: 6,
      fel: -20,
      ax: 27.5,
      ay: 47.9,
      toe: 12,
      fax: 24.9,
      fay: 47.9,
      ftoe: 12,
    }),
  ],
  // Hands on my lap
  [
    2600,
    pose({
      hy: 0,
      lean: 1,
      sh: -12,
      el: -43,
      fsh: -10,
      fel: -40,
      ax: 27.5,
      ay: 47.9,
      toe: 10,
      fax: 24.9,
      fay: 47.9,
      ftoe: 12,
    }),
  ],
];
export const SEATED = SIT[SIT.length - 1][1];
export const SIT_END = SIT[SIT.length - 1][0];

export const SWING_PERIOD = 1800;
export const SWING_DEG = 14;

export const sampleSit = (ms: number): Pose => {
  if (ms <= 0) return STAND;
  if (ms >= SIT_END) return SEATED;
  const i = SIT.findIndex(([t], k) => ms >= t && ms < SIT[k + 1][0]);
  const [t1, p1] = SIT[i];
  const [t2, p2] = SIT[i + 1];
  const p0 = SIT[Math.max(0, i - 1)][1];
  const p3 = SIT[Math.min(SIT.length - 1, i + 2)][1];
  // Ease within the first and last stretch, so it starts and ends gently
  let u = (ms - t1) / (t2 - t1);
  if (i === 0) u = u * u;
  if (i === SIT.length - 2) u = 1 - (1 - u) * (1 - u);
  return curve(p0, p1, p2, p3, u);
};

// Sitting about, like people do. Now and then I shift to another way of
// sitting, every few seconds I glance somewhere, and once in a while my legs
// go still while I look down at them. The cursor, pokes and visitors all
// come first.
export const SEATED_LEGS: Partial<Pose> = {
  hy: 0,
  ax: 27.5,
  ay: 47.9,
  toe: 10,
  fax: 24.9,
  fay: 47.9,
  ftoe: 12,
};
export const LEANING_BACK = withHands(
  { ...SEATED_LEGS, lean: -15 },
  [5.5, 39],
  [4, 39],
);
export const ON_THE_EDGE = withHands(
  { ...SEATED_LEGS, lean: 4 },
  [19.5, 39.6],
  [18, 39.6],
);
// Each way of sitting, and where I look while I'm sitting like that
export const SITTINGS: [Pose, Look][] = [
  [SEATED, AHEAD],
  [LEANING_BACK, { view: "ahead", tilt: -6, ex: 0.3, ey: -0.2 }],
  [ON_THE_EDGE, AHEAD],
];
export const GLANCES: Look[] = [
  // Along the line, at my name
  { view: "ahead", tilt: 4, ex: 0.5, ey: 0.1 },
  // Up at the sky
  { view: "three", tilt: -18, ex: 0.2, ey: -0.5 },
  // Out at you
  { view: "front", tilt: 0, ex: 0, ey: 0.1 },
  // Over my shoulder
  { view: "back", tilt: -4, ex: -0.4, ey: 0 },
];
export const AT_MY_FEET: Look = { view: "ahead", tilt: 20, ex: 0.2, ey: 0.5 };
export const SITTING_EVERY: Pt = [15000, 30000];
// Leaning back on my hands is my favourite: I pick it most, and stay longer
export const SITTING_ODDS = [0.3, 0.55, 0.15];
export const LEANING_BACK_FOR: Pt = [25000, 45000];
// Another way of sitting than the one I'm in
export const nextSitting = (current: number) => {
  const odds = SITTING_ODDS.map((w, i) => (i === current ? 0 : w));
  let r = Math.random() * odds.reduce((a, w) => a + w, 0);
  return Math.max(
    0,
    odds.findIndex((w) => (r -= w) < 0),
  );
};
export const GLANCE_EVERY: Pt = [5000, 12000];
export const GLANCE_FOR: Pt = [1500, 3000];
export const STILL_EVERY: Pt = [18000, 30000];
export const STILL_FOR = 3000;
export const SHIFT_MS = 800;
export const between = ([lo, hi]: Pt) => lo + Math.random() * (hi - lo);

// Napping. When nobody's done anything for a while (no mouse, scrolling,
// keys or taps), I yawn and stretch, settle with my hands in my lap and
// nod off, chin on my chest, breathing slowly, z's floating up. Now and
// then my head dips lower and jerks back up. A click or a scroll wakes me:
// I jolt awake looking right at you, blink, and get back to swinging my legs.
export const NAP_AFTER_MS = 90000;
export const YAWN = withHands(
  { ...SEATED_LEGS, lean: -6 },
  [19, -14],
  [15, -15],
);
export const SLUMP = pose({
  ...SEATED_LEGS,
  lean: 7,
  sh: -14,
  el: -40,
  fsh: -12,
  fel: -38,
});
export const STARTLED = withHands(
  { ...SEATED_LEGS, lean: -5, hy: -1.4 },
  [24, 30],
  [22, 31],
);
export const ASLEEP: Look = {
  view: "ahead",
  tilt: 24,
  ex: 0,
  ey: 0,
  shut: true,
};
export const YAWNING: Look = {
  view: "front",
  tilt: -8,
  ex: 0,
  ey: 0,
  shut: true,
};
export const WIDE_AWAKE: Look = {
  view: "front",
  tilt: 0,
  ex: 0,
  ey: 0,
  wide: true,
};
export const NOD_OFF_MS = 3200;
export const BREATH_MS = 3200;
export const NOD_EVERY_MS = 7000;
export const WAKE_MS = 2400;
// Left alone, I sleep for a while and wake up by myself, slowly
export const SLEEP_FOR: Pt = [8000, 15000];
export const STIR_MS = 3000;
// Nodding off and asleep, `ms` after I start; from however I was sitting
export type Napping = { pose: Pose; look: Look; swing: number; zs: boolean };
export const napAt = (ms: number, from: Pose): Napping => {
  if (ms < 900)
    return {
      pose: mix(from, SEATED, smooth(ms / 900)),
      look: AHEAD,
      swing: 1,
      zs: false,
    };
  if (ms < 1300) {
    const u = smooth((ms - 900) / 400);
    return {
      pose: mix(SEATED, YAWN, u),
      look: YAWNING,
      swing: 1 - u,
      zs: false,
    };
  }
  if (ms < 2100) return { pose: YAWN, look: YAWNING, swing: 0, zs: false };
  if (ms < NOD_OFF_MS) {
    const u = smooth((ms - 2100) / (NOD_OFF_MS - 2100));
    return {
      pose: mix(YAWN, SLUMP, u),
      look: { ...ASLEEP, tilt: 24 * u - 8 * (1 - u) },
      swing: 0,
      zs: false,
    };
  }
  // Asleep: slow breaths, and every so often a nod
  const t = ms - NOD_OFF_MS;
  const breath = Math.sin((t / BREATH_MS) * 2 * Math.PI);
  const c = t % NOD_EVERY_MS;
  const tilt =
    c > 4000 && c < 5000
      ? 24 + 8 * smooth((c - 4000) / 1000)
      : c >= 5000 && c < 5150
        ? 32 - 18 * ((c - 5000) / 150)
        : c >= 5150 && c < 6400
          ? 14 + 10 * smooth((c - 5150) / 1250)
          : 24;
  return {
    pose: {
      ...SLUMP,
      lean: SLUMP.lean + 1.2 * breath,
      hy: SLUMP.hy - 0.35 * ((breath + 1) / 2),
    },
    look: { ...ASLEEP, tilt },
    swing: 0,
    zs: true,
  };
};
// Woken, `ms` after the click
export const wakeAt = (ms: number, from: Pose): Napping => {
  const at = (pose: Pose, look: Look, swing = 0) => ({
    pose,
    look,
    swing,
    zs: false,
  });
  if (ms < 140) return at(mix(from, STARTLED, ms / 140), WIDE_AWAKE);
  if (ms < 1000)
    return at(mix(STARTLED, SEATED, smooth((ms - 140) / 860)), WIDE_AWAKE);
  if (ms < 1130) return at(SEATED, { ...WIDE_AWAKE, wide: false, shut: true });
  if (ms < 1700) return at(SEATED, { view: "front", tilt: 0, ex: 0, ey: 0.1 });
  return at(SEATED, AHEAD, smooth((ms - 1700) / 700));
};

// Waking up by myself, `ms` after I stir: my head comes up slowly, a
// couple of sleepy blinks, a small stretch, and my legs start swinging
export const SMALL_STRETCH = mix(SEATED, YAWN, 0.6);
export const stirAt = (ms: number, from: Pose): Napping => {
  const at = (pose: Pose, look: Look, swing = 0) => ({
    pose,
    look,
    swing,
    zs: false,
  });
  if (ms < 900) {
    const u = smooth(ms / 900);
    return at(mix(from, SEATED, u), { ...ASLEEP, tilt: 24 - 22 * u });
  }
  const blink = (ms > 1050 && ms < 1170) || (ms > 1500 && ms < 1620);
  if (ms < 1650) return at(SEATED, { ...AHEAD, tilt: 2, shut: blink });
  if (ms < 2450) {
    const k = Math.sin(Math.PI * ((ms - 1650) / 800));
    return at(
      mix(SEATED, SMALL_STRETCH, k),
      k > 0.5 ? YAWNING : { ...AHEAD, tilt: -4 * k },
    );
  }
  return at(SEATED, AHEAD, smooth((ms - 2450) / (STIR_MS - 2450)));
};
