// Asking for a visitor (a paper plane or a shooting star) to come by the
// little guy on the homepage. The request also sits in sessionStorage, so it
// still happens if we're on another page and have to go home first.
export type Visitor = "plane" | "star";

export const VISITOR_EVENT = "summon-visitor";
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
    return kind === "plane" || kind === "star" ? kind : null;
  } catch {
    return null;
  }
};
