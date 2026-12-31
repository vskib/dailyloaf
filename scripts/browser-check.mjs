// Drives the production build (npm run build first) in Microsoft Edge, or Playwright's Chromium, at phone width.
// It is served from a subpath, like GitHub Pages. Run with: npm run check:browser
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { availableParallelism } from "node:os";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";
import sharp from "sharp";

const OUT = ".browser-check";
const TYPES = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

/** How far to move the real clock so the checks start at noon in Manila. Otherwise midnight can pass during a scenario. */
const TO_NOON =
  Date.parse(
    `${new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10)}T12:00:00+08:00`,
  ) - Date.now();
/** The day it is in the app for scenarios without a date of their own. */
const appDay = (ago = 0) =>
  new Date(Date.now() + TO_NOON + 8 * 3600_000 - ago * 86_400_000)
    .toISOString()
    .slice(0, 10);
/** Only the time of day changes. Unlike with the pretend clock, animations and timers stay real. */
const moveClock = (by) => {
  const Real = Date;
  globalThis.Date = class extends Real {
    constructor(...args) {
      if (args.length) super(...args);
      else super(Real.now() + by);
    }
    static now() {
      return Real.now() + by;
    }
  };
};

/** What a new version says about itself, with lines as long as they may be. */
const NEXT = [
  {
    id: "next-2",
    lines: [
      "Split a bill with friends, and see who paid it all",
      "Set a limit for each category, for a week or month",
    ],
  },
  {
    id: "next-1",
    lines: [
      "Look through old expenses by name, wallet or month",
      "This one does not fit",
    ],
  },
];

const NEWEST = { id: "next-3", lines: ["Newer still"] };

async function serve() {
  // newerStill: another version after the new one. looks: how often the app was asked for its latest version. silent: whether asking what is new gets no answer.
  const site = {
    newVersion: false,
    newerStill: false,
    looks: 0,
    silent: false,
  };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, "http://x").pathname;
    if (!path.startsWith("/repo-name/")) return res.writeHead(404).end();
    try {
      const file = normalize(path.slice("/repo-name/".length) || "index.html");
      let body = await readFile(join("dist", file));
      if (file === "sw.js") site.looks++;
      if (site.newVersion && file === "sw.js")
        body = Buffer.concat([body, Buffer.from("\n// new version")]);
      if (site.newerStill && file === "sw.js")
        body = Buffer.concat([body, Buffer.from("\n// newer still")]);
      if (site.newVersion && file === "news.json") {
        if (site.silent) return;
        const newest = site.newerStill ? [NEWEST] : [];
        body = Buffer.from(
          JSON.stringify([...newest, ...NEXT, ...JSON.parse(body)]),
        );
      }
      res
        .writeHead(200, {
          "content-type": TYPES[extname(file)] ?? "application/octet-stream",
          "cache-control": "no-store",
        })
        .end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return {
    site,
    url: `http://localhost:${server.address().port}/repo-name/`,
    stop: () =>
      new Promise((r) => {
        server.close(r);
        server.closeAllConnections();
      }),
  };
}

await mkdir(OUT, { recursive: true });
// Without Edge, the Chromium that Playwright installed is used. BROWSER_PATH is the program file of any other Chromium browser.
const { BROWSER_PATH } = process.env;
const browser = await (BROWSER_PATH
  ? chromium.launch({ executablePath: BROWSER_PATH })
  : chromium.launch({ channel: "msedge" }).catch((error) => {
      if (!/is not found/.test(error.message)) throw error;
      console.log("Edge is not installed, so this uses Playwright's Chromium");
      return chromium.launch();
    }));
const problems = [];
const pages = {}; // the last page each scenario opened, to show what a failed one looked like

async function open(
  server,
  name,
  {
    date,
    width = 390,
    height = 844,
    init,
    firstOpen = false,
    watchOpening = false,
    nickname = "Kai",
    stretches = false,
    ...options
  } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    timezoneId: "Asia/Manila",
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    ...options,
  });
  if (!firstOpen)
    await context.addInitScript(() => {
      localStorage.setItem("yuki-news-seen", "1");
    }); // it would cover the app
  if (!date) await context.addInitScript(moveClock, TO_NOON);
  // Most of the dated checks start in the morning, when the cat would stretch first.
  if (date && !stretches)
    await context.addInitScript(
      (day) => localStorage.setItem("yuki-stretched", day),
      date.slice(0, 10),
    );
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  pages[name] = page;
  page.setDefaultTimeout(8000);
  page.on(
    "console",
    (m) => m.type() === "error" && problems.push(`${name}: ${m.text()}`),
  );
  page.on("pageerror", (e) => problems.push(`${name}: ${e.message}`));
  page.on(
    "request",
    (r) =>
      !r.url().startsWith(server.url) &&
      !/^(blob|data):/.test(r.url()) &&
      problems.push(`${name}: outside request ${r.url()}`),
  );
  if (date) {
    await page.clock.install({ time: new Date(`${date}+08:00`) });
    // The pretend clock runs on when the page is reloaded, but the browser's animations start from zero again. Without this,
    // the app would start its own that many seconds late.
    await page.addInitScript(() => {
      const started = performance.now();
      const now = performance.now.bind(performance);
      const frame = window.requestAnimationFrame.bind(window);
      performance.now = () => now() - started;
      window.requestAnimationFrame = (draw) =>
        frame((time) => draw(time - started));
    });
  }
  await page.goto(server.url);
  if (watchOpening) return { page, context };
  await openingOver(page);
  if (firstOpen) return { page, context };
  await giveNickname(page, nickname);
  await page.getByRole("navigation").waitFor();
  return { page, context };
}

/** The opening animation covers the app until it is gone. */
const openingOver = (page) =>
  page.locator("#opening").waitFor({ state: "detached" });
async function reopen(page) {
  await page.reload();
  await openingOver(page);
}

/** The first questions, for someone without money yet. With `money`, those are answered too, and it lasts 7 days. */
async function giveNickname(page, nickname, money) {
  const later = page.getByRole("button", { name: "I don't have any yet" });
  const name = page.getByLabel("What should I call you?");
  await later.or(name).waitFor();
  if (money) {
    await page.getByLabel("Amount in pesos").fill(money);
    await page.getByRole("button", { name: "Next" }).click();
    await page
      .getByRole("heading", { name: "How long should it last?" })
      .waitFor();
    await page.getByRole("button", { name: "Next" }).click();
  } else if (await later.count()) await later.click();
  await page.getByLabel("What should I call you?").fill(nickname);
  await page.getByRole("button", { name: "That's me" }).click();
}
/** Opens Settings, and one of its pages when a row is named. */
const settings = async (page, row) => {
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("dialog", { name: "Settings" }).waitFor();
  if (row) await openRow(page, row);
};
const openRow = async (page, row) => {
  await page.getByRole("button", { name: new RegExp(`^${row}`) }).click();
  await page.getByRole("dialog", { name: row }).waitFor();
};
/** From the list or from any of its pages. */
const closeSettings = async (page) => {
  // One that is still fading out has a Close button too. By role it can seem gone already, so this counts the elements.
  await page.waitForFunction(
    () =>
      document.querySelectorAll("[role=dialog], [role=alertdialog]").length ===
      1,
  );
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
};
/** The tabs fold into the add button while reading down a page. The page reacts to a scroll a moment later, so this looks until
 *  they have stayed for a while. */
const showTabs = async (page) => {
  const small = page.getByRole("button", { name: "Show the tabs" });
  for (let calm = 0; calm < 3; calm++) {
    await page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => setTimeout(done, 20)),
          ),
        ),
    );
    if (await small.count()) {
      await small.click();
      calm = -1;
    }
  }
};
/** Long enough for a button that must be held down. */
const HOLD = { delay: 1800 };
/** Agrees to replace the records. The message is gone after a few seconds, and a busy computer can look too late. So the page itself
 *  watches for a new one from before the tap. */
const replaceRecords = (page) =>
  Promise.all([
    page.evaluate(
      () =>
        new Promise((done, fail) => {
          const watch = new MutationObserver((changes) => {
            const said = changes
              .flatMap((c) => [...c.addedNodes])
              .some((n) => n.textContent.includes("Backup imported"));
            if (said) stop(done);
          });
          const late = setTimeout(
            () => stop(() => fail(new Error("Never said “Backup imported”"))),
            8000,
          );
          const stop = (then) => {
            watch.disconnect();
            clearTimeout(late);
            then();
          };
          watch.observe(document.body, { subtree: true, childList: true });
        }),
    ),
    page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Hold to replace" })
      .click(HOLD),
  ]);
/** Taps Undo in the message, which goes away at once. */
const undo = async (page) => {
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByText("Put back", { exact: true }).waitFor();
};
/** Makes the backup a file that anyone can read. */
const noPassword = async (page) => {
  const ask = page.getByRole("dialog", { name: "Protect this backup?" });
  await ask.getByRole("button", { name: "No password" }).click();
  await ask.waitFor({ state: "detached" });
};
/** Says that the exported file is there, which only the user can know. */
const fileSaved = async (page) => {
  const question = page.getByRole("alertdialog", {
    name: "Did the file save?",
  });
  await question.getByRole("button", { name: "Yes" }).click();
  await page.getByText("Backup saved", { exact: true }).waitFor();
  await question.waitFor({ state: "detached" });
  assert.equal(await page.getByText("Then you have no new backup").count(), 0);
};
const tab = async (page, name) => {
  await showTabs(page);
  await page.getByRole("navigation").getByRole("button", { name }).click();
};
const shot = async (page, name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/${name}.png` });
};
/** Whether a text is on one line and not cut off. After a change of width the text is resized on the next drawing, so this
 *  waits a moment for it. */
const onOneLine = async (locator) => {
  const fits = () =>
    locator.evaluate((e) => {
      const text = document.createRange();
      text.selectNodeContents(e);
      const tops = [...text.getClientRects()].map((r) => Math.round(r.top));
      return new Set(tops).size === 1 && e.scrollWidth <= e.clientWidth;
    });
  for (let tries = 0; tries < 20; tries++) {
    if (await fits()) return true;
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
};
/** Fur, eyes, paws and muzzle of the cat from the logo, which is colored by the page's styles. */
const coatOf = (page, place) =>
  page.locator(place).evaluate((e) => {
    const style = (part) => getComputedStyle(e.querySelector(part));
    const hex = (color) =>
      "#" +
      color
        .match(/\d+/g)
        .map((n) => Number(n).toString(16).padStart(2, "0"))
        .join("");
    return [
      hex(style(".ear-l .fur").fill),
      hex(style(".eye").fill),
      hex(style(".paw-r .fur").fill),
      style(".muzzle").display,
    ];
  });
/** The cat walks in when the app opens. This waits until it sits. */
const seated = (page) =>
  page.locator('[aria-label="Budget status"] .yk:not(.pose)').waitFor();
const bubbleShown = async (page) => {
  const opacity = () =>
    page.evaluate(
      () =>
        getComputedStyle(
          document.querySelector('[aria-label="Budget status"] [role=status]')
            .parentElement,
        ).opacity,
    );
  await page
    .waitForFunction(
      () =>
        getComputedStyle(
          document.querySelector('[aria-label="Budget status"] [role=status]')
            .parentElement,
        ).opacity === "1",
    )
    .catch(async () =>
      assert.fail(`Yuki's bubble stopped at opacity ${await opacity()}`),
    );
};
/** Not innerWidth: a phone browser widens that to match whatever sticks out. */
const fitsAcross = (page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );
const main = (page, text) =>
  page
    .getByTestId("main-number")
    .filter({ hasText: new RegExp(`^${text.replace(/[.$]/g, "\\$&")}$`) })
    .waitFor();
const type = async (page, digits) => {
  for (const d of digits)
    await page
      .getByRole("group", { name: "Keypad" })
      .getByRole("button", {
        name: d === "." ? "Decimal point" : d,
        exact: true,
      })
      .click();
};
async function add(page, digits, category, { note, date } = {}) {
  await showTabs(page);
  await page.getByRole("button", { name: "Add expense" }).click();
  const sheet = page.getByRole("dialog");
  await type(page, digits);
  await sheet.getByRole("radio", { name: category }).click();
  if (note) await sheet.getByLabel("Note (optional)").fill(note);
  if (date) await sheet.getByLabel("Date").fill(date);
  await sheet.getByRole("button", { name: "Add expense" }).click();
  await sheet.waitFor({ state: "hidden" });
}
/** ₱1,000 that arrived on Jan 5 and must last 10 days: ₱100 a day. */
const plan = { until: "2026-01-14", setAside: [], savings: 0, waiting: [] };
const money = (id, date, amount, note = "") => ({
  id,
  date,
  amount,
  note,
  createdAt: 1,
});
const oneGive = [money("i", "2026-01-05", 100000, "1st give")];
const expense = (id, date, amount, category = "Food", note = "") => ({
  id,
  date,
  amount,
  category,
  note,
  createdAt: 1,
});
async function load(page, p, expenses, incomes = oneGive) {
  await settings(page, "Backup");
  await page.getByLabel("Backup file").setInputFiles({
    name: "b.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        app: "self-daily-budget-planner",
        version: 3,
        exportedAt: "",
        plan: p,
        incomes,
        expenses,
      }),
    ),
  });
  await replaceRecords(page);
  await closeSettings(page);
  await tab(page, "Today");
}
const picker = (page) => page.getByRole("group", { name: "How long" });
/** Today only has this button while there is no money yet. Says whether it had to go to the Money tab for it. */
async function tapAddMoney(page) {
  const button = page
    .getByRole("main")
    .getByRole("button", { name: "Add money" });
  const away = !(await button.count());
  if (away) await tab(page, "Money");
  await button.click();
  return away;
}
async function addMoney(page, digits, note) {
  const away = await tapAddMoney(page);
  await pickCard(page, "Cash");
  await finishMoney(page, digits, note);
  if (away) await tab(page, "Today");
}
/** Taps a card of the open wallet. Taps do not count right after it opens. */
async function pickCard(page, wallet) {
  await page.waitForTimeout(300);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: new RegExp(`^${wallet}\\b.*₱`) })
    .click();
}
async function finishMoney(page, digits, note) {
  const sheet = page.getByRole("dialog");
  await type(page, digits);
  if (note) await sheet.getByLabel("Note (optional)").fill(note);
  await sheet.getByRole("button", { name: "Add money" }).click();
  await sheet.waitFor({ state: "hidden" });
}

/** What the form for money says before anything is added. */
async function addMoneyPreview(page, digits, text) {
  const away = await tapAddMoney(page);
  await pickCard(page, "Cash");
  const sheet = page.getByRole("dialog");
  await type(page, digits);
  await sheet.getByText(text).waitFor();
  await sheet.getByRole("button", { name: "Back" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await sheet.waitFor({ state: "hidden" });
  if (away) await tab(page, "Today");
}

// A phone keyboard covers the page without shrinking it, and the browser may also slide the view up to the message box.
// This browser has no keyboard, so the view it leaves is faked.
const fakeView = () => {
  const view = Object.assign(new EventTarget(), {
    width: innerWidth,
    height: innerHeight,
    offsetTop: 0,
    offsetLeft: 0,
    scale: 1,
  });
  Object.defineProperty(window, "visualViewport", { value: view });
  window.keyboard = (height, slid = 0) => {
    Object.assign(view, { height: innerHeight - height, offsetTop: slid });
    view.dispatchEvent(new Event("resize"));
    view.dispatchEvent(new Event("scroll"));
  };
};

/** The app on the Money tab with ₱1,000.00 in Cash, and what the checks of the wallet need. */
async function atWallet(server, name) {
  const { page, context } = await open(server, name, {
    date: "2026-01-05T09:00:00",
  });
  // Its money is counted as cash.
  await load(page, plan, []);
  await tab(page, "Money");
  const sheet = page.getByRole("dialog");
  const titled = (name) => page.getByRole("dialog", { name });
  const closed = page.getByRole("button", { name: "Open your wallet" });
  const total = (text) =>
    page
      .getByTestId("wallet-total")
      .filter({ hasText: new RegExp(`^${text.replace(/[.$]/g, "\\$&")}$`) })
      .waitFor();
  const typed = () => sheet.getByLabel("Amount in pesos").inputValue();
  const gone = () => sheet.waitFor({ state: "detached" });
  return { page, context, sheet, titled, closed, total, typed, gone };
}

/** The wallet and its forms on a screen of this size: nothing is cut off, covered or too small to tap. */
async function walletOn(name, width, height, scheme) {
  const server = await serve();
  const { page, context } = await open(server, name, {
    date: "2026-01-05T09:00:00",
  });
  // The backup these checks load counts everything as cash, so the other wallets are filled by hand.
  // Spending more than there was takes Cash below zero.
  await load(
    page,
    {
      ...plan,
      // The most there can be, so that some of whatever is added is always held.
      utang: ["Ana", "Bea"].map((name) => ({
        id: name,
        kind: "borrowed",
        name,
        amount: 999_999_999,
        date: "2026-01-05",
        wallet: null,
        createdAt: 1,
        payments: [],
      })),
    },
    [expense("e", "2026-01-05", 987_654_321)],
    [money("i", "2026-01-05", 124_550)],
  );
  await tab(page, "Money");
  const sheet = page.getByRole("dialog");
  const openIt = () =>
    page.getByRole("button", { name: "Open your wallet" }).click();
  const fill = async (wallet, digits) => {
    await openIt();
    await pickCard(page, wallet);
    await sheet.getByRole("button", { name: "Fix balance" }).click();
    await sheet.getByText(`How much is in ${wallet}?`).waitFor();
    await type(page, digits);
    await sheet.getByRole("button", { name: "Update balance" }).click();
    await sheet.waitFor({ state: "hidden" });
  };
  await fill("GCash", "850");
  await fill("Maya", "9999999.99");
  await page.getByText("Cash is below zero", { exact: true }).waitFor();
  await page.getByText(/Tap your wallet, then Cash, then/).waitFor();
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, `65-wallet-closed-${width}-${scheme}`);

  /** Texts of the shown cards that leave their card or are cut off, and cards that are too low or off the screen. */
  const wrong = () =>
    page.locator("[data-card]:not([inert])").evaluateAll((list) =>
      list.flatMap((card) => {
        const box = card.getBoundingClientRect();
        const face = card.querySelector("button").getBoundingClientRect();
        const texts = [...card.querySelectorAll("*")].filter(
          (e) => e.childElementCount === 0 && e.textContent.trim(),
        );
        const boxes = texts.map((e) => {
          const text = document.createRange();
          text.selectNodeContents(e);
          return [e.textContent, text.getBoundingClientRect()];
        });
        return [
          ...boxes
            .filter(
              ([, t]) =>
                t.left < box.left + 4 ||
                t.right > box.right - 6 ||
                t.top < box.top + 3 ||
                t.bottom > face.bottom + 1,
            )
            .filter(([name]) => name !== "Fix balance")
            .map(([name]) => `${name} leaves its card`),
          ...boxes.flatMap(([a, x], i) =>
            boxes
              .slice(i + 1)
              .filter(
                ([, y]) =>
                  x.left < y.right - 1 &&
                  y.left < x.right - 1 &&
                  x.top < y.bottom - 3 &&
                  y.top < x.bottom - 3,
              )
              .map(([b]) => `${a} is over ${b}`),
          ),
          ...(face.height < 40 ? [`${card.dataset.card} is too low`] : []),
          ...(box.top < 50 ||
          face.bottom > innerHeight ||
          box.right > innerWidth
            ? [`${card.dataset.card} is off the screen`]
            : []),
        ];
      }),
    );
  /** Buttons of the open form that cannot be tapped in the middle. */
  const covered = () =>
    sheet.evaluate((e) =>
      [
        ...e.querySelectorAll(
          "[data-wallet-pad] button, .wallet-fix, .wallet-top button",
        ),
      ]
        .filter((b) => {
          const { left, top, width, height } = b.getBoundingClientRect();
          const y = top + height / 2;
          const hit = document.elementFromPoint(left + width / 2, y);
          return !b.contains(hit) || top + height > innerHeight;
        })
        .map((b) => b.textContent || b.ariaLabel),
    );
  const at = `${width}x${height} ${scheme}`;
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme: scheme });
  await page.waitForTimeout(200);
  assert.ok(await fitsAcross(page), `Money scrolls sideways at ${at}`);
  await openIt();
  await page.waitForTimeout(1200);
  assert.deepEqual(await wrong(), [], `the cards at ${at}`);
  const strips = await page
    .locator("[data-card]")
    .evaluateAll((list) =>
      list.map((e) => Math.round(e.getBoundingClientRect().top)),
    );
  assert.ok(
    strips.every((top, i) => i === 0 || top - strips[i - 1] >= 44),
    `the cards are too close at ${at}: ${strips}`,
  );
  const picture = `66-wallet-${width}-${scheme}`;
  await shot(page, `${picture}-cards`);
  await pickCard(page, "Cash");
  await sheet.getByRole("button", { name: "Add money" }).click();
  await sheet.getByText("Enter an amount.").waitFor();
  await page.waitForTimeout(700);
  assert.deepEqual(await wrong(), [], `the chosen card at ${at}`);
  assert.ok(
    await onOneLine(
      page.locator("[data-card=Cash] .wallet-holds > :last-child"),
    ),
    `the balance of the chosen card takes two lines at ${at}`,
  );
  assert.deepEqual(await covered(), [], `with an error at ${at}`);
  await shot(page, `${picture}-error`);
  await type(page, "9999999");
  await sheet.getByText(/of this is held to pay back/).waitFor();
  assert.deepEqual(await covered(), [], `with utang at ${at}`);
  await shot(page, `${picture}-utang`);
  await sheet.getByRole("button", { name: "Fix balance" }).click();
  await type(page, "1");
  assert.deepEqual(await covered(), [], `fixing a balance at ${at}`);
  await sheet.getByRole("button", { name: "Back" }).click();
  await sheet.getByRole("button", { name: "Back" }).click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await sheet.waitFor({ state: "detached" });
  await context.close();
  await server.stop();
}

/** A third of the outfits: each stays on screen and clear of the speech bubble while the cat moves. On the real clock, which the
 *  movement needs. */
async function outfitsMove(third) {
  const server = await serve();
  const EVERYDAY = [
    "Orange cap",
    "Raincoat",
    "Chef",
    "Barong",
    "Basketball",
    "Cozy",
    "Street",
    "DJ",
    "Graduate",
  ];
  const RARE = [
    "Pirate",
    "Wizard",
    "Winged hero",
    "Dragon",
    "Astronaut",
    "Royal",
  ];
  const { page, context } = await open(server, `outfits${third + 1}`);
  await load(
    page,
    { ...plan, until: appDay() },
    Array.from({ length: 100 }, (_, i) => expense(`s${i}`, appDay(i), 1000)),
    [money("i", appDay(120), 1_000_000)],
  );
  if (third === 0) {
    const card = page.getByRole("region", { name: "Streak badges" });
    await settings(page, "Streak badges");
    await card.getByText("You earned every badge!").waitFor();
    await card.scrollIntoViewIfNeeded();
    await shot(page, "45-badges-all");
    await closeSettings(page);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  for (const name of [...RARE, ...EVERYDAY].filter((_, i) => i % 3 === third)) {
    const rare = RARE.includes(name);
    await settings(page, rare ? "Streak badges" : "Mascot");
    const button = page.getByRole("button", {
      name: rare ? new RegExp(`wear the ${name} outfit`) : name,
    });
    await button.click();
    assert.equal(await button.getAttribute("aria-pressed"), "true");
    await closeSettings(page);
    await bubbleShown(page);
    await page.waitForTimeout(500); // the cat springs into place
    await seated(page);
    const gaps = [];
    for (let i = 0; i < 12; i++) {
      gaps.push(
        await page.evaluate(() => {
          const cat = document.querySelector(
            '[aria-label="Budget status"] .yk',
          );
          const parts = [
            ".yk-forearm",
            ".yk-tail",
            ".yk-head",
            ".yk-hand",
            ".yk-body",
          ]
            .flatMap((s) => [...cat.querySelectorAll(s)])
            .map((e) => e.getBoundingClientRect());
          const bubble = document
            .querySelector('[aria-label="Budget status"] [role=status]')
            .parentElement.getBoundingClientRect();
          return Math.min(
            innerWidth - Math.max(...parts.map((p) => p.right)),
            Math.min(...parts.map((p) => p.left)) - bubble.right,
          );
        }),
      );
      await page.waitForTimeout(260); // past a whole flap of the wings
    }
    assert.ok(
      Math.min(...gaps) >= 0,
      `${name} runs into something: ${Math.min(...gaps).toFixed(1)}px`,
    );
    await page
      .locator('[aria-label="Budget status"]')
      .screenshot({ path: `${OUT}/46-outfit-${name}.png` });
  }
  await context.close();
  await server.stop();
}

/** A position of the cat on Today, and whether it has any there. */
const onToday = (pose) => `[aria-label="Budget status"] .${pose}`;
const posing = (page) => page.locator(onToday("pose")).count();

/** The guide that Safari on an iPhone shows. */
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const guideOn = (page) =>
  page.getByRole("heading", { name: "Put Loaf on your Home Screen" });
const startOn = (page) =>
  page.getByRole("heading", { name: "How much money do you have?" });
const skip = (page) => page.getByRole("button", { name: "Not now" });

/** Two columns on iPads and open foldables, one everywhere else, and the button that saves in sight on small phones. */
async function checkScreens(scenario, sizes) {
  const server = await serve();
  const { page, context } = await open(server, scenario, {
    date: "2026-01-07T10:00:00",
    reducedMotion: "reduce",
  });
  await load(
    page,
    {
      ...plan,
      setAside: [{ id: "f", name: "Boarding", amount: 250_000 }],
    },
    [
      expense("a", "2026-01-07", 4500, "Food", "Lunch"),
      expense("b", "2026-01-06", 12000, "School", "Books"),
    ],
    [money("i", "2026-01-05", 1_234_567)],
  );
  const wrong = [];
  for (const [name, width, height, columns] of sizes) {
    await page.setViewportSize({ width, height });
    const check = (ok, what) => ok || wrong.push(`${name}: ${what}`);
    /** Whether the second one is beside the first instead of below it. */
    const beside = async (a, b) => {
      const second = await b.elementHandle();
      // Both at once, because the page may still be sliding into place.
      return a.evaluate(
        (one, two) =>
          two.getBoundingClientRect().left >= one.getBoundingClientRect().right,
        second,
      );
    };
    const card = (title) =>
      page.locator("main section:visible").filter({
        has: page.getByRole("heading", { name: title, exact: true }),
      });
    /** Whether something ends where the page does, give or take its margin. */
    const atRight = async (what, most) => {
      // It grows into its place.
      for (let tries = 0; tries < 20; tries++) {
        const { x, width: wide } = await what.boundingBox();
        const end = x + wide;
        if (end <= width && end >= (width + Math.min(width, most)) / 2 - 24)
          return true;
        await page.waitForTimeout(50);
      }
      return false;
    };
    const file = name.toLowerCase().replaceAll(" ", "-");

    await tab(page, "Today");
    check(await fitsAcross(page), "Today scrolls sideways");
    const loaf = card(/slices left$/);
    check(
      (await beside(loaf, card("Today's expenses"))) === (columns === 2),
      `Today should have ${columns} column(s)`,
    );
    await shot(page, `94-${file}-today`);

    await tab(page, "Insights");
    check(await fitsAcross(page), "Insights scrolls sideways");
    check(
      (await beside(card("All your money"), card("Spending"))) ===
        (columns === 2),
      `Insights should have ${columns} column(s)`,
    );
    const most = columns === 2 ? 1016 : 448;
    check(
      await atRight(
        page.getByRole("button", { name: "Tell Yuki what you spent" }),
        most,
      ),
      "the chat button is not in the corner of the page",
    );
    const broken = await card("All your money").evaluate((e) =>
      [...e.querySelectorAll("dd, button")]
        .flatMap((b) => [...b.querySelectorAll(".font-display")])
        .filter(
          (a) =>
            a.getBoundingClientRect().height >
            parseFloat(getComputedStyle(a).fontSize) * 2,
        )
        .map((a) => a.textContent),
    );
    check(broken.length === 0, `amounts on two lines: ${broken}`);
    await shot(page, `94-${file}-insights`);

    await tab(page, "Money");
    check(await fitsAcross(page), "Money scrolls sideways");
    check(
      (await beside(card("Your wallet"), card("Bills to set aside"))) ===
        (columns === 2),
      `Money should have ${columns} column(s)`,
    );
    await shot(page, `94-${file}-money`);
    // The wallet comes out of the page from where it lies.
    const pocket = (where) =>
      page.evaluate(
        (where) =>
          document
            .querySelector(`${where} .wallet-pocket`)
            .getBoundingClientRect()
            .toJSON(),
        where,
      );
    // Clear of the bar, so that tapping it does not scroll.
    await page
      .locator(".wallet-closed")
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    const lay = await pocket(".wallet-closed");
    await page.locator(".wallet-closed").click();
    await page.getByText("Where does it go?").waitFor();
    // Put back to how it starts, which is too short to see.
    const stage = (name) =>
      page.evaluate(async (name) => {
        document.querySelector(".wallet-open").dataset.stage = name;
        for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      }, name);
    await stage("start");
    const out = await pocket(".wallet-open");
    await stage("cards");
    const moved = Math.round(Math.hypot(out.x - lay.x, out.y - lay.y));
    check(moved < 2, `the wallet jumps ${moved}px when it opens`);
    await shot(page, `94-${file}-wallet`);
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await tab(page, "History");
    check(await fitsAcross(page), "History scrolls sideways");

    await settings(page);
    check(
      await atRight(
        page.getByRole("dialog").getByRole("button", { name: "Close" }),
        columns === 2 ? 672 : 448,
      ),
      "Settings is not as wide as it can be",
    );
    await shot(page, `94-${file}-settings`);
    await closeSettings(page);

    const bar = await page
      .getByRole("navigation")
      .evaluate((e) => e.getBoundingClientRect().height);
    check(bar <= height / 6, `the bar takes ${bar}px of ${height}px`);

    await page.getByRole("button", { name: "Add expense" }).click();
    const form = page.getByRole("dialog", { name: "Add expense" });
    await form.waitFor();
    await form.evaluate((e) =>
      Promise.all(e.getAnimations().map((a) => a.finished)),
    );
    const box = await form.boundingBox();
    const save = await form
      .getByRole("button", { name: "Add expense" })
      .boundingBox();
    if (height > 520)
      check(
        save.y >= 0 && save.y + save.height <= height,
        "the button that saves is out of sight",
      );
    check(
      columns === 1
        ? Math.abs(box.y + box.height - height) < 2
        : Math.abs(box.y + box.height / 2 - height / 2) < 2,
      "the form is not in its place",
    );
    await shot(page, `94-${file}-add`);
    await form.getByRole("button", { name: "Close" }).click();
    await form.waitFor({ state: "detached" });
  }
  assert.deepEqual(wrong, []);
  await context.close();
  await server.stop();
}

const scenarios = {
  /** Someone new: three questions, and nothing is saved before the last one. */
  async firstOpen() {
    const server = await serve();
    const { page, context } = await open(server, "firstOpen", {
      date: "2026-01-05T09:00:00",
      firstOpen: true,
    });
    const next = page.getByRole("button", { name: "Next" });
    const back = page.getByRole("button", { name: "Back" });
    const ask = page.getByLabel("What should I call you?");
    await startOn(page).waitFor();
    assert.equal(
      await page.getByRole("navigation").count(),
      0,
      "nothing else is there until the questions are answered",
    );
    await shot(page, "24-start-money");
    const keypadTop = async () =>
      (await page.getByRole("group", { name: "Keypad" }).boundingBox()).y;
    const before = await keypadTop();
    await next.click();
    await page.getByText("Enter an amount.").waitFor();
    assert.equal(await keypadTop(), before, "an error leaves the keypad there");
    await shot(page, "24-start-money-error");
    await type(page, "700");
    for (const title of ["User agreement", "Privacy policy"]) {
      await page.getByRole("button", { name: title }).click();
      await page.getByRole("dialog", { name: title }).waitFor();
      await closeSettings(page);
    }
    assert.equal(
      await page.getByLabel("Amount in pesos").inputValue(),
      "700",
      "reading the agreement keeps the answer",
    );
    await next.click();
    const lasts = page.getByRole("heading", {
      name: "How long should it last?",
    });
    await lasts.waitFor();
    assert.ok(
      await lasts.evaluate((e) => e === document.activeElement),
      "a screen reader is taken to the next question",
    );
    await page.getByRole("status").getByText("₱100.00").waitFor();
    await shot(page, "24-start-days");
    await page.getByLabel("Or until").fill("2026-01-01");
    await next.click();
    await page.getByText("Choose today or a later day.").waitFor();
    await page.getByRole("button", { name: "14 days" }).click();
    await page.getByRole("status").getByText("₱50.00").waitFor();
    await page.getByText("and 7 more after Sun").waitFor();
    await next.click();
    await ask.waitFor();
    await shot(page, "25-start-name");
    await page.getByRole("button", { name: "That's me" }).click();
    await page.getByText("Enter a nickname.").waitFor();
    await ask.fill("x".repeat(21));
    await ask.press("Enter");
    await page.getByText("Keep it to 20 characters or fewer.").waitFor();

    // Going back keeps the answers, and leaving now has saved nothing.
    await back.click();
    await page.getByRole("status").getByText("₱50.00").waitFor();
    await back.click();
    assert.equal(await page.getByLabel("Amount in pesos").inputValue(), "700");
    await reopen(page);
    await startOn(page).waitFor();

    await type(page, "700");
    await next.click();
    await next.click();
    await ask.fill("  Kai ");
    await page.getByRole("button", { name: "That's me" }).dblclick();
    await page.getByText("Good morning, Kai!", { exact: true }).waitFor();
    await main(page, "₱100.00");
    await page.getByText("7 slices left").waitFor();
    await tab(page, "Money");
    await page
      .getByTestId("wallet-total")
      .filter({ hasText: "₱700.00" }) // a double tap does not add it twice
      .waitFor();
    await tab(page, "Today");
    await reopen(page);
    await page.getByText("Good morning, Kai!", { exact: true }).waitFor();
    assert.equal(
      (await startOn(page).count()) + (await page.getByRole("dialog").count()),
      0,
      "neither the questions nor anything else comes up",
    );
    await page.clock.fastForward("04:00:00");
    await page.getByText("Good afternoon, Kai!", { exact: true }).waitFor();
    await context.close();
    await server.stop();
  },

  /** Safari on an iPhone shows how to install Loaf, once, and helps take the records along. Nobody else sees any of it. */
  async install() {
    const server = await serve();

    // Someone new, on the smallest, the usual and the largest iPhone.
    for (const [width, height] of [
      [375, 667],
      [390, 844],
      [440, 956],
    ]) {
      const { page, context } = await open(server, "install", {
        width,
        height,
        firstOpen: true,
        userAgent: IPHONE,
      });
      await guideOn(page).waitFor();
      assert.equal(await page.getByRole("listitem").count(), 3);
      assert.equal(await page.getByText("Export backup").count(), 0);
      assert.ok(await fitsAcross(page), `it fits ${width}px`);
      const { bottom } = await skip(page).evaluate((e) =>
        e.getBoundingClientRect().toJSON(),
      );
      assert.ok(bottom <= height, `all of it shows at ${width} x ${height}`);
      await shot(page, `51-install-${width}`);
      await skip(page).click();
      await startOn(page).waitFor();
      const last = await page
        .getByRole("button", { name: "I don't have any yet" })
        .evaluate((e) => e.getBoundingClientRect().bottom);
      assert.ok(last <= height, `the first question fits ${width} x ${height}`);
      await reopen(page);
      await startOn(page).waitFor();
      assert.equal(await guideOn(page).count(), 0, "it shows once");
      await context.close();
    }
    await server.stop();
  },

  /** With records and the app lock: nothing before the PIN, then the export comes first. */
  async installRecords() {
    const server = await serve();
    const kept = await open(server, "installRecords", {
      date: "2026-01-05T09:00:00",
      userAgent: IPHONE,
      init: () => {
        if (!sessionStorage.getItem("guide"))
          localStorage.setItem("yuki-install-seen", "1");
      },
    });
    await settings(kept.page);
    await openRow(kept.page, "Add to Home Screen");
    assert.equal(await kept.page.getByText("Export backup").count(), 0);
    await closeSettings(kept.page);
    await load(kept.page, plan, [expense("a", "2026-01-05", 5000)]);
    await kept.page.evaluate(() => {
      sessionStorage.setItem("guide", "1");
      localStorage.removeItem("yuki-install-seen");
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      );
    });
    await reopen(kept.page);
    await kept.page.getByText("is keeping this locked").waitFor();
    assert.equal(await guideOn(kept.page).count(), 0, "not before the PIN");
    await kept.page.evaluate(() => localStorage.removeItem("yuki-lock"));
    await reopen(kept.page);
    await guideOn(kept.page).waitFor();
    await shot(kept.page, "52-install-records");
    const [file] = await Promise.all([
      kept.page.waitForEvent("download"),
      kept.page
        .getByRole("button", { name: "Export backup" })
        .click()
        .then(() => noPassword(kept.page)),
    ]);
    await fileSaved(kept.page);
    const saved = JSON.parse(await readFile(await file.path(), "utf8"));
    assert.equal(saved.expenses.length, 1, "the backup has the records");
    await skip(kept.page).click();
    await kept.page.getByRole("navigation").waitFor();
    await kept.context.close();
    await server.stop();
  },

  /** Not for the installed app, nor for any other device. And it can be passed when storage is blocked. */
  async installElsewhere() {
    const server = await serve();
    for (const options of [
      {
        userAgent: IPHONE,
        init: () =>
          Object.defineProperty(navigator, "standalone", { value: true }),
      },
      {},
    ]) {
      const { page, context } = await open(server, "installElsewhere", options);
      await settings(page);
      await page.getByRole("button", { name: /^Backup/ }).waitFor();
      assert.equal(
        await page.getByRole("button", { name: "Add to Home Screen" }).count(),
        0,
      );
      await context.close();
    }

    const blocked = await open(server, "installElsewhere", {
      firstOpen: true,
      userAgent: IPHONE,
      init: () => {
        Storage.prototype.setItem = () => {
          throw new DOMException("blocked", "SecurityError");
        };
      },
    });
    await skip(blocked.page).click();
    await startOn(blocked.page).waitFor();
    await blocked.context.close();
    await server.stop();
  },

  async nickname() {
    const server = await serve();
    const { page, context } = await open(server, "nickname", {
      date: "2026-01-05T19:00:00",
      firstOpen: true,
    });
    await giveNickname(page, "Kai");
    await load(page, plan, [expense("e", "2026-01-05", 4500, "Food", "Lunch")]); // this backup has no nickname
    await page.getByText("Good evening, Kai!", { exact: true }).waitFor();

    // Someone who used the app before nicknames existed.
    await page.evaluate(
      () =>
        new Promise((done, fail) => {
          const request = indexedDB.open("self-daily-budget-planner");
          request.onerror = fail;
          request.onsuccess = () => {
            const change = request.result.transaction("settings", "readwrite");
            change.objectStore("settings").delete("nickname");
            change.oncomplete = () => {
              request.result.close();
              done();
            };
          };
        }),
    );
    await reopen(page);
    await page.getByLabel("What should I call you?").waitFor();
    assert.equal(await startOn(page).count(), 0, "the money is already known");
    await giveNickname(page, "Yan");
    await page.getByText("Good evening, Yan!", { exact: true }).waitFor();
    await page.getByText("Lunch").first().waitFor();
    await main(page, "₱55.00");

    await settings(page, "Profile");
    const box = page.getByLabel("Your nickname");
    assert.equal(await box.inputValue(), "Yan");
    await box.fill("");
    await page.getByRole("button", { name: "Change", exact: true }).click();
    await page.getByText("Enter a nickname.").waitFor();
    await box.fill("Miguel 🐱");
    await page.getByRole("button", { name: "Change", exact: true }).click();
    await page.getByText("Yuki will call you Miguel 🐱").waitFor();
    await shot(page, "26-settings");
    await closeSettings(page);
    await page.getByText("Good evening, Miguel 🐱!", { exact: true }).waitFor();
    await bubbleShown(page);
    await shot(page, "27-greeting");
    await context.close();
    await server.stop();
  },

  async photo() {
    const server = await serve();
    /** Red on the left and blue on the right, as a camera held sideways saves it: the right way up, red is on top. */
    const sideways = {
      name: "me.jpg",
      mimeType: "image/jpeg",
      buffer: await sharp({
        create: { width: 1200, height: 800, channels: 3, background: "#f00" },
      })
        .composite([
          {
            input: {
              create: {
                width: 600,
                height: 800,
                channels: 3,
                background: "#00f",
              },
            },
            left: 600,
            top: 0,
          },
        ])
        .withMetadata({ orientation: 6 })
        .jpeg()
        .toBuffer(),
    };
    const seeThrough = {
      name: "clear.png",
      mimeType: "image/png",
      buffer: await sharp({
        create: {
          width: 300,
          height: 200,
          channels: 4,
          background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
      })
        .png()
        .toBuffer(),
    };
    const broken = {
      name: "me.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("not a picture"),
    };
    const file = (page) => page.getByLabel("Photo file");
    const change = (page) =>
      page.getByRole("button", { name: "Change photo", exact: true });
    const add = (page) =>
      page.getByRole("button", { name: "Add a photo (optional)" });
    const mine = (page) => page.getByRole("log").locator("img");
    const say = async (page, text) => {
      await page.locator("#tell-yuki").fill(text);
      await page.keyboard.press("Enter");
      await page.getByRole("log").getByText(text, { exact: true }).waitFor();
    };
    const openChat = (page) =>
      page.getByRole("button", { name: /Tell Yuki/ }).click();
    const closeChat = async (page) => {
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Close" })
        .click();
      await page.getByRole("dialog").waitFor({ state: "detached" });
    };
    const exported = async (page) => {
      await settings(page, "Backup");
      const [saved] = await Promise.all([
        page.waitForEvent("download"),
        page
          .getByRole("button", { name: "Export" })
          .click()
          .then(() => noPassword(page)),
      ]);
      await fileSaved(page);
      const { photo } = JSON.parse(await readFile(await saved.path(), "utf8"));
      await closeSettings(page);
      return photo;
    };
    const pixels = async (photo) => {
      const picture = sharp(Buffer.from(photo.split(",")[1], "base64"));
      const { data, info } = await picture
        .raw()
        .toBuffer({ resolveWithObject: true });
      assert.deepEqual([info.width, info.height], [256, 256]);
      return (x, y) => [
        ...data.subarray(
          (y * info.width + x) * info.channels,
          (y * info.width + x) * info.channels + 3,
        ),
      ];
    };

    // Added with the first answers, on the smallest phone.
    const { page, context } = await open(server, "photo", {
      date: "2026-01-05T19:00:00",
      firstOpen: true,
      width: 320,
      height: 568,
    });
    await page.getByLabel("Amount in pesos").fill("700");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByRole("heading", { name: /How long/ }).waitFor();
    await page.getByRole("button", { name: "Next" }).click();
    await add(page).waitFor();
    await shot(page, "95-photo-start");
    await file(page).setInputFiles(broken);
    await page.getByText("This picture could not be opened.").waitFor();
    await file(page).setInputFiles(sideways);
    await change(page).waitFor();
    assert.equal(await page.getByRole("alert").count(), 0, "the error is gone");
    assert.ok(await fitsAcross(page), "the first questions fit at 320px");
    await shot(page, "95-photo-start-chosen");
    await page.getByLabel("What should I call you?").fill("Kai");
    await page.getByRole("button", { name: "That's me" }).click();
    await page.getByRole("navigation").waitFor();

    await reopen(page);
    await openChat(page);
    await say(page, "lunch 65 gcash");
    await page
      .getByRole("log")
      .getByText(/^Logged/)
      .waitFor();
    await say(page, "how much is left?");
    await page.waitForFunction(
      () => document.querySelectorAll("[role=log] img").length === 2,
    );
    assert.ok(
      await mine(page)
        .first()
        .evaluate((e) => e.naturalWidth === 256),
      "the photo loads",
    );
    assert.ok(
      await page
        .getByRole("log")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
      "the chat does not scroll sideways at 320px",
    );
    await shot(page, "95-photo-chat-small");
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, "95-photo-chat");
    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "95-photo-chat-dark");
    await page.emulateMedia({ colorScheme: "light" });
    await closeChat(page);

    const first = await pixels(await exported(page));
    const [top, bottom] = [first(128, 30), first(128, 226)];
    assert.ok(top[0] > 200 && top[2] < 60, `red on top: ${top}`);
    assert.ok(bottom[2] > 200 && bottom[0] < 60, `blue below: ${bottom}`);

    // A new nickname keeps the photo, and a backup without one does too.
    await settings(page, "Profile");
    await page.getByLabel("Your nickname").fill("Yan");
    await page.getByRole("button", { name: "Change", exact: true }).click();
    await page.getByText("Yuki will call you Yan").waitFor();
    await change(page).waitFor();
    await shot(page, "95-photo-profile");
    await closeSettings(page);
    await load(page, plan, [expense("e", "2026-01-05", 4500, "Food", "Lunch")]);

    await settings(page, "Profile");
    await file(page).setInputFiles(seeThrough);
    await page.getByText("Photo saved").waitFor();
    await closeSettings(page);
    const white = (await pixels(await exported(page)))(128, 128);
    assert.ok(Math.min(...white) > 250, `see-through turns white: ${white}`);

    // Removing it can be undone.
    await settings(page, "Profile");
    await page.getByRole("button", { name: "Remove photo" }).click();
    await add(page).waitFor();
    await page.getByRole("button", { name: "Undo" }).click();
    await change(page).waitFor();
    await page.waitForTimeout(600); // longer than it takes to fade out
    assert.equal(
      await page.getByRole("dialog", { name: "Profile" }).count(),
      1,
      "Undo leaves Settings open",
    );
    await page.getByRole("button", { name: "Remove photo" }).click();
    await add(page).waitFor();
    await closeSettings(page);
    await openChat(page);
    await say(page, "tea 20");
    assert.equal(await mine(page).count(), 0, "no photo, no picture");
    await shot(page, "95-photo-none");
    await context.close();

    // Without money yet the photo is saved as well.
    const later = await open(server, "photo", { firstOpen: true });
    await later.page
      .getByRole("button", { name: "I don't have any yet" })
      .click();
    await file(later.page).setInputFiles(sideways);
    await change(later.page).waitFor();
    await later.page.getByLabel("What should I call you?").fill("Kai");
    await later.page.getByRole("button", { name: "That's me" }).click();
    await later.page.getByRole("navigation").waitFor();
    await settings(later.page, "Profile");
    await change(later.page).waitFor();
    await later.context.close();
    await server.stop();
  },

  async chatKeyboard() {
    const server = await serve();
    const wrong = [];
    await Promise.all(
      [
        [390, 844, 336],
        [375, 667, 304],
        [320, 568, 253],
      ].map(async ([width, height, keys]) => {
        const { page, context } = await open(server, `chatKeyboard-${width}`, {
          date: "2026-01-05T09:00:00",
          width,
          height,
          init: fakeView,
        });
        await load(page, plan, []);
        await page.getByRole("button", { name: /Tell Yuki/ }).click();
        const box = page.getByLabel("Message to Yuki");
        for (const [i, text] of [
          "jeep 26",
          "lunch 20",
          "how much is left?",
        ].entries()) {
          await box.fill(text);
          await box.press("Enter");
          await page.waitForFunction(
            (count) =>
              document.querySelector("[role=log]").children.length === count,
            3 + 2 * i,
          ); // the greeting, then a message and a reply each time
        }
        await page.getByText("how much is left?", { exact: true }).waitFor();
        await page.waitForTimeout(500); // the sheet finishes sliding in
        const closed = await page.getByRole("dialog").boundingBox();
        for (const slid of [0, keys, Math.round(keys / 2)]) {
          await page.evaluate(([k, s]) => window.keyboard(k, s), [keys, slid]);
          await page.waitForTimeout(500);
          const seen = await page.evaluate(() => {
            const { offsetTop: top, height } = visualViewport,
              sheet = document.querySelector("[role=dialog]"),
              log = sheet.querySelector("[role=log]");
            const parts = {
              close: sheet.querySelector("[aria-label=Close]"),
              amount: sheet.querySelector("[data-testid=chat-number]"),
              log,
              last: log.lastElementChild,
              yuki: sheet.querySelector(".yk-head"),
              box: document.getElementById("tell-yuki"),
            };
            const hidden = Object.entries(parts)
              .filter(([, e]) => {
                const r = e.getBoundingClientRect();
                return r.top < top - 1 || r.bottom > top + height + 1;
              })
              .map(([name]) => name);
            return {
              hidden,
              log: Math.round(log.clientHeight),
              gap: Math.round(
                top + height - parts.box.getBoundingClientRect().bottom,
              ),
            };
          });
          if (seen.hidden.length || seen.log < 90 || seen.gap > 24)
            wrong.push(
              `${width}x${height}, slid ${slid}: ${JSON.stringify(seen)}`,
            );
          await page.screenshot({
            path: `${OUT}/39-keyboard-${width}-${slid}.png`,
            clip: { x: 0, y: slid, width, height: height - keys },
          });
        }
        await box.fill("coffee 5");
        await page.getByRole("button", { name: "Send" }).tap();
        await page.getByText("coffee 5", { exact: true }).waitFor();
        if (
          (await page.evaluate(() => document.activeElement?.id)) !==
          "tell-yuki"
        )
          wrong.push(`${width}x${height}: sending closes the keyboard`);
        await page.evaluate(() => window.keyboard(0));
        await page.waitForTimeout(200);
        const after = await page.getByRole("dialog").boundingBox();
        if (
          Math.abs(after.y - closed.y) > 1 ||
          Math.abs(after.height - closed.height) > 1
        )
          wrong.push(
            `${width}x${height}: the chat does not go back to its size`,
          );
        await context.close();
      }),
    );
    assert.deepEqual(wrong, []);
    await server.stop();
  },

  // Settings from every tab, the PIN, and the tour.
  async settings() {
    const server = await serve();
    const { page, context } = await open(server, "settings", {
      width: 320,
      height: 640,
      colorScheme: "dark",
    });
    for (const name of ["Insights", "History", "Money", "Today"]) {
      await tab(page, name);
      await settings(page);
      assert.ok(await fitsAcross(page), "Settings scrolls sideways at 320px");
      await closeSettings(page);
    }
    await settings(page);
    for (const [title, words] of [
      ["Privacy policy", "Voice typing is different."],
      ["User agreement", "Loaf is not a bank, an e-wallet or a lender."],
    ]) {
      await openRow(page, title);
      const text = page.getByRole("dialog", { name: title });
      await text.getByText(words).waitFor();
      assert.equal(
        await text
          .getByRole("link", { name: "Loaf's Developer" })
          .getAttribute("href"),
        "mailto:iamdevkib@yahoo.com",
      );
      assert.ok(
        await text.evaluate((e) => e.scrollWidth <= e.clientWidth),
        `${title} scrolls sideways at 320px`,
      );
      await shot(page, `82-${title.toLowerCase().replace(" ", "-")}`);
      await text.getByRole("button", { name: "Close" }).click();
      await text.waitFor({ state: "detached" });
    }
    await page.getByRole("button", { name: "Credits" }).click();
    const credits = page.getByRole("dialog", { name: "Credits" });
    await credits.getByText("not made by, approved by").waitFor();
    // Every company whose logo is in the app is named beside it.
    for (const company of [
      "G-Xchange, Inc.",
      "Maya Philippines, Inc.",
      "GoTyme Bank Corporation",
      "MariBank Philippines, Inc.",
    ]) {
      const row = credits.locator("li").filter({ hasText: company });
      assert.ok(
        await row.locator("img").evaluate((e) => e.naturalWidth > 0),
        `the logo beside ${company} shows`,
      );
    }
    for (const [name, words] of [
      ["@fontsource-variable", "SIL OPEN FONT LICENSE"],
      ["lucide-react", "ISC License"],
      ["react, react-dom, scheduler", "Meta Platforms"],
      ["dexie", "Apache License"],
      ["@radix-ui", "WorkOS"],
      ["tailwindcss", "Tailwind Labs"],
    ]) {
      const license = credits
        .locator("details")
        .filter({ has: page.locator("summary", { hasText: name }) })
        .first();
      await license.locator("summary").click();
      await license.getByText(words).first().waitFor();
    }
    assert.ok(await fitsAcross(page), "Credits scrolls sideways at 320px");
    assert.ok(
      await credits.evaluate((e) => e.scrollWidth <= e.clientWidth),
      "no license is wider than the page",
    );
    await credits.evaluate((e) => e.scrollTo(0, 0));
    await shot(page, "80-credits");
    await credits
      .getByRole("heading", { name: "Wallet and bank logos" })
      .evaluate((e) => e.scrollIntoView());
    await shot(page, "81-credits-logos");
    await credits.getByRole("button", { name: "Close" }).click();
    await credits.waitFor({ state: "detached" });
    await closeSettings(page);
    const pin = async (title, digits) => {
      const pad = page.getByRole("dialog", { name: title, exact: true });
      await pad.waitFor();
      for (const d of digits)
        await pad.getByRole("button", { name: d, exact: true }).click();
    };
    const lock = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("yuki-lock")));
    await settings(page, "App lock");
    await page.getByRole("button", { name: "Turn on" }).click();
    await pin("Choose a 6-digit PIN", "111111");
    await pin("Enter it again", "111111");
    await page.getByText("App lock is on").waitFor();
    if (await page.getByRole("button", { name: "Just use my PIN" }).count())
      await page.getByRole("button", { name: "Just use my PIN" }).click();
    // Stands in for a passkey, which this browser cannot make.
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({
          ...JSON.parse(localStorage.getItem("yuki-lock")),
          credentialId: "AAAA",
        }),
      ),
    );
    const before = await lock();

    await page.getByRole("button", { name: "Change PIN" }).click();
    await pin("Enter your current PIN", "999999");
    await page.getByText("Wrong PIN. Try again.").waitFor();
    await pin("Enter your current PIN", "111111");
    await pin("Choose a new 6-digit PIN", "222222");
    await pin("Enter it again", "333333");
    await page.getByText("Those didn't match. Start again.").waitFor();
    assert.deepEqual(
      await lock(),
      before,
      "nothing changes until the new PIN is repeated",
    );
    await pin("Choose a new 6-digit PIN", "222222");
    await pin("Enter it again", "222222");
    await page.getByText("PIN changed").waitFor();
    const after = await lock();
    assert.notEqual(after.hash, before.hash);
    assert.equal(after.credentialId, "AAAA", "the phone unlock stays set up");
    await page.evaluate(() => {
      const { salt, hash } = JSON.parse(localStorage.getItem("yuki-lock"));
      localStorage.setItem("yuki-lock", JSON.stringify({ salt, hash }));
    });
    await page
      .getByRole("button", { name: "Change PIN" })
      .scrollIntoViewIfNeeded();
    await page.getByText("It doesn't encrypt your records.").waitFor();
    await shot(page, "37-lock-on");
    await closeSettings(page);

    // Whoever adds a face or a finger must know the PIN. The browser pretends to be a phone that can check them.
    const phone = await context.newCDPSession(page);
    await phone.send("WebAuthn.enable");
    await phone.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasUserVerification: true,
        isUserVerified: true,
      },
    });
    await settings(page, "App lock");
    await page.getByRole("button", { name: /^Use / }).click();
    await pin("Enter your PIN first", "999999");
    await page.getByText("Wrong PIN. Try again.").waitFor();
    assert.equal((await lock()).credentialId, undefined, "not without the PIN");
    await pin("Enter your PIN first", "222222");
    await page.getByRole("dialog", { name: "Unlock faster?" }).waitFor();
    assert.equal((await lock()).credentialId, undefined, "not before a yes");
    await page.getByRole("button", { name: "Set it up" }).click();
    await page.getByRole("button", { name: /^Stop using / }).waitFor();
    assert.ok((await lock()).credentialId, "the phone unlock is set up");
    await page.getByRole("button", { name: /^Stop using / }).click();
    await page.getByRole("button", { name: /^Use / }).waitFor();

    await reopen(page);
    const unlock = async (digits) => {
      for (const d of digits)
        await page.getByRole("button", { name: d, exact: true }).click();
    };
    await unlock("111111");
    await page.getByText("Wrong PIN. Try again.").waitFor();
    const tries = () =>
      page.evaluate(() => JSON.parse(localStorage.getItem("yuki-lock-tries")));
    for (let wrong = 2; wrong <= 5; wrong++) {
      await unlock("111111");
      while ((await tries()).count < wrong) await page.waitForTimeout(50);
    }
    // A clock moved forward does not end the wait, not even after closing the app.
    const waiting = page.getByText(/^Too many wrong tries/);
    await waiting.waitFor();
    await page.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 86_400_000;
    });
    await page.waitForTimeout(1200);
    assert.equal(await waiting.count(), 1, "the clock does not end the wait");
    await context.addInitScript(() => {
      const now = Date.now;
      Date.now = () => now() + 86_400_000;
    });
    await reopen(page);
    await waiting.waitFor();
    assert.ok((await tries()).left > 5000, "closing the app does not either");
    // The unit tests sit out the whole wait. Here, only the last three seconds of it.
    await page.evaluate(() => {
      const key = "yuki-lock-tries";
      const stored = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify({ ...stored, left: 3000 }));
    });
    await reopen(page);
    await waiting.waitFor({ state: "detached" });
    await unlock("222222");
    await page.getByRole("navigation").waitFor();

    await settings(page);
    await page.getByRole("button", { name: "Yuki's tour" }).click();
    await page
      .getByRole("dialog", { name: "Let me show you around" })
      .getByRole("button", { name: "Skip" })
      .click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await tab(page, "Money"); // the app still takes taps afterwards
    await page.getByRole("heading", { name: "Money", exact: true }).waitFor();
    await context.close();
    await server.stop();
  },

  /** The logo puts itself together while the app opens, and never keeps anyone waiting behind it. */
  async opening() {
    const server = await serve();
    const { page, context } = await open(server, "opening", {
      firstOpen: true,
      watchOpening: true,
      serviceWorkers: "block",
    });
    const splash = page.locator("#opening");
    // Holds back the app's code. A file the page stopped asking for meanwhile no longer matters.
    const late = (until) => async (route) => {
      await until();
      await route.continue().catch(() => {});
    };
    const bars = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('meta[name="theme-color"]')].map(
          (meta) => meta.content,
        ),
      );
    // Noted by the page itself, so a slow machine cannot change the answer.
    await context.addInitScript(() => {
      let drawn;
      new MutationObserver((_, watcher) => {
        if (document.querySelector("#root main")) drawn ??= performance.now();
        const el = document.querySelector("#opening.out");
        if (!el) return;
        watcher.disconnect();
        const land = el
          .getAnimations({ subtree: true })
          .find((a) => a.animationName === "opening-land");
        window.playedFor = document.timeline.currentTime - land.startTime;
        window.keptWaiting = performance.now() - drawn;
      }).observe(document, {
        subtree: true,
        childList: true,
        attributeFilter: ["class"],
      });
      // Only for the tap: the animation stands still, so it cannot end by itself.
      if (!sessionStorage.getItem("hold-opening")) return;
      const later = window.setTimeout;
      window.setTimeout = (run, ms, ...rest) =>
        ms === 3500 ? 0 : later(run, ms, ...rest);
      const still = new CSSStyleSheet();
      still.replaceSync(
        "#opening * { animation-play-state: paused !important }",
      );
      document.adoptedStyleSheets = [still];
    });

    await reopen(page);
    const time = await page.evaluate(() => window.playedFor);
    assert.ok(time >= 2280, `it is seen to the end, but left at ${time}ms`);
    assert.deepEqual(await bars(), ["#1c1c1c", "#1c1c1c"]);
    await startOn(page).waitFor();

    // A slow start: the logo stays as long as the app needs.
    let release;
    const held = new Promise((r) => (release = r));
    await page.route(
      "**/assets/*.js",
      late(() => held),
    );
    await page.reload({ waitUntil: "commit" });
    await splash.waitFor();
    await page.waitForTimeout(3200);
    assert.equal(await page.locator("#opening:not(.out)").count(), 1);
    assert.deepEqual(
      await bars(),
      ["#f47a14", "#f47a14"],
      "the phone's status bar matches the animation",
    );
    await page.screenshot({ path: `${OUT}/50-opening.png` });
    release();
    await openingOver(page);
    const kept = await page.evaluate(() => window.keptWaiting);
    assert.ok(kept < 400, `it leaves once the app is there, not ${kept}ms on`);
    await page.unroute("**/assets/*.js");

    // A tap skips it, and does not reach the button underneath.
    await giveNickname(page, "Kai");
    await page.getByRole("navigation").waitFor();
    const gear = page.getByRole("button", { name: "Settings" });
    await page.evaluate(() => sessionStorage.setItem("hold-opening", "1"));
    await page.reload();
    await gear.waitFor();
    const under = await gear.boundingBox();
    assert.equal(
      await page.locator("#opening:not(.out)").count(),
      1,
      "still playing when it is tapped",
    );
    await page.touchscreen.tap(under.x + 22, under.y + 22);
    assert.equal(
      await page.locator("#opening:not(.out)").count(),
      0,
      "a tap skips it",
    );
    await openingOver(page);
    assert.equal(
      await page.getByRole("dialog").count(),
      0,
      "the tap did not open Settings",
    );
    await page.evaluate(() => sessionStorage.removeItem("hold-opening"));

    // With the app lock, the phone's own prompt waits for the animation. The passkey is a stand-in.
    await context.addInitScript(() => {
      window.asked = [];
      CredentialsContainer.prototype.get = async () => {
        window.asked.push(!!document.querySelector("#opening:not(.out)"));
        return null;
      };
    });
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA", credentialId: "AAAA" }),
      ),
    );
    await page.reload();
    await openingOver(page);
    await page.getByText("Yuki is keeping this locked").waitFor();
    await page.waitForFunction(() => window.asked.length > 0);
    assert.deepEqual(
      await page.evaluate(() => window.asked),
      [false],
      "asked once, after the animation",
    );
    await context.close();

    // Reduced motion: the still logo, briefly.
    const calm = await open(server, "opening", {
      watchOpening: true,
      reducedMotion: "reduce",
      serviceWorkers: "block",
    });
    let start;
    const calmHeld = new Promise((r) => (start = r));
    await calm.page.route(
      "**/assets/*.js",
      late(() => calmHeld),
    );
    await calm.page.reload({ waitUntil: "commit" });
    await calm.page.locator("#opening svg").waitFor();
    assert.equal(
      await calm.page.evaluate(
        () =>
          document.getElementById("opening").getAnimations({ subtree: true })
            .length,
      ),
      0,
      "nothing moves",
    );
    assert.deepEqual(
      await calm.page.locator("#opening svg > g").evaluateAll((parts) =>
        parts.map((part) => {
          const { width, height } = part.getBoundingClientRect();
          return width > 20 && height > 20 && getComputedStyle(part).opacity;
        }),
      ),
      ["1", "1", "1"],
      "the tail, the cat and the coin are all there",
    );
    await shot(calm.page, "opening-still");
    start();
    await openingOver(calm.page);
    await calm.context.close();

    // When the records cannot be read, the message must not stay hidden behind it.
    const broken = await open(server, "opening-broken", {
      watchOpening: true,
      serviceWorkers: "block",
      init: () => {
        IDBFactory.prototype.open = () => {
          throw new DOMException("blocked", "UnknownError");
        };
      },
    });
    await openingOver(broken.page);
    await broken.page
      .getByText("The app could not open your records")
      .waitFor();
    await broken.context.close();
    problems.splice(
      0,
      problems.length,
      ...problems.filter((p) => !p.startsWith("opening-broken:")),
    );
    await server.stop();
  },

  /** Light, dark or whatever the phone uses, kept after reopening and there before anything is drawn. */
  async theme() {
    const server = await serve();
    const { page, context } = await open(server, "theme", {
      width: 320,
      height: 640,
      colorScheme: "dark",
      serviceWorkers: "block",
    });
    const LIGHT = "rgb(247, 247, 247)",
      DARK = "rgb(13, 13, 13)";
    /** Today is dark up to the phone's own status bar. Everything else has the color of the page there. */
    const looks = async (color, scheme, when, onToday = false) => {
      const seen = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return [
          style.backgroundColor,
          style.colorScheme,
          ...[...document.querySelectorAll('meta[name="theme-color"]')].map(
            (meta) => meta.content,
          ),
        ];
      });
      const bar =
        color === DARK
          ? onToday
            ? "#262626"
            : "#0d0d0d"
          : onToday
            ? "#1c1c1c"
            : "#f7f7f7";
      assert.deepEqual(seen, [color, scheme, bar, bar], when);
    };
    /** The new colors spread over the page, starting a moment after the tap. */
    const choose = async (name, theme) => {
      await choice(name).click();
      await page.locator(`html[data-theme=${theme}]`).waitFor();
    };
    const choice = (name) =>
      page
        .getByRole("group", { name: "Appearance" })
        .getByRole("button", { name, exact: true });
    await looks(DARK, "dark", "follows a dark phone at first", true);
    // The cat sleeps on the empty pages, straight on the page color.
    const sleeping = async (stroke, when) => {
      for (const name of ["Insights", "History"]) {
        await tab(page, name);
        const strokes = await page
          .locator("main .p-sleep .yk-z path")
          .evaluateAll((all) => all.map((e) => getComputedStyle(e).stroke));
        assert.deepEqual(strokes, Array(3).fill(stroke), `${name}, ${when}`);
      }
    };
    await sleeping("rgb(242, 242, 242)", "light Z's on a dark page");
    await shot(page, "41-asleep-dark");
    await settings(page, "Appearance");
    assert.equal(await choice("System").getAttribute("aria-pressed"), "true");
    await choose("Light", "light");
    await looks(LIGHT, "light", "light on a dark phone");
    assert.ok(await fitsAcross(page), "Settings scrolls sideways at 320px");
    await shot(page, "40-theme-light");
    await closeSettings(page);
    await sleeping("rgb(28, 26, 30)", "dark Z's on a light page");

    // With the app's own code held back, only what runs before the first paint can set the theme.
    await page.route("**/assets/*.js", (route) => route.abort());
    await page.reload();
    assert.equal(
      await page.locator("#root > *").count(),
      0,
      "the app itself has not started",
    );
    assert.equal(
      await page.evaluate(
        () => getComputedStyle(document.documentElement).backgroundColor,
      ),
      LIGHT,
      "no dark flash while opening",
    );
    await page.unroute("**/assets/*.js");
    problems.splice(
      0,
      problems.length,
      ...problems.filter(
        (p) => !(p.startsWith("theme:") && p.includes("ERR_FAILED")),
      ),
    );
    await reopen(page);
    await page.getByRole("navigation").waitFor();
    await looks(LIGHT, "light", "light is kept", true);

    await settings(page, "Appearance");
    assert.equal(await choice("Light").getAttribute("aria-pressed"), "true");
    await page.emulateMedia({ colorScheme: "light" });
    await choose("Dark", "dark");
    await looks(DARK, "dark", "dark on a light phone");
    await shot(page, "41-theme-dark");
    await choose("System", "light");
    await looks(LIGHT, "light", "back to the phone");
    await page.emulateMedia({ colorScheme: "dark" });
    await page.locator("html[data-theme=dark]").waitFor();
    await looks(DARK, "dark", "changes along with the phone");
    await context.close();
    await server.stop();
  },

  /** Choosing several expenses, buttons that must be held, the tick after saving, and slow records. */
  async interactions() {
    const server = await serve();
    for (const reducedMotion of ["no-preference", "reduce"]) {
      const { page, context } = await open(server, "interactions", {
        date: "2026-01-07T10:00:00",
        width: 320,
        height: 640,
        colorScheme: reducedMotion === "reduce" ? "dark" : "light",
        reducedMotion,
      });
      await load(page, plan, [
        expense("a", "2026-01-07", 1000, "Food", "Lunch"),
        expense("b", "2026-01-07", 2000, "Transport", "Jeep"),
        expense("c", "2026-01-06", 123456789, "Food", "Feast"),
        expense("d", "2026-01-06", 500, "Food", "Snack"),
      ]);
      await tab(page, "History");
      const row = (name) =>
        page.getByRole("main").getByRole("button", { name: new RegExp(name) });
      const bar = page.getByRole("group", { name: "Selected expenses" });
      const cancel = bar.getByRole("button", { name: "Cancel" });

      // A hold starts it, and letting go afterwards neither opens the expense nor leaves it out again.
      await row("Lunch").click({ delay: 700 });
      await bar.getByText("1 selected").waitFor();
      assert.equal(await row("Lunch").getAttribute("aria-pressed"), "true");
      assert.equal(await page.getByRole("dialog").count(), 0);
      assert.equal(await page.getByRole("navigation").count(), 0);
      await row("Jeep").click();
      await row("Feast").click();
      await bar.getByText("3 selected").waitFor();
      await bar.getByText("₱1,234,597.89").waitFor();
      assert.ok(await fitsAcross(page), "the bar fits at 320px");
      assert.ok(
        await bar.evaluate((e) => e.scrollWidth <= e.clientWidth),
        "nothing sticks out of the bar",
      );
      for (const width of [375, 320]) {
        await page.setViewportSize({ width, height: 640 });
        for (const text of ["3 selected", "₱1,234,597.89"])
          assert.ok(
            await onOneLine(bar.getByText(text)),
            `${text} is whole at ${width}px`,
          );
      }
      await shot(page, `95-selected-${reducedMotion}`);

      // What a filter hides is not deleted either.
      const search = page.getByLabel("Search expenses");
      await search.fill("Lunch");
      await bar.getByText("1 selected").waitFor();
      await search.fill("");
      await bar.getByText("3 selected").waitFor();
      await row("Feast").click();
      await bar.getByText("₱30.00").waitFor();
      await bar.getByRole("button", { name: "Delete" }).click();
      await page.getByText("2 expenses deleted").waitFor();
      await bar.waitFor({ state: "detached" });
      await row("Lunch").waitFor({ state: "detached" });
      assert.equal(await row("Feast").count(), 1);
      await undo(page);
      await row("Lunch").waitFor();
      await row("Jeep").waitFor();

      await page.getByRole("button", { name: "Select", exact: true }).click();
      assert.ok(await bar.getByRole("button", { name: "Delete" }).isDisabled());
      await cancel.click();
      await page.getByRole("navigation").waitFor();
      await row("Lunch").click();
      await page.getByRole("dialog").getByText("Edit expense").waitFor();

      // The tick, before the form goes away.
      await page.evaluate(() => {
        window.phases = [];
        new MutationObserver(() => {
          const at = document.querySelector("[data-phase]")?.dataset.phase;
          if (at && at !== window.phases.at(-1)) window.phases.push(at);
        }).observe(document.body, {
          subtree: true,
          childList: true,
          attributes: true,
        });
      });
      await page.getByRole("button", { name: "Save changes" }).dblclick();
      await page.getByRole("dialog").waitFor({ state: "detached" });
      assert.equal(await page.evaluate(() => window.phases.at(-1)), "saved");

      await settings(page, "Erase all data");
      const everything = page.getByRole("button", { name: "Erase everything" });
      const sure = page.getByRole("alertdialog");
      const hold = sure.getByRole("button", { name: /erase|holding/i });
      await everything.click();
      await hold.dblclick();
      await hold.click({ delay: 700 });
      await page.waitForTimeout(1800);
      assert.equal(await hold.textContent(), "Hold to erase", "not armed");
      const box = await hold.boundingBox();
      // For the picture the hold never ends. A slow one would take longer than the hold, and erase everything.
      await page.evaluate(() => {
        const real = window.setTimeout;
        window.setTimeout = (f, ms, ...rest) =>
          ms === 1500 ? 0 : real(f, ms, ...rest);
        window.timersBack = () => (window.setTimeout = real);
      });
      await page.mouse.move(box.x + 40, box.y + 20);
      await page.mouse.down();
      await sure.getByText("Keep holding…").waitFor();
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/96-holding-${reducedMotion}.png` });
      await page.mouse.up();
      await page.evaluate(() => window.timersBack());

      await page.mouse.move(box.x + 40, box.y + 20);
      await page.mouse.down();
      await page.waitForTimeout(600);
      await sure.getByText("Keep holding…").waitFor();
      await page.mouse.move(box.x + 40, box.y - 60);
      await page.waitForTimeout(1500);
      await page.mouse.up();
      assert.equal(await hold.textContent(), "Hold to erase", "slid off");

      // With a keyboard it takes a second press.
      await hold.focus();
      await page.keyboard.press("Enter");
      await sure.getByText("Press again to erase").waitFor();
      await Promise.all([
        page.waitForEvent("load"),
        page.keyboard.press("Enter"),
      ]);
      await openingOver(page);
      await startOn(page).waitFor();
      await context.close();
    }

    // Records that take long: the opening ends anyway, and grey shapes hold their place.
    const slow = await open(server, "interactions", {
      init: () => {
        if (!sessionStorage.getItem("slow")) return;
        const real = IDBFactory.prototype.open;
        IDBFactory.prototype.open = function (...args) {
          const request = real.apply(this, args);
          const listen = request.addEventListener.bind(request);
          const late = (f) => (e) => setTimeout(() => f.call(request, e), 6000);
          let given = null;
          Object.defineProperty(request, "onsuccess", {
            get: () => given,
            set: (f) => {
              given = f;
              listen("success", late(f));
            },
          });
          return request;
        };
      },
    });
    assert.equal(await slow.page.locator("[data-skeleton]").count(), 0);
    await slow.page.evaluate(() => sessionStorage.setItem("slow", "1"));
    await slow.page.reload();
    await slow.page.locator("[data-skeleton]").waitFor();
    await openingOver(slow.page);
    assert.equal(await slow.page.locator("[data-skeleton]").count(), 1);
    await slow.page.screenshot({ path: `${OUT}/97-skeleton.png` });
    await slow.page.getByRole("navigation").waitFor();
    assert.equal(await slow.page.locator("[data-skeleton]").count(), 0);
    await slow.context.close();
    await server.stop();
  },

  /** What shows during each real wait, on the smallest phone. The waits are held, because here they are too short to see. */
  async loading() {
    const server = await serve();
    const hold = () => {
      const held = [];
      window.release = () => {
        window.holding = false;
        held.splice(0).forEach((go) => go());
      };
      const slowly = (on, name) => {
        const real = on[name];
        on[name] = async function (...args) {
          if (window.holding) await new Promise((go) => held.push(go));
          return real.apply(this, args);
        };
      };
      slowly(SubtleCrypto.prototype, "deriveKey");
      slowly(SubtleCrypto.prototype, "deriveBits");
      slowly(window, "createImageBitmap");
      const begin = IDBDatabase.prototype.transaction;
      IDBDatabase.prototype.transaction = function (...args) {
        const work = begin.apply(this, args);
        if (window.holding && work.mode === "readwrite") {
          let given = null;
          Object.defineProperty(work, "oncomplete", {
            get: () => given,
            set: (f) => {
              given = f;
              work.addEventListener("complete", (e) =>
                held.push(() => f.call(work, e)),
              );
            },
          });
        }
        return work;
      };
    };
    const { page, context } = await open(server, "loading", {
      width: 320,
      height: 568,
      init: hold,
    });
    const wait = () => page.evaluate(() => (window.holding = true));
    const release = () => page.evaluate(() => window.release());
    /** The arc turns inside what works, and the words beside it are whole and on one line. */
    const works = async (place, name) => {
      const arc = place.locator("[data-spinner]");
      await arc.waitFor();
      assert.equal(
        await arc.evaluate((e) => getComputedStyle(e).animationName),
        "spin",
      );
      const fits = await arc.evaluate((e) => {
        const words = document.createRange();
        words.selectNodeContents(e.nextSibling);
        const button = e.closest("button").getBoundingClientRect();
        const lines = [...words.getClientRects()];
        return (
          lines.length === 1 &&
          lines[0].right <= button.right - 6 &&
          e.getBoundingClientRect().left >= button.left + 6
        );
      });
      assert.ok(fits, `${name} fits on one line`);
      await shot(page, `98-loading-${name}`);
    };
    const none = () =>
      page.waitForFunction(() => !document.querySelector("[data-spinner]"));

    await page.getByRole("button", { name: "Add expense" }).click();
    await type(page, "20");
    const form = page.getByRole("dialog");
    await form.getByText("School", { exact: true }).click();
    await wait();
    const save = form.locator("[data-phase]");
    await save.click();
    await works(save, "saving");
    await release();
    await form.waitFor({ state: "detached" });
    await none();

    await settings(page, "Backup");
    await page.getByRole("button", { name: "Export" }).click();
    const ask = page.getByRole("dialog", { name: "Protect this backup?" });
    await ask.getByLabel("Password", { exact: true }).fill("yuki likes tuna");
    await ask.getByLabel("Type it again").fill("yuki likes tuna");
    await wait();
    await ask.getByRole("button", { name: "Protect", exact: true }).click();
    await works(ask.getByRole("button", { name: "Protecting…" }), "protecting");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      release(),
    ]);
    await fileSaved(page);
    await none();

    await page.getByLabel("Backup file").setInputFiles({
      name: "b.json",
      mimeType: "application/json",
      buffer: await readFile(await file.path()),
    });
    const unlock = page.getByRole("dialog", {
      name: "This backup has a password",
    });
    await unlock.getByLabel("Password").fill("yuki likes tuba");
    await wait();
    await unlock.getByRole("button", { name: "Open" }).click();
    await works(unlock.getByRole("button", { name: "Opening…" }), "opening");
    await release();
    await unlock.getByText("That didn't open it.").waitFor();
    await none();
    await unlock.getByRole("button", { name: "Cancel" }).click();
    await closeSettings(page);

    await settings(page, "Profile");
    await wait();
    await page.getByLabel("Photo file").setInputFiles({
      name: "me.png",
      mimeType: "image/png",
      buffer: await sharp({
        create: { width: 90, height: 90, channels: 3, background: "#888" },
      })
        .png()
        .toBuffer(),
    });
    await page.getByRole("button", { name: "Opening…" }).waitFor();
    await page.locator("[data-spinner]").waitFor();
    await shot(page, "98-loading-photo");
    await release();
    await page
      .getByRole("button", { name: "Change photo", exact: true })
      .waitFor();
    await none();

    // The PIN's dots hop only while it is checked.
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      ),
    );
    await reopen(page);
    await page.getByRole("group", { name: "PIN keypad" }).waitFor();
    await wait();
    const hops = () =>
      page
        .locator(".pin-dots > span")
        .evaluateAll((dots) =>
          dots.map((e) => getComputedStyle(e).animationName),
        );
    await page.keyboard.type("12345");
    assert.deepEqual(new Set(await hops()), new Set(["none"]));
    await page.keyboard.type("6");
    await page.locator(".pin-dots[data-checking]").waitFor();
    assert.deepEqual(await hops(), Array(6).fill("pin-hop"));
    await shot(page, "98-loading-pin");
    await release();
    await page.getByText("Wrong PIN. Try again.").waitFor();
    assert.deepEqual(new Set(await hops()), new Set(["none"]));
    await context.close();

    // The light on the grey shapes, in both themes, and none with reduced motion.
    await Promise.all(
      [
        ["light", "no-preference"],
        ["dark", "no-preference"],
        ["light", "reduce"],
      ].map(async ([colorScheme, reducedMotion]) => {
        const look = await open(server, "loading", {
          colorScheme,
          reducedMotion,
          init: () => {
            if (!sessionStorage.getItem("stuck")) return;
            IDBFactory.prototype.open = () => new EventTarget();
          },
        });
        await look.page.evaluate(() => sessionStorage.setItem("stuck", "1"));
        await look.page.reload();
        await look.page.locator("[data-skeleton]").waitFor();
        await openingOver(look.page);
        await look.page.waitForTimeout(700); // until the opening has faded
        const lights = await look.page.evaluate((still) => {
          const all = document
            .getAnimations()
            .filter((a) => a.animationName === "shimmer");
          // Always caught at the same place.
          for (const a of all) {
            a.pause();
            a.currentTime = 560;
          }
          const shape = document.querySelector("[data-skeleton] .shimmer");
          const { transform, width } = getComputedStyle(shape, "::after");
          return {
            moving: all.length,
            outside:
              still && new DOMMatrix(transform).e <= -parseFloat(width) + 0.5,
          };
        }, reducedMotion === "reduce");
        if (reducedMotion === "reduce")
          assert.deepEqual(lights, { moving: 0, outside: true });
        else assert.equal(lights.moving, 16);
        await look.page.screenshot({
          path: `${OUT}/98-loading-page-${colorScheme}-${reducedMotion}.png`,
        });
        await look.context.close();
      }),
    );
    await server.stop();
  },

  /** Badges from streaks, and the rare outfits that come with them. */
  async badges() {
    const server = await serve();
    const { page, context } = await open(server, "badges", {
      date: "2026-01-11T09:00:00",
      width: 320,
      height: 640,
      colorScheme: "dark",
    });
    const days = (last, length) =>
      Array.from({ length }, (_, i) =>
        new Date(Date.parse(`${last}T00:00:00Z`) - i * 86_400_000)
          .toISOString()
          .slice(0, 10),
      ).map((date) => expense(`s${date}`, date, 1000));
    const card = page.getByRole("region", { name: "Streak badges" });
    const news = page.getByRole("region", { name: "New badge" });
    const outfit = (name) =>
      card.getByRole("button", { name: new RegExp(`wear the ${name} outfit`) });
    const worn = async (name) =>
      assert.equal(
        await outfit(name).getAttribute("aria-pressed"),
        "true",
        `Yuki wears ${name}`,
      );
    const yukiHas = (color) =>
      page.waitForFunction(
        (c) =>
          document
            .querySelector('[aria-label="Budget status"] .yk')
            ?.innerHTML.includes(c),
        color,
      );

    const wearing = () =>
      page.evaluate(() => localStorage.getItem("yuki-wearing"));

    // Nothing earned, and an expense dated tomorrow does not help.
    await load(page, plan, days("2026-01-12", 3));
    assert.equal(await news.count(), 0);
    await tab(page, "Insights");
    assert.equal(
      await card.count(),
      0,
      "the badges are in Settings, not in Insights",
    );
    await settings(page, "Streak badges");
    await card.getByText("0 of 6").waitFor();
    await card.getByText("1 more day in a row for the next badge.").waitFor();
    assert.equal(
      await card.getByRole("button", { name: /^wear the|: wear/ }).count(),
      0,
      "there is nothing to choose yet",
    );
    await closeSettings(page);

    // Seven days in a row, reached today.
    await load(page, plan, days("2026-01-11", 7));
    await news.getByText("You earned the rare Wizard outfit.").waitFor();
    assert.equal(await wearing(), "cap", "a badge alone changes nothing");
    assert.ok(await fitsAcross(page), "Today scrolls sideways at 320px");
    await page.getByText("Backup imported").waitFor({ state: "detached" });
    await news
      .getByRole("button", { name: "See badges" })
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await shot(page, "42-new-badge");
    await news.getByRole("button", { name: "Wear it" }).click();
    await news
      .getByText("You earned the rare Wizard outfit. I'm wearing it now.")
      .waitFor();
    await yukiHas("#3a2f96");
    assert.equal(
      await news.getByRole("button", { name: "Wear it" }).count(),
      0,
    );
    assert.equal(
      await page.evaluate(() => document.activeElement.textContent.trim()),
      "See badges",
      "a keyboard keeps its place",
    );
    await news.getByRole("button", { name: "See badges" }).click();
    await card.getByText("2 of 6").waitFor();
    await page.waitForTimeout(300);
    const top = (await card.boundingBox()).y;
    assert.ok(top >= 0 && top < 200, `the badges come into view, at ${top}`);
    assert.ok(await fitsAcross(page), "the badges scroll sideways at 320px");
    await worn("Wizard");
    await shot(page, "43-badges-dark");
    await closeSettings(page);

    // The streak on Today opens them too, while the settings button still opens Settings from the top.
    await page.getByRole("button", { name: /days in a row logged/ }).click();
    await page.waitForTimeout(300);
    assert.ok(
      (await card.boundingBox()).y < 200,
      "the streak opens Settings at the badges",
    );
    await closeSettings(page);
    await settings(page);
    await page.waitForTimeout(300);
    assert.ok(
      (await page.getByRole("heading", { name: "Settings" }).boundingBox()).y >=
        0,
      "Settings opens from the top",
    );

    // A choice lasts, also after reopening and on the lock screen.
    await openRow(page, "Streak badges");
    await outfit("Pirate").click();
    await worn("Pirate");
    await reopen(page);
    await yukiHas("#96283f");
    assert.equal(await wearing(), "pirate");
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      ),
    );
    await reopen(page);
    await page.getByText("Yuki is keeping this locked").waitFor();
    assert.ok(
      (await page.locator(".p-lie").innerHTML()).includes("#96283f"),
      "the lock screen shows the outfit",
    );
    await shot(page, "44-badge-lock");
    await page.evaluate(() => localStorage.removeItem("yuki-lock"));

    // Ten days later nothing was logged: the badges stay, the card on Today does not.
    await page.clock.fastForward(10 * 86_400_000);
    await page.emulateMedia({ colorScheme: "light" });
    await reopen(page);
    await yukiHas("#96283f");
    assert.equal(await news.count(), 0, "the card is gone after its day");
    await settings(page, "Streak badges");
    await card.getByText("Best streak: 7 days.").waitFor();
    await card.getByText("14 days in a row for the next badge.").waitFor();
    await worn("Pirate");
    await closeSettings(page);

    // Without its badge a rare outfit comes off, and it comes back with the badge, also after reopening.
    await load(page, plan, []);
    await page.waitForFunction(
      () => localStorage.getItem("yuki-wearing") === "cap",
    );
    await reopen(page);
    await load(page, plan, days("2026-01-11", 7));
    await yukiHas("#96283f");

    // A phone from before the wardrobe: Cozy was chosen, and then a badge put on Street. It stays on.
    await page.evaluate(() => {
      localStorage.setItem("yuki-outfit", '{"outfit":"cozy","highest":3}');
      localStorage.setItem("yuki-wearing", "street");
    });
    await reopen(page);
    await yukiHas("#7a5cff");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("yuki-outfit")),
      '{"outfit":"street"}',
    );
    await context.close();
    await server.stop();
  },

  /** The everyday outfits, free on the Mascot page. */
  async wardrobe() {
    const server = await serve();
    const { page, context } = await open(server, "wardrobe", {
      width: 320,
      height: 640,
      colorScheme: "dark",
    });
    const outfits = page.getByRole("group", { name: "Outfits" });
    const pressed = () =>
      outfits
        .getByRole("button", { pressed: true })
        .evaluateAll((list) => list.map((e) => e.textContent.trim()));
    await load(page, plan, []);
    await settings(page, "Mascot");
    assert.equal(await outfits.getByRole("button").count(), 9);
    assert.deepEqual(await pressed(), ["Orange cap"]);
    assert.ok(
      await page
        .getByRole("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
      "the outfits scroll sideways at 320px",
    );
    for (const tile of await outfits.getByRole("button").all())
      assert.ok(
        await tile.evaluate((e) => e.scrollWidth <= e.clientWidth),
        `${await tile.textContent()} fits its tile`,
      );
    // With a keyboard: one stop for each, and Enter puts it on.
    await outfits.getByRole("button", { name: "Orange cap" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.deepEqual(await pressed(), ["Raincoat"]);
    await outfits.getByRole("button", { name: "Barong" }).click();
    assert.deepEqual(await pressed(), ["Barong"]);
    await outfits.scrollIntoViewIfNeeded();
    await shot(page, "100-wardrobe-dark");
    // The tiles show the chosen cat.
    await page
      .getByRole("group", { name: "Mascot" })
      .getByRole("button", { name: "Luna" })
      .click();
    assert.ok(
      (await outfits.innerHTML()).split("#5fcf6a").length > 9,
      "Luna is on every tile",
    );
    await closeSettings(page);
    const salakot = "#e2b566";
    const wears = async (where) =>
      assert.ok(
        (await page.locator(where).first().innerHTML()).includes(salakot),
        `${where} wears the barong`,
      );
    await wears('[aria-label="Budget status"]');
    await page.emulateMedia({ colorScheme: "light" });
    await reopen(page);
    await wears('[aria-label="Budget status"]');
    await bubbleShown(page);
    await shot(page, "101-wardrobe-today");
    await settings(page, "Mascot");
    assert.deepEqual(await pressed(), ["Barong"]);
    await shot(page, "102-wardrobe-light");
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      ),
    );
    await reopen(page);
    await page.getByText("Luna is keeping this locked").waitFor();
    await wears("main");
    await context.close();
    await server.stop();
  },

  /** Yuki, Luna or Sumi: chosen in Settings, and then the same cat with the same name everywhere. */
  async mascots() {
    const server = await serve();
    // Inside the ears, because the eyes are not always open.
    const EARS = { Yuki: "#a7aeba", Luna: "#6b6775", Sumi: "#dba3a6" };
    const { page, context } = await open(server, "mascots", {
      date: "2026-01-11T09:00:00",
      width: 320,
      height: 640,
      colorScheme: "dark",
    });
    const cats = page.getByRole("group", { name: "Mascot" });
    const pressed = () =>
      cats
        .getByRole("button", { pressed: true })
        .evaluateAll((list) => list.map((e) => e.textContent.trim()));
    const row = (name) =>
      page.getByRole("button", { name: new RegExp(`^Mascot ?${name}`) });
    /** Every cat inside is this one. */
    const drawn = async (name, inside) => {
      const cat = page.locator(`${inside} .yk`);
      await cat.first().waitFor();
      for (const drawing of await cat.evaluateAll((l) =>
        l.map((e) => e.innerHTML),
      ))
        for (const [who, color] of Object.entries(EARS))
          assert.equal(
            drawing.includes(`fill="${color}"`),
            who === name,
            `${name} is drawn in ${inside}`,
          );
    };

    // Three days in a row, so there is a badge too, and money that is not enough, so there is a tip.
    await load(
      page,
      plan,
      ["2026-01-09", "2026-01-10", "2026-01-11"].map((day) =>
        expense(`s${day}`, day, 40000),
      ),
    );
    await drawn("Yuki", '[aria-label="Budget status"]');
    await settings(page);
    await row("Yuki").waitFor();
    await openRow(page, "Mascot");
    assert.equal(await cats.getByRole("button").count(), 3);
    assert.deepEqual(await pressed(), ["Yuki"]);
    // With a keyboard: one stop for each cat, and Enter chooses it.
    assert.equal(
      await cats.evaluate(
        (e) =>
          [...e.querySelectorAll("*")].filter((part) => part.tabIndex >= 0)
            .length,
      ),
      3,
      "only the three buttons can be reached with a keyboard",
    );
    await cats.getByRole("button", { name: "Yuki" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    assert.deepEqual(await pressed(), ["Luna"]);
    assert.ok(
      await page
        .getByRole("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth),
      "the cats scroll sideways at 320px",
    );
    await shot(page, "95-mascots-dark");
    await page.getByRole("button", { name: "Back" }).click();
    await row("Luna").waitFor();
    await page.getByRole("button", { name: "Luna's tour" }).waitFor();
    await openRow(page, "Streak badges");
    await page.getByText("to change Luna's outfit").waitFor();
    const badge = await page
      .getByRole("button", { name: /wear the Pirate outfit/ })
      .innerHTML();
    assert.ok(badge.includes(EARS.Luna), "Luna is on the badge");
    await closeSettings(page);

    const everywhere = async () => {
      await tab(page, "Today");
      const today = page.getByRole("region", { name: "Budget status" });
      await today.getByText("Tell Luna what you spent").waitFor();
      await drawn("Luna", '[aria-label="Budget status"]');
      await tab(page, "Money");
      await page.getByLabel("Luna's tip").waitFor();
      await drawn("Luna", '[aria-label="Luna\'s tip"]');
      await showTabs(page);
      await page
        .getByRole("button", { name: "Tell Luna what you spent" })
        .click();
      const chat = page.getByRole("dialog", { name: "Tell Luna" });
      await drawn("Luna", '[role="dialog"]');
      await chat.getByLabel("Message to Luna").fill("yuki borrowed 50");
      await chat.getByLabel("Message to Luna").press("Enter");
      await chat.getByText("You lent Yuki ₱50.00.").last().waitFor(); // a person now
      await shot(page, "96-mascot-chat");
      await page.keyboard.press("Escape");
      await chat.waitFor({ state: "detached" });
    };
    await everywhere();
    await reopen(page);
    await everywhere();
    await tab(page, "Today");
    assert.ok(await fitsAcross(page), "Today scrolls sideways at 320px");
    await bubbleShown(page);
    await shot(page, "97-mascot-today");

    // The lock screen is outside the app, and knows the cat too.
    await page.evaluate(() =>
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      ),
    );
    await reopen(page);
    await page.getByText("Luna is keeping this locked").waitFor();
    await drawn("Luna", "main");
    await shot(page, "98-mascot-lock");

    // Something unknown was saved, so it is Yuki.
    await page.evaluate(() => {
      localStorage.removeItem("yuki-lock");
      localStorage.setItem("yuki-cat", "x");
    });
    await page.emulateMedia({ colorScheme: "light" });
    await reopen(page);
    await drawn("Yuki", '[aria-label="Budget status"]');
    await settings(page, "Mascot");
    await cats.getByRole("button", { name: "Sumi" }).click();
    assert.deepEqual(await pressed(), ["Sumi"]);
    await shot(page, "99-mascots-light");
    await context.close();

    // Before there is a nickname, which is outside the app as well.
    const fresh = await open(server, "mascots", {
      firstOpen: true,
      init: () => localStorage.setItem("yuki-cat", "sumi"),
    });
    await startOn(fresh.page).waitFor();
    assert.ok(
      (await fresh.page.locator("main .yk").innerHTML()).includes(EARS.Sumi),
      "Sumi asks the questions",
    );
    await fresh.context.close();
    await server.stop();
  },

  /* Three of them, so they can run at the same time. */
  outfits1: () => outfitsMove(0),
  outfits2: () => outfitsMove(1),
  outfits3: () => outfitsMove(2),

  /** The longest date, the streak and the settings button share one row. */
  async longDate() {
    const server = await serve();
    const { page, context } = await open(server, "longDate", {
      date: "2026-09-30T09:00:00",
      width: 320,
      height: 640,
    });
    await load(
      page,
      { ...plan, until: "2026-10-09" },
      ["28", "29", "30"].map((d) => expense(d, `2026-09-${d}`, 1000)),
      [money("i", "2026-09-28", 100000)],
    );
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 640 });
      const heading = await page
        .getByRole("heading", { level: 1 })
        .boundingBox();
      const streak = await page
        .getByText("days in a row logged")
        .locator("..")
        .boundingBox();
      const button = await page
        .getByRole("button", { name: "Settings" })
        .boundingBox();
      assert.ok(
        streak.x + streak.width <= button.x &&
          heading.x + heading.width <= streak.x,
        `Today's header overlaps at ${width}px`,
      );
      assert.ok(await fitsAcross(page), `Today scrolls sideways at ${width}px`);
      await shot(page, `38-long-date-${width}`);
    }
    await context.close();
    await server.stop();
  },

  /** Text that is only a little too wide gets smaller instead of breaking onto a second line. */
  async narrowPhone() {
    const server = await serve();
    const { page, context } = await open(server, "narrowPhone", {
      date: "2026-12-26T14:00:00",
      width: 360,
      height: 760,
      nickname: "James",
    });
    const hello = page.getByText("Good afternoon, James!");
    for (const width of [360, 390, 360]) {
      await page.setViewportSize({ width, height: 760 });
      await bubbleShown(page);
      assert.ok(await onOneLine(hello), `the greeting fits at ${width}px`);
      const gap = await page.evaluate(
        () =>
          document
            .querySelector('[aria-label="Budget status"] [role=status]')
            .parentElement.getBoundingClientRect().top -
          document
            .querySelector("[aria-label=Settings]")
            .getBoundingClientRect().bottom,
      );
      assert.ok(gap >= 12, `the bubble is ${gap}px from the buttons`);
      assert.ok(await fitsAcross(page), `Today scrolls sideways at ${width}px`);
    }
    await shot(page, "41-narrow-phone");
    // Some phones color their own bars from the manifest, so it has to match the page.
    const manifest = JSON.parse(
      await readFile(join("dist", "manifest.webmanifest"), "utf8"),
    );
    assert.equal(manifest.theme_color, "#f7f7f7");
    assert.equal(manifest.orientation, undefined, "it can be turned");
    await context.close();
    await server.stop();
  },

  async longNickname() {
    const server = await serve();
    const { page, context } = await open(server, "longNickname", {
      date: "2026-01-05T14:00:00",
      width: 320,
      height: 480,
      colorScheme: "dark",
      firstOpen: true,
    });
    await startOn(page).waitFor();
    assert.ok(await fitsAcross(page), "the question scrolls sideways at 320px");
    await shot(page, "28-small-start");
    await giveNickname(page, "W".repeat(20));
    await page.getByText("Good afternoon, WWW").waitFor();
    await shot(page, "29-long-nickname");
    assert.ok(
      await fitsAcross(page),
      "a long nickname scrolls Today sideways at 320px",
    );
    const inside = await page.evaluate(() => {
      const bubble = document.querySelector(
        '[aria-label="Budget status"] [role=status]',
      ).parentElement;
      return (
        bubble.scrollWidth <= bubble.clientWidth &&
        bubble.getBoundingClientRect().right <=
          document.documentElement.clientWidth
      );
    });
    assert.ok(inside, "a long nickname wraps inside the bubble");
    await context.close();
    await server.stop();
  },

  async records() {
    const server = await serve();
    const { page, context } = await open(server, "records", {
      date: "2026-01-05T09:00:00",
    });
    await page.getByText("Add the money you have").waitFor();
    await shot(page, "1-first-open");
    await page.getByRole("button", { name: "Add money" }).click();
    await pickCard(page, "Cash");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add money" })
      .click();
    await page.getByText("Enter an amount.").waitFor();
    await type(page, "1400");
    assert.equal(
      await picker(page.getByRole("dialog")).count(),
      0,
      "adding money never asks how long it should last",
    );
    await shot(page, "2-add-money");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add money" })
      .click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page
      .getByText("You have ₱1,400.00. Tell me how long it should last.")
      .waitFor();
    await shot(page, "2-choose-day");
    await picker(page).getByRole("button", { name: "7 days" }).click();
    await main(page, "₱200.00");

    await page.getByRole("button", { name: "Add expense" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add expense" })
      .click();
    await page.getByText("Choose a category.").waitFor();
    await type(page, "45.5");
    await page.getByRole("radio", { name: "Food" }).click();
    assert.equal(
      await page.getByText(/Enter an amount|Choose a category/).count(),
      0,
      "errors clear once fixed",
    );
    await page.getByLabel("Note (optional)").fill("<b>Lunch</b>");
    await shot(page, "3-add-expense");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add expense" })
      .dblclick();
    await main(page, "₱154.50");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(
      await page.getByRole("listitem").count(),
      1,
      "a double tap saves once",
    );
    await page.getByText("<b>Lunch</b>").waitFor();
    await add(page, "20", "Transport");
    await main(page, "₱134.50");
    await shot(page, "4-today");

    await page.getByRole("button", { name: /^Transport/ }).click();
    const amount = page.getByRole("dialog").getByLabel("Amount in pesos");
    assert.equal(await amount.inputValue(), "20");
    await amount.fill("30.25");
    await page.getByRole("button", { name: "Save changes" }).click();
    await main(page, "₱124.25");

    await page.getByRole("button", { name: /^Transport/ }).click();
    await page.getByRole("button", { name: "Delete expense" }).click();
    await main(page, "₱154.50");
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await shot(page, "5-undo-delete");
    await undo(page);
    await main(page, "₱124.25");
    await page.getByRole("button", { name: /^Transport/ }).click();
    await page.getByRole("button", { name: "Delete expense" }).click();
    await main(page, "₱154.50");
    await reopen(page);
    await main(page, "₱154.50");

    await settings(page, "Backup");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page
        .getByRole("button", { name: "Export" })
        .click()
        .then(() => noPassword(page)),
    ]);
    await fileSaved(page);
    assert.equal(file.suggestedFilename(), "budget-backup-2026-01-05.json");
    const text = await readFile(await file.path(), "utf8");
    const exported = JSON.parse(text);
    assert.equal(exported.expenses.length, 1);
    assert.equal(exported.nickname, "Kai");
    assert.equal(exported.expenses[0].amount, 4550);
    assert.equal(exported.incomes[0].amount, 140000);
    assert.equal(exported.plan.until, "2026-01-11");

    for (const bad of [
      "not json",
      JSON.stringify({
        ...exported,
        expenses: [
          exported.expenses[0],
          { ...exported.expenses[0], id: "x", amount: 1.5 },
        ],
      }),
    ]) {
      await page.getByLabel("Backup file").setInputFiles({
        name: "bad.json",
        mimeType: "application/json",
        buffer: Buffer.from(bad),
      });
      await page.getByText("Nothing was imported").waitFor();
      assert.equal(await page.getByRole("alertdialog").count(), 0);
    }
    await closeSettings(page);
    await main(page, "₱154.50");
    await add(page, "99", "School");
    await main(page, "₱55.50");
    await settings(page, "Backup");
    const good = {
      name: "good.json",
      mimeType: "application/json",
      buffer: Buffer.from(text),
    };
    await page.getByLabel("Backup file").setInputFiles(good);
    await shot(page, "6-confirm-import");
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Cancel" })
      .click();
    await closeSettings(page);
    await main(page, "₱55.50");
    await settings(page, "Backup");
    await page.getByLabel("Backup file").setInputFiles(good);
    await replaceRecords(page);
    await closeSettings(page);
    await main(page, "₱154.50");
    await reopen(page);
    await main(page, "₱154.50");
    await context.close();
    await server.stop();
  },

  async screensPhones() {
    await checkScreens("screensPhones", [
      ["small iPhone", 320, 568, 1],
      ["small Android", 360, 640, 1],
      ["iPhone", 390, 844, 1],
      ["large Android", 412, 915, 1],
      ["phone on its side", 844, 390, 1],
    ]);
  },
  async screensTablets() {
    await checkScreens("screensTablets", [
      ["half an iPad", 507, 1180, 1],
      ["open foldable", 673, 841, 2],
      ["iPad mini", 744, 1133, 2],
      ["iPad", 820, 1180, 2],
      ["iPad on its side", 1180, 820, 2],
    ]);
  },

  /** A form on an iPad: it can be turned, and pulled down like on a phone. */
  async tabletForms() {
    const server = await serve();
    const { page, context } = await open(server, "tabletForms", {
      width: 820,
      height: 1180,
    });
    await load(page, plan, [], oneGive);
    const form = page.getByRole("dialog", { name: "Add expense" });
    const settled = () =>
      form.evaluate((e) =>
        Promise.all(e.getAnimations().map((a) => a.finished)),
      );
    const centered = async (when) => {
      const { width, height } = page.viewportSize();
      await settled();
      const box = await form.boundingBox();
      assert.ok(
        Math.abs(box.x + box.width / 2 - width / 2) < 2 &&
          Math.abs(box.y + box.height / 2 - height / 2) < 2,
        `the form is in the middle ${when}: ${JSON.stringify(box)}`,
      );
    };
    const touch = await context.newCDPSession(page);
    const pull = async (by) => {
      const { x, y, width } = await form.boundingBox();
      const send = (type, at) =>
        touch.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: at === undefined ? [] : [{ x: x + width / 2, y: at }],
        });
      await send("touchStart", y + 30);
      for (let i = 1; i <= 8; i++) {
        await send("touchMove", y + 30 + (by * i) / 8);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(150); // held still, so it is not a flick
      const now = await form.boundingBox();
      assert.ok(Math.abs(now.y - y - by) < 3, "the form follows the finger");
      await send("touchEnd");
    };
    await page.getByRole("button", { name: "Add expense" }).click();
    await form.getByLabel("Amount in pesos").fill("45");
    await form.getByLabel("Note (optional)").fill("Lunch");
    await centered("at first");
    for (const [width, height] of [
      [1180, 820],
      [820, 1180],
    ]) {
      await page.setViewportSize({ width, height });
      await centered(`at ${width}x${height}`);
      assert.equal(await form.getByLabel("Amount in pesos").inputValue(), "45");
      assert.equal(
        await form.getByLabel("Note (optional)").inputValue(),
        "Lunch",
      );
    }
    await pull(60);
    await centered("after a small pull");
    await pull(500);
    await form.waitFor({ state: "detached" });

    await page
      .getByRole("button", { name: "Tell Yuki what you spent" })
      .click();
    const chat = page.getByRole("dialog");
    await chat.waitFor();
    await page.waitForTimeout(500);
    const box = await chat.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= 1180, "the chat fits");
    await shot(page, "95-ipad-chat");
    await context.close();
    await server.stop();
  },

  /** A backup with a password: made, refused with a wrong one, and opened. Then shared. */
  async backupPassword() {
    const server = await serve();
    const { page, context } = await open(server, "backupPassword", {
      date: "2026-01-05T09:00:00",
      width: 320,
      height: 568,
      init: () => {
        navigator.canShare = () => true;
        navigator.share = async ({ files }) => {
          window.sharedAfterTap = navigator.userActivation.isActive;
          window.shared = await files[0].text();
        };
      },
    });
    await load(page, plan, [expense("a", "2026-01-05", 4550)]);
    const before = await page.getByTestId("main-number").textContent();
    await settings(page, "Backup");
    const kept = () =>
      page.evaluate(() => localStorage.getItem("yuki-last-backup"));
    await page.evaluate(() => localStorage.removeItem("yuki-last-backup"));
    const ask = page.getByRole("dialog", { name: "Protect this backup?" });
    const type = async (first, second) => {
      await ask.getByLabel("Password", { exact: true }).fill(first);
      await ask.getByLabel("Type it again").fill(second);
      await ask.getByRole("button", { name: "Protect", exact: true }).click();
    };

    await page.getByRole("button", { name: "Export" }).click();
    await type("short", "short");
    await ask.getByText("Use at least 8 characters.").waitFor();
    await type("yuki likes tuna", "yuki likes tuba");
    await ask.getByText("Those didn't match.").waitFor();
    assert.ok(
      await ask.evaluate(
        (e) =>
          e.scrollWidth <= e.clientWidth &&
          e.getBoundingClientRect().bottom <= innerHeight,
      ),
      "the question fits a small phone",
    );
    await shot(page, "92-protect-backup");
    await ask.getByRole("button", { name: "Cancel" }).click();
    await ask.waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Export" }).click();
    assert.equal(
      await ask.getByLabel("Password", { exact: true }).inputValue(),
      "",
      "a cancelled password is forgotten",
    );
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      type("yuki likes tuna", "yuki likes tuna"),
    ]);
    await fileSaved(page);
    assert.notEqual(await kept(), null);
    const text = await readFile(await file.path(), "utf8");
    assert.ok(!/expenses|Food|4550|tuna/.test(text), "nothing can be read");

    await closeSettings(page);
    await add(page, "20", "School");
    await settings(page, "Backup");
    const choose = (body) =>
      page.getByLabel("Backup file").setInputFiles({
        name: "b.json",
        mimeType: "application/json",
        buffer: Buffer.from(body),
      });
    await choose(text);
    const unlock = page.getByRole("dialog", {
      name: "This backup has a password",
    });
    const tryIt = async (password) => {
      await unlock.getByLabel("Password").fill(password);
      await unlock.getByRole("button", { name: "Open" }).click();
    };
    await tryIt("yuki likes tuba");
    await unlock.getByText("That didn't open it.").waitFor();
    assert.equal(await page.getByRole("alertdialog").count(), 0);
    await shot(page, "93-wrong-password");
    await tryIt("yuki likes tuna");
    await replaceRecords(page);
    await closeSettings(page);
    await main(page, before);

    await settings(page, "Backup");
    await page.getByRole("button", { name: "Share a backup" }).click();
    await type("yuki likes tuna", "yuki likes tuna");
    await page.getByRole("button", { name: "Share the file" }).click();
    await page.waitForFunction(() => window.shared);
    assert.ok(await page.evaluate(() => window.sharedAfterTap));
    assert.ok(JSON.parse(await page.evaluate(() => window.shared)).protected);
    await page.evaluate(() => (window.shared = undefined));
    await page.getByRole("button", { name: "Share a backup" }).click();
    await noPassword(page);
    await page.waitForFunction(() => window.shared);
    assert.equal(
      JSON.parse(await page.evaluate(() => window.shared)).expenses.length,
      1,
    );
    await context.close();
    await server.stop();
  },

  // Logging and asking by typing to Yuki.
  async chat() {
    const server = await serve();
    const { page, context } = await open(server, "chat", {
      date: "2026-01-05T09:00:00",
    });
    assert.equal(
      await page.getByRole("button", { name: /Tell Yuki/ }).count(),
      0,
      "money comes first",
    );
    await load(
      page,
      {
        ...plan,
        setAside: [{ id: "b", name: "Boarding house", amount: 20000 }],
      },
      [],
    );
    await main(page, "₱80.00");
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    assert.equal(
      await page.getByText("Can I afford this?").count(),
      0,
      "the chat answers this now",
    );
    const chat = page.getByRole("dialog"),
      log = chat.getByRole("log"),
      box = chat.getByLabel("Message to Yuki");
    const number = (text) =>
      chat.getByTestId("chat-number").filter({ hasText: text }).waitFor();
    const say = async (text) => {
      await box.fill(text);
      await page.keyboard.press("Enter");
    };
    const yuki = (look) => chat.locator(look).first().waitFor();
    await yuki(".yk-talking .p-wave");
    await page.waitForFunction(
      () => document.activeElement?.id === "tell-yuki",
    );
    await box.fill("jeep");
    await yuki(".yk-typing .yk-listen");
    await say("jeep 26, <b>lunch</b> 20 gcash");
    await yuki(".yk-talking .yk-happy");
    await log.getByText("Logged both. ₱34.00 left today.").waitFor();
    await log.getByRole("button", { name: /<b>lunch<\/b>/i }).waitFor();
    await number("₱34.00");
    await say("can I buy shoes 450?");
    await log.getByText("You can, but it's over today's limit").waitFor();
    await yuki(".yk-alert");
    await number("₱34.00");
    await shot(page, "30-chat");
    await log
      .getByRole("button", { name: "I bought it, log ₱450.00" })
      .dblclick();
    await log
      .getByText(/Logged\. You're ₱416\.00 over today's limit/)
      .waitFor();
    assert.equal(
      await log.getByRole("button", { name: /^Shoes/ }).count(),
      1,
      "a double tap logs once",
    );
    await yuki(".yk-worried");
    assert.equal(
      await log.getByRole("button", { name: /I bought it/ }).count(),
      0,
    );
    await number("₱416.00");
    await shot(page, "31-chat-over");

    // Editing and deleting from the chat comes back to it.
    await log.getByRole("button", { name: /^Shoes/ }).click();
    await chat.getByRole("button", { name: "Delete expense" }).click();
    assert.equal(
      await chat.locator(".p-wave").count(),
      0,
      "Yuki only waves when the chat is opened",
    );
    await log.getByText("Deleted", { exact: true }).waitFor();
    await number("₱34.00");
    // Undo works while the chat is open, and leaves it open.
    await undo(page);
    await number("₱416.00");
    await log.getByRole("button", { name: /^Shoes/ }).click();
    await chat.getByRole("button", { name: "Delete expense" }).click();
    await number("₱34.00");

    // Never logged as spending: money coming in, moves, unclear prices.
    for (const [text, reply] of [
      ["got 500 from papa", "money you got"],
      ["transfer 50 cash to gcash", "Moving money"],
      ["2 coffee 90", "more than one number"],
      ["how much is left?", "You have ₱34.00 left today"],
      ["2 weeks", "go to the Money tab"],
    ]) {
      await say(text);
      await log.getByText(reply).waitFor();
      if (reply === "more than one number") await yuki(".yk-think");
    }
    await number("₱34.00");
    await say("can I buy gum 5?");
    await yuki(".yk-love");
    await chat.locator(".yk-love").waitFor({ state: "detached" }); // and then rests again

    // A bill already set aside is paid from there, so the daily amount does not move.
    await say("boarding 200 gcash");
    await log.getByRole("button", { name: "Pay Boarding house" }).click();
    assert.equal(await chat.getByLabel("Amount in pesos").inputValue(), "200");
    assert.ok(await chat.getByRole("radio", { name: "Boarding" }).isChecked());
    assert.ok(await chat.getByRole("radio", { name: "GCash" }).isChecked());
    await chat.getByRole("button", { name: "Mark as paid" }).click();
    await log.waitFor();
    await log
      .getByRole("button", { name: "Pay Boarding house" })
      .waitFor({ state: "detached" });
    await shot(page, "32-chat-bill");
    await page.getByRole("button", { name: "Close" }).click();
    await chat.waitFor({ state: "hidden" });
    assert.equal(await page.getByRole("listitem").count(), 3);
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    await log.getByText("Logged both. ₱34.00 left today.").waitFor(); // the conversation is still there
    await say("yesterday snacks 5");
    await log.getByRole("button", { name: /Snacks.*Jan 4, 2026/ }).waitFor();
    await say("how much did I spend today");
    await log.getByText("You spent ₱246.00 today.").waitFor();
    await page.getByRole("button", { name: "Close" }).click();
    for (const name of ["Insights", "History", "Money"]) {
      await tab(page, name);
      await page.getByRole("button", { name: /Tell Yuki/ }).waitFor();
    }
    await shot(page, "34-chat-bar");
    // The end of the longest tab is not hidden behind the bar.
    const clear = await page.evaluate(() => {
      scrollTo(0, document.body.scrollHeight);
      const bar = document.querySelector("[data-bar]").getBoundingClientRect();
      const last = [...document.querySelectorAll("main button")]
        .filter((b) => b.offsetParent)
        .at(-1)
        .getBoundingClientRect();
      return bar.top - last.bottom;
    });
    assert.ok(clear >= 0, `the bar covers the last button by ${-clear}px`);
    await context.close();
    await server.stop();
  },

  /** Voice typing, with a stand-in for the phone's speech service. */
  async chatVoice() {
    const server = await serve();
    const voice = await open(server, "chatVoice", {
      date: "2026-01-05T09:00:00",
      init: () => {
        window.said = [];
        window.SpeechRecognition = window.webkitSpeechRecognition = class {
          start() {
            window.said.push(this.lang);
            window.speech = this;
            setTimeout(() => this.onstart?.());
          }
          stop() {
            setTimeout(() => this.onend?.());
          }
          abort() {
            window.aborted = true;
            this.stop();
          }
          hear(...texts) {
            this.onresult({
              results: texts.map((transcript) => [{ transcript }]),
            });
          }
          fail(error) {
            this.onerror({ error });
            this.onend();
          }
        };
      },
    });
    await load(voice.page, plan, []);
    await voice.page.getByRole("button", { name: /Tell Yuki/ }).click();
    const heard = voice.page.getByRole("dialog"),
      speak = heard.getByRole("button", { name: "Speak" }),
      typed = heard.getByLabel("Message to Yuki");
    await speak.click();
    await heard.locator(".yk-listen").waitFor();
    assert.equal(await heard.locator(".yk-typing").count(), 0);
    await voice.page.evaluate(() =>
      window.speech.fail("language-not-supported"),
    );
    assert.deepEqual(await voice.page.evaluate(() => window.said), [
      "en-PH",
      "en-US",
    ]);
    await voice.page.evaluate(() => window.speech.hear("jeep twenty"));
    await voice.page.evaluate(() =>
      window.speech.hear("jeep twenty six", "lunch 30"),
    );
    await shot(voice.page, "35-chat-listening");
    await heard.getByRole("button", { name: "Stop listening" }).click();
    assert.equal(await typed.inputValue(), "jeep twenty six lunch 30");
    assert.equal(
      await heard.getByText(/Logged/).count(),
      0,
      "nothing is logged until it is sent",
    );
    await heard.getByRole("button", { name: "Send" }).click();
    await heard.getByText("Logged both. ₱44.00 left today.").waitFor();
    for (const [error, reply] of [
      ["no-speech", "didn't hear"],
      ["not-allowed", "Allow it in"],
      ["service-not-allowed", "isn't available here"],
    ]) {
      await speak.click();
      await voice.page.evaluate((e) => window.speech.fail(e), error);
      await heard.getByText(reply).waitFor();
    }
    await speak.click();
    await voice.page.evaluate(() => {
      window.aborted = false;
    });
    await heard.getByRole("button", { name: "Close" }).click();
    await voice.page.waitForFunction(() => window.aborted); // closing turns the microphone off
    await voice.context.close();
    await server.stop();
  },

  /** Small phone, dark, largest text users pick: nothing wider than the screen, the box stays in view. */
  async chatSmall() {
    const server = await serve();
    const small = await open(server, "chatSmall", {
      date: "2026-01-05T09:00:00",
      width: 320,
      height: 480,
      colorScheme: "dark",
    });
    await load(
      small.page,
      plan,
      [
        expense("a", "2026-01-04", 2600, "Transport", "Jeep"),
        expense("c", "2026-01-03", 2600, "Transport", "Jeep"),
      ],
      [money("i", "2026-01-01", 123456789)],
    );
    await small.page.getByRole("button", { name: /Tell Yuki/ }).click();
    await small.page
      .getByRole("dialog")
      .getByRole("button", { name: /^Jeep ₱26/ })
      .click();
    await small.page.getByText(/^Logged\./).waitFor();
    await small.page
      .getByLabel("Message to Yuki")
      .fill(
        "can I buy a very long thing with a name that keeps going on 1,234,567?",
      );
    await small.page.getByRole("button", { name: "Send" }).click();
    await small.page.getByText(/short, without touching/).waitFor();
    await shot(small.page, "33-chat-small");
    const fit = await small.page.evaluate(() => {
      const d = document.querySelector("[role=dialog]"),
        b = document.getElementById("tell-yuki").getBoundingClientRect();
      return {
        wide: d.scrollWidth - d.clientWidth,
        bottom: innerHeight - b.bottom,
        tall: d.scrollHeight - d.clientHeight,
      };
    });
    assert.ok(
      fit.wide <= 0 && fit.bottom >= 0 && fit.tall <= 0,
      JSON.stringify(fit),
    );
    await small.context.close();
    await server.stop();
  },

  /** Fixing, undoing and following up in the chat, without opening a form. */
  async chatFixes() {
    const server = await serve();
    const { page, context } = await open(server, "chatFixes", {
      date: "2026-01-05T09:00:00",
    });
    await load(page, plan, []);
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    const chat = page.getByRole("dialog"),
      log = chat.getByRole("log"),
      box = chat.getByLabel("Message to Yuki"),
      undoIt = log.getByRole("button", { name: "Undo", exact: true });
    const say = async (text) => {
      await box.fill(text);
      await page.keyboard.press("Enter");
    };
    const card = (text) => log.getByRole("button", { name: text });
    const saved = () =>
      page.evaluate(
        () =>
          new Promise((done) => {
            const open = indexedDB.open("self-daily-budget-planner");
            open.onsuccess = () => {
              const all = open.result
                .transaction("expenses")
                .objectStore("expenses")
                .getAll();
              all.onsuccess = () => {
                open.result.close();
                done(all.result.map((e) => `${e.note} ${e.amount}`).sort());
              };
            };
          }),
      );

    await say("undo");
    await log.getByText("Nothing to undo here.").waitFor();
    await say("jeep 26");
    await log.getByText(/^Logged\./).waitFor();
    assert.equal(await undoIt.count(), 0, "logging has no Undo button");
    await say("make it 30");
    await log.getByText("Changed Jeep from ₱26.00 to ₱30.00.").waitFor();
    assert.deepEqual(await saved(), ["Jeep 3000"]);
    await shot(page, "36-chat-changed");
    await undoIt.dblclick();
    await log.getByText("Put back.", { exact: true }).waitFor();
    assert.equal(await undoIt.count(), 0, "Undo is gone once used");
    assert.deepEqual(await saved(), ["Jeep 2600"]);

    await say("delete that");
    await log.getByText("Deleted Jeep, ₱26.00.").waitFor();
    await log.getByText("Deleted", { exact: true }).first().waitFor();
    assert.deepEqual(await saved(), []);
    await say("undo");
    await log.getByText("Put back.", { exact: true }).nth(1).waitFor();
    await log
      .getByText("Deleted", { exact: true })
      .waitFor({ state: "detached" });
    assert.deepEqual(await saved(), ["Jeep 2600"]);

    // Two fit, so it asks. A double tap on one deletes only that one.
    await say("jeep 13");
    await log
      .getByText(/^Logged\./)
      .nth(1)
      .waitFor();
    await say("delete jeep");
    await log.getByText("Which one should I delete?").waitFor();
    await shot(page, "37-chat-which");
    await log.getByRole("button", { name: "Jeep ₱13.00, today" }).dblclick();
    await log.getByText("Deleted Jeep, ₱13.00.").waitFor();
    assert.deepEqual(await saved(), ["Jeep 2600"]);
    assert.equal(
      await log.getByRole("button", { name: /^Jeep ₱.*today$/ }).count(),
      0,
      "the choice is gone once made",
    );

    // Undo leaves alone what was changed in its form since.
    await say("change jeep to 40");
    await log.getByText("Changed Jeep from ₱26.00 to ₱40.00.").waitFor();
    await card(/^Jeep.*₱40\.00.*Edit/)
      .last()
      .click();
    await chat.getByLabel("Amount in pesos").fill("50");
    await chat.getByRole("button", { name: "Save" }).click();
    await log.waitFor();
    await undoIt.last().click();
    await log.getByText("That was changed after, so I left it.").waitFor();
    assert.deepEqual(await saved(), ["Jeep 5000"]);

    await say("how much did I spend on jeep?");
    await log.getByText("You spent ₱50.00 on “jeep” this month.").waitFor();
    await say("and yesterday?");
    await log
      .getByText(/“jeep” in what you logged yesterday|logged yesterday/)
      .waitFor();
    await say("lunch");
    await log.getByText(/^How much is it\?/).waitFor();
    await say("65");
    await card(/^Lunch.*₱65\.00/).waitFor();
    await say("oops");
    await log.getByText(/^What should I change\?/).waitFor();

    // A reply that is not what was bought is never saved, only offered.
    await say("50");
    await log.getByText("What was the ₱50.00 for?").waitFor();
    await say("never mind");
    await log.getByText("Okay, I didn't log anything.").waitFor();
    const kept = await saved();
    await say("90");
    await log.getByText("What was the ₱90.00 for?").waitFor();
    await say("wrapper");
    await log.getByText("Tap below if “Wrapper” is what").waitFor();
    assert.deepEqual(await saved(), kept, "nothing is saved before the tap");
    await shot(page, "41-chat-confirm");
    await log
      .getByRole("button", { name: "I bought it, log ₱90.00" })
      .dblclick();
    await card(/^Wrapper.*₱90\.00/).waitFor();
    assert.deepEqual(await saved(), [...kept, "Wrapper 9000"].sort());
    await say("undo");
    await log.getByText("Deleted Wrapper, ₱90.00.").waitFor();
    await say("change lunch to 66");
    await log.getByText("Changed Lunch from ₱65.00 to ₱66.00.").waitFor();

    // Two lists to choose from: once the newer one is answered, the older one stays closed.
    for (const i of [0, 1]) {
      await say("tea 20");
      await card(/^Tea.*₱20\.00/)
        .nth(i)
        .waitFor();
    }
    const ask = "Which one should I delete?";
    const asked = await log.getByText(ask).count();
    for (const i of [0, 1]) {
      await say("delete tea");
      await log
        .getByText(ask)
        .nth(asked + i)
        .waitFor();
    }
    const choices = log.getByRole("button", { name: "Tea ₱20.00, today" });
    assert.equal(await choices.count(), 2, "only the newest can be answered");
    await choices.first().click();
    await log.getByText("Deleted Tea, ₱20.00.").waitFor();
    assert.equal(await choices.count(), 0, "the older list stays closed");
    // Tapping Undo ends a price that was asked for.
    await say("dinner");
    await log.getByText("like “dinner 65”").waitFor();
    const back = log.getByText("Put back.", { exact: true });
    const before = await back.count();
    await undoIt.last().click();
    await back.nth(before).waitFor();
    await say("80");
    await log.getByText("What was the ₱80.00 for?").waitFor();
    await say("never mind");
    await log.getByText("Okay, I didn't log anything.").nth(1).waitFor();
    await say("change lunch to 66");
    await log.getByText("Lunch is already like that.").waitFor();

    await say("blah blah");
    await log.getByText(/^I didn't get that\./).waitFor();
    await chat.locator(".yk-think").first().waitFor();
    await shot(page, "38-chat-lost");
    await log.getByRole("button", { name: "Will my money last?" }).click();
    await log.getByText(/^I need at least 3 days of spending/).waitFor();
    await say("hi");
    await chat.locator(".p-wave").first().waitFor();
    await log.getByText("Hi, Kai! What did you buy today?").waitFor();
    // It remembers after the chat was closed.
    await chat.getByRole("button", { name: "Close" }).click();
    await chat.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    await say("make it 70");
    await log.getByText("Changed Lunch from ₱66.00 to ₱70.00.").waitFor();
    await context.close();
    await server.stop();
  },

  /** An imported backup replaces the records, so what was said about the old ones is gone. */
  async chatImport() {
    const server = await serve();
    const { page, context } = await open(server, "chatImport", {
      date: "2026-01-05T09:00:00",
      width: 320,
      height: 568,
      colorScheme: "dark",
    });
    await load(page, plan, []);
    const chat = page.getByRole("dialog"),
      log = chat.getByRole("log"),
      box = chat.getByLabel("Message to Yuki");
    const openChat = () =>
      page.getByRole("button", { name: /Tell Yuki/ }).click();
    const say = async (text) => {
      await box.fill(text);
      await page.keyboard.press("Enter");
    };
    const long = "a very long thing with a name that keeps going on";
    await openChat();
    for (const [i, price] of ["26", "1,234"].entries()) {
      await say(`${long} ${price}`);
      await log
        .getByText(/^Logged\./)
        .nth(i)
        .waitFor();
    }
    await say(`delete ${long}`);
    await log.getByText("Which one should I delete?").waitFor();
    const fits = async (what) =>
      assert.ok(
        await log.evaluate((e) => e.scrollWidth <= e.clientWidth),
        `${what} is wider than the screen`,
      );
    await fits("the list to choose from");
    await shot(page, "39-chat-which-small");
    await say("blah blah");
    await log.getByRole("button", { name: "How much is left?" }).waitFor();
    await fits("what can be asked");
    await shot(page, "40-chat-lost-small");
    await chat.getByRole("button", { name: "Close" }).click();
    await chat.waitFor({ state: "hidden" });
    await load(page, plan, []);
    await openChat();
    await log.getByText(/^Tell me what you spent/).waitFor();
    assert.equal(await log.getByText(/blah|Logged/).count(), 0);
    await say("undo");
    await log.getByText("Nothing to undo here.").waitFor();
    await context.close();
    await server.stop();
  },

  // Yuki's tip on Insights, History and Money, only when there is something to say.
  async tips() {
    const server = await serve();
    const sizes = [
      [390, 844],
      [320, 568],
    ];
    await Promise.all(
      sizes.map(async ([width, height]) => {
        const { page, context } = await open(server, `tips-${width}`, {
          date: "2026-01-05T09:00:00",
          width,
          height,
        });
        const tip = page.getByLabel("Yuki's tip");
        await tab(page, "Insights");
        await page.locator("main .p-sleep").waitFor();
        assert.equal(await tip.count(), 0, "no tip without records");

        await load(page, plan, []);
        await tab(page, "Insights");
        await tip.getByText("Log what you buy").waitFor();
        assert.equal(await page.locator("main .yk").count(), 1, "one Yuki");
        await load(
          page,
          {
            ...plan,
            setAside: [
              {
                id: "b",
                name: "A bill with quite a long name",
                amount: 20000,
                due: "2026-01-06",
              },
            ],
          },
          [
            expense("a", "2026-01-05", 2600, "Transport", "Jeep"),
            expense("s", "2026-01-03", 60000, "Personal", "Shoes"),
          ],
        );
        for (const [name, text] of [
          ["Insights", "Let's slow down"],
          ["Money", "due tomorrow"],
        ]) {
          await tab(page, name);
          await tip.getByText(text).waitFor();
          await shot(page, `60-tip-${name.toLowerCase()}-${width}`);
          const fit = await page.evaluate(() => {
            const bubble = document
              .querySelector('[aria-label="Yuki\'s tip"] p')
              .parentElement.getBoundingClientRect();
            const button = document
              .querySelector('[aria-label="Settings"]')
              .getBoundingClientRect();
            return {
              clear: bubble.top - button.bottom,
              wide:
                document.documentElement.scrollWidth -
                document.documentElement.clientWidth,
            };
          });
          assert.ok(
            fit.clear >= 0 && fit.wide <= 0,
            `${name} at ${width}px: ${JSON.stringify(fit)}`,
          );
        }
        await tab(page, "History");
        const search = page.getByLabel("Search expenses");
        const top = async () => (await search.boundingBox()).y;
        const before = await top();
        assert.equal(await tip.count(), 0, "nothing to say about a full list");
        await search.fill("pizza");
        await tip.getByText("I can't find that").waitFor();
        assert.equal(await top(), before, "the search box stays in place");
        await shot(page, `60-tip-history-${width}`);
        await search.fill("jeep");
        await tip.waitFor({ state: "detached" });

        await load(page, plan, [expense("a", "2026-01-05", 2600)]);
        for (const name of ["Insights", "Money", "History"]) {
          await tab(page, name);
          await page.getByRole("heading", { name, exact: true }).waitFor();
          assert.equal(
            await page.locator("main .yk").count(),
            0,
            `${name} is quiet when all is well`,
          );
        }
        await context.close();
      }),
    );
    await server.stop();
  },

  // Money that comes in two gives, on days nobody knows in advance.
  async gives() {
    const server = await serve();
    const { page, context } = await open(server, "gives", {
      date: "2026-01-05T09:00:00",
    });
    await addMoney(page, "500", "1st give");
    await tab(page, "Money");
    const box = (name) =>
      page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name }) });
    await page.getByLabel("Still waiting for: name").fill("2nd give");
    await tab(page, "Today");
    await tab(page, "Money");
    assert.equal(
      await page.getByLabel("Still waiting for: name").inputValue(),
      "2nd give",
      "half-typed entries survive a tab switch",
    );
    await page.getByLabel("Still waiting for: amount").fill("500");
    await page
      .getByRole("button", { name: "Add to still waiting for" })
      .click();
    await box("Still waiting for").getByText("₱500.00").waitFor();
    await page
      .getByRole("group", { name: "How long" })
      .getByRole("button", { name: "14 days" })
      .click();
    await page.getByText("Set to last until").waitFor();
    await tab(page, "Today");
    await main(page, "₱35.71"); // 500 over 14 days, without the 2nd give
    await page
      .getByText("Still waiting for ₱500.00. Not counted yet.")
      .waitFor();

    await page.clock.setSystemTime(new Date("2026-01-08T09:00:00+08:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await page.getByText("Left for 11 days, until Jan 18").waitFor();
    await tab(page, "Money");
    await page.getByRole("button", { name: "Arrived: 2nd give" }).click();
    await pickCard(page, "Cash");
    assert.equal(
      await page.getByRole("dialog").getByLabel("Note (optional)").inputValue(),
      "2nd give",
    );
    assert.equal(
      await page.getByRole("dialog").getByLabel("Amount in pesos").inputValue(),
      "500",
    );
    assert.equal(
      await picker(page.getByRole("dialog")).count(),
      0,
      "money that arrived does not ask either",
    );
    await page.getByText("About ₱90.90 a day until Jan 18, 2026").waitFor(); // 1000 over 11 days
    await shot(page, "2-arrived");
    await finishMoney(page, "");
    await page
      .getByRole("button", { name: "Arrived: 2nd give" })
      .waitFor({ state: "detached" });
    await page.getByLabel("Bills to set aside: name").fill("Boarding");
    await page.getByLabel("Bills to set aside: amount").fill("340");
    await page
      .getByRole("button", { name: "Add to bills to set aside" })
      .click();
    await box("Bills to set aside").getByText("₱340.00").waitFor();
    await page.getByLabel("Savings in pesos").fill("110");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByText("Savings updated").last().waitFor();
    await page.waitForFunction(
      () => !document.querySelector(".z-\\[60\\] > div"),
    );
    await page.screenshot({ path: `${OUT}/17-money.png`, fullPage: true });
    await tab(page, "Today");
    await main(page, "₱50.00"); // (1000 - 340 - 110) over the 11 days to Jan 18

    await tab(page, "Money");
    await page.getByRole("button", { name: "Paid: Boarding" }).click();
    await page
      .getByRole("dialog")
      .getByRole("radio", { name: "Boarding" })
      .click();
    await page.getByRole("button", { name: "Mark as paid" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.equal(
      await page.getByRole("button", { name: "Paid: Boarding" }).count(),
      0,
    );
    await tab(page, "Today");
    await page.getByText("₱550.00").waitFor(); // money left is the same as before paying

    await tab(page, "Money");
    await box("Money you got")
      .getByRole("button", { name: /1st give/ })
      .click();
    await page.getByRole("dialog").getByLabel("Amount in pesos").fill("600");
    await page.getByRole("button", { name: "Save changes" }).click();
    await box("Money you got").getByText("+₱600.00").waitFor();
    await box("Money you got")
      .getByRole("button", { name: /1st give/ })
      .click();
    await page.getByRole("button", { name: "Delete money" }).click();
    await box("Money you got")
      .getByText("+₱600.00")
      .waitFor({ state: "detached" });
    await undo(page);
    await box("Money you got").getByText("+₱600.00").waitFor();
    await context.close();
    await server.stop();
  },

  /** Bills with a due day: added and changed on the Money tab, and listed on Today. */
  async due() {
    const server = await serve();
    const { page, context } = await open(server, "due", {
      date: "2026-01-05T09:00:00",
    });
    await load(page, { ...plan, savings: 10000 }, []);
    await main(page, "₱90.00"); // (1000 - 100) over 10 days
    const card = page.getByRole("region", { name: "Coming up" });
    assert.equal(await card.count(), 0, "no card without dated bills");

    const bills = page.locator("#bills");
    const addBill = async (name, amount, due) => {
      await page.getByLabel("Bills to set aside: name").fill(name);
      await page.getByLabel("Bills to set aside: amount").fill(amount);
      if (due) await page.getByLabel("Due (optional)").fill(due);
      await page
        .getByRole("button", { name: "Add to bills to set aside" })
        .click();
      await bills.getByRole("button", { name: `Paid: ${name}` }).waitFor();
    };
    await tab(page, "Money");
    await addBill("Boarding", "300");
    assert.equal(await page.getByLabel("Due (optional)").inputValue(), "");
    await tab(page, "Today");
    await main(page, "₱60.00"); // 100 saved and 300 held
    assert.equal(await card.count(), 0, "a bill without a day is not listed");

    // Setting a day later never changes what can be spent.
    await tab(page, "Money");
    const sheet = page.getByRole("dialog");
    const closed = () => sheet.waitFor({ state: "hidden" });
    await bills
      .getByRole("button", { name: "Add due date to Boarding" })
      .click();
    await sheet.getByRole("button", { name: "Save" }).click();
    await sheet.getByText("Choose a valid date.").waitFor();
    await sheet.getByLabel("When is Boarding due?").fill("2026-01-07");
    await shot(page, "60-due-sheet");
    await sheet.getByRole("button", { name: "Save" }).click();
    await closed();
    await bills.getByText("Jan 7, 2 days left").waitFor();
    await tab(page, "Today");
    await main(page, "₱60.00");
    await card.getByText("₱300.00 set aside").waitFor();

    await tab(page, "Money");
    await addBill("Load", "50", "2026-01-04");
    await bills.getByText("Jan 4, 1 day overdue").waitFor();
    await tab(page, "Today");
    await main(page, "₱55.00");
    const names = () =>
      card
        .getByRole("listitem")
        .evaluateAll((list) =>
          list.map((li) => li.querySelector(".truncate").textContent),
        );
    assert.deepEqual(await names(), ["Load", "Boarding"], "earliest first");
    await card.getByText("₱350.00 set aside").waitFor();
    await card.scrollIntoViewIfNeeded();
    await shot(page, "61-due-today");

    // The words follow the day while the app stays open.
    await page.clock.setSystemTime(new Date("2026-01-06T09:00:00+08:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await card.getByText("Due tomorrow").waitFor();
    await card.getByText("2 days overdue").waitFor();

    await card.getByRole("button", { name: /Load/ }).click();
    await sheet.getByRole("radio", { name: "Load/Data" }).click();
    await sheet.getByRole("button", { name: "Mark as paid" }).click();
    await closed();
    await card.getByText("₱300.00 set aside").waitFor();
    assert.deepEqual(await names(), ["Boarding"], "a paid bill leaves");

    await reopen(page);
    await tab(page, "Money");
    await bills
      .getByRole("button", { name: /Change when Boarding is due/ })
      .click();
    assert.equal(
      await sheet.getByLabel("When is Boarding due?").inputValue(),
      "2026-01-07",
      "the day is kept",
    );
    await sheet.getByRole("button", { name: "Remove due date" }).click();
    await closed();
    await bills
      .getByRole("button", { name: "Add due date to Boarding" })
      .waitFor();
    await tab(page, "Today");
    assert.equal(await card.count(), 0, "the card goes with the last day");

    // Undo stays within reach after the longest name.
    await page.setViewportSize({ width: 320, height: 640 });
    await tab(page, "Money");
    const longest = "W".repeat(
      await page
        .getByLabel("Bills to set aside: name")
        .evaluate((e) => e.maxLength),
    );
    await addBill(longest, "10");
    await page.waitForTimeout(600); // taps right after a save are ignored
    await bills.getByRole("button", { name: `Remove ${longest}` }).click();
    const button = page.getByRole("button", { name: "Undo", exact: true });
    await button.waitFor();
    await page.getByText(`${longest} added`).waitFor({ state: "detached" });
    await shot(page, "79-undo-long-name");
    const { x, width } = await button.boundingBox();
    assert.ok(x >= 0 && x + width <= 320, `Undo is at ${x} to ${x + width}`);
    await undo(page);
    await bills.getByRole("button", { name: `Paid: ${longest}` }).waitFor();
    await bills.getByRole("button", { name: `Remove ${longest}` }).click();
    await tab(page, "Today");

    // Many bills, long names and huge amounts on the smallest phone.
    await load(
      page,
      {
        ...plan,
        setAside: [
          ["a", "Boarding house rent and utilities", 123456789, "2026-01-08"],
          ["b", "Load", 5000, "2026-01-02"],
          ["c", "School fees", 250000, "2026-01-20"],
          ["d", "Contribution", 10000, "2026-02-01"],
        ].map(([id, name, amount, due]) => ({ id, name, amount, due })),
      },
      [],
      [money("i", "2026-01-05", 200_000_000)],
    );
    assert.equal(await card.getByRole("listitem").count(), 3);
    assert.ok(await fitsAcross(page), "Today scrolls sideways at 320px");
    await card.scrollIntoViewIfNeeded();
    await shot(page, "62-due-small");
    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "63-due-dark");
    await card.getByRole("button", { name: "See all 4 bills" }).click();
    await bills.waitFor();
    await page.waitForTimeout(500);
    const top = await bills.evaluate((e) => e.getBoundingClientRect().top);
    assert.ok(top >= 0 && top < 200, `the bills are at ${top}px`);
    assert.ok(await fitsAcross(page), "Money scrolls sideways at 320px");
    await shot(page, "64-due-money-small");
    await context.close();
    await server.stop();
  },

  /** Each wallet is a white or black card with its logo, and any balance stays readable inside it. */
  async days() {
    const server = await serve();
    const { page, context } = await open(server, "days", {
      date: "2026-01-05T09:00:00",
    });
    await load(page, plan, []);
    await main(page, "₱100.00");
    const row = page.getByRole("button", { name: /^How much each day needs/ });
    const sheet = page.getByRole("dialog", { name: "How much each day needs" });
    const closed = () => sheet.waitFor({ state: "hidden" });
    const says = (text) => row.getByText(text, { exact: true }).waitFor();
    const day = (name) => sheet.getByRole("group", { name });
    const mark = (name, kind) =>
      day(name).getByRole("button", { name: kind }).click();
    const opened = async () => {
      await tab(page, "Money");
      await row.click();
      await sheet.waitFor();
    };

    await tab(page, "Money");
    await says("All days the same");
    await opened();
    assert.equal(
      await sheet
        .getByRole("button", { name: "Make all days the same" })
        .count(),
      0,
      "nothing to undo yet",
    );
    await mark("Saturday", "Less");
    await mark("Sunday", "Less");
    await sheet.getByText("₱111.11", { exact: true }).first().waitFor(); // 2 of 18 shares
    assert.equal(await sheet.getByText("₱111.11", { exact: true }).count(), 5);
    assert.equal(await sheet.getByText("₱55.55", { exact: true }).count(), 2);

    // Nothing is kept without Save.
    await sheet.getByRole("button", { name: "Close" }).click();
    await closed();
    await says("All days the same");
    await tab(page, "Today");
    await main(page, "₱100.00");

    await opened();
    assert.equal(
      await day("Saturday")
        .getByRole("button", { name: "Normal" })
        .getAttribute("aria-pressed"),
      "true",
      "the form starts from what is saved",
    );
    await mark("Saturday", "Less");
    await mark("Sunday", "Less");
    await sheet.getByRole("button", { name: "Save" }).click();
    await closed();
    await says("Less: Sat, Sun.");
    await shot(page, "61-days-row");
    await tab(page, "Today");
    await main(page, "₱111.11");

    await addMoneyPreview(
      page,
      "100",
      /^About ₱110\.00 a day on average until Jan 14, 2026$/,
    );

    await reopen(page);
    await main(page, "₱111.11");
    await opened();
    await sheet.getByRole("button", { name: "Make all days the same" }).click();
    await sheet.getByRole("button", { name: "Save" }).click();
    await closed();
    await says("All days the same");
    await tab(page, "Today");
    await main(page, "₱100.00");
    await context.close();
    await server.stop();
  },

  // The largest amounts on the smallest phone.
  async smallDays() {
    const server = await serve();
    for (const colorScheme of ["light", "dark"]) {
      const small = await open(server, "smallDays", {
        date: "2026-01-05T09:00:00",
        width: 320,
        height: 640,
        colorScheme,
      });
      await load(
        small.page,
        {
          ...plan,
          days: ["less", "normal", "normal", "less", "normal", "more", "less"],
        },
        [],
        [money("i", "2026-01-05", 99999900)],
      );
      await tab(small.page, "Money");
      await small.page
        .getByRole("button", { name: /^How much each day needs/ })
        .click();
      const form = small.page.getByRole("dialog");
      await form.getByText("₱176,470.41", { exact: true }).waitFor(); // Friday: 3 of 17 shares
      assert.deepEqual(
        await form.evaluate((sheet) =>
          [sheet, ...sheet.querySelectorAll("*")]
            .filter((e) => e.scrollWidth > e.clientWidth && e.clientWidth)
            .map((e) => e.outerHTML.slice(0, 120)),
        ),
        [],
        `everything fits at 320px, ${colorScheme}`,
      );
      const close = await form
        .getByRole("button", { name: "Close" })
        .boundingBox();
      assert.equal(close.width, 44, "the close button keeps its size");
      const title = await form.getByRole("heading").evaluate((e) => {
        const text = document.createRange();
        text.selectNodeContents(e);
        return text.getBoundingClientRect().left;
      });
      const gap = title - (close.x + close.width);
      assert.ok(gap >= 8, `the title is ${gap}px from the close button`);
      assert.ok(await fitsAcross(small.page));
      await shot(small.page, `62-days-${colorScheme}`);
      await small.context.close();
    }
    await server.stop();
  },

  /** Tapping the wallet pops its cards up, and tapping a card adds money to it. */
  async openWallet() {
    const server = await serve();
    const { page, context, sheet, titled, closed, total, typed, gone } =
      await atWallet(server, "openWallet");
    await total("₱1,000.00");
    await closed.scrollIntoViewIfNeeded();
    await shot(page, "81-wallet-closed");

    await closed.click();
    await titled("Where does it go?").waitFor();
    const names = await sheet
      .getByRole("button", { name: /₱/ })
      .evaluateAll((list) => list.map((e) => e.innerText.split("\n")[0]));
    assert.deepEqual(names, ["Cash", "GCash", "Maya"]);
    await sheet.getByRole("button", { name: /^Cash.*₱1,000\.00/ }).waitFor();
    await shot(page, "82-wallet-open");
    await pickCard(page, "GCash");
    await titled("Add money to GCash").waitFor();
    await sheet.getByRole("button", { name: "Add money" }).click();
    await sheet.getByText("Enter an amount.").waitFor();
    await type(page, "500");
    await shot(page, "83-wallet-amount");
    await sheet.getByRole("button", { name: "Add money" }).dblclick();
    await gone();
    await page.getByText("₱500.00 added to GCash").waitFor();
    await total("₱1,500.00");
    assert.equal(
      await page.getByRole("button", { name: /\+₱500\.00/ }).count(),
      1,
      "a double tap adds it once",
    );
    assert.ok(
      await closed.evaluate((e) => e === document.activeElement),
      "the focus is back on the wallet",
    );

    // What was typed stays while changing cards, and is gone once the wallet is closed.
    await closed.click();
    await pickCard(page, "GCash");
    await type(page, "25");
    await sheet.getByLabel("Note (optional)").fill("Lola");
    await sheet.getByRole("button", { name: "Back" }).click();
    await titled("Where does it go?").waitFor();
    await pickCard(page, "Maya");
    await titled("Add money to Maya").waitFor();
    assert.equal(await typed(), "25");
    await sheet.getByRole("button", { name: "Fix balance" }).click();
    await titled("How much is in Maya?").waitFor();
    // Escape goes one step at a time.
    await page.keyboard.press("Escape");
    await titled("Add money to Maya").waitFor();
    assert.equal(await typed(), "25");
    assert.equal(
      await sheet.getByLabel("Note (optional)").inputValue(),
      "Lola",
    );
    await page.keyboard.press("Escape");
    await titled("Where does it go?").waitFor();
    await page.keyboard.press("Escape");
    await gone();
    await closed.click();
    await pickCard(page, "Maya");
    assert.equal(await typed(), "");
    // The dark area above the form goes back too.
    await page.waitForTimeout(400);
    await page.mouse.click(6, 200);
    await titled("Where does it go?").waitFor();
    await page.waitForTimeout(400);
    await page.mouse.click(6, 200);
    await gone();

    await closed.click();
    await pickCard(page, "GCash");
    await sheet.getByRole("button", { name: "Fix balance" }).click();
    await titled("How much is in GCash?").waitFor();
    assert.equal(await typed(), "500");
    for (let i = 0; i < 3; i++)
      await sheet.getByRole("button", { name: "Delete last digit" }).click();
    await type(page, "850");
    await shot(page, "84-wallet-fix");
    const seen = page.evaluate(
      () =>
        new Promise((done) => {
          const titles = new Set();
          const look = () => {
            const open = document.querySelector("[role=dialog]");
            if (!open) return done([...titles]);
            const pad = open.querySelector("[data-wallet-pad]");
            titles.add(
              `${open.querySelector("h2").textContent} ${pad.querySelector("[type=submit]").textContent}`,
            );
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    await sheet.getByRole("button", { name: "Update balance" }).click();
    await gone();
    assert.deepEqual(
      await seen,
      ["How much is in GCash? Update balance", "How much is in GCash? Saved"],
      "the form only shows a tick while it goes away",
    );
    await page.getByText("GCash updated").waitFor();
    await total("₱1,850.00");

    // The second tap of a double tap lands on what has just appeared, and must not count.
    const box = await closed.boundingBox();
    for (const y of [box.y + 20, box.y + box.height - 20]) {
      await page.mouse.click(box.x + 60, y);
      await page.mouse.click(box.x + 60, y, { delay: 5 });
      await page.waitForTimeout(500);
      await titled("Where does it go?").waitFor();
      await sheet.getByRole("button", { name: "Close" }).click();
      await gone();
    }

    // Closing it while the money is still on its way neither loses the money nor adds it again.
    await closed.click();
    await pickCard(page, "Cash");
    await type(page, "50");
    await sheet.getByRole("button", { name: "Add money" }).click();
    await page.locator("[data-flying]").waitFor();
    await sheet.getByRole("button", { name: "Back" }).click();
    await gone();
    await total("₱1,900.00");

    await context.close();
    await server.stop();
  },

  /** The rarer ways through the open wallet: from out of sight, when saving fails, and pulled down. */
  async walletRefused() {
    const server = await serve();
    const { page, context, sheet, titled, closed, total, typed, gone } =
      await atWallet(server, "walletRefused");
    // From further down the page, where the wallet is out of sight.
    await page
      .getByRole("main")
      .getByRole("button", { name: "Add money" })
      .evaluate((e) => e.scrollIntoView({ block: "start" }));
    await page.evaluate(() => window.scrollBy(0, 400));
    await page
      .getByRole("main")
      .getByRole("button", { name: "Add money" })
      .evaluate((e) => e.click());
    await pickCard(page, "Maya");
    await type(page, "7");

    // A phone that refuses to save keeps the form as it was.
    const before = problems.length;
    await page.evaluate(() => {
      const { add } = IDBObjectStore.prototype;
      window.saveAgain = () => (IDBObjectStore.prototype.add = add);
      IDBObjectStore.prototype.add = () => {
        throw new DOMException("refused by the check", "QuotaExceededError");
      };
    });
    await sheet.getByRole("button", { name: "Add money" }).click();
    await page.getByText("That was not saved.").waitFor();
    assert.equal(await typed(), "7");
    await titled("Add money to Maya").waitFor();
    await page.evaluate(() => window.saveAgain());
    // The app says so in the console, which would otherwise fail the checks.
    for (let i = problems.length; i-- > before;)
      if (problems[i].startsWith("walletRefused: ")) problems.splice(i, 1);
    await sheet.getByRole("button", { name: "Add money" }).click();
    await gone();
    await total("₱1,007.00");

    // Pulled down by its top, the form goes back one step.
    await page.evaluate(() => window.scrollTo(0, 0));
    await closed.click();
    await pickCard(page, "Cash");
    await page.waitForTimeout(700);
    const form = await page.locator("[data-wallet-pad]").boundingBox();
    const touch = await context.newCDPSession(page);
    const send = (type, y) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: 195, y }],
      });
    await send("touchStart", form.y + 8);
    for (let i = 1; i <= 8; i++) await send("touchMove", form.y + 8 + i * 40);
    await page.waitForTimeout(150);
    await send("touchEnd");
    await titled("Where does it go?").waitFor();
    await page.waitForTimeout(700);
    await pickCard(page, "Cash");
    await page.waitForTimeout(700);
    const again = await page.locator("[data-wallet-pad]").boundingBox();
    assert.ok(Math.abs(again.y - form.y) < 2, "the form is back in its place");
    await context.close();
    await server.stop();
  },

  /** Every page of the tour, on a common phone and on the smallest one. */
  async tour() {
    const server = await serve();
    const { page, context } = await open(server, "tour", {
      date: "2026-01-05T09:00:00",
      firstOpen: true,
    });
    const sheet = page.getByRole("dialog");
    await giveNickname(page, "Kai");
    await settings(page);
    await page.getByRole("button", { name: "Yuki's tour" }).click();
    // The tour, as it looks once each of its pages has finished moving. On the smallest phone nothing sticks out.
    const titles = [
      "Let me show you around",
      "Add money when you get it",
      "I do the math",
      "Some days need more",
      "Tap plus when you spend",
      "Or just tell me",
      "Plan ahead",
      "Make it yours",
      "Your records stay with you",
    ];
    for (const [i, title] of titles.entries()) {
      await page.getByRole("dialog", { name: title }).waitFor();
      await sheet.getByText(`${i + 1} of ${titles.length}`).waitFor();
      await page.waitForTimeout(2600);
      await page.screenshot({ path: `${OUT}/85-tour-${i + 1}.png` });
      await page.setViewportSize({ width: 320, height: 568 });
      await page.waitForTimeout(150);
      const out = await sheet.evaluate((e) =>
        [...e.querySelectorAll("[aria-hidden] *")]
          .filter((part) => {
            if (part.childElementCount || !part.textContent.trim())
              return false;
            const text = document.createRange();
            text.selectNodeContents(part);
            const { left, right } = text.getBoundingClientRect();
            return left < 0 || right > document.documentElement.clientWidth;
          })
          .map((part) => part.textContent),
      );
      assert.deepEqual(out, [], `cut off on "${title}" at 320px`);
      await page.screenshot({
        path: `${OUT}/86-tour-small-${i + 1}.png`,
        fullPage: true,
      });
      await page.setViewportSize({ width: 390, height: 844 });
      await sheet
        .getByRole("button", { name: /^(Show me|Next|Add my money)$/ })
        .click();
    }
    await page.getByRole("dialog", { name: "Where does it go?" }).waitFor();
    await context.close();
    await server.stop();
  },

  /** Every way to add money opens the wallet, and the app works as before once it is closed. */
  async waysIn() {
    const server = await serve();
    const { page, context } = await open(server, "waysIn", {
      date: "2026-01-05T09:00:00",
      firstOpen: true,
    });
    const sheet = page.getByRole("dialog");
    const asked = () =>
      page.getByRole("dialog", { name: "Where does it go?" }).waitFor();
    await giveNickname(page, "Kai");
    await settings(page);
    await page.getByRole("button", { name: "Yuki's tour" }).click();
    for (;;) {
      const next = sheet.getByRole("button", {
        name: /^(Show me|Next|Add my money)$/,
      });
      const last = (await next.innerText()) === "Add my money";
      await next.click();
      if (last) break;
      await page.waitForTimeout(300);
    }
    await asked();
    await pickCard(page, "GCash");
    await finishMoney(page, "1000");
    await page.getByText("₱1,000.00 added to GCash").waitFor();
    await picker(page).getByRole("button", { name: "7 days" }).click();
    await main(page, "₱142.85");

    // The chat is still sliding away as the wallet comes up.
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    await sheet.getByLabel("Message to Yuki").fill("allowance 500");
    await page.keyboard.press("Enter");
    await sheet.getByRole("button", { name: "Add money" }).click();
    await asked();
    await pickCard(page, "Maya");
    await finishMoney(page, "500");
    await main(page, "₱214.28");

    await addMoney(page, "7");
    await tab(page, "Money");
    await page
      .getByTestId("wallet-total")
      .filter({ hasText: "₱1,507.00" })
      .waitFor();
    // Money added before is still changed in a form of its own, with its wallet.
    await page.getByRole("button", { name: /\+₱500\.00/ }).click();
    await page.getByRole("dialog", { name: "Edit money" }).waitFor();
    assert.ok(await sheet.getByRole("radio", { name: "Maya" }).isChecked());
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.waitFor({ state: "detached" });
    await context.close();
    await server.stop();
  },

  /** With reduced motion everything is in its place at once. */
  async calmWallet() {
    const server = await serve();
    const { page, context } = await open(server, "calmWallet", {
      date: "2026-01-05T09:00:00",
      reducedMotion: "reduce",
    });
    await load(page, plan, []);
    await tab(page, "Money");
    const sheet = page.getByRole("dialog");
    const top = (locator) =>
      locator.evaluate((e) => e.getBoundingClientRect().top);
    await page.getByRole("button", { name: "Open your wallet" }).click();
    const card = page.locator("[data-card=GCash]");
    const first = await top(card);
    await page.waitForTimeout(400);
    assert.equal(await top(card), first, "the cards do not move");
    await pickCard(page, "GCash");
    await type(page, "5");
    await sheet.getByRole("button", { name: "Add money" }).click();
    await sheet.waitFor({ state: "detached" });
    assert.equal(
      await page.getByTestId("wallet-total").innerText(),
      "₱1,005.00",
    );

    // Held sideways there is too little height for the form, so it scrolls.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.getByRole("button", { name: "Open your wallet" }).click();
    await pickCard(page, "Maya");
    await type(page, "5");
    await sheet.getByRole("button", { name: "Add money" }).click();
    await sheet.waitFor({ state: "detached" });
    await context.close();
    await server.stop();
  },

  walletSmall: () => walletOn("walletSmall", 320, 568, "light"),
  walletMedium: () => walletOn("walletMedium", 375, 667, "dark"),
  walletLight: () => walletOn("walletLight", 390, 844, "light"),
  walletDark: () => walletOn("walletDark", 390, 844, "dark"),

  /** Bank accounts: added with a logo or a color, kept out of the daily amount when they are savings, and used like a wallet. */
  async banks() {
    const server = await serve();
    const { page, context, sheet, titled, closed, gone } = await atWallet(
      server,
      "banks",
    );
    const daily = async () => {
      await tab(page, "Today");
      const text = await page.locator("main").innerText();
      await tab(page, "Money");
      return text.match(/₱[\d,.]+/)[0];
    };
    /** What is typed can be seen while the keypad is. */
    const inSight = async (form) => {
      await sheet.getByRole("button", { name: "Delete last digit" }).hover();
      const { y, height } = await sheet
        .getByLabel("Amount in pesos")
        .boundingBox();
      const top = (await sheet.boundingBox()).y;
      assert.ok(y >= top && y + height < 844, `${form} shows its amount`);
    };
    const start = await daily();
    const adding = titled("Add bank account");
    const add = async (bank, kind, name) => {
      await page.getByRole("button", { name: "Add bank account" }).click();
      await adding.getByRole("radio", { name: bank }).click();
      if (name) await adding.getByLabel("Name").fill(name);
      await adding.getByRole("radio", { name: kind }).click();
      await adding.getByRole("button", { name: "Add account" }).click();
      await titled(name ?? bank).waitFor();
    };
    const fix = async (digits) => {
      await sheet.getByRole("button", { name: "Fix balance" }).click();
      await type(page, digits);
      await sheet.getByRole("button", { name: "Update balance" }).click();
      await gone();
    };

    await page.getByRole("button", { name: "Add bank account" }).click();
    await adding.getByRole("button", { name: "Add account" }).click();
    await adding.getByText("Choose a bank.").waitFor();
    await shot(page, "90-bank-add");
    await adding.getByRole("radio", { name: "Other bank" }).click();
    await adding.getByLabel("Name").fill("gcash");
    await adding.getByRole("button", { name: "Add account" }).click();
    await adding.getByText("You already have that one.").waitFor();
    await adding
      .getByRole("radio", { name: "Purple" })
      .scrollIntoViewIfNeeded();
    await shot(page, "91-bank-other");
    await adding.getByRole("button", { name: "Close" }).click();
    await gone();

    await add("BDO", /This is savings/);
    await shot(page, "92-bank-sheet");
    await fix("20000");
    assert.equal(await daily(), start, "savings do not change the day");
    await add("Security Bank", /I spend from this/);
    await fix("3000");
    const more = await daily();
    assert.notEqual(more, start, "a spending account does");
    await add("Other bank", /I spend from this/, "Kooperatiba Pera");
    await sheet.getByRole("button", { name: "Close" }).click();
    await gone();
    await page
      .getByTestId("bank-total")
      .filter({ hasText: "₱23,000.00" })
      .waitFor();
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert.ok(await fitsAcross(page), `Money fits at ${width}px`);
      await page
        .getByRole("heading", { name: "Bank accounts" })
        .evaluate((e) => e.scrollIntoView({ block: "start" }));
      await shot(page, `93-banks-${width}`);
    }

    // Expected money can go to a bank, from the open wallet.
    await closed.click();
    await titled("Where does it go?").waitFor();
    await page.waitForTimeout(400);
    await shot(page, "94-wallet-to-bank");
    await sheet.getByRole("button", { name: "To a bank account" }).click();
    await titled("Add money to Security Bank").waitFor();
    await type(page, "500");
    await shot(page, "95-bank-money");
    await sheet.getByRole("button", { name: "Add money" }).click();
    await gone();
    await page.getByText("₱500.00 added to Security Bank").waitFor();
    await page
      .getByRole("button", { name: /^Security Bank.*₱3,500/ })
      .waitFor();

    // Out of savings, so there is more for each day.
    const before = await daily();
    await page.getByRole("button", { name: "Move money", exact: true }).click();
    const pick = (group, name) =>
      sheet
        .getByRole("radiogroup", { name: group })
        .getByRole("radio", { name })
        .click();
    await pick("From", "BDO");
    await sheet.getByText(/Money in savings is held back/).waitFor();
    await type(page, "1000");
    await sheet.getByText(/adds ₱1,000.00 to the money you can/).waitFor();
    await inSight("Move money");
    await shot(page, "96-bank-move");
    await sheet.getByRole("button", { name: "Move money" }).click();
    await gone();
    assert.notEqual(await daily(), before, "moved money can be spent");

    // Switching what it is for, and removing only an empty one.
    await page.getByRole("button", { name: /^Security Bank ₱/ }).click();
    await sheet.getByText("You can remove this account once").waitFor();
    await sheet.getByRole("radio", { name: /This is savings/ }).click();
    await page.getByText("Security Bank is now held back").waitFor();
    await sheet.getByRole("button", { name: "Close" }).click();
    await gone();
    await page.getByRole("button", { name: /^Kooperatiba Pera ₱/ }).click();
    await sheet.getByRole("button", { name: "Remove account" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Remove" })
      .click();
    await gone();
    await page
      .getByRole("button", { name: /^Kooperatiba Pera ₱/ })
      .waitFor({ state: "detached" });

    // Paid from savings, so today still has as much.
    const today = await daily();
    await page.getByRole("button", { name: "Add expense" }).click();
    await type(page, "100");
    await sheet.getByRole("radio", { name: "Food" }).click();
    await sheet.getByRole("radio", { name: /^BDO/ }).click();
    await sheet.getByText("Paid from savings").waitFor();
    await inSight("Add expense");
    await sheet.getByLabel("Note (optional)").fill("Lunch");
    await sheet.getByRole("button", { name: "Add expense" }).click();
    await gone();
    await page.getByRole("button", { name: /^BDO ₱18,900/ }).waitFor();
    assert.equal(await daily(), today, "savings pay for it");

    await tab(page, "Insights");
    await page.getByRole("heading", { name: "Bank accounts" }).waitFor();
    await page
      .getByRole("heading", { name: "Cash and e-wallets" })
      .evaluate((e) => e.scrollIntoView({ block: "center" }));
    await shot(page, "97-insights-banks");
    await tab(page, "History");
    await page.getByText("Lunch").waitFor();
    await page.getByLabel("Wallet", { exact: true }).selectOption("BDO");
    await page.getByText("Lunch").waitFor();
    await page.getByLabel("Wallet", { exact: true }).selectOption("Cash");
    await page.getByText("Lunch").waitFor({ state: "detached" });
    await context.close();
    await server.stop();
  },

  async walletPicker() {
    const server = await serve();
    const { page, context } = await open(server, "walletPicker", {
      date: "2026-01-05T09:00:00",
    });
    await load(page, plan, []);
    await tab(page, "Money");
    const sheet = page.getByRole("dialog");
    // The rows of Insights still ask for the balance directly.
    await tab(page, "Insights");
    await page.getByRole("button", { name: /^GCash/ }).click();
    await page.getByRole("dialog", { name: "How much is in GCash?" }).waitFor();
    await type(page, "850");
    await sheet.getByRole("button", { name: "Update balance" }).click();
    await sheet.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: /^GCash.*₱850\.00/ }).waitFor();
    await tab(page, "Money");

    // Every wallet's name fits its button in the forms.
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 700 });
      await page
        .getByRole("button", { name: "Move money", exact: true })
        .click();
      const names = await sheet
        .getByRole("radiogroup", { name: "From" })
        .getByRole("radio")
        .evaluateAll((list) =>
          list.map((e) => {
            const text = document.createRange();
            text.selectNodeContents(e);
            const { left, right } = text.getBoundingClientRect();
            const box = e.getBoundingClientRect();
            return left >= box.left + 1 && right <= box.right - 1
              ? "fits"
              : `${e.textContent}: ${right - left} in ${box.width}`;
          }),
        );
      assert.deepEqual(names, Array(3).fill("fits"), `wallets at ${width}px`);
      await shot(page, `67-wallet-picker-${width}`);
      await sheet.getByRole("button", { name: "Close" }).click();
      await sheet.waitFor({ state: "hidden" });
    }
    await context.close();
    await server.stop();
  },

  /** Every icon and name on the bar and on the colored top of Today can be read, in both themes and over the budget. */
  async contrast() {
    const server = await serve();
    const look = async (scheme) => {
      const { page, context } = await open(server, `contrast-${scheme}`, {
        date: "2026-01-05T09:00:00",
        colorScheme: scheme,
      });
      const weakest = (inside, on) =>
        page.evaluate(
          ([inside, on]) => {
            const light = (color) => {
              const [x, y, z] = color
                .match(/[\d.]+/g)
                .slice(0, 3)
                .map((c) => c / 255)
                .map((c) =>
                  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
                );
              return 0.2126 * x + 0.7152 * y + 0.0722 * z;
            };
            // Through glass there can be anything behind, from black to white.
            const [r, g, b, a = 1] = getComputedStyle(
              document.querySelector(on),
            )
              .backgroundColor.match(/[\d.]+/g)
              .map(Number);
            const backs = [0, 255].map((behind) =>
              light([r, g, b].map((c) => c * a + behind * (1 - a)).join(" ")),
            );
            const found = [...document.querySelectorAll(inside)].flatMap(
              (e) => {
                const front = light(getComputedStyle(e).color);
                return backs.map(
                  (back) =>
                    (Math.max(front, back) + 0.05) /
                    (Math.min(front, back) + 0.05),
                );
              },
            );
            return found.length ? Math.min(...found) : 0;
          },
          [inside, on],
        );
      const readable = async (when) => {
        await page.waitForTimeout(700); // colors have stopped changing
        for (const [what, inside, on] of [
          ["the bar", "nav button:not([aria-current])", "[data-pill]"],
          ["the open tab", "nav button[aria-current]", "[data-indicator]"],
          ["the top", "header h1, header h2, header h2 ~ p", "header"],
          ["the top's buttons", "header > div:first-child button", "header"],
        ]) {
          const ratio = await weakest(inside, on);
          assert.ok(ratio >= 4.5, `${what} in ${scheme}, ${when}: ${ratio}`);
        }
      };
      await load(page, plan, [expense("a", "2026-01-05", 5000)]);
      await readable("on track");
      // The open tab is marked in black in light mode and in white in dark mode, right behind its name.
      const mark = page.locator("[data-indicator]");
      assert.equal(
        await mark.evaluate((e) => getComputedStyle(e).backgroundColor),
        scheme === "dark" ? "rgb(255, 255, 255)" : "rgb(0, 0, 0)",
      );
      for (const name of ["Insights", "History", "Money", "Today"]) {
        await tab(page, name);
        await page.waitForTimeout(700); // it has arrived
        const [behind, open] = await Promise.all([
          mark.boundingBox(),
          page.locator("nav button[aria-current]").boundingBox(),
        ]);
        assert.ok(
          Math.abs(behind.x - open.x) < 1 &&
            Math.abs(behind.width - open.width) < 1,
          `the mark is behind ${name}: ${behind.x}, ${open.x}`,
        );
        if (name === "Insights") await shot(page, `72-open-tab-${scheme}`);
      }
      await load(page, plan, [expense("a", "2026-01-05", 150000)]);
      await page.getByText("Over the money you got by").waitFor();
      await readable("over the budget");
      // An iPhone paints the space past the end of a page in the status bar's color, so the red goes along with the top.
      const bar = () =>
        page.evaluate(
          () => document.querySelector('meta[name="theme-color"]').content,
        );
      assert.equal(await bar(), "#bf2237");
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(document.documentElement).overscrollBehaviorY,
        ),
        "none",
        "the page does not spring past its end",
      );
      await page.setViewportSize({ width: 390, height: 480 });
      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await page.waitForTimeout(300);
      assert.equal(await bar(), scheme === "dark" ? "#0d0d0d" : "#f7f7f7");
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(300);
      assert.equal(await bar(), "#bf2237", "and comes back with it");
      await shot(page, `71-over-${scheme}`);
      await context.close();
    };
    await Promise.all(["light", "dark"].map(look));
    await server.stop();
  },

  /** What was left yesterday is a slice today, once a day, with a cheer. */
  async leftover() {
    const server = await serve();
    const { page, context } = await open(server, "leftover", {
      date: "2026-01-05T09:00:00",
    });
    const card = page.getByRole("region", { name: "Yesterday" });
    const nextDay = async (day) => {
      await page.clock.setSystemTime(new Date(`${day}T13:00:00+08:00`));
      await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    };
    await load(page, plan, []);
    await add(page, "60", "Food");
    await main(page, "₱40.00");
    assert.equal(await card.count(), 0, "today is not over");
    await nextDay("2026-01-06");
    await card.getByText("Yesterday ended with ₱40.00 to spare.").waitFor();
    await page.locator(onToday("p-cheer")).waitFor();
    await main(page, "₱104.44"); // 940 over 9 days
    await shot(page, "26-leftover");
    await seated(page);
    await tab(page, "Money");
    await tab(page, "Today");
    await card.waitFor();
    await page.waitForTimeout(300);
    assert.equal(await posing(page), 0, "one cheer for a slice");

    // Something forgotten and logged for yesterday uses it up.
    await add(page, "40", "Food", { date: "2026-01-05" });
    await card.waitFor({ state: "detached" });

    // Nothing is left of a day that went over.
    await add(page, "500", "Food");
    await page.getByText("Over today's limit by").waitFor();
    await page.getByText("8 slices left after today").waitFor();
    await shot(page, "26-slice-over");
    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "26-slice-over-dark");
    await page.emulateMedia({ colorScheme: "light" });
    await nextDay("2026-01-07");
    await page.getByText("8 slices left", { exact: true }).waitFor();
    assert.equal(await card.count(), 0, "nothing was left");

    // Other records have no yesterday.
    await add(page, "10", "Food");
    await nextDay("2026-01-08");
    await card.waitFor();
    await load(page, plan, []);
    assert.equal(await card.count(), 0, "the notes were about other records");
    await context.close();
    await server.stop();
  },

  /** A picture of the streak, through the phone's share sheet or as a file. */
  async share() {
    const server = await serve();
    const { page, context } = await open(server, "share", {
      date: "2026-01-11T09:00:00",
      width: 320,
      height: 640,
    });
    const week = Array.from({ length: 7 }, (_, i) =>
      expense(`w${i}`, `2026-01-${String(5 + i).padStart(2, "0")}`, 1000),
    );
    await load(page, plan, week);
    const button = page.getByRole("button", { name: "Share my streak" });
    assert.ok(await fitsAcross(page), "Today scrolls sideways at 320px");
    const card = page.getByRole("region", { name: "New badge" });
    const [inner, outer] = [
      await button.boundingBox(),
      await card.boundingBox(),
    ];
    assert.ok(
      inner.x + inner.width <= outer.x + outer.width - 12,
      "the button stays inside its card at 320px",
    );
    await page.evaluate(() => {
      navigator.canShare = () => false;
    });
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      button.click(),
    ]);
    assert.equal(file.suggestedFilename(), "loaf-7-days.png");
    const picture = await readFile(await file.path());
    await writeFile(join(OUT, "27-share.png"), picture);
    const { width, height, channels } = await sharp(picture).metadata();
    assert.deepEqual([width, height], [1080, 1350]);
    const { data, info } = await sharp(picture)
      .extract({ left: 400, top: 700, width: 500, height: 400 })
      .raw()
      .toBuffer({ resolveWithObject: true });
    const shades = new Set();
    for (let i = 0; i < data.length; i += info.channels)
      shades.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
    assert.ok(shades.size > 20, `the cat is in it, ${channels} channels`);
    await page.getByText("Picture saved").waitFor();

    // With a share sheet: it gets the same picture, and closing it says nothing.
    await page.evaluate(() => {
      navigator.canShare = () => true;
      navigator.share = async ({ files }) => {
        window.shared = [files[0].name, files[0].type];
        throw new DOMException("closed", "AbortError");
      };
    });
    await settings(page, "Streak badges");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Share my streak" })
      .click();
    await page.waitForFunction(() => window.shared);
    assert.deepEqual(await page.evaluate(() => window.shared), [
      "loaf-7-days.png",
      "image/png",
    ]);
    await page.waitForTimeout(300);
    assert.equal(await page.getByText("could not be shared").count(), 0);
    await context.close();
    await server.stop();
  },

  /** The app is black, white and grey, with orange. Other colors are only on what they say something about: wallets, money coming in,
   *  the parts of all the money, and what is wrong. */
  async monochrome() {
    const server = await serve();
    const { page, context } = await open(server, "monochrome", {
      date: "2026-01-05T09:00:00",
    });
    const categories = [
      ...["Food", "Transport", "School", "Load/Data"],
      ...["Boarding", "Personal", "Other"],
    ];
    await load(
      page,
      {
        ...plan,
        savings: 5000,
        setAside: [
          { id: "a", name: "Boarding", amount: 20000, due: "2026-01-08" },
          { id: "b", name: "Load", amount: 5000, due: "2026-01-02" },
        ],
      },
      categories.map((c, i) =>
        expense(`e${i}`, "2026-01-05", 100 * (i + 1), c),
      ),
    );
    const colorful = () =>
      page.evaluate(() => {
        const pen = Object.assign(document.createElement("canvas"), {
          width: 1,
          height: 1,
        }).getContext("2d", { willReadFrequently: true });
        const found = new Set();
        for (const e of document.querySelectorAll("body *")) {
          if (
            e.closest(".yk, [data-color], .text-good") ||
            !e.checkVisibility()
          )
            continue;
          const style = getComputedStyle(e);
          for (const part of ["color", "backgroundColor"]) {
            pen.clearRect(0, 0, 1, 1);
            pen.fillStyle = style[part];
            pen.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
            const most = Math.max(r, g, b),
              range = most - Math.min(r, g, b);
            if (a < 20 || range <= 8) continue;
            // Orange and red both have red as the strongest part, and no more blue than a warning's pink.
            const warm = r === most && g + 25 >= b;
            if (!warm) found.add(`${part} ${r},${g},${b} on ${e.tagName}`);
          }
        }
        return [...found];
      });
    for (const scheme of ["light", "dark"]) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const name of ["Today", "Insights", "History", "Money"]) {
        await tab(page, name);
        await page.waitForTimeout(400);
        assert.deepEqual(await colorful(), [], `${name} in ${scheme}`);
        await page.screenshot({
          path: `${OUT}/72-mono-${scheme}-${name}.png`,
        });
      }
      await page.getByRole("button", { name: "Add expense" }).click();
      const sheet = page.getByRole("dialog");
      await sheet.getByRole("radio", { name: "School" }).click();
      await page.waitForTimeout(400);
      assert.deepEqual(await colorful(), [], `Add expense in ${scheme}`);
      await page.screenshot({ path: `${OUT}/72-mono-${scheme}-Add.png` });
      await sheet.getByRole("button", { name: "Close" }).click();
      await sheet.waitFor({ state: "hidden" });
    }
    await context.close();
    await server.stop();
  },

  /** Today's layout, and the bar that shrinks while reading down. */
  async home() {
    const server = await serve();
    const { page, context } = await open(server, "home", {
      date: "2026-01-20T19:00:00",
      width: 393,
      height: 852,
    });
    await load(
      page,
      { ...plan, until: "2026-01-29" },
      [
        expense("a", "2026-01-20", 4500, "Food", "Lunch"),
        expense("b", "2026-01-19", 3000, "Transport"),
        expense("c", "2026-01-18", 2500, "School"),
        expense("d", "2026-01-02", 10000, "Personal"),
      ],
      [money("i", "2026-01-01", 200000), money("j", "2026-01-18", 50000)],
    );
    await page.getByText("Good evening, Kai!", { exact: true }).waitFor();
    await page.getByText("Left for 10 days, until Jan 29").waitFor();
    await page.waitForTimeout(3500); // the message about the backup is gone

    const pill = page.locator("[data-pill]");
    const add = page.getByRole("button", { name: "Add expense" });
    const { x, y, width, height } = await pill.boundingBox();
    assert.deepEqual(
      [x, width, height, 852 - y - height],
      [16, 361, 66, 20],
      "the bar floats, with the same space around it",
    );
    const middle = async (part) => {
      const box = await part.boundingBox();
      return box.x + box.width / 2;
    };
    assert.ok(
      Math.abs((await middle(add)) - 393 / 2) < 1,
      "plus is in the middle",
    );
    assert.equal((await add.boundingBox()).y, y + 5, "and inside the bar");
    assert.deepEqual(
      await page.getByRole("navigation").getByRole("button").allInnerTexts(),
      ["Today", "Insights", "History", "Money"],
    );
    await shot(page, "73-home-light");

    // Reading down folds the tabs into the add button; scrolling up a little brings them back.
    const small = page.getByRole("button", { name: "Show the tabs" });
    const scroll = (by) => page.mouse.wheel(0, by);
    await page.setViewportSize({ width: 393, height: 560 }); // more of the page is out of sight
    await page.mouse.move(200, 400);
    await scroll(200);
    await small.waitFor();
    assert.equal(
      await page.getByRole("navigation").evaluate((e) => e.inert),
      true,
      "tabs that cannot be seen cannot be reached",
    );
    assert.ok(
      Math.abs((await middle(small)) - 393 / 2) < 1,
      "the paw is in the place of plus",
    );
    await shot(page, "74-home-small-bar");
    await scroll(-60);
    await small.waitFor({ state: "detached" });
    await scroll(60);
    await small.waitFor();
    // The paw is where plus was. One tap brings the tabs back and adds nothing.
    assert.equal(await add.count(), 0, "plus is a paw now");
    await small.click();
    await add.waitFor();
    await page.waitForTimeout(500);
    assert.equal(await small.count(), 0, "the tabs stay");
    assert.equal(await page.getByRole("dialog").count(), 0);
    assert.ok(
      await page
        .getByRole("navigation")
        .getByRole("button", { name: "Money" })
        .isEnabled(),
    );
    await scroll(80);
    await small.waitFor();
    await small.click();
    await add.click();
    await add.click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close" })
      .click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.evaluate(() => window.scrollTo(0, 0));
    await small.waitFor({ state: "detached" });

    // At the end of a page there is nothing left to read, so the tabs are back. An iPhone lets the page go past its end and
    // springs back, which changes nothing. (Pretended: this browser never does it.)
    await page.waitForTimeout(600);
    await scroll(150);
    await small.waitFor();
    await scroll(5000);
    await small.waitFor({ state: "detached" });
    await page.evaluate(async () => {
      const end = window.scrollY;
      for (const past of [40, 80, 40, 0]) {
        Object.defineProperty(window, "scrollY", {
          configurable: true,
          value: end + past,
        });
        window.dispatchEvent(new Event("scroll"));
        await new Promise((r) => setTimeout(r, 50));
      }
      delete window.scrollY;
    });
    await page.waitForTimeout(200);
    assert.equal(await small.count(), 0, "the bounce leaves the tabs there");

    // The bubble opens the chat. Once it is out of sight, the cat's face does, in a corner that stays free.
    const face = page.getByRole("button", {
      name: "Tell Yuki what you spent",
    });
    const onTop = async () => (await face.first().boundingBox()).height === 54;
    await page.waitForTimeout(400); // it has popped up
    assert.ok(await onTop(), "the face is there at the end of the page");
    await page.setViewportSize({ width: 393, height: 852 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForFunction(
      () => document.querySelectorAll('[aria-label^="Tell Yuki"]').length === 0,
    );
    assert.equal(await face.count(), 1, "one way to the chat at a time");
    await tab(page, "Insights");
    const place = (part) =>
      part.evaluate((e) => e.getBoundingClientRect().toJSON());
    const [corner, gear] = [
      await place(face),
      await place(page.getByRole("button", { name: "Settings" })),
    ];
    assert.ok(gear.right <= corner.left, "Settings is beside the face");

    // The slices say how today is going.
    await tab(page, "Today");
    const slices = () =>
      page
        .locator("[data-slice]")
        .evaluateAll((list) => list.map((e) => e.dataset.slice));
    assert.equal((await slices()).length, 7);
    assert.ok(Number((await slices())[0]) < 1, "some of today is eaten");
    await page.getByText("and 3 more after Mon").waitFor();

    // The ring in Insights has the same parts as its list.
    await tab(page, "Insights");
    const parts = () =>
      page
        .locator("[data-part]")
        .evaluateAll((list) => list.map((e) => e.dataset.part));
    assert.deepEqual(await parts(), ["Food", "Transport", "School"]);
    await page.getByRole("button", { name: "30 days" }).click();
    await page.waitForFunction(
      () => document.querySelectorAll("[data-part]").length === 4,
    );
    await tab(page, "Today");

    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "75-home-dark");
    await page.setViewportSize({ width: 320, height: 640 });
    assert.ok(await fitsAcross(page), "Today scrolls sideways at 320px");
    const cut = await page
      .locator("nav button")
      .evaluateAll((list) =>
        list
          .filter((e) => e.scrollWidth > e.clientWidth)
          .map((e) => e.textContent),
      );
    assert.deepEqual(cut, [], "every tab's name fits at 320px");
    await shot(page, "76-home-320");

    await page.evaluate(() => window.scrollTo(0, 420));
    await shot(page, "77-home-320-down");
    await load(
      page,
      { ...plan, until: "2026-01-29" },
      [expense("a", "2026-01-20", 123456789, "Food", "Lunch")],
      [money("i", "2026-01-18", 987654321)],
    );
    for (const width of [320, 360, 375, 390, 412, 440]) {
      await page.setViewportSize({ width, height: 640 });
      await page.waitForTimeout(150);
      for (const name of ["Insights", "Today"]) {
        await tab(page, name);
        assert.ok(await fitsAcross(page), `${name} fits ${width}px`);
      }
    }
    await context.close();
    await server.stop();
  },

  /** A category of your own from start to end, and the pages of Settings. */
  async categories() {
    const server = await serve();
    const { page, context } = await open(server, "categories", {
      date: "2026-01-05T09:00:00",
      width: 320,
      height: 640,
    });
    /** The page behind a dialog never shows it is too wide, so the dialog itself is asked. */
    const fits = async (what) =>
      assert.ok(
        await page
          .getByRole("dialog")
          .last()
          .evaluate((e) => e.scrollWidth <= e.clientWidth),
        `${what} scrolls sideways at 320px`,
      );
    await load(page, plan, [expense("e", "2026-01-05", 1000, "Food", "Lunch")]);

    // Made while adding an expense, which stays as it was and is not saved along with it.
    await page.getByRole("button", { name: "Add expense" }).click();
    const sheet = page.getByRole("dialog", { name: "Add expense" });
    await type(page, "60");
    await page.getByRole("button", { name: "New category" }).click();
    const maker = page.getByRole("dialog", { name: "New category" });
    const name = maker.getByLabel("Name");
    const save = maker.getByRole("button", { name: "Add category" });
    await save.click();
    await maker.getByText("Enter a name.").waitFor();
    await name.fill("food");
    await save.click();
    await maker.getByText("You already have that one.").waitFor();
    await name.fill("Laundry");
    await maker.getByRole("radio", { name: "Washing machine" }).click();
    await fits("New category");
    await shot(page, "90-new-category");
    await save.click();
    await maker.waitFor({ state: "detached" });
    await sheet
      .getByRole("radio", { name: "Laundry", checked: true })
      .waitFor();
    assert.equal(await sheet.getByLabel("Amount in pesos").inputValue(), "60");
    await fits("Add expense");
    assert.ok(
      await onOneLine(sheet.getByText("Load/Data", { exact: true })),
      "the app's own names stay on one line at 320px",
    );
    await shot(page, "91-category-picked");
    await sheet.getByRole("button", { name: "Add expense" }).click();
    await sheet.waitFor({ state: "hidden" });
    await main(page, "₱30.00");
    await add(page, "5", "Other");
    const parts = () =>
      page
        .locator("[data-part]")
        .evaluateAll((list) => list.map((e) => e.dataset.part));
    await main(page, "₱25.00");
    await tab(page, "Insights");
    assert.deepEqual(await parts(), ["Food", "Laundry", "Other"]);
    assert.ok(await fitsAcross(page), "Insights scrolls sideways at 320px");
    await shot(page, "92-ring");
    await tab(page, "Today");

    // Yuki knows it.
    await page.getByRole("button", { name: /^Tell Yuki/ }).click();
    await page.locator("#tell-yuki").fill("laundry 10");
    await page.locator("#tell-yuki").press("Enter");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /Laundry.*Laundry, Cash.*10\.00/s })
      .waitFor();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Close" })
      .click();
    await page.getByRole("dialog").waitFor({ state: "detached" });

    // Every page of Settings fits, and Back returns to the row that opened it.
    await settings(page);
    await fits("Settings");
    await shot(page, "93-settings");
    for (const row of [
      "Profile",
      "Streak badges",
      "Appearance",
      "App lock",
      "Backup",
      "Categories",
    ]) {
      await openRow(page, row);
      await fits(row);
      await shot(page, `94-settings-${row.replace(" ", "-")}`);
      const focused = () =>
        page.evaluate(
          () =>
            document.activeElement.getAttribute("aria-label") ??
            document.activeElement.textContent,
        );
      assert.equal(await focused(), "Back", `${row} takes the focus`);
      if (row === "Backup") await page.keyboard.press("Escape");
      else await page.getByRole("button", { name: "Back" }).click();
      await page.getByRole("dialog", { name: "Settings" }).waitFor();
      assert.ok((await focused()).startsWith(row), `back to the ${row} row`);
    }
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });

    // Renaming it renames it in old expenses, also while History is filtered by the old name.
    await tab(page, "History");
    const filter = page.getByLabel("Category");
    await filter.selectOption("Laundry");
    await page.getByText("2 found, ₱70.00 in total").waitFor();
    await settings(page, "Categories");
    const list = page.getByRole("list", { name: "Your categories" });
    await list.getByRole("button", { name: "Laundry" }).click();
    const editor = page.getByRole("dialog", { name: "Edit category" });
    await editor.getByLabel("Name").fill("Washing");
    await editor.getByRole("button", { name: "Save changes" }).click();
    await list.getByRole("button", { name: "Washing" }).waitFor();
    await editor.waitFor({ state: "detached" }); // it has a Close button too
    await closeSettings(page);
    assert.equal(await filter.inputValue(), "", "the old name is let go");
    await filter.selectOption("Washing");
    await page.getByText("2 found, ₱70.00 in total").waitFor();

    // Removed: no longer offered, but the old expense keeps it, and can still be changed.
    await settings(page, "Categories");
    await list.getByRole("button", { name: "Washing" }).click();
    await editor.getByRole("button", { name: "Remove" }).click();
    await page
      .getByRole("alertdialog")
      .getByRole("button", { name: "Remove" })
      .click();
    await list.waitFor({ state: "detached" });
    await editor.waitFor({ state: "detached" });
    await closeSettings(page);
    await page.getByRole("button", { name: "Add expense" }).click();
    await sheet.getByRole("radio", { name: "Food" }).waitFor();
    assert.equal(
      await sheet.getByRole("radio", { name: "Washing" }).count(),
      0,
    );
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.waitFor({ state: "hidden" });
    await page.getByRole("button", { name: /60\.00/ }).click();
    const old = page.getByRole("dialog", { name: "Edit expense" });
    await old.getByRole("radio", { name: "Washing", checked: true }).waitFor();
    await old.getByLabel("Amount in pesos").fill("61");
    await old.getByRole("button", { name: "Save changes" }).click();
    await page.getByText("2 found, ₱71.00 in total").waitFor();

    // A backup brings it back as it was.
    await settings(page, "Backup");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page
        .getByRole("button", { name: "Export" })
        .click()
        .then(() => noPassword(page)),
    ]);
    await fileSaved(page);
    const saved = JSON.parse(await readFile(await file.path(), "utf8"));
    assert.equal(saved.version, 4);
    assert.deepEqual(
      saved.categories.map(({ id, ...rest }) => rest),
      [{ name: "Washing", icon: "laundry", removed: true }],
    );

    // As many as there can be, with the longest names.
    const many = Array.from({ length: 9 }, (_, i) => ({
      id: `c${i}`,
      name: i % 2 ? `Subscriptions ${i}` : `WWWWWWWWWWWWWWW${i}`,
      icon: "tag",
    }));
    await page.getByLabel("Backup file").setInputFiles({
      name: "b.json",
      mimeType: "application/json",
      buffer: Buffer.from(
        JSON.stringify({
          ...saved,
          categories: [...saved.categories, ...many],
          expenses: [
            ...saved.expenses,
            ...many.map((c, i) => ({
              ...saved.expenses[0],
              id: `m${i}`,
              note: "",
              category: c.name,
            })),
          ],
        }),
      ),
    });
    await replaceRecords(page);
    await closeSettings(page);
    for (const name of ["Today", "Insights", "History"]) {
      await tab(page, name);
      assert.ok(await fitsAcross(page), `${name} scrolls sideways at 320px`);
    }
    await settings(page, "Categories");
    await page.getByText("9 is the most you can have.").waitFor();
    await fits("nine categories");
    await closeSettings(page);
    await page.getByRole("button", { name: "Add expense" }).click();
    await sheet.getByRole("radio", { name: many[0].name }).waitFor();
    assert.equal(await sheet.getByRole("radio").count(), 16 + 3);
    assert.equal(
      await sheet.getByRole("button", { name: "New category" }).count(),
      0,
    );
    await fits("Add expense with nine categories");
    assert.deepEqual(
      await sheet
        .getByRole("radiogroup", { name: "Category" })
        .getByRole("radio")
        .evaluateAll((tiles) =>
          tiles
            .filter((e) => e.scrollWidth > e.clientWidth)
            .map((e) => e.textContent),
        ),
      [],
      "every name stays in its tile",
    );
    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "95-nine-categories");
    await context.close();
    await server.stop();
  },

  // Borrowed and lent money, from the Money tab and from the chat.
  async utang() {
    const server = await serve();
    const { page, context } = await open(server, "utang", {
      date: "2026-01-06T09:00:00",
    });
    await load(page, { ...plan, until: "2026-01-15" }, []);
    await main(page, "₱100.00");
    const sheet = page.getByRole("dialog");
    const closed = () => sheet.waitFor({ state: "hidden" });

    await tab(page, "Money");
    await page.getByRole("button", { name: "I lent" }).click();
    await sheet.getByRole("button", { name: "Add utang" }).click();
    await sheet.getByText("Enter a name.").waitFor();
    await type(page, "200");
    await sheet.getByLabel("Who borrowed it?").fill("Ben");
    await sheet.getByLabel("Date").fill("2026-01-05");
    await sheet.getByText("About ₱80.00 a day until Jan 15, 2026").waitFor();
    await shot(page, "50-utang-new");
    await sheet.getByRole("button", { name: "Add utang" }).dblclick();
    await closed();
    assert.equal(
      await page.getByRole("button", { name: /Ben owes you/ }).count(),
      1,
      "a double tap adds one",
    );
    await tab(page, "Today");
    await main(page, "₱80.00");
    await page.getByText("₱200.00 is owed to you.").waitFor();
    await page.getByText("₱0.00 spent of ₱80.00").waitFor();

    const say = async (text) => {
      await sheet.getByLabel("Message to Yuki").fill(text);
      await page.keyboard.press("Enter");
    };
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    await say("borrowed 500 from Ana to gcash");
    await sheet.getByText(/^You borrowed ₱500\.00 from Ana\./).waitFor();
    await shot(page, "51-utang-chat");
    await sheet.getByRole("button", { name: "Check and add utang" }).click();
    assert.equal(
      await sheet.getByLabel("Who lent it to you?").inputValue(),
      "Ana",
    );
    assert.ok(
      await sheet.getByRole("radio", { name: "GCash" }).isChecked(),
      "the wallet is filled in",
    );
    await sheet.getByRole("button", { name: "Add utang" }).click();
    await sheet.getByText(/^Done\./).waitFor();
    assert.equal(
      await sheet.getByRole("button", { name: "Check and add utang" }).count(),
      0,
      "it cannot be added twice",
    );
    await sheet.getByRole("button", { name: "Close" }).click();
    await closed();
    await main(page, "₱130.00"); // 1000 - 200 + 500, all of it to use

    await tapAddMoney(page);
    await pickCard(page, "Cash");
    await type(page, "1000");
    await sheet.getByText("₱500.00 of this is held to pay back Ana.").waitFor();
    await sheet.getByText("About ₱180.00 a day until Jan 15, 2026").waitFor();
    await shot(page, "52-utang-held");
    await finishMoney(page, "");
    await tab(page, "Today");
    await main(page, "₱180.00");
    await tab(page, "Insights");
    await page.getByRole("term").filter({ hasText: "Utang" }).waitFor();
    await page.waitForFunction(
      () => !document.querySelector(".z-\\[60\\] > div"),
    );
    await page.screenshot({
      path: `${OUT}/53-utang-dashboard.png`,
      fullPage: true,
    });

    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    await say("paid Ana 200");
    await sheet
      .getByText("Is this ₱200.00 for the ₱500.00 you owe Ana?")
      .waitFor();
    await sheet.getByRole("button", { name: "Yes, pay back Ana" }).click();
    await sheet.getByRole("button", { name: "Pay back", exact: true }).click();
    await sheet
      .getByText(/^Done\./)
      .last()
      .waitFor();
    await say("how much do I owe?");
    await sheet.getByText(/^You owe ₱300\.00: Ana ₱300\.00\./).waitFor();
    await sheet.getByRole("button", { name: "Close" }).click();
    await closed();
    await tab(page, "Today");
    await main(page, "₱180.00"); // paying held money back changes nothing

    await tab(page, "Money");
    await page.getByRole("button", { name: /You owe Ana/ }).click();
    await sheet.getByText("₱300.00 left of ₱500.00").waitFor();
    await sheet.getByLabel("Amount in pesos").fill("301");
    await sheet.getByRole("button", { name: "Pay back", exact: true }).click();
    await sheet.getByText("Only ₱300.00 is left to pay.").waitFor();
    await shot(page, "54-utang-pay");
    await sheet
      .getByRole("button", { name: "Undo payment of ₱200.00" })
      .click();
    await sheet.getByText("left of").waitFor({ state: "detached" });
    await sheet.getByRole("button", { name: "Close" }).click();
    await closed();

    await page.getByRole("button", { name: /Ben owes you/ }).click();
    await sheet.getByRole("button", { name: "Not coming back" }).click();
    const sure = page.getByRole("alertdialog");
    await sure.getByText(/logged as spending on Jan 5, 2026/).waitFor();
    await sure.getByRole("button", { name: "Close it" }).click();
    await closed();
    await page.waitForFunction(
      () => !document.querySelector(".z-\\[60\\] > div"),
    );
    await page.screenshot({
      path: `${OUT}/55-utang-money.png`,
      fullPage: true,
    });
    await reopen(page);
    await main(page, "₱180.00");
    await tab(page, "History");
    await page.getByRole("button", { name: /Utang: Ben/ }).waitFor();

    await page.setViewportSize({ width: 320, height: 640 });
    for (const name of ["Today", "Insights", "Money"]) {
      await tab(page, name);
      assert.ok(await fitsAcross(page), `${name} fits a small phone`);
    }
    await page.getByRole("button", { name: "I borrowed" }).click();
    await shot(page, "56-utang-small");
    await context.close();
    await server.stop();
  },

  async insights() {
    const server = await serve();
    const { page, context } = await open(server, "insights", {
      date: "2026-01-10T09:00:00",
    });
    const jeep = (id, day) => expense(id, day, 1300, "Transport", "Jeep");
    await load(page, plan, [
      jeep("a", "2026-01-08"),
      jeep("b", "2026-01-09"),
      expense("c", "2026-01-09", 6500, "Food", "Lunch"),
      expense("d", "2026-01-10", 12000, "School", "Prints"),
      expense("e", "2026-01-05", 4000),
    ]);
    await page.getByRole("button", { name: /^Jeep/ }).click();
    await page.getByRole("listitem").filter({ hasText: "Jeep" }).waitFor();
    await shot(page, "18-add-again");
    await tab(page, "Insights");
    const fact = (name, value) =>
      page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name, exact: true }) })
        .getByText(value, { exact: true })
        .waitFor();
    await fact("Spending", "₱264.00");
    await page.getByText("About ₱44.00 a day.").waitFor(); // over the 6 days since the first expense
    await page
      .getByRole("button", { name: "Friday, January 9: ₱78.00" })
      .click();
    await page.getByText("on Friday, January 9").waitFor();
    await page.waitForFunction(
      () => !document.querySelector(".z-\\[60\\] > div"),
    );
    await page.screenshot({ path: `${OUT}/19-dashboard.png`, fullPage: true });
    await page.getByRole("button", { name: "Last 30 days" }).click();
    await page.getByText("Dec 12, 2025").waitFor();
    await shot(page, "20-dashboard-30");
    await tab(page, "History");
    await page.getByLabel("Search expenses").fill("jee");
    await page.getByText("3 found, ₱39.00 in total").waitFor();
    await page.getByLabel("Category").selectOption("Food");
    await page.getByText("No expenses match").waitFor();
    await page.getByLabel("Search expenses").fill("");
    await page.getByText("2 found").waitFor();
    await shot(page, "21-history-search");
    await context.close();
    await server.stop();
  },

  // Yuki sums up the week on Sundays.
  async recap() {
    const server = await serve();
    const week = [
      expense("a", "2025-12-29", 30000),
      expense("b", "2026-01-05", 5000, "Transport"),
      expense("c", "2026-01-10", 12000),
    ];
    const { page, context } = await open(server, "recap", {
      date: "2026-01-11T09:00:00",
    });
    await load(page, plan, week);
    const card = page
      .locator("section")
      .filter({ has: page.getByRole("heading", { name: "Your week so far" }) });
    await card.getByText("₱170.00", { exact: true }).waitFor();
    await card
      .getByText(
        "Food took the most, at ₱120.00. So far you spent ₱130.00 less than last week. Nice work!",
      )
      .waitFor();
    await card.scrollIntoViewIfNeeded();
    await shot(page, "36-recap");
    await add(page, "200", "School");
    await card
      .getByText(
        "School took the most, at ₱200.00. You spent ₱70.00 more than last week.",
      )
      .waitFor();
    await context.close();

    const small = await open(server, "recap-small", {
      date: "2026-01-11T09:00:00",
      width: 320,
      height: 640,
      colorScheme: "dark",
    });
    await load(small.page, plan, [
      ...week,
      expense("d", "2026-01-11", 987_654_321, "Load/Data"),
    ]);
    await small.page
      .getByRole("heading", { name: "Your week so far" })
      .scrollIntoViewIfNeeded();
    await shot(small.page, "37-recap-small");
    assert.ok(
      await fitsAcross(small.page),
      "the recap scrolls sideways at 320px",
    );
    await small.context.close();
    await server.stop();
  },

  /** Forms close when they are pulled down by the top, and only then. The fingers are real touches. */
  async swipe() {
    const server = await serve();
    // Without a date: the pretend clock changes when touches happened, and the speed of a flick depends on that.
    const { page, context } = await open(server, "swipe");
    await load(
      page,
      { ...plan, until: appDay(-9) },
      [expense("a", appDay(), 5000)],
      [money("i", appDay(), 100000)],
    );
    const touch = await context.newCDPSession(page);
    /** With `timestamp`, in seconds, it counts as done then, however slow this machine is. */
    const send = (type, y, timestamp) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x: 195, y }],
        ...(timestamp && { timestamp }),
      });
    const pull = async (from, to) => {
      await send("touchStart", from);
      for (let i = 1; i <= 8; i++) {
        await send("touchMove", from + ((to - from) * i) / 8);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(150); // held still, so it is not a flick
    };
    const sheet = page.getByRole("dialog");
    const top = () => sheet.evaluate((e) => e.getBoundingClientRect().top);
    /** Once it has slid in, or back. */
    const settled = () =>
      sheet.evaluate(async (e) => {
        await new Promise(requestAnimationFrame);
        await Promise.allSettled(e.getAnimations().map((a) => a.finished));
      });
    const openForm = async () => {
      await page.getByRole("button", { name: "Add expense" }).click();
      await settled();
      return top();
    };
    const near = (a, b, what) =>
      assert.ok(Math.abs(a - b) < 3, `${what}: ${a}, not ${b}`);

    // A short, slow pull follows the finger and goes back, and keeps what was typed.
    const start = await openForm();
    await type(page, "45");
    await pull(start + 30, start + 130);
    near(await top(), start + 100, "the form follows the finger");
    await shot(page, "78-pulled-form");
    await send("touchEnd");
    await settled();
    near(await top(), start, "the form goes back");
    assert.equal(await sheet.getByLabel("Amount in pesos").inputValue(), "45");

    // It can be caught on its way back, here almost frozen so that a slow machine still touches it in time.
    await pull(start + 30, start + 180);
    await touch.send("Animation.enable");
    await touch.send("Animation.setPlaybackRate", { playbackRate: 0.001 });
    await send("touchEnd");
    await page.waitForTimeout(100);
    await send("touchStart", (await top()) + 30);
    const caught = await top();
    assert.ok(caught > start + 20, "it was still on its way");
    await touch.send("Animation.setPlaybackRate", { playbackRate: 1 });
    await page.waitForTimeout(200);
    near(await top(), caught, "a caught form stays under the finger");
    await send("touchEnd");
    await settled();
    near(await top(), start, "and goes back when let go");

    // Pulling on the keypad does nothing. The buttons at the top still work after a pull.
    await pull(start + 500, start + 750);
    near(await top(), start, "only the top is for pulling");
    await send("touchEnd");
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.waitFor({ state: "detached" });

    // Far enough closes it, never jumping back up on the way.
    const again = await openForm();
    near(again, start, "it opens in its place after a pull");
    await pull(again + 30, again + 400);
    const seen = page.evaluate(
      () =>
        new Promise((done) => {
          const tops = [];
          const look = () => {
            const form = document.querySelector("[role=dialog]");
            if (!form) return done(tops);
            tops.push(form.getBoundingClientRect().top);
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    await send("touchEnd");
    await sheet.waitFor({ state: "detached" });
    const tops = await seen;
    assert.ok(
      tops.every((y) => y >= again + 365),
      `the form jumped up while closing: ${tops}`,
    );

    // Pulled as far, but flicked back up, it stays. Nor does it close when pulled up, where it gives way without showing a gap.
    const kept = await openForm();
    const turned = Date.now() / 1000;
    await send("touchStart", kept + 30, turned);
    for (const [i, y] of [100, 200, 300, 290, 260, 220].entries())
      await send("touchMove", kept + 30 + y, turned + 0.03 * (i + 1));
    await send("touchEnd", 0, turned + 0.19);
    await settled();
    near(await top(), kept, "a form flicked back up stays open");
    await pull(kept + 30, Math.max(5, kept - 90));
    const lifted = kept - (await top());
    assert.ok(lifted > 5 && lifted < 60, `it gives way a little: ${lifted}`);
    await shot(page, "78-lifted-form");
    await send("touchEnd");
    await settled();
    near(await top(), kept, "and goes back down");

    // With reduced motion it is back at once.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await pull(kept + 30, kept + 130);
    await send("touchEnd");
    await page.waitForTimeout(50);
    near(await top(), kept, "it goes back without moving");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await sheet.getByRole("button", { name: "Close" }).click();
    await sheet.waitFor({ state: "detached" });

    // A short flick closes it too.
    const flick = await openForm();
    const began = Date.now() / 1000;
    await send("touchStart", flick + 30, began);
    for (const i of [1, 2, 3, 4])
      await send("touchMove", flick + 30 + i * 25, began + i * 0.02);
    await send("touchEnd", 0, began + 0.09);
    await sheet.waitFor({ state: "detached" });
    await main(page, "₱50.00");
    await context.close();
    await server.stop();
  },

  /** The pages of the tour follow a finger, and turn when it goes far or fast enough. */
  async tourSwipe() {
    const server = await serve();
    const { page, context } = await open(server, "tourSwipe");
    await load(page, plan, []);
    await settings(page);
    await page.getByRole("button", { name: "Yuki's tour" }).click();
    const on = (n) => page.getByText(`${n} of 9`, { exact: true }).waitFor();
    const title = page.getByRole("dialog").getByRole("heading");
    const left = () => title.evaluate((e) => e.getBoundingClientRect().left);
    const touch = await context.newCDPSession(page);
    const send = (type, x, y = 400) =>
      touch.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });
    /** Slow, and held still at the end, so it is not a flick. */
    const drag = async (from, to) => {
      await send("touchStart", from);
      for (let i = 1; i <= 10; i++) {
        await send("touchMove", from + ((to - from) * i) / 10);
        await page.waitForTimeout(16);
      }
      await page.waitForTimeout(200);
    };
    await on(1);
    await page.waitForTimeout(800);
    const place = await left();

    // The first page gives way a little to the right, and goes back.
    await drag(100, 300);
    const given = (await left()) - place;
    assert.ok(given > 10 && given < 100, `the first page gave way: ${given}`);
    await send("touchEnd");
    await page.waitForTimeout(700);
    await on(1);
    assert.ok(Math.abs((await left()) - place) < 1, "the page goes back");

    // A page follows the finger, and the next one lands in the same place.
    await drag(300, 180);
    const moved = (await left()) - place;
    assert.ok(moved < -95 && moved > -125, `it follows the finger: ${moved}`);
    await shot(page, "85-tour-pulled");
    await send("touchEnd");
    await on(2);
    await page.waitForTimeout(900);
    const box = await title.evaluate((e) => {
      const { left, right } = e.getBoundingClientRect();
      return (left + right) / 2;
    });
    assert.ok(Math.abs(box - 195) < 2, `the new page is in its place: ${box}`);
    await drag(100, 220);
    await send("touchEnd");
    await on(1);
    await context.close();
    await server.stop();
  },

  /** Escape closes one thing at a time, for whoever uses a keyboard. */
  async escape() {
    const server = await serve();
    const { page, context } = await open(server, "escape", {
      date: "2026-01-05T09:00:00",
    });
    await load(page, plan, [expense("a", "2026-01-05", 5000)]);
    // A dialog listens a moment after it is drawn. No hand is faster than that, but this check is.
    const escape = async () => {
      await page.waitForTimeout(150);
      await page.keyboard.press("Escape");
    };
    const dialog = (name) => page.getByRole("dialog", { name });
    const gone = (name) => dialog(name).waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Add expense" }).click();
    await dialog("Add expense").waitFor();
    await page.getByRole("button", { name: "New category" }).click();
    await dialog("New category").waitFor();
    await escape();
    await gone("New category");
    assert.equal(await dialog("Add expense").count(), 1, "the form stays");
    await escape();
    await gone("Add expense");

    await settings(page, "Backup");
    await escape();
    await dialog("Settings").waitFor();
    for (const row of ["Privacy policy", "User agreement", "Credits"]) {
      await openRow(page, row);
      await escape();
      await gone(row);
    }
    assert.equal(await dialog("Settings").count(), 1, "Settings stays");
    await escape();
    await gone("Settings");

    await settings(page);
    await page.getByRole("button", { name: /tour$/ }).click();
    const tour = dialog("Let me show you around");
    await tour.waitFor();
    await gone("Settings");
    await escape();
    await tour.waitFor({ state: "detached" });
    await context.close();
    await server.stop();
  },

  async history() {
    const server = await serve();
    const { page, context } = await open(server, "history", {
      date: "2026-01-07T09:00:00",
    });
    await load(page, plan, [
      expense("a", "2026-01-06", 5000, "Food", "Lunch"),
      expense("b", "2026-01-06", 1000, "Transport"),
      expense("c", "2026-01-05", 700, "School", "Pens"),
    ]);
    await tab(page, "History");
    const day = (name) =>
      page
        .locator("section")
        .filter({ has: page.getByRole("heading", { name }) });
    await day("Tuesday, January 6").getByText("₱60.00").waitFor();
    await page.getByRole("button", { name: /Lunch/ }).click();
    await page.getByRole("dialog").getByLabel("Amount in pesos").fill("75.25");
    await page.getByRole("button", { name: "Save changes" }).click();
    await day("Tuesday, January 6").getByText("₱85.25").waitFor();
    await page.getByRole("button", { name: /Pens/ }).click();
    await page.getByRole("button", { name: "Delete expense" }).click();
    await day("Monday, January 5").waitFor({ state: "detached" });
    await context.close();
    await server.stop();
  },

  async update() {
    const server = await serve();
    const { page, context } = await open(server, "update", {
      width: 320,
      height: 640,
      // Notes what is on screen too briefly to be checked from outside, across the reload.
      init: () => {
        localStorage.setItem("yuki-cat", "sumi");
        new MutationObserver(() => {
          const popup = document.querySelector("[role=alertdialog]");
          if (popup && document.querySelector("#opening:not(.out)"))
            sessionStorage.setItem("popup-behind-opening", "1");
          if (popup?.textContent.includes("Updating…"))
            sessionStorage.setItem(
              "said-updating",
              getComputedStyle(popup.querySelector(".update-strap > span"))
                .animationName,
            );
        }).observe(document, {
          subtree: true,
          childList: true,
          characterData: true,
        });
      },
    });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await add(page, "15", "Food", { note: "Siomai" });
    await reopen(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await page.getByText("Siomai").waitFor();
    assert.equal(await page.getByText("A new version is ready").count(), 0);
    // The browser also looks by itself shortly after opening. Let that pass, however slow this machine is.
    for (let seen = -1; seen !== server.site.looks;) {
      seen = server.site.looks;
      await page.waitForTimeout(3000);
    }
    server.site.newVersion = true;
    // A home-screen app is rarely started again, so coming back to it has to be enough to find an update.
    const comeBack = () =>
      page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
    await page.evaluate(() => {
      window.beforeUpdate = true;
    });
    await page.getByRole("button", { name: "Add expense" }).click();
    const form = page.getByRole("dialog");
    await form.getByLabel("Note (optional)").fill("Half typed");
    const popup = page.getByText("A new version is ready");
    const looks = server.site.looks;
    await comeBack();
    await popup.waitFor();
    assert.ok(server.site.looks > looks, "coming back looks for a new version");
    // It slides in from below the screen, then has to be on top of the open form.
    await page.waitForFunction(
      (e) => {
        const { left, top, width, height } = e.getBoundingClientRect();
        return e.contains(
          document.elementFromPoint(left + width / 2, top + height / 2),
        );
      },
      await popup.elementHandle(),
    );
    await shot(page, "36-update");
    assert.deepEqual(
      await coatOf(page, ".update-peek"),
      ["#46444f", "#c98a4b", "#ffffff", "inline"],
      "the chosen cat peeks over the wallet",
    );
    const wallet = page.getByRole("alertdialog", {
      name: "A new version is ready",
    });
    assert.deepEqual(
      await wallet.getByRole("listitem").allTextContents(),
      [...NEXT[0].lines, NEXT[1].lines[0], "and more"],
      "it says what this version does not have yet, and only that",
    );
    const inside = await wallet.evaluate((e) =>
      [e, ...e.querySelectorAll("button, svg")].every((part) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        return (
          left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight
        );
      }),
    );
    assert.ok(inside, "the whole wallet and Yuki fit on a small phone");
    assert.ok(
      await wallet.evaluate((e) => e.contains(document.activeElement)),
      "a keyboard or screen reader is taken to it",
    );
    assert.ok(
      await page.evaluate(() => window.beforeUpdate),
      "it waits for permission to reload",
    );
    await page.getByRole("button", { name: "Later" }).click();
    await popup.waitFor({ state: "detached" });
    assert.equal(
      await form.getByLabel("Note (optional)").inputValue(),
      "Half typed",
      "Later leaves the form alone",
    );
    // Later means tomorrow. Until then a button beside Settings brings it back, on every tab.
    const button = page.getByRole("button", { name: "Update the app" });
    await comeBack();
    await page.waitForTimeout(700);
    assert.equal(await popup.count(), 0, "coming back does not ask again");
    await reopen(page);
    await button.waitFor();
    await page.waitForTimeout(700);
    assert.equal(await popup.count(), 0, "nor does opening the app again");
    for (const name of ["Insights", "History", "Money", "Today"]) {
      await tab(page, name);
      const clear = await button.evaluate((e) => {
        const box = e.getBoundingClientRect();
        return [...document.querySelectorAll("h1, [aria-label=Settings]")]
          .filter((other) => other.checkVisibility())
          .every((other) => {
            const text = document.createRange();
            text.selectNodeContents(other);
            return [...text.getClientRects()].every(
              (r) =>
                r.right <= box.left ||
                r.left >= box.right ||
                r.top >= box.bottom ||
                r.bottom <= box.top,
            );
          });
      });
      assert.ok(clear, `the button covers nothing on ${name}`);
      assert.ok(await fitsAcross(page), `${name} scrolls sideways`);
    }
    await page.setViewportSize({ width: 360, height: 760 });
    assert.ok(
      await onOneLine(page.getByRole("heading", { level: 1 })),
      "the date fits beside the update button",
    );
    await shot(page, "36-update-button");
    await button.click();
    await popup.waitFor();
    await page.getByRole("button", { name: "Later" }).click();
    await popup.waitFor({ state: "detached" });

    // An even newer version does not wait for tomorrow, but Later puts that one away too.
    server.site.newerStill = true;
    await comeBack();
    await popup.waitFor();
    assert.deepEqual(await wallet.getByRole("listitem").allTextContents(), [
      "Newer still",
      ...NEXT[0].lines,
      "and more",
    ]);
    await page.getByRole("button", { name: "Later" }).click();
    await popup.waitFor({ state: "detached" });
    await comeBack();
    await page.waitForTimeout(700);
    assert.equal(await popup.count(), 0, "the newer one is put away too");
    await reopen(page);
    await button.waitFor();
    await page.waitForTimeout(700);
    assert.equal(await popup.count(), 0, "also after opening the app again");

    // The next day it is offered again, even while locked, and when the site does not say what is new.
    server.site.silent = true;
    await page.evaluate(() => {
      localStorage.setItem("yuki-update-later", "2020-01-01");
      localStorage.setItem(
        "yuki-lock",
        JSON.stringify({ salt: "AAAA", hash: "AAAA" }),
      );
    });
    await reopen(page);
    await page.getByText("Sumi is keeping this locked").waitFor();
    await popup.waitFor();
    assert.equal(await wallet.getByRole("listitem").count(), 0);
    await wallet.getByText("Your records stay as they are.").waitFor();
    await shot(page, "36-update-locked");
    await page.evaluate(() => {
      localStorage.removeItem("yuki-lock");
      window.beforeUpdate = true;
    });
    await page.getByRole("button", { name: "Update" }).click();
    await page.waitForFunction(() => !window.beforeUpdate);
    await page.getByText("Siomai").waitFor();
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("said-updating")),
      "spin",
      "a tap on Update shows that something is happening",
    );
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("popup-behind-opening")),
      null,
      "it waits for the opening animation",
    );
    assert.equal(await page.getByText("A new version is ready").count(), 0);
    assert.equal(await button.count(), 0, "nothing is left to update");
    assert.equal(
      await page.evaluate(() => localStorage.getItem("yuki-update-later")),
      null,
      "the next version is offered at once",
    );
    await context.close();
    await server.stop();
  },

  async whatsNew() {
    const server = await serve();
    const { page, context } = await open(server, "whatsNew", {
      width: 320,
      height: 640,
      firstOpen: true,
    });
    const sheet = page.getByRole("dialog", { name: "What's new" });
    const never = async (why) => {
      await page.waitForTimeout(700);
      assert.equal(await sheet.count(), 0, why);
    };
    await giveNickname(page, "Kai");
    await page.getByRole("navigation").waitFor();
    await never("everything is new to someone new, so nothing is announced");
    await reopen(page);
    await page.getByRole("navigation").waitFor();
    await never("nor the next time");

    // Someone who used the app before it could say what is new.
    await page.evaluate(() => localStorage.removeItem("yuki-news-seen"));
    await reopen(page);
    await sheet.waitFor();
    const news = JSON.parse(await readFile("dist/news.json", "utf8"));
    assert.deepEqual(
      await sheet.getByRole("listitem").allInnerTexts(),
      [...news.flatMap((n) => n.lines).slice(0, 6), "and more"],
      "the newest six lines",
    );
    await shot(page, "39-whats-new");
    await reopen(page);
    await sheet.waitFor(); // not closed yet, so not seen
    await page.emulateMedia({ colorScheme: "dark" });
    await shot(page, "39-whats-new-dark");
    await sheet.getByRole("button", { name: "Got it" }).click();
    await sheet.waitFor({ state: "detached" });
    await reopen(page);
    await page.getByRole("navigation").waitFor();
    await never("once is enough");
    await context.close();
    await server.stop();
  },

  /** The cat's positions on Today: one short scene at a time, and never again for the same reason. */
  async scenes() {
    const server = await serve();
    const evening = { ...plan, until: "2026-01-20" };

    // The first opening of a morning: a stretch in place of the walk, and only once.
    const morning = await open(server, "scenes", {
      date: "2026-01-06T07:30:00",
      stretches: true,
      // Noted by the page itself, because the cat is already on its way when this looks.
      init: () => {
        const look = () => {
          const cat = document.querySelector(
            '[aria-label="Budget status"] .p-walk',
          );
          if (cat) window.walkFrom = cat.getBoundingClientRect().left;
          else requestAnimationFrame(look);
        };
        look();
      },
    });
    {
      const { page, context } = morning;
      await page.locator(onToday("p-stretch")).waitFor();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/110-stretch.png` });
      await seated(page);
      await reopen(page);
      await page.locator(onToday("p-walk")).waitFor();
      const place = () =>
        page
          .locator('[aria-label="Budget status"] .yk')
          .evaluate((e) => e.getBoundingClientRect().left);
      const bubble = () =>
        page
          .locator('[aria-label="Budget status"] [role=status]')
          .evaluate((e) => e.parentElement.offsetLeft);
      const [from, side] = [await place(), await bubble()];
      const start = await page.evaluate(() => window.walkFrom);
      assert.ok(start >= 390, `the walk starts off the screen, at ${start}`);
      await page.waitForTimeout(1100);
      await page.screenshot({ path: `${OUT}/111-walk.png` });
      assert.ok((await place()) < from - 30, "the cat gets closer");
      assert.equal(await bubble(), side, "the bubble stays in its place");
      assert.ok(await fitsAcross(page), "the walk makes the page scroll");
      await seated(page);
      // It is wider for a moment as it lands, so the drawing itself is measured after that.
      await page.waitForTimeout(700);
      const end = await page
        .locator('[aria-label="Budget status"] .yk')
        .evaluate((e) => e.getBoundingClientRect().right);
      assert.ok(end <= 390 && end > 350, `the cat arrives, at ${end}`);
      await tab(page, "Money");
      await tab(page, "Today");
      await page.waitForTimeout(300);
      assert.equal(await posing(page), 0, "a tab change is not an opening");

      // Left open until the next morning, and looked at again.
      await page.clock.setSystemTime(new Date("2026-01-07T07:00:00+08:00"));
      await page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
      await page.locator(onToday("p-stretch")).waitFor();
      await seated(page);

      // Late, after walking in. Over the budget it sits, because that matters more.
      await page.clock.setSystemTime(new Date("2026-01-07T21:30:00+08:00"));
      await page.evaluate(() =>
        document.dispatchEvent(new Event("visibilitychange")),
      );
      await load(page, evening, []);
      await page.locator(onToday("p-lie")).waitFor();
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${OUT}/112-late.png` });
      await load(page, evening, [expense("x", "2026-01-07", 90000)]);
      await page.locator(onToday("yk-worried")).waitFor();
      await context.close();
    }

    await server.stop();
  },

  /** A new badge, a reached goal and a settled utang are cheered for once, in what the cat wears. */
  async cheers() {
    const server = await serve();
    {
      const { page, context } = await open(server, "cheers", {
        date: "2026-01-11T09:00:00",
        width: 320,
        height: 640,
        colorScheme: "dark",
        init: () => {
          localStorage.setItem("yuki-outfit", '{"outfit":"chef"}');
          localStorage.setItem("yuki-wearing", "chef");
        },
      });
      const APRON = "#e8453c";
      const week = Array.from({ length: 7 }, (_, i) =>
        expense(`w${i}`, `2026-01-${String(5 + i).padStart(2, "0")}`, 1000),
      );
      await load(page, plan, week);
      await page.locator(onToday("p-cheer")).waitFor();
      assert.ok(
        (await page
          .locator(onToday("p-cheer"))
          .evaluate((e) => e.getBoundingClientRect().right)) <= 330,
        "the cat cheers in its place, even when that cuts the walk short",
      );
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${OUT}/113-badge-cheer.png` });
      await seated(page);
      await tab(page, "Money");
      await tab(page, "Today");
      await page.waitForTimeout(300);
      assert.equal(await posing(page), 0, "one cheer for a badge");

      // A goal that is reached, and an utang that is settled. Not for a part of either.
      await load(
        page,
        {
          ...plan,
          goals: [{ id: "g", name: "Shoes", target: 5000, saved: 0 }],
          utang: [
            {
              id: "u",
              kind: "borrowed",
              name: "Ana",
              amount: 3000,
              date: "2026-01-06",
              wallet: null,
              createdAt: 1,
              payments: [],
            },
          ],
        },
        [],
      );
      await tab(page, "Money");
      const cheering = page.locator('[aria-live="polite"] .p-cheer');
      const put = async (digits) => {
        await page.getByRole("button", { name: /^Shoes/ }).click();
        await type(page, digits);
        await page.getByRole("button", { name: "Put in" }).click();
      };
      await put("20");
      await page.getByText("Saved for Shoes").waitFor();
      assert.equal(await cheering.count(), 0, "not reached yet");
      await put("30");
      await page.getByText("You reached Shoes!").waitFor();
      assert.ok((await cheering.innerHTML()).includes(APRON), "still a chef");
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT}/114-goal-cheer.png` });
      await page.getByText("You reached Shoes!").waitFor({ state: "detached" });
      const pay = async () => {
        await page.getByRole("button", { name: /You owe Ana/ }).click();
        const sheet = page.getByRole("dialog");
        await sheet
          .getByRole("button", { name: "Pay back", exact: true })
          .click();
      };
      await pay();
      await page.getByText("Settled", { exact: true }).first().waitFor();
      await cheering.waitFor();
      await shot(page, "115-utang-cheer");
      await context.close();
    }

    await server.stop();
  },

  /** With less motion the cat is simply there. */
  async calmCat() {
    const server = await serve();
    {
      const { page, context } = await open(server, "calmCat", {
        date: "2026-01-06T07:30:00",
        stretches: true,
        reducedMotion: "reduce",
        firstOpen: true,
        init: () => {
          localStorage.setItem("yuki-news-seen", "1");
          window.poses = [];
          new MutationObserver(() => {
            const pose = document.querySelector(
              '[aria-label="Budget status"] .pose',
            );
            if (pose) window.poses.push(pose.getAttribute("class"));
          }).observe(document, { subtree: true, childList: true });
        },
      });
      await giveNickname(page, "Kai");
      await seated(page);
      await page.waitForTimeout(500);
      assert.deepEqual(await page.evaluate(() => window.poses), []);
      await context.close();
    }
    await server.stop();
  },

  async smallCat() {
    const server = await serve();
    const { page, context } = await open(server, "smallCat", {
      width: 320,
      height: 640,
    });
    await seated(page);
    const gaps = [];
    for (let i = 0; i < 12; i++) {
      gaps.push(
        await page.evaluate(() => {
          const parts = [".yk-forearm", ".yk-tail", ".yk-head", ".yk-coin"].map(
            (s) => document.querySelector(s).getBoundingClientRect(),
          );
          const bubble = document
            .querySelector('[aria-label="Budget status"] [role=status]')
            .parentElement.getBoundingClientRect();
          return Math.min(
            innerWidth - Math.max(...parts.map((p) => p.right)),
            Math.min(...parts.map((p) => p.left)) - bubble.right,
          );
        }),
      );
      await page.waitForTimeout(280);
    }
    await page.screenshot({ path: `${OUT}/16-small-cat.png` });
    const hidden = await page.evaluate(() => {
      const cat = document.querySelector(
        '[aria-label="Budget status"] .yk-body',
      );
      const sheet = document.querySelector("header + div");
      return (
        cat.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top
      );
    });
    assert.ok(hidden < 4, `the page covers ${hidden}px of the cat`);
    console.log(
      `      smallest gap around the cat: ${Math.min(...gaps).toFixed(1)}px`,
    );
    assert.ok(
      Math.min(...gaps) >= 0,
      "the cat stays on screen and clear of the speech bubble",
    );
    await context.close();
    await server.stop();
  },

  async offline() {
    const server = await serve();
    const { page, context } = await open(server, "offline", {
      // The message is short, so the page itself notes whether it could be seen.
      init: () =>
        new MutationObserver((_, watcher) => {
          if (!document.body?.textContent.includes("Ready to use offline"))
            return;
          watcher.disconnect();
          window.offlineMessage = document.querySelector("#opening:not(.out)")
            ? "hidden behind the opening animation"
            : "seen";
        }).observe(document, { subtree: true, childList: true }),
    });
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => window.offlineMessage);
    assert.equal(await page.evaluate(() => window.offlineMessage), "seen");
    const icons = await page.evaluate(async () => {
      const link = document.querySelector("link[rel=manifest]").href;
      const manifest = await (await fetch(link)).json();
      const sizes = await Promise.all(
        manifest.icons.map(async (i) => {
          const img = new Image();
          img.src = new URL(i.src, link);
          await img.decode();
          return `${img.naturalWidth}`;
        }),
      );
      return {
        sizes,
        start: new URL(manifest.start_url, link).href,
        scope: (await navigator.serviceWorker.ready).scope,
      };
    });
    assert.deepEqual(icons, {
      sizes: ["192", "512"],
      start: server.url,
      scope: server.url,
    });
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send(
      "Page.getInstallabilityErrors",
    );
    // Test windows are private, which is the one reason Edge gives for not offering to install.
    assert.deepEqual(
      installabilityErrors
        .map((e) => e.errorId)
        .filter((id) => id !== "in-incognito"),
      [],
    );

    await server.stop();
    await assert.rejects(fetch(server.url), "the server is really off");
    await reopen(page);
    await page.getByText("Add the money you have").waitFor();
    await add(page, "12.34", "Load/Data");
    await reopen(page);
    await page.getByRole("button", { name: /Load\/Data/ }).waitFor();
    const iconScale = () =>
      page
        .getByRole("button", { name: /Load\/Data/ })
        .locator("svg")
        .evaluate(
          (e) => new DOMMatrix(getComputedStyle(e.parentElement).transform).a,
        );
    await page.waitForTimeout(1500);
    assert.equal(
      await iconScale(),
      1,
      "icons settle at full size after popping",
    );
    assert.ok(
      await page.evaluate(() =>
        document.fonts.ready.then(() =>
          document.fonts.check('700 20px "Gabarito Variable"', "₱1"),
        ),
      ),
      "fonts work offline",
    );
    await tab(page, "History");
    await page.getByText("₱12.34").first().waitFor();
    await context.close();
  },

  async dates() {
    const server = await serve();
    const { page, context } = await open(server, "dates", {
      date: "2026-01-04T23:58:00",
    });
    const bag = [expense("a", "2026-01-04", 5000, "Personal", "New bag")];
    await load(page, plan, bag, []);
    await page.getByText("Add the money you have").waitFor();
    await page.getByText("You haven't added any money yet").waitFor();
    await page.getByRole("heading", { name: "Your week so far" }).waitFor();
    await shot(page, "7-before");
    await page.getByRole("button", { name: "Add expense" }).click();
    assert.equal(
      await page.getByRole("dialog").getByLabel("Date").inputValue(),
      "2026-01-04",
    );
    await page.clock.runFor(150_000);
    await page.clock.resume();
    await page.waitForFunction(
      () =>
        document.querySelector("[role=dialog] input[type=date]").value ===
        "2026-01-05",
    );
    assert.equal(
      await page.getByRole("dialog").getByLabel("Date").inputValue(),
      "2026-01-05",
      "an open form follows midnight",
    );
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await load(page, plan, bag);
    await page.getByRole("button", { name: "Add expense" }).click();
    await page.getByRole("dialog").getByLabel("Date").fill("2026-01-02");
    await page
      .getByText("This date is before the first money you added")
      .waitFor();
    await page.getByRole("button", { name: "Close" }).click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await main(page, "₱100.00");
    assert.equal(
      await page.getByText("Your week so far").count(),
      0,
      "the recap leaves when Sunday ends",
    );

    await add(page, "85", "Food");
    await page.getByText("That's almost all for today").waitFor();
    await main(page, "₱15.00");
    await shot(page, "8-low");
    await add(page, "40", "Personal", { note: "Milk tea" });
    await page.getByText("You're ₱25.00 over today's limit").waitFor();
    await main(page, "₱25.00");
    await shot(page, "9-over-today");
    await add(page, "900", "School", { date: "2026-01-10" });
    await page
      .getByText("You've logged ₱25.00 more than the money you got")
      .waitFor();
    await tab(page, "History");
    await page
      .getByText("Not counted. This is before the first money you added.")
      .waitFor();
    await shot(page, "10-history");
    await load(page, { ...plan, savings: 100100 }, []);
    await page.getByText("₱1.00 into the money you set aside").waitFor();
    // Reopening after days in the background must refresh without waiting for a timer.
    await page.clock.setSystemTime(new Date("2026-01-15T08:00:00+08:00"));
    await page.evaluate(() => window.dispatchEvent(new Event("pageshow")));
    await load(page, plan, [expense("a", "2026-01-08", 40000)]);
    await page
      .getByText("You have ₱600.00. Tell me how long it should last.")
      .waitFor();
    await shot(page, "22-needs-date");
    await page.getByRole("button", { name: /Tell Yuki/ }).click();
    const chat = page.getByRole("dialog");
    const choose = chat.getByRole("button", { name: "Choose the day" });
    for (const [i, text] of [
      "can I buy shoes 45?",
      "how much is left?",
      "2 weeks",
    ].entries()) {
      await chat.getByLabel("Message to Yuki").fill(text);
      await page.keyboard.press("Enter");
      await choose.nth(i).waitFor(); // Yuki takes one message at a time
    }
    await shot(page, "22-chat-needs-date");
    await choose.nth(2).click();
    await chat.waitFor({ state: "hidden" });
    await page
      .getByRole("main")
      .locator('div:not([hidden]) >> role=button[name="30 days"]')
      .first()
      .click();
    await main(page, "₱20.00");
    await context.close();
    await server.stop();
  },

  // On the real clock, because a fake one freezes animations after a time jump.
  async animation() {
    const server = await serve();
    const { page, context } = await open(server, "animation");
    const now = appDay();
    await load(page, { ...plan, until: now }, [], [money("i", now, 10000)]);
    await seated(page);
    const frames = [];
    // The coin's own movement, in the drawing's units. It goes up and comes down in the first 1.7 of 4 seconds.
    for (let i = 0; i < 8; i++) {
      frames.push(
        await page
          .locator(".yk-happy .yk-coin")
          .evaluate((e) =>
            parseFloat(getComputedStyle(e).translate.split(" ")[1] ?? 0),
          ),
      );
      await page.screenshot({
        path: `${OUT}/15-toss-${i}.png`,
        clip: { x: 0, y: 0, width: 390, height: 300 },
      });
      await page.waitForTimeout(500);
    }
    assert.ok(
      Math.max(...frames) - Math.min(...frames) > 50,
      `happy Yuki tosses the coin, got ${frames}`,
    );
    await add(page, "125", "Personal");
    await page.getByText("more than the money you got").waitFor();
    await page.waitForTimeout(1500);
    const stuck = await page.evaluate(() =>
      [...document.querySelectorAll("main :not(input), nav *")]
        .filter((e) => {
          const { transform, opacity } = e.style;
          return (
            (transform && transform !== "none") || (opacity && opacity !== "1")
          );
        })
        .map((e) => `${e.tagName} ${e.style.cssText}`),
    );
    assert.deepEqual(stuck, [], "every animation finishes");
    // The page slides in from the side its tab is on, and never makes the screen scroll sideways.
    for (const [name, side] of [
      ["Money", 1],
      ["History", -1],
      ["Insights", -1],
      ["History", 1],
    ]) {
      await page.evaluate(() => {
        window.sliding = null;
        const hold = (event) => {
          if (event.animationName !== "page-in") return;
          document.removeEventListener("animationstart", hold);
          window.sliding = event.target
            .getAnimations()
            .find((a) => a.animationName === "page-in");
          window.sliding.pause();
          window.sliding.currentTime = 60;
        };
        document.addEventListener("animationstart", hold);
      });
      await tab(page, name);
      await page.waitForFunction(() => window.sliding);
      const x = await page.evaluate(
        () =>
          new DOMMatrix(
            getComputedStyle(window.sliding.effect.target).transform,
          ).e,
      );
      assert.ok(x * side > 1, `${name} slides in from the wrong side: ${x}px`);
      assert.equal(
        await page.evaluate(
          () => getComputedStyle(window.sliding.effect.target).opacity,
        ),
        "1",
        `${name} slides in without fading`,
      );
      assert.ok(
        await fitsAcross(page),
        `${name} scrolls sideways as it slides`,
      );
      if (name === "Money")
        await page.screenshot({ path: `${OUT}/15-page-slide.png` });
      await page.evaluate(() => window.sliding.finish());
      const settled = await page
        .locator("[data-page]:visible")
        .evaluate((e) => getComputedStyle(e).transform);
      assert.equal(settled, "none", `${name} stays where it belongs`);
    }
    await page.screenshot({ path: `${OUT}/14-over-real-clock.png` });
    await context.close();
    await server.stop();
  },

  /** A backup counts once the file is there, everything can be erased, and flying west does not hide money. */
  async safeRecords() {
    const server = await serve();
    // Still the day before in Los Angeles.
    const { page, context } = await open(server, "safeRecords", {
      date: "2026-01-06T08:00:00",
      timezoneId: "America/Los_Angeles",
      width: 320,
      height: 640,
    });
    await load(page, plan, [], [money("i", "2026-01-06", 90000)]);
    await main(page, "₱100.00");
    await add(page, "20", "Food");
    await main(page, "₱80.00");

    await settings(page, "Backup");
    const question = page.getByRole("alertdialog", {
      name: "Did the file save?",
    });
    const kept = () =>
      page.evaluate(() => localStorage.getItem("yuki-last-backup"));
    await page.evaluate(() => localStorage.removeItem("yuki-last-backup"));
    await page.getByRole("button", { name: "Export" }).click();
    await noPassword(page);
    await question.getByText("budget-backup-2026-01-05.json").waitFor();
    await shot(page, "90-did-it-save");
    await question.getByRole("button", { name: "No" }).click();
    await page.getByText("you have no new backup yet").waitFor();
    assert.equal(await kept(), null, "a file that is not there is no backup");
    await page.getByRole("button", { name: "Export" }).click();
    await noPassword(page);
    await fileSaved(page);
    await page.getByText("Last backup: Monday, January 5").waitFor();
    assert.notEqual(await kept(), null, "one that is there counts");
    await closeSettings(page);

    await page.evaluate(() => localStorage.setItem("not-ours", "1"));
    await settings(page, "Erase all data");
    assert.ok(await fitsAcross(page), "Erase scrolls sideways at 320px");
    await shot(page, "91-erase");
    const sure = page.getByRole("alertdialog", {
      name: "Erase all your data?",
    });
    await page.getByRole("button", { name: "Erase everything" }).click();
    await sure.getByRole("button", { name: "Cancel" }).click();
    await sure.waitFor({ state: "detached" });
    await closeSettings(page);
    await main(page, "₱80.00");
    await settings(page, "Erase all data");
    await page.getByRole("button", { name: "Erase everything" }).click();
    await Promise.all([
      page.waitForEvent("load"),
      sure.getByRole("button", { name: "Hold to erase" }).click(HOLD),
    ]);
    await openingOver(page);
    await startOn(page).waitFor();
    assert.equal(
      await page.evaluate(() => localStorage.getItem("not-ours")),
      "1",
      "what other sites keep is left alone",
    );
    assert.equal(await kept(), null, "the choices are gone too");
    await context.close();
    await server.stop();
  },

  async layout() {
    const server = await serve();
    const { page, context } = await open(server, "layout", {
      date: "2026-01-07T10:00:00",
      width: 320,
      height: 640,
      colorScheme: "dark",
      reducedMotion: "reduce",
    });
    const big = {
      ...plan,
      until: "2026-01-07",
      setAside: [
        { id: "f", name: "Boarding house rent and utilities", amount: 10_000 },
      ],
    };
    await load(
      page,
      big,
      [
        expense(
          "a",
          "2026-01-07",
          123456789,
          "Load/Data",
          "A very long note about load that should not break the layout at all",
        ),
        expense("b", "2026-01-07", 4500, "Food", "Lunch"),
      ],
      [money("i", "2026-01-07", 1_000_000_000)],
    );
    const fits = async (where) =>
      assert.ok(await fitsAcross(page), `${where} scrolls sideways at 320px`);
    await fits("Today");
    const numberFits = () =>
      page
        .getByTestId("main-number")
        .evaluate((e) => e.scrollWidth <= e.clientWidth);
    // It is measured again when the font's last letters have arrived.
    await page.waitForFunction(() => {
      const e = document.querySelector('[data-testid="main-number"] *');
      return e.scrollWidth <= e.clientWidth;
    });
    assert.ok(await numberFits(), "a huge amount fits its card");
    await shot(page, "11-dark-today");
    await tab(page, "History");
    await fits("History");
    await tab(page, "Insights");
    await fits("Insights");
    await shot(page, "23-dark-dashboard");
    await tab(page, "Money");
    await fits("Money");
    await page.screenshot({ path: `${OUT}/12-dark-money.png`, fullPage: true });
    for (const [allowance, text] of [
      [2_345_678, "₱23,456.78"],
      [99_999, "₱999.99"],
    ]) {
      await load(
        page,
        { ...plan, until: "2026-01-07" },
        [],
        [money("i", "2026-01-07", allowance)],
      );
      await main(page, text);
      assert.ok(await numberFits(), `${allowance} centavos fits in its card`);
    }
    await page.getByRole("button", { name: "Add expense" }).click();
    await fits("Add expense");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Add expense" })
      .scrollIntoViewIfNeeded();
    await shot(page, "13-dark-add");
    await context.close();
    await server.stop();
  },
};

// Name scenarios to run only those: npm run check:browser -- chat records
const only = process.argv.slice(2);
const chosen = Object.entries(scenarios).filter(
  ([name]) => !only.length || only.includes(name),
);
/** Saves a picture of a failed scenario, and gives the messages and forms that were open. */
const lastSeen = async (name) => {
  await pages[name].screenshot({ path: `${OUT}/failed-${name}.png` });
  return pages[name]
    .locator("[role=status], [role=alert], [role=dialog], [role=alertdialog]")
    .evaluateAll((list) =>
      JSON.stringify(list.map((e) => e.textContent.slice(0, 120))),
    );
};
// Each one draws a whole phone screen, so too many at once on a small machine time out.
const atOnce = Math.max(1, Math.floor(availableParallelism() * 0.75));
const waiting = [...chosen],
  failures = [];
await Promise.all(
  Array.from({ length: atOnce }, async () => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const [name, run] = next,
        start = Date.now();
      try {
        await run();
        console.log(
          `ok    ${name} (${((Date.now() - start) / 1000).toFixed(1)}s)`,
        );
      } catch (error) {
        const shown = await lastSeen(name).catch(() => "nothing to show");
        failures.push(
          `FAIL  ${name}\n${String(error?.stack).slice(0, 900)}\nOn the page: ${shown}`,
        );
      }
    }
  }),
);
failures.forEach((failure) => console.log(failure));
if (problems.length)
  console.log("Problems:\n" + [...new Set(problems)].join("\n"));
await browser.close();
process.exit(failures.length || problems.length ? 1 : 0);
