# The little guy

The hand-drawn me who climbs up onto the line under my name on the homepage,
sits there, has visitors, gets bored, can be picked up and dropped, and goes
exploring.

## What's where

| File            | What it is                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `SittingMe.tsx` | The component: the SVG, and the effect that runs him every frame (the climb, the haul, visits, naps, pokes, being dragged and dropped, perching, exploring). |
| `page.ts`       | **Everything he needs from the page around him.** Read this first if you change the homepage layout.                                                         |
| `figure.ts`     | His proportions, drawing style and shapes, and where the line is.                                                                                            |
| `rig.ts`        | Posing him: the `Pose` type, blending poses, reaching a hand or foot somewhere, walking, where he looks.                                                     |
| `front.ts`      | Front-on: the climb up over the line.                                                                                                                        |
| `sitting.ts`    | The sit-down, ways of sitting about, napping.                                                                                                                |
| `pokes.ts`      | Tap him once, twice, three times (and he falls off).                                                                                                         |
| `held.ts`       | Held under your cursor, falling, landing.                                                                                                                    |
| `haul.ts`       | Hauling the links out, the first visit of the day.                                                                                                           |
| `timing.ts`     | How often things happen.                                                                                                                                     |
| `tricks/`       | One file per kind of visit or trick. `scene.ts` has what they're made of.                                                                                    |
| `drawings/`     | `Body.tsx` draws him; `props.tsx` draws everything else (plane, car, critters...).                                                                           |

Only `SittingMe.tsx` holds state or runs anything. The rest is plain data,
pure functions and drawings, plus the small page lookups in `page.ts`.

## Adding a trick

1. Add `tricks/<name>.ts` with a `plan<Name>` that returns `Act[]`. Copy the
   shape of `tricks/car.ts`: `seat()` while he's sitting, `afoot()` while he's
   up, and `getUp` / `wander` / `backToSit` for the in-between.
2. If it has a prop, draw it in `drawings/props.tsx`, add a field for it to
   `Scene` in `tricks/scene.ts`, add its element to the SVG in `SittingMe.tsx`
   and show it each frame next to the others (search for `showCar`). Hide it
   in `pickUp` too, so grabbing him mid-trick puts it away.
3. Give it a share of the odds in `startVisit` in `SittingMe.tsx`, and a name
   in `KINDS` in `src/lib/visitors.ts`.
4. Add a command palette entry in `src/components/CommandPalette/CommandPalette.tsx`.
5. Add it to `TRICKS` in `scripts/little-guy/check.mjs`.

## Changing the layout

Read the top of `page.ts`. Every element he uses is marked with one of its
helpers (`perch(...)`, `cards`, `trick(...)`), so searching for
`little-guy/page` lists every place in the layout he depends on. Keep those
marks on whatever replaces those elements. If one goes missing, he just has
fewer places to go; nothing breaks.

## Checking him

With the dev server running:

```bash
npm run check:little-guy
```

This plays the climb, the first-visit haul, a respawn and every trick in a
headless Chrome, about two minutes in all, and prints one line per check. Set
`BASE_URL` if the server isn't on port 3000, `CHROME_PATH` if Chrome isn't in
`/Applications`, or pass part of a check's name to run only those
(`npm run check:little-guy -- car`).
