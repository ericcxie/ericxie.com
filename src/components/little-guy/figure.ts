// My figure: its drawing style, the skeleton's proportions, the shapes of my
// limbs, torso and head from each angle, and where the line is.
export const fill = "fill-background-light dark:fill-background-dark";
export const OUTLINE = 2.3;
export const ARM_OUTLINE = 2;
export const DETAIL = 0.8;

// The skeleton, in seated coordinates
export const HIP = { x: 15.6, y: 37.4 };
export const SHOULDER = { x: 15.4, y: 21.8 };
export const THIGH_LEN = 12;
export const SHIN_LEN = 10.5;
export const UPPER_ARM_LEN = 8.6;
// The far leg and arm sit a little behind the near ones
export const FAR_HIP_DX = -1.4;
export const FAR_SHOULDER_DX = -1.2;
// Where the head turns and tilts
export const NECK_PIVOT = { x: 15.3, y: 16.8 };

// Limbs, drawn hanging straight down from their joint at (0, 0), +x in front
export const THIGH =
  "M-2.6 -1.5 C-2.6 3 -2.45 7.5 -2.25 11.6 Q-1.9 14.4 0 14.4 Q1.9 14.4 2.25 11.6 C2.45 7.5 2.6 3 2.6 -1.5 Z";
export const SHIN =
  "M-2.2 -0.6 Q0 -2.2 2.2 -0.6 C2.1 3 1.95 7 1.8 9.8 L-1.8 9.8 C-1.95 7 -2.1 3 -2.2 -0.6 Z";
export const SHOE =
  "M-2.1 8.6 C-2.6 10.6 -2.1 12 -0.6 12 L4.6 12 C5.9 11.9 6.1 10.8 5.1 10.2 C4 9.6 2.9 9.3 2 8.3 Z";
export const CUFF = "M-1.9 7.4 C-0.6 7.7 0.6 7.7 1.9 7.3";
export const UPPER_ARM =
  "M-1.2 -0.8 C-1.28 3 -1.12 6 -1.04 8.8 Q0 10.3 1.04 8.8 C1.12 6 1.28 3 1.2 -0.8 Q0 -2 -1.2 -0.8 Z";
export const SLEEVE = "M-1.16 4.9 C-0.4 5.1 0.4 5.1 1.16 4.8";
export const FOREARM =
  "M-0.92 -0.4 Q0 -1.6 0.92 -0.4 C0.88 2.8 0.84 5.2 0.8 6.8 C1.28 7.3 1.36 8.4 0.96 8.8 C0.96 9.6 0.56 10.1 0 10.1 C-0.72 10 -1.04 9.2 -0.96 8.2 C-0.92 5.4 -0.92 2.8 -0.92 -0.4 Z";

// The upper body, at seated height
export const NECK =
  "M14.15 16.2 C14.15 17.6 13.99 19.1 13.91 20.6 L16.39 20.6 C16.23 19.1 16.15 17.6 16.23 16 Z";
export const SHIRT =
  "M13.07 20.3 C14.32 19.2 16.47 19.1 17.51 20.5 C18.17 23.4 18.39 27.9 18.54 31.9 C18.69 34.8 18.69 37.8 18.54 40 L11.96 40 C11.73 36 11.66 31.2 11.88 27.2 C12.03 24.1 12.33 21.6 13.07 20.3 Z";
export const WAIST = "M11.96 36.2 C14.03 36.7 16.25 36.6 18.62 36.1";

// The head from each angle, before it's lowered onto the neck
export type View = "ahead" | "three" | "front" | "back" | "behind";
export const VIEWS: View[] = ["ahead", "three", "front", "back", "behind"];
export const HEAD_AHEAD =
  "M15.2 5.4 C18 5.3 19.4 7.2 19.4 9.3 C19.5 10.1 20.4 10.7 20.3 11.3 C20.2 11.8 19.5 11.9 19.4 12.4 C19.3 14 18.4 15.4 16.4 15.6 C13.8 15.9 11.1 14.4 10.8 11 C10.5 7.6 12.4 5.5 15.2 5.4 Z";
export const HAIR_AHEAD =
  "M10.6 11.6 C9.6 9.4 10.1 6.7 11.9 5.4 C12.6 4.1 14.6 3.5 15.8 4.1 C17 3.5 18.9 4.3 19.3 5.6 C20.1 6.2 20.1 7.6 19.2 8 C18.4 8.6 17.5 7.8 16.8 8.2 C16 8.6 15.8 9.6 15 9.8 C14.6 10.4 14.6 11.4 14 11.8 C13.2 12.4 12.6 11.4 12.2 12.6 C11.8 13.2 11 12.6 10.6 11.6 Z";
export const TUFT_AHEAD = "M15 6.8 Q15.4 4.4 17.8 4.6";
export const HEAD_THREE =
  "M15.2 5.4 C18.2 5.3 19.8 7.4 19.8 10 C19.9 10.7 20.3 11.1 20.2 11.6 C20.1 12 19.7 12.1 19.6 12.5 C19.2 14.4 17.7 15.7 15.6 15.7 C13 15.8 10.9 14 10.8 10.8 C10.7 7.6 12.5 5.5 15.2 5.4 Z";
export const HAIR_THREE =
  "M10.6 11.4 C9.8 8.8 10.6 5.8 13 4.9 C15 4.1 18.4 4.4 19.6 6.4 C20.2 7.4 20 8.4 19.5 8.6 C18.6 8 17.4 8.2 16.4 8.6 C15.4 8.2 14.4 8.6 13.8 9.4 C13.4 10 13.2 10.6 12.8 10.4 C12.2 10.8 11.8 11.8 11.4 12.4 C11 12.2 10.8 11.8 10.6 11.4 Z";
export const EAR_THREE = "M13 10.5 C11.7 10.3 11.6 12.6 13 12.4";
export const TUFT_THREE = "M15.8 6.2 Q16.4 4.3 18.6 4.8";
export const HEAD_FRONT =
  "M15.3 5.4 C18 5.4 19.7 7.4 19.7 10.4 C19.7 13.6 17.8 15.7 15.3 15.7 C12.8 15.7 10.9 13.6 10.9 10.4 C10.9 7.4 12.6 5.4 15.3 5.4 Z";
// The back of my head, from behind: mostly hair, down to the nape
export const HAIR_BEHIND =
  "M10.95 11.7 C10.7 7.6 12.6 5.4 15.3 5.4 C18 5.4 19.9 7.6 19.65 11.7 C18.5 13.1 16.9 12.9 15.3 13.4 C13.7 12.9 12.1 13.1 10.95 11.7 Z";
export const HAIR_FRONT =
  "M10.6 10.8 C10.2 7.2 12.2 4.5 15.3 4.5 C18.4 4.5 20.4 7.2 20 10.8 C19.6 9.4 19.2 8.6 18.4 8.2 C17 8.8 15.4 8.6 14.4 7.6 C13.6 8.6 12.4 9 11.6 8.8 C11.1 9.4 10.8 10 10.6 10.8 Z";
export const EAR_LEFT = "M11 10.4 C10 10.3 10 12.3 11 12.2";
export const EAR_RIGHT = "M19.6 10.4 C20.6 10.3 20.6 12.3 19.6 12.2";

// Hauling my links out. Once I'm up, I reach round behind the end of the
// line, take hold of the row of links and haul it out like a couch: facing
// it, leaning back, walking backwards, glancing over my shoulder now and then.
// I overshoot a little, push it back into place, brush my hands off once,
// then stroll back to the end and sit down.
//
// Everything here is in the viewBox's units, measured across the page from
// the left of my box, so 40 is the end of the line.
export const LINE_END = 40;
export const HOME = LINE_END - HIP.x;
export const FOREARM_REACH = 8.8;
