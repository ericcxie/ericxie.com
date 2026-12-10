// Asking for a visitor (a paper plane, a propeller plane flying over, a
// shooting star, a butterfly, a bird or a dragonfly) to come by the little guy on the homepage, or for him to
// do one of the things he does when he's bored (like playing with his toy car). The request also sits in sessionStorage, so it
// still happens if we're on another page and have to go home first.
const KINDS = [
  "plane",
  "flyby",
  "star",
  "butterfly",
  "bird",
  "dragonfly",
  "spin",
  "knock",
  "stretch",
  "car",
  "explore",
] as const;
export type Visitor = (typeof KINDS)[number];

export const VISITOR_EVENT = "summon-visitor";
// Hold the project cards still (true) while he's down on them, or let them go
export const CARDS_EVENT = "little-guy-cards";
const PENDING = "summon-visitor";

export const summonVisitor = (kind: Visitor) => {
  try {
    sessionStorage.setItem(PENDING, kind);
  } catch {}
  window.dispatchEvent(new Event(VISITOR_EVENT));
};

export const takeVisitorRequest = (): Visitor | null => {
  try {
    const kind = sessionStorage.getItem(PENDING);
    sessionStorage.removeItem(PENDING);
    return KINDS.find((k) => k === kind) ?? null;
  } catch {
    return null;
  }
};
