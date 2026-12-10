// Everything I need from the page around me, in one place. If you change the
// homepage's layout, this is the list to check. Each piece is marked on the
// page by spreading one of the helpers below onto an element, so searching
// for "little-guy/page" finds every place in the layout I depend on.
//
// - The line I sit on: the bottom border of the links row's parent
//   (NameLedge). My box sits at its right end; the row is passed to me as
//   `row`.
// - The links I play with: `trick("spin")` and `trick("knock")` on two of the
//   links in that row (the X and LinkedIn today). Without them, those tricks
//   turn into a stretch instead.
// - Places I can land on and walk along when I'm dropped or exploring:
//   `perch("tile")` (a logo tile; its logo is its `role="img"` child, and I
//   flick it), `perch("panel")` (the globe) and `perch("footer")` (the floor
//   of the page: I'm drawn above everything down to it).
// - The project cards I climb down onto: `cards` on the carousel. Each card
//   is the parent of a hairline drawing (`[data-hairline]`, added by the
//   hairline package), which I poke. The carousel listens for CARDS_EVENT
//   (in @/lib/visitors) to hold still while I'm on it.
// - The header: I don't set off exploring while the line is under it.
//
// Anything missing just means fewer places to go: nothing breaks.

export type PerchKind = "tile" | "panel" | "footer";
export const perch = (kind: PerchKind) => ({ "data-perch": kind });
export const PERCH = "[data-perch]";
export const perchOf = (kind: PerchKind) => `[data-perch="${kind}"]`;
// A tile's logo, which I flick when I'm kneeling on the tile
export const TILE_LOGO = '[role="img"]';

export type LinkTrick = "spin" | "knock";
export const trick = (t: LinkTrick) => ({ "data-trick": t });
export const trickLink = (row: HTMLElement | null | undefined, t: LinkTrick) =>
  row?.querySelector<HTMLElement>(`[data-trick="${t}"]`) ?? null;

export const cards = { "data-cards": true } as const;
export const CARDS = "[data-cards]";
// The drawing on each card, and the card it's on
export const CARD_DRAWING = "[data-hairline]";
export const cardOf = (drawing: HTMLElement) => drawing.parentElement!;

// The line: the links row's parent, whose bottom border it is
export const lineOf = (row: HTMLElement | null | undefined) =>
  row?.parentElement ?? null;

// The sticky header's height, in px
export const HEADER_PX = 64;
