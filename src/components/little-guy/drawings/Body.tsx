import { createContext, useContext } from "react";

import {
  ARM_OUTLINE,
  CUFF,
  DETAIL,
  EAR_LEFT,
  EAR_RIGHT,
  EAR_THREE,
  FOREARM,
  HAIR_AHEAD,
  HAIR_BEHIND,
  HAIR_FRONT,
  HAIR_THREE,
  HEAD_AHEAD,
  HEAD_FRONT,
  HEAD_THREE,
  NECK,
  NECK_PIVOT,
  OUTLINE,
  SHIN,
  SHIRT,
  SHOE,
  SLEEVE,
  THIGH,
  TUFT_AHEAD,
  TUFT_THREE,
  UPPER_ARM,
  VIEWS,
  type View,
  WAIST,
  fill,
} from "../figure";
import {
  CLIMB,
  COLLAR,
  FRONT_HIPS,
  FRONT_HIP_Y,
  FRONT_SHOULDERS,
  FRONT_SHOULDER_Y,
  type Front,
  SHIRT_FRONT,
  WAIST_FRONT,
} from "../front";
import {
  type Joints,
  type Look,
  type Pose,
  type Pt,
  STAND,
  f,
  jointsFor,
} from "../rig";

// Drawing me: side-on (the usual) and front-on (climbing, and held), plus
// `sideRig` for posing a drawn copy elsewhere on the site.

export const INITIAL = jointsFor(STAND);
// The joints drawn before any script runs: standing, unless told otherwise
export const Initial = createContext<Joints>(INITIAL);

// A limb from one point to another, round at both ends and tapering
export const limb = (a: Pt, b: Pt, ra: number, rb: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
  const nx = -(b[1] - a[1]) / l;
  const ny = (b[0] - a[0]) / l;
  const at = (q: Pt, r: number, s: number) =>
    `${f(q[0] + nx * r * s)} ${f(q[1] + ny * r * s)}`;
  return `M${at(a, ra, 1)} L${at(b, rb, 1)} A${rb} ${rb} 0 0 0 ${at(b, rb, -1)} L${at(a, ra, -1)} A${ra} ${ra} 0 0 0 ${at(a, ra, 1)} Z`;
};
// A T-shirt sleeve: round over the shoulder, a flat hem
export const sleeve = (a: Pt, b: Pt, ra: number, rb: number) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.001;
  const nx = -(b[1] - a[1]) / l;
  const ny = (b[0] - a[0]) / l;
  const at = (q: Pt, r: number, s: number) =>
    `${f(q[0] + nx * r * s)} ${f(q[1] + ny * r * s)}`;
  return `M${at(a, ra, 1)} L${at(b, rb, 1)} L${at(b, rb, -1)} L${at(a, ra, -1)} A${ra} ${ra} 0 0 0 ${at(a, ra, 1)} Z`;
};

// Every front-on part's outline, and where the torso and head sit
export const frontFor = (q: Front) => {
  const d: Record<string, string> = {};
  [0, 1].forEach((i) => {
    const hip: Pt = [FRONT_HIPS[i], FRONT_HIP_Y + q.ty];
    const sh: Pt = [FRONT_SHOULDERS[i], FRONT_SHOULDER_Y + q.ty];
    const [k, a, e, h] = [q.knee[i], q.ank[i], q.elb[i], q.hand[i]];
    const out = i ? 1 : -1;
    d[`th${i}`] = limb(hip, k, 2, 1.7);
    d[`sh${i}`] = limb(k, a, 1.7, 1.4);
    d[`shoe${i}`] = limb(
      [a[0] - out * 0.6, a[1] + 0.6],
      [a[0] + out * 1.6, a[1] + 0.9],
      1.3,
      1.4,
    );
    d[`ua${i}`] = limb(sh, e, 1.25, 1.05);
    d[`fa${i}`] = limb(e, h, 0.95, 0.85);
    d[`hand${i}`] = limb(h, h, 1.2, 1.2);
    d[`sl${i}`] = sleeve(
      [sh[0] - out * 0.6, sh[1] + 0.2],
      [sh[0] + (e[0] - sh[0]) * 0.5, sh[1] + (e[1] - sh[1]) * 0.5],
      2,
      1.8,
    );
  });
  return {
    d,
    torso: `translate(0 ${f(q.ty)})`,
    head: `translate(0 ${f(q.ty + 1.6)}) rotate(${f(q.tilt)} ${NECK_PIVOT.x} ${NECK_PIVOT.y - 1.6})`,
  };
};
export const INITIAL_FRONT = frontFor(CLIMB[0][1]);

// Drawing passes: the silhouette stroke behind, or the fill on top
export type Pass = "outline" | "fill";
export const Part = ({
  d,
  pass,
  width = OUTLINE,
}: {
  d: string;
  pass: Pass;
  width?: number;
}) =>
  pass === "outline" ? (
    <path d={d} strokeWidth={width} />
  ) : (
    <path d={d} className={fill} stroke="none" />
  );

export const Detail = ({ d, pass }: { d: string; pass: Pass }) =>
  pass === "fill" ? <path d={d} strokeWidth={DETAIL} /> : null;

export const Leg = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => {
  const at = useContext(Initial);
  return (
    <g data-j={`${side}Thigh`} transform={at[`${side}Thigh`]}>
      <Part d={THIGH} pass={pass} />
      <g data-j={`${side}Shin`} transform={at[`${side}Shin`]}>
        <Part d={SHIN} pass={pass} />
        <g data-j={`${side}Foot`} transform={at[`${side}Foot`]}>
          <Part d={SHOE} pass={pass} />
          <Detail d={CUFF} pass={pass} />
        </g>
      </g>
    </g>
  );
};

export const Arm = ({ side, pass }: { side: "n" | "f"; pass: Pass }) => {
  const at = useContext(Initial);
  return (
    <g data-j={`${side}Sh`} transform={at[`${side}Sh`]}>
      <g data-j={`${side}El`} transform={at[`${side}El`]}>
        <Part d={FOREARM} pass={pass} width={ARM_OUTLINE} />
      </g>
      {/* The upper arm over the elbow */}
      <Part d={UPPER_ARM} pass={pass} width={ARM_OUTLINE} />
      <Detail d={SLEEVE} pass={pass} />
    </g>
  );
};

export const Upper = ({ children }: { children: React.ReactNode }) => (
  <g data-j="upper" transform={useContext(Initial).upper}>
    {children}
  </g>
);

// Eyes are tiny strokes; they blink, and drift toward what I'm looking at
export const Eyes = ({ at }: { at: [number, number][] }) => (
  <g data-eyes>
    <g
      data-open
      className="sitting-me-eyes"
      style={{ transformBox: "fill-box", transformOrigin: "center" }}
    >
      {at.map(([x, y]) => (
        <path
          key={x}
          d={`M${x - 0.1} ${y - 0.1} L${x + 0.1} ${y + 0.1}`}
          strokeWidth={1.2}
        />
      ))}
    </g>
    {/* Shut: little arcs */}
    <g data-shut display="none">
      {at.map(([x, y]) => (
        <path
          key={x}
          d={`M${x - 0.7} ${y - 0.1} Q${x} ${y + 0.6} ${x + 0.7} ${y - 0.1}`}
          strokeWidth={0.7}
        />
      ))}
    </g>
  </g>
);

export const ThreeQuarter = () => (
  <>
    <path d={HEAD_THREE} className={fill} strokeWidth={1.1} />
    <path d={HAIR_THREE} fill="currentColor" stroke="none" />
    <path d={EAR_THREE} className={fill} strokeWidth={0.9} />
    <path d={TUFT_THREE} strokeWidth={DETAIL} />
    <Eyes
      at={[
        [15.8, 11.1],
        [18.3, 11.1],
      ]}
    />
  </>
);

// One drawing per angle; only the one I'm looking from is shown
export const Head = ({
  kind,
  view,
  transform,
}: {
  kind: "side" | "front";
  view: View;
  transform: string;
}) => (
  <g data-head={kind} transform={transform}>
    <g data-view="ahead" display={view === "ahead" ? undefined : "none"}>
      <path d={HEAD_AHEAD} className={fill} strokeWidth={1.1} />
      <path d={HAIR_AHEAD} fill="currentColor" stroke="none" />
      <path d={TUFT_AHEAD} strokeWidth={DETAIL} />
      <Eyes at={[[18.2, 10.5]]} />
    </g>
    <g data-view="three" display={view === "three" ? undefined : "none"}>
      <ThreeQuarter />
    </g>
    <g data-view="front" display={view === "front" ? undefined : "none"}>
      <path d={EAR_LEFT} className={fill} strokeWidth={1} />
      <path d={EAR_RIGHT} className={fill} strokeWidth={1} />
      <path d={HEAD_FRONT} className={fill} strokeWidth={1.1} />
      <path d={HAIR_FRONT} fill="currentColor" stroke="none" />
      <Eyes
        at={[
          [13.6, 11.3],
          [17, 11.3],
        ]}
      />
    </g>
    {/* From behind, on the ladder */}
    <g data-view="behind" display={view === "behind" ? undefined : "none"}>
      <path d={EAR_LEFT} className={fill} strokeWidth={1} />
      <path d={EAR_RIGHT} className={fill} strokeWidth={1} />
      <path d={HEAD_FRONT} className={fill} strokeWidth={1.1} />
      <path d={HAIR_BEHIND} fill="currentColor" stroke="none" />
    </g>
    {/* Looking back over my shoulder: the three-quarter view, mirrored */}
    <g data-view="back" display={view === "back" ? undefined : "none"}>
      <g transform="translate(30.6 0) scale(-1 1)">
        <ThreeQuarter />
      </g>
    </g>
  </g>
);

// Me side-on, facing right (flip the group to face left). Anything I'm
// holding goes in `children`, drawn in front of me.
export const SideBody = ({
  initial,
  children,
}: {
  initial?: Pose;
  children?: React.ReactNode;
}) => (
  <Initial.Provider value={initial ? jointsFor(initial) : INITIAL}>
    {/* The far arm and leg, whole, behind everything */}
    <Upper>
      <Arm side="f" pass="outline" />
      <Arm side="f" pass="fill" />
    </Upper>
    <Leg side="f" pass="outline" />
    <Leg side="f" pass="fill" />

    {/* Every silhouette stroke, then every fill, so they merge */}
    <Leg side="n" pass="outline" />
    <Upper>
      <Part d={NECK} pass="outline" />
      <Part d={SHIRT} pass="outline" />
    </Upper>
    <Leg side="n" pass="fill" />
    <Upper>
      <Part d={NECK} pass="fill" />
      <Part d={SHIRT} pass="fill" />
      <path d={WAIST} strokeWidth={DETAIL} />

      {/* The near arm, over the body */}
      <Arm side="n" pass="outline" />
      <Arm side="n" pass="fill" />

      <Head kind="side" view="ahead" transform="translate(0 1.6)" />
    </Upper>
    {children}
  </Initial.Provider>
);

// Posing a drawn <SideBody />, for the little cameos around the site: set
// its joints, and where it's looking
export const sideRig = (root: Element) => {
  const nodes = new Map<string, Element[]>();
  root.querySelectorAll("[data-j]").forEach((el) => {
    const key = el.getAttribute("data-j")!;
    nodes.set(key, [...(nodes.get(key) ?? []), el]);
  });
  const head = root.querySelector('[data-head="side"]')!;
  const views = new Map(
    VIEWS.map((v) => [v, head.querySelector(`[data-view="${v}"]`)!]),
  );
  const eyes = head.querySelectorAll("[data-eyes]");
  const openEyes = head.querySelectorAll("[data-open]");
  const shutEyes = head.querySelectorAll("[data-shut]");
  return {
    pose: (p: Pose, swing = 0) => {
      const joints = jointsFor(p, swing);
      nodes.forEach((els, key) =>
        els.forEach((el) => el.setAttribute("transform", joints[key])),
      );
    },
    look: (l: Look) => {
      head.setAttribute(
        "transform",
        `translate(0 1.6) rotate(${f(l.tilt)} ${NECK_PIVOT.x} ${NECK_PIVOT.y - 1.6})`,
      );
      views.forEach((el, v) =>
        v === l.view
          ? el.removeAttribute("display")
          : el.setAttribute("display", "none"),
      );
      eyes.forEach((el) =>
        el.setAttribute("transform", `translate(${f(l.ex)} ${f(l.ey)})`),
      );
      openEyes.forEach((el) =>
        el.setAttribute("display", l.shut ? "none" : "inline"),
      );
      shutEyes.forEach((el) =>
        el.setAttribute("display", l.shut ? "inline" : "none"),
      );
    },
  };
};

// The front-on body, for climbing up
export const FrontPart = ({
  k,
  pass,
  width = OUTLINE,
}: {
  k: string;
  pass: Pass;
  width?: number;
}) =>
  pass === "outline" ? (
    <path data-fp={k} d={INITIAL_FRONT.d[k]} strokeWidth={width} />
  ) : (
    <path data-fp={k} d={INITIAL_FRONT.d[k]} className={fill} stroke="none" />
  );

export const FrontTorso = ({ pass }: { pass: Pass }) => (
  <g data-ft transform={INITIAL_FRONT.torso}>
    <Part d={NECK} pass={pass} />
    <Part d={SHIRT_FRONT} pass={pass} />
    {pass === "fill" && (
      <>
        <path d={WAIST_FRONT} strokeWidth={DETAIL} />
        <path d={COLLAR} strokeWidth={DETAIL} />
      </>
    )}
  </g>
);

export const FrontBody = () => (
  <g data-body="front">
    {[0, 1].map((i) =>
      ["th", "sh", "shoe"].map((p) => (
        <FrontPart key={p + i} k={p + i} pass="outline" />
      )),
    )}
    {/* Arms at my sides, behind the shirt */}
    {[0, 1].map((i) => (
      <g key={i}>
        <FrontPart k={`ua${i}`} pass="outline" width={ARM_OUTLINE} />
        <FrontPart k={`fa${i}`} pass="outline" width={ARM_OUTLINE} />
        <FrontPart k={`hand${i}`} pass="outline" width={1.6} />
        <FrontPart k={`ua${i}`} pass="fill" />
        <FrontPart k={`fa${i}`} pass="fill" />
        <FrontPart k={`hand${i}`} pass="fill" />
      </g>
    ))}
    {/* The T-shirt, sleeves and all, merged into one shape */}
    <FrontPart k="sl0" pass="outline" />
    <FrontPart k="sl1" pass="outline" />
    <FrontTorso pass="outline" />
    {[0, 1].map((i) =>
      ["th", "sh", "shoe"].map((p) => (
        <FrontPart key={p + i} k={p + i} pass="fill" />
      )),
    )}
    <FrontPart k="sl0" pass="fill" />
    <FrontPart k="sl1" pass="fill" />
    <FrontTorso pass="fill" />
    <Head kind="front" view="front" transform={INITIAL_FRONT.head} />
  </g>
);
