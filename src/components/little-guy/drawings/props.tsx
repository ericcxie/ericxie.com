import { DETAIL, fill } from "../figure";
import { type Pt } from "../rig";

// Drawings of the things around me: the paper plane, the toy car, the
// propeller plane, the butterfly, the bird, the dragonfly, the z's and the
// shooting star.

// The paper plane, nose to the left, drawn like me: outline behind, fill on top
export const PLANE_WING = "M-11 0 L11 -5.2 L5 0 Z";
export const PLANE_KEEL = "M-11 0 L5 0 L9 3.4 Z";
export const PaperPlane = () => (
  <>
    <path d={PLANE_KEEL} strokeWidth={1.9} />
    <path d={PLANE_WING} strokeWidth={1.9} />
    <path d={PLANE_KEEL} className={fill} stroke="none" />
    <path d={PLANE_WING} className={fill} stroke="none" />
    <path d="M-11 0 L5 0" strokeWidth={DETAIL} />
  </>
);

// The toy car: a 911 Turbo S, nose to the left, drawn 120 long in its own
// units with its wheels on y = CAR_GROUND. `data-wheel` turns as it rolls.
export const CAR_SCALE = 0.36;
export const CAR_LEN = 120;
export const CAR_GROUND = 44.3;
export const CAR_TALL = (CAR_GROUND - 10) * CAR_SCALE;
export const CAR_WHEEL_R = 8.9 * CAR_SCALE;
export const CAR_BODY =
  "M4 40.2 C1.5 40.2 0.2 39.6 0 38.4 C-0.2 36.8 -0.1 35.4 0.4 34.4 C2.6 31.2 6 28.4 9.6 26.6 C12.4 25 14.6 23.2 17 22.6 C24 21.8 32 21 39 20.1 C45.5 17.2 51.5 13.6 57.4 11.4 C61 10.3 63.5 10 66 10 C72 10 78 10.8 83 12.1 C92 14.4 103 18.3 112 21.4 C115 22.4 117.6 23.4 118.8 24.6 C119.8 27 120.2 30.5 120 33.5 C119.9 36 119.6 38.2 118.6 39.6 C117 39.9 110 39.8 103.64 39.8 A10.6 10.6 0 1 0 84.36 39.8 L35.03 40.2 A10.4 10.4 0 1 0 16.57 40.2 Z";
export const CAR_LINES = [
  "M46.6 20.9 C50 17.6 53.5 14.4 57.4 12.6 C61 11.4 64 11.2 67 11.3 C74 11.6 82 13.4 88 15.8 C90 16.6 91.6 17.6 92.2 18.6 C88 19.1 80 19.5 74 19.8 Z",
  "M75.4 12.4 L74.2 19.8",
  "M47.6 21.4 C46.6 26 46.4 32 46.8 38.2",
  "M75.2 20.2 C76.4 25 76.2 30.5 74 34.4 C72.6 36.6 70.6 37.9 68.6 38.3 L46.8 38.4",
  "M67.8 25.2 L72.4 24.9",
  "M13.2 30.3 L16.8 30.2",
  "M97.8 24.6 C100.6 23.6 103.6 23.3 106 23.4",
  "M110.4 35.4 L118.4 34.2 L118 38.2 L111 38.4 Z",
  "M1.2 35.6 L5.6 35.7 L6 38.6 L1.4 38.6 Z",
];
export const CAR_WHEELS: Pt[] = [
  [25.8, 35.4],
  [94, 35.4],
];
export const CAR_SPOKES =
  "M0.00 -1.90L0.00 -6.90 M1.12 -1.54L4.06 -5.58 M1.81 -0.59L6.56 -2.13 M1.81 0.59L6.56 2.13 M1.12 1.54L4.06 5.58 M0.00 1.90L0.00 6.90 M-1.12 1.54L-4.06 5.58 M-1.81 0.59L-6.56 2.13 M-1.81 -0.59L-6.56 -2.13 M-1.12 -1.54L-4.06 -5.58";
export const ToyCar = () => (
  <g strokeWidth={2.6}>
    <path d={CAR_BODY} className={fill} />
    <g strokeWidth={1.4}>
      {CAR_LINES.map((d) => (
        <path key={d} d={d} />
      ))}
      <path d="M36.2 39.3 L84 39.1" strokeWidth={1} />
      <path d="M106.4 23.8 C110 23.9 114 24.1 117.8 24.6" strokeWidth={2} />
      <path d="M1.9 37.1 L5.7 37.2" strokeWidth={0.8} />
    </g>
    <ellipse
      cx={34.2}
      cy={23.6}
      rx={2.5}
      ry={1.6}
      strokeWidth={1.2}
      className={fill}
    />
    <ellipse
      cx={13.6}
      cy={26.6}
      rx={3.9}
      ry={2.2}
      transform="rotate(-26 13.6 26.6)"
      strokeWidth={1.4}
      className={fill}
    />
    <path
      d="M47.2 22.6 C46.6 21 47.4 19.2 49.6 18.8 C51.6 18.5 53.6 19.2 53.8 20.6 C53.9 21.8 52.4 22.6 50.4 22.6 Z"
      strokeWidth={1.3}
      className={fill}
    />
    {CAR_WHEELS.map(([x, y]) => (
      <g key={x} data-wheel={`${x} ${y}`} transform={`translate(${x} ${y})`}>
        <circle r={8.9} className={fill} />
        <circle r={7.1} strokeWidth={1.1} />
        <path d={CAR_SPOKES} strokeWidth={0.75} />
        <circle r={1.7} strokeWidth={0.9} />
      </g>
    ))}
  </g>
);

// A little propeller plane, nose to the left, with a faint trail behind it
// and its propeller a blur of two blades
export const FLYBY_BODY =
  "M-12 0 C-12 -2.4 -9 -3.2 -4.5 -3.2 L6.5 -2.6 L10.4 -7.4 L12.6 -7.4 L11.8 -1.8 C11.8 0.4 10.2 1.2 7 1.2 L-7.5 1.7 C-10.3 1.7 -12 1.2 -12 0 Z";
export const FLYBY_WING = "M-4 0.4 L2 0.4 L4.8 4.6 L2.6 4.6 Z";
export const FLYBY_TAIL = "M7.4 -1.6 L11 -1.6 L12.4 0.4 L10.4 0.4 Z";
export const Flyby = () => (
  <>
    <path
      d="M13 -1 L73 -2.4"
      strokeWidth={0.7}
      strokeDasharray="1.2 3"
      opacity={0.45}
    />
    <path d={FLYBY_TAIL} strokeWidth={2} />
    <path d={FLYBY_BODY} strokeWidth={2} />
    <path d={FLYBY_WING} strokeWidth={2} />
    <path d={FLYBY_TAIL} className={fill} stroke="none" />
    <path d={FLYBY_BODY} className={fill} stroke="none" />
    <path d={FLYBY_WING} className={fill} stroke="none" />
    <path d="M-6.4 -3.1 C-5.4 -5.4 -2 -5.6 -0.6 -3.1" strokeWidth={DETAIL} />
    <path d="M-2 -0.8 h.1 M1 -0.9 h.1 M4 -1 h.1" strokeWidth={1.1} />
    <path data-blade="long" d="M-12.8 -4.2 L-12.8 4.2" strokeWidth={1} />
    <path
      data-blade="short"
      d="M-12.8 -1.6 L-12.8 1.6"
      strokeWidth={1}
      display="none"
    />
  </>
);

// The butterfly: wings fold and open (scaled across), fast in flight and
// slowly at rest
export const WING_UP = "M0 0 C1.6 -4.2 6.2 -6 6.8 -2.6 C7.1 -0.6 3.4 0.4 0 0 Z";
export const WING_LOW = "M0 0.3 C3 0.6 5 2.6 4 4.3 C2.8 5.6 0.8 3 0 0.3 Z";
export const ButterflyWing = ({ side }: { side: "r" | "l" }) => (
  <g data-wing={side}>
    <path d={WING_UP} strokeWidth={1.3} />
    <path d={WING_LOW} strokeWidth={1.3} />
    <path d={WING_UP} className={fill} stroke="none" />
    <path d={WING_LOW} className={fill} stroke="none" />
    <path d="M2.6 -2.2 h.1" strokeWidth={1.1} />
  </g>
);
export const Butterfly = () => (
  <g transform="scale(0.8)">
    <ButterflyWing side="r" />
    <ButterflyWing side="l" />
    <path d="M0 -2 L0 3.4" strokeWidth={1.5} />
    <path
      d="M0 -2 Q-.6 -4.4 -1.8 -5 M0 -2 Q.6 -4.4 1.8 -5"
      strokeWidth={0.55}
    />
  </g>
);

// The bird, side on with its beak to the left. Perched it has legs and a
// folded wing; flying, a wing that beats.
export const BIRD_BODY =
  "M-1.2 -1.4 C1.2 -2.6 4 -2 5 -0.4 L8.2 -1.4 L7.6 0.6 L5 0.8 C3.6 2.8 -0.4 3 -2 1.6 C-3 0.6 -2.6 -0.6 -1.2 -1.4 Z";
export const BIRD_HEAD =
  "M-3.2 -5.6 C-1.4 -5.8 -0.2 -4.6 -0.2 -3.2 C-0.2 -1.8 -1.4 -0.8 -3 -0.8 C-4.6 -0.8 -5.4 -2 -5.3 -3.3 C-5.2 -4.6 -4.4 -5.5 -3.2 -5.6 Z";
export const Bird = () => (
  <g data-bird-body>
    <path
      data-bird-perched
      d="M0.6 2.4 L0.3 4.6 M2 2.4 L2.2 4.6"
      strokeWidth={DETAIL}
    />
    <path d={BIRD_BODY} strokeWidth={1.5} />
    <path d={BIRD_HEAD} strokeWidth={1.5} />
    <path d={BIRD_BODY} className={fill} stroke="none" />
    <path d={BIRD_HEAD} className={fill} stroke="none" />
    <path
      data-bird-perched
      d="M0 -0.6 C1.4 -1.8 3.6 -1.4 4.8 0.2"
      strokeWidth={DETAIL}
    />
    <g data-bird-flying>
      <path data-bird-wing strokeWidth={1.3} />
      <path data-bird-wing className={fill} stroke="none" />
    </g>
    <g data-bird-head>
      <path
        d="M-5.2 -3.6 L-7 -3 L-5.2 -2.5"
        strokeWidth={0.9}
        fill="currentColor"
      />
      <path d="M-3.4 -3.6 h.1" strokeWidth={1.2} />
    </g>
  </g>
);

// The dragonfly: a long thin body and glassy wings that flicker
export const Dragonfly = () => (
  <g transform="scale(0.85)">
    {[-1.6, -0.2].map((cx) => (
      <ellipse
        key={cx}
        data-dragonfly-wing={cx}
        cx={0}
        cy={-4.2}
        rx={1.3}
        ry={4.4}
        strokeWidth={0.6}
        fill="currentColor"
        fillOpacity={0.12}
      />
    ))}
    <path d="M-4 0 L8.5 0.4" strokeWidth={1.4} />
    <circle cx={-5.2} cy={0} r={1.6} className={fill} strokeWidth={1} />
  </g>
);

// The z's floating up while I nap
export const Zs = () => (
  <g data-zs display="none" fill="currentColor" stroke="none">
    {[0, 1, 2].map((i) => (
      <text key={i} data-z className="font-semibold">
        z
      </text>
    ))}
  </g>
);

// A shooting star: a bright point, its tail fading back the way it came
export const ShootingStar = ({ tail }: { tail: string }) => (
  <>
    <path d="M0 -0.8 L70 0 L0 0.8 Z" fill={`url(#${tail})`} stroke="none" />
    <path d="M-3.2 0 L3.2 0 M0 -3.2 L0 3.2" strokeWidth={0.9} />
    <circle r={1.3} fill="currentColor" stroke="none" />
  </>
);
