// Browser checks for the little guy on the homepage. Run against a dev server:
//
//   npm run dev                  (in another terminal)
//   npm run check:little-guy     (or: node scripts/little-guy/check.mjs)
//
// Uses your installed Chrome. Set CHROME_PATH if it lives somewhere else, and
// BASE_URL if the site isn't on http://localhost:3000. Each check runs in its
// own browser tab, four at a time, so the whole run takes about two minutes.
// It prints one line per check and exits non-zero if any failed.

import { chromium } from "playwright-core";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const CHROME_PATH =
  process.env.CHROME_PATH ??
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Helpers that run in the page ------------------------------------------

const today = () => new Date().toLocaleDateString("en-CA");

// Open the homepage. `seen` skips the once-a-day haul of the links.
const open = async (browser, { seen = true, width = 1280 } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
  if (seen)
    await ctx.addInitScript(
      (d) => localStorage.setItem("little-guy-intro", d),
      today(),
    );
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
  await page.goto(BASE_URL + "/");
  await page.waitForSelector("[data-place]");
  return { ctx, page, errors };
};

const state = (page) =>
  page.evaluate(() => {
    const shown = (sel) => {
      const el = document.querySelector(sel);
      return (
        !!el &&
        el.getAttribute("display") !== "none" &&
        el.getBoundingClientRect().width > 0
      );
    };
    const link = (t) =>
      document.querySelector(`[data-trick="${t}"]`)?.parentElement?.style
        .transform ?? "";
    return {
      grabbable:
        document.querySelector("[data-hit]")?.getAttribute("display") ===
        "inline",
      held: document.documentElement.style.cursor === "grabbing",
      clipped: !!document
        .querySelector("[data-root]")
        ?.getAttribute("clip-path"),
      frontOn:
        document
          .querySelector('[data-body="front"]')
          ?.getAttribute("display") !== "none",
      props: {
        plane:
          shown('[data-thing="plane-front"]') ||
          shown('[data-thing="plane-back"]'),
        star: shown('[data-thing="star"]'),
        flyby: shown('[data-thing="flyby"]'),
        car: shown("[data-car]"),
        butterfly: shown('[data-critter="butterfly"]'),
        bird: shown('[data-critter="bird"]'),
        dragonfly: shown('[data-critter="dragonfly"]'),
        spin: link("spin").includes("rotate"),
        knock: link("knock").includes("translate"),
      },
    };
  });

const me = (page) =>
  page.evaluate(() => {
    const r = document.querySelector("[data-place]").getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  });

const until = async (page, test, ms) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await state(page);
    if (test(s)) return s;
    await sleep(60);
  }
  return null;
};

const tryGrab = async (page) => {
  const [x, y] = await me(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let k = 1; k <= 8; k++) {
    await page.mouse.move(x - 4 * k, y - 5 * k);
    await sleep(16);
  }
  const { held } = await state(page);
  await page.mouse.up();
  return held;
};

const summon = (page, kind) =>
  page.evaluate((k) => {
    sessionStorage.setItem("summon-visitor", k);
    window.dispatchEvent(new Event("summon-visitor"));
  }, kind);

// Settled on the line after a load: give the climb and sit-down time
const SETTLE_MS = 10000;

// ---- The checks --------------------------------------------------------------

const checks = {
  // Climbs up, his shoes aren't clipped once he's up, and he can be grabbed
  // as soon as he's stood (before the look along the line) without the
  // climb replaying afterwards
  async climb(browser) {
    const { ctx, page, errors } = await open(browser);
    const s = await until(page, (s) => s.grabbable, 8000);
    if (!s) throw new Error("never grabbable after the climb");
    if (s.clipped) throw new Error("still clipped when grabbable");
    if (!s.frontOn) throw new Error("grabbable only after the climb ended");
    if (!(await tryGrab(page))) throw new Error("grab didn't pick him up");
    for (let i = 0; i < 30; i++) {
      if ((await state(page)).clipped) throw new Error("climb replayed");
      await sleep(100);
    }
    await ctx.close();
    return errors;
  },

  // First visit of the day: the haul ends with the links in place
  async haul(browser) {
    const { ctx, page, errors } = await open(browser, { seen: false });
    await sleep(26000);
    const row = await page.evaluate(() => {
      // The links row: the one holding the links he plays with
      const r = document
        .querySelector('[data-trick="knock"]')
        .closest(".flex.gap-4");
      return {
        hidden: r.className.includes("invisible"),
        transform: r.style.transform,
      };
    });
    if (row.hidden) throw new Error("links never shown");
    if (row.transform) throw new Error(`links left at ${row.transform}`);
    await ctx.close();
    return errors;
  },

  // Three taps knock him off; he climbs back and can be grabbed again
  async respawn(browser) {
    const { ctx, page, errors } = await open(browser);
    await sleep(SETTLE_MS);
    const [x, y] = await me(page);
    for (let i = 0; i < 3; i++) {
      await page.mouse.click(x, y);
      await sleep(350);
    }
    await sleep(1500);
    const s = await until(page, (s) => s.grabbable, 9000);
    if (!s) throw new Error("never grabbable after the respawn");
    if (!(await tryGrab(page))) throw new Error("grab didn't pick him up");
    await ctx.close();
    return errors;
  },
};

// Every trick from the command palette: its prop shows up, and later he's
// home with everything put away
const TRICKS = {
  plane: "plane",
  flyby: "flyby",
  star: "star",
  butterfly: "butterfly",
  bird: "bird",
  dragonfly: "dragonfly",
  spin: "spin",
  knock: "knock",
  car: "car",
  stretch: null, // nothing to see but him
};
for (const [kind, prop] of Object.entries(TRICKS))
  checks[`trick: ${kind}`] = async (browser) => {
    const { ctx, page, errors } = await open(browser);
    await sleep(SETTLE_MS);
    await summon(page, kind);
    if (prop && !(await until(page, (s) => s.props[prop], 8000)))
      throw new Error(`${prop} never showed`);
    const away = (s) => !Object.values(s.props).some(Boolean);
    await sleep(prop ? 2000 : 6000);
    if (!(await until(page, away, 30000)))
      throw new Error("props still out after 30s");
    await ctx.close();
    return errors;
  };

// Phone width: the car trick still plays through
checks["phone: car"] = async (browser) => {
  const { ctx, page, errors } = await open(browser, { width: 390 });
  await sleep(SETTLE_MS);
  await summon(page, "car");
  if (!(await until(page, (s) => s.props.car, 8000)))
    throw new Error("car never showed");
  if (!(await until(page, (s) => !s.props.car, 30000)))
    throw new Error("car still out after 30s");
  await ctx.close();
  return errors;
};

// ---- Run them all ------------------------------------------------------------

const only = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});
const names = Object.keys(checks).filter(
  (n) => !only.length || only.some((o) => n.includes(o)),
);
// A few at a time: with too many tabs animating at once, the timing checks
// get flaky
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 4);
const run = async (name) => {
  try {
    const errors = await checks[name](browser);
    if (errors.length) return [name, `page errors: ${errors.join(" | ")}`];
    return [name, null];
  } catch (e) {
    return [name, e.message];
  }
};
const results = [];
const queue = [...names];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) results.push(await run(queue.shift()));
  }),
);
results.sort((a, b) => names.indexOf(a[0]) - names.indexOf(b[0]));
await browser.close();
let failed = 0;
for (const [name, err] of results) {
  console.log(`${err ? "✗" : "✓"} ${name}${err ? ` — ${err}` : ""}`);
  if (err) failed++;
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
