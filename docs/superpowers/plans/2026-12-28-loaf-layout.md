# Loaf's own layout: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** The approved home screen, floating bar and chat places, a 10-second start, a daily slice moment and a picture to share.

**Spec:** `docs/superpowers/specs/2026-12-28-loaf-layout-design.md`. **Mockup:** `2026-12-28-loaf-layout.png` beside it.

## Global constraints

- No change to how money is counted or stored. Storage keys start with `yuki-`. No new dependencies.
- Text 4.5:1, icons 3:1, 44px to tap, 320px to 440px wide, light and dark, reduced motion, keyboard.
- Old checks that name old places are rewritten, never dropped without a new one in their place.

## Review focus

1. Over the limit, no end date, no money: the top still says the right thing. 2. Amounts up to ten million pesos and 20-letter nicknames fit.
2. A new day while the app stays open. 4. A plan changed overnight does not change what the leftover slice says. 5. Sharing is cancelled or missing.

### Task 1: Rules, tests first

- [ ] `src/core/slices.ts`: `slicesOf(budget: ActiveBudget, today: string): Slices`
- [ ] `src/core/leftover.ts`: `leftoverSlice(note: DayNote | null, expenses: readonly Expense[], today: string): number | null`
- [ ] `src/db.ts`: `startUp({ income, until, nickname })`, all or nothing

### Task 2: Bar, chat places, Today, Insights

- [ ] `TabBar`, `TopBar`, `CatFace`, `Slices`, `Today`, `Ring` in `Dashboard`; `QuickActions` and `SpendingCards` go
- [ ] Browser checks for the bar, home, colors on it, scenes, badges

### Task 3: Start, leftover slice, picture

- [ ] `Start`, `dayNotes`, `ShareStreak`; the tour opens only from Settings. Browser checks for each

### Task 4: Tour, docs, news, every check
