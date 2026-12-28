# LYS for iPhone, with a new logo: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The L cat as the icon and the opening, an install guide for iPhones, and no Android extras.

**Architecture:** `scripts/icon.svg` is the one source of the logo. `make-icons.mjs` turns it into icons, and `vite.config.ts` puts it in the page, where
`opening.css` animates its three groups. The install guide is a screen before the app and a page in Settings, both drawn by one component.

**Tech stack:** React 19, Vite, Tailwind, Vitest, Playwright. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-iphone-and-new-logo-design.md`

## Global constraints

- Orange `#f47a14` behind the icon and the opening, in light and dark. The opening lasts about 2.3 s, always under 3.5 s, and a tap skips it.
- `scripts/logo.svg`, `openingArt()` and the `.update-peek` coats stay.
- Other devices are never blocked. Storage keys start with `yuki-`.
- Run Vitest from `C:\`, with a capital C. Nothing is pushed without the user's yes.

## Review focus

1. Records already in Safari: the guide says they do not move, and exports them (task 2).
2. Storage is blocked: the guide can still be passed (task 2).
3. Reduced motion: the whole logo shows, still (task 1).
4. Escape on a computer closes one thing at a time without `useBack` (task 3).
5. The app lock is on: the guide shows nothing before the PIN (task 2).

### Task 1: Logo, icons and opening

**Files:** `scripts/icon.svg`, `scripts/make-icons.mjs`, `scripts/check-news.mjs`, `public/*` icons, `src/opening.css`, `src/ui/opening.ts`,
`src/ui/openingArt.ts` and its test, `vite.config.ts`, `index.html`, `public/theme.js`, `scripts/browser-check.mjs`

**Produces:** `scripts/icon.svg` with the groups `cat`, `ear`, `tail` and `coin` and no background; `peekCoats(): string` in place of `openingCoats()`.

- [ ] Tests: `icon.svg` has each group once and no `<rect`; `peekCoats()` has the `.update-peek` rules and never `#opening`; `opening.css` defines the
      animation `opening.ts` waits for, once and not `infinite`. See them fail.
- [ ] Draw the icon, set the script's background and centering, drop the maskable icon, run `npm run icons`, look at the pictures.
- [ ] Animate: `opening-sit` on the cat, `opening-tail` draws the tail's line, `opening-coin` last. Idle: ear and coin. Base styles are the finished logo.
- [ ] Browser check `opening`: seen to its end (2200 ms or more), orange bars, nothing moves with reduced motion. Replace the coat checks.
- [ ] Commit.

### Task 2: Install guide

**Files:** create `src/ui/install.ts`, `src/ui/install.test.ts`, `src/ui/InstallGuide.tsx`; change `src/App.tsx`, `src/ui/Settings.tsx`, `src/ui/icons.tsx`,
`scripts/browser-check.mjs`

**Produces:** `isBrowserOnIphone(userAgent: string, installed: boolean): boolean`, `canInstall(): boolean`, `installSeen(): boolean`,
`markInstallSeen(): void`, `InstallScreen({ hasRecords, onDone })`, `InstallSteps({ hasRecords })`

- [ ] Test `isBrowserOnIphone`: true for Safari and Chrome on an iPhone; false when installed, on Android, an iPad and Windows. See it fail, then write it.
- [ ] Build the screen with the spec's words. It shows after the lock and before the nickname, and "Not now" passes it even when storage is blocked.
- [ ] Settings, App: a row "Add to Home Screen", only while `canInstall()`.
- [ ] Browser check `install`: new, with records and a real export, skipped and reopened, installed, not an iPhone, locked, storage blocked; at 375 x 667,
      390 x 844 and 440 x 956 nothing is cut off sideways.
- [ ] Commit.

### Task 3: Android extras out

**Files:** delete `src/ui/useBack.ts`; change its ten users, `README.md`, `docs/design.md`, `vite.config.ts`, `scripts/browser-check.mjs`

- [ ] Rewrite the browser check `back` as `escape`: the same steps with the Escape key. The wallet's checks press Escape too.
- [ ] Remove `useBack`, then the Android wording. The checks pass.
- [ ] Commit.

### Task 4: News and the whole check

- [ ] Entry `2026-12-28-iphone-logo` at the top of `NEWS`. `npm run check:news` passes.
- [ ] `BROWSER_PATH` lets the browser checks use another browser; Edge stays the default.
- [ ] All tests, the build and every browser check pass. Commit.
