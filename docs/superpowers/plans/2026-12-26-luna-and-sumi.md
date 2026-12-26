# Luna and Sumi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Choose Yuki, Luna or Sumi in Settings, and see that cat and its name everywhere.

**Architecture:** The cats' ids and names are in `src/core/cats.ts`, because the chat rules need them. The drawing stays one drawing: fur, eyes and the lines on fur become color tokens such as `{fur}`, filled in from the cat's coat as the last step. The choice is a small store in `src/ui/cat.ts` read with a hook, because the lock and nickname screens are outside App's contexts.

**Tech Stack:** React 19, Tailwind 4, Vitest, Playwright with Edge. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-26-luna-and-sumi-design.md`

## Global Constraints

- Yuki's drawings do not change at all, and Yuki is the default.
- Luna: black, green eyes. Sumi: black with white muzzle, chest and paws, brown eyes. Black fur is dark charcoal.
- Stay as they are: the app's name, icon, opening and update message; the passkey and its text in `LockSection`; `yuki-*` storage keys; `from: "yuki"`; `#tell-yuki`; the `.yk` classes; the backup format.
- Works at 320px without scrolling sideways, in light and dark. Nothing is pushed.
- Run Vitest from `C:\`, with a capital C.

## Review Focus

- A damaged or unknown saved cat shows Yuki, and the app still opens (Task 3).
- The chosen cat is on the lock screen and the nickname screen, which are outside App's contexts (Task 4).
- With Yuki chosen, "luna borrowed 50" is money lent to a person called Luna (Task 1).
- Locked badges give away neither the outfit nor the coat, whichever cat is chosen (Task 2).
- Where storage is blocked, a tap still switches the cat until the app closes (Task 3).

---

### Task 0: A clean start

The categories work this builds on is commit `9841b26` on `custom-categories`. Someone is still changing `src/db.ts`, `src/db.test.ts` and `src/ui/BackupSection.tsx` in the main folder. This plan needs none of them, so leave them alone.

- [ ] Make a worktree with a new branch, `luna-and-sumi`, from the latest commit on `custom-categories`. Move the two Luna and Sumi documents there and commit them.
- [ ] Install packages there, then run `npm test`, `npm run build` and `npm run check:browser`. All pass before any change; if not, stop and say so.

### Task 1: The cats, and their names in the chat

**Files:** Create `src/core/cats.ts` and `src/core/cats.test.ts`. Modify `src/core/chat.ts` and its test.

**Interfaces, produced:**

- `cats.ts`: `CATS = [{ id: "yuki", name: "Yuki" }, { id: "luna", name: "Luna" }, { id: "sumi", name: "Sumi" }] as const`, `type Cat`, `isCat(v: unknown): v is Cat`, `catName(cat: Cat): string`
- `readMessage(input, data, today, cat: Cat = "yuki")`

- [ ] Failing tests: `isCat` accepts the three ids and refuses `null`, `"Luna"` and `"constructor"`. "luna borrowed 50" is `lent` with Yuki chosen and `borrowed` with Luna chosen; "yuki borrowed 50" is `borrowed` with Yuki and `lent` with Luna.
- [ ] Implement: `BY_OTHERS` becomes a function of the cat, with its name in place of `yuki`. Run the tests and the type check, commit.

### Task 2: Drawing them

**Files:** Modify `src/ui/{draw,catArt,outfits,badgeArt}.ts` and `catArt.test.ts`. Create `src/ui/coats.ts`.

**Interfaces:**

- Consumes: `Cat`, `CATS`
- Produces: `catArt(mood, outfit, id, cat: Cat = "yuki")`, `catHead(outfit, id, cat: Cat = "yuki")`, `badgeArt(badge, id, cat: Cat = "yuki")`
- `coats.ts`: `COATS: Record<Cat, Coat>`, `Coat { fur; inner; eye; line; mouthLine; nose; paw; pawLine; white?: string }`, `paint(drawing: string, coat: Coat): string`

Starting colors, to be adjusted by eye:

|      | fur       | inner ear | eye       | line on fur | mouth, nose | paw, toe lines       |
| ---- | --------- | --------- | --------- | ----------- | ----------- | -------------------- |
| Yuki | `#c9ced6` | `#a7aeba` | `#3aa6ff` | `#1c1a1e`   | `#1c1a1e`   | `#c9ced6`, `#1c1a1e` |
| Luna | `#46444f` | `#6b6775` | `#5fcf6a` | `#d9d5e0`   | `#d9d5e0`   | `#46444f`, `#d9d5e0` |
| Sumi | `#46444f` | `#6b6775` | `#c98a4b` | `#d9d5e0`   | `#1c1a1e`   | `#ffffff`, `#1c1a1e` |

- [ ] Before changing anything, save every mood and outfit from `catArt`, and every outfit from `catHead`, to a file in the scratchpad.
- [ ] Failing tests, for every cat: the existing soundness checks in every mood and outfit; no `{` left in any drawing; the three cats differ in every mood; a locked badge has no `"#…"` color and is the same for Yuki and Luna.
- [ ] Implement. Only fur, eyes, and lines or a nose on fur become tokens. Outlines, props, shadows and marks beside the cat keep `INK`, and the crown's gems keep their own `#3aa6ff`.
- [ ] Sumi's white: a muzzle shape after `faceFill`, a chest shape in `torso` where cloth does not cover it, and white paws. For the two resting arms, draw the arm white, then the fur down to the wrist with the clip regions the sleeves use, then any sleeve. New clip ids start with `id`.
- [ ] Compare with the saved file: Yuki is identical. Run the tests and the type check.
- [ ] Look at pictures from Edge with the app's CSS: each cat in all nine moods and all seven outfits, on `#f7f7f7`, `#0d0d0d`, `#1b1b1b`, the orange band and `#bf2237`. Adjust colors until faces, paws and the DJ and Graduate clothes read clearly.
- [ ] Commit. Show the user the three cats before going on, as Sumi's markings were assumed.

### Task 3: The choice, and the name everywhere

**Files:** Create `src/ui/cat.ts` and `src/ui/cat.test.ts`. Modify `src/ui/{Mascot,StreakBadges,Nickname,Today,ChatSheet,Guide,LockGate,Settings,TabBar,WalletSheets}.tsx`, `src/ui/catArt.ts`.

**Interfaces:**

- Consumes: Tasks 1 and 2
- Produces: `readCat(stored: string | null): Cat`, `chooseCat(cat: Cat): void`, `useCat(): { cat: Cat; name: string }`. `Mascot` takes an optional `cat`, for the picker.

- [ ] Failing tests: `readCat` returns the three ids, and `"yuki"` for `null`, `""`, `"Luna"`, `"constructor"` and `"{"`. When `localStorage.setItem` throws, `chooseCat("luna")` does not throw and listeners are told.
- [ ] Implement the store with `useSyncExternalStore`. The value lives in memory and is saved as plain text under `yuki-cat`.
- [ ] `Mascot` and `BadgeArt` draw the chosen cat, with it in their `useMemo` dependencies. `ChatSheet` passes it to `readMessage`.
- [ ] Replace the name in: Nickname (greeting, toast), StreakBadges, Today, ChatSheet ("Tell …", "Chat with …", "Message to …"), Guide ("…'s tip"), LockGate ("… is keeping this locked"), Settings ("…'s tour"), TabBar ("Tell … what you spent"), WalletSheets ("This matches what … already has."). Remove `CAT_NAME`.
- [ ] Run the tests and the type check, commit.

### Task 4: The Mascot page

**Files:** Create `src/ui/MascotSection.tsx`. Modify `src/ui/Settings.tsx`, `src/ui/icons.tsx`, `scripts/browser-check.mjs`, `docs/design.md`.

**Interfaces:** Consumes `CATS`, `useCat`, `chooseCat` and `Mascot`'s `cat`.

- [ ] Browser scenario `mascots`, at 320px in dark, failing first: the row says Yuki; the page has three buttons, with only Yuki pressed; tapping Luna presses it and the row says Luna; Today, the chat button, the chat's title, a tip, the tour row and the badges follow; it lasts after reopening; the lock screen says "Luna is keeping this locked" and draws Luna; a new user with `yuki-cat` set to `sumi` reads "Hi, I'm Sumi!"; `yuki-cat` set to `x` shows Yuki; nothing scrolls sideways. Take pictures in light and dark.
- [ ] Implement: a Mascot row under You after Nickname, with the lucide `Cat` icon and the name as its value. The page is a group labelled "Mascot" with three buttons side by side, like `ThemeSection`, each with the cat in the `cool` mood above its name and `aria-pressed`. One line below: "Your cat shows up all over the app, and wears the outfits you earn."
- [ ] Update `docs/design.md`: the three cats, where the choice is kept, and what stays Yuki.
- [ ] Build, run every test and every browser scenario, look at the pictures, commit.
