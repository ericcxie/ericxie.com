import { type Pt } from "./rig";

// How often things happen: visits, exploring, wandering about when I'm away
// from home, falling, and how long before I head back.

// How often visitors come, once I'm sitting
export const FIRST_VISIT_MS = 12000;
// Exploring: now and then when I'm bored, at most every minute and a half
export const EXPLORE_EVERY_MS = 90000;
export const EXPLORE_ODDS = 0.35;
// How often a trip ends with me jumping down to the work section
export const DOWN_ODDS = 0.4;
// Falling, in px a second (squared)
export const GRAVITY = 2600;
export const MAX_FALL = 1500;
// Out of sight this long on a perch, and I go home
export const GONE_FROM_PERCH_MS = 1500;
// Away from home: how often I get up to something, when I might nod off,
// and when I might head home
export const STAND_EVERY: Pt = [2500, 6000];
export const SIT_EVERY: Pt = [6000, 12000];
// How far off I notice your cursor, away from home
export const AWAY_LOOK_PX = 220;
export const LEAVE_MS = 350;
export const AWAY_NAP_AFTER_MS = 60000;
export const AWAY_SLEEP_FOR: Pt = [5000, 10000];
export const HOME_AFTER_MS = 60000;
export const VISIT_EVERY_MS: Pt = [30000, 45000];
