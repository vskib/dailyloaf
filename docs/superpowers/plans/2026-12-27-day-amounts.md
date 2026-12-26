# Different amounts for different days: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the user marks each weekday Less, Normal or More, and the daily limit follows.

**Architecture:** the plan gets an optional list of seven kinds. A new `src/core/days.ts` turns kinds into shares, and `computeBudget`
splits the money by them. An active budget also says its plain average and whether its days differ, so sentences and warnings need nothing
else. One new form sets the list.

**Tech Stack:** TypeScript, React, Dexie, Radix dialogs, Tailwind, Vitest, Playwright on Microsoft Edge. No new packages.

**Spec:** [2026-12-27-day-amounts-design.md](../specs/2026-12-27-day-amounts-design.md)

## Global constraints

- Before starting: the working tree has someone's unfinished removal of the opening sound, in `news.ts`, `browser-check.mjs` and
  `design.md` among others. Ask the user to have it committed first. Never commit, stash or undo it as part of this work.
- Then create the branch `day-amounts` and commit the spec and this plan to it, before Task 1. A push to `main` publishes the app, so merge
  and push only when the user says so.
- Commit by path every time (`git commit -m "..." -- <files>`), so nothing else that is staged goes along.
- Money is whole centavos, rounded down. Dates are `YYYY-MM-DD`. Lists of weekdays are Sunday first, as `weekday()` counts.
- Shares: Less 1, Normal 2, More 3. A missing list means all Normal.
- When the days from today to the last day are alike, the split and the wording are exactly what they were. The early warning is unchanged
  only when all seven kinds are alike, because it compares with a whole week. No existing test may need changing.
- Backups stay version 4.
- `src/core` has no React and no database.
- Run the tests from `C:\PLANNER` with a capital C. From `c:\` every test file fails to load.
- Commits end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`.

## Review focus

- Days that differ over the week but not in what is left of it (Monday to Wednesday): the old sentences, without "on average". Task 2.
- Marking today Less after already spending: today is over its limit, and nothing else breaks. Task 1.
- Money below zero: the form shows no amounts instead of negative ones. Task 1.
- Setting the days before any money or plan exists: they are kept, and used once money comes. Task 1.
- Large amounts at 320px: nothing sticks out of the form. Task 3.

## Files

| File                                                              | Change                                                     |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `src/core/types.ts`                                               | `DayKind`, `DAY_KINDS`, `isDayKind`, `Plan.days`           |
| `src/core/days.ts`, `days.test.ts`                                | new: shares and the row's text                             |
| `src/core/budget.ts`                                              | the split, `average`, `uneven`, `days`, `amountsByWeekday` |
| `src/core/backup.ts`, `src/db.ts`                                 | keep the list                                              |
| `src/core/message.ts`, `afford.ts`, `insights.ts`, `guide.ts`     | sentences and the early warning                            |
| `src/ui/IncomeSheet.tsx`, `src/ui/Utang.tsx`                      | use the shared sentence                                    |
| `src/ui/DaysSheet.tsx`                                            | new: the form                                              |
| `src/ui/MoneyScreen.tsx`, `src/App.tsx`                           | the row, and opening the form                              |
| `scripts/browser-check.mjs`, `src/core/news.ts`, `docs/design.md` | check, news, documentation                                 |

---

### Task 1: split the money by kind of day, and keep the kinds

**Files:** modify `src/core/types.ts`, `src/core/budget.ts`, `src/core/backup.ts`, `src/db.ts`; create `src/core/days.ts`; tests in
`src/core/days.test.ts`, `budget.test.ts`, `backup.test.ts` and `src/db.test.ts`.

**Interfaces, produced:**

```ts
// types.ts
export const DAY_KINDS = ["less", "normal", "more"] as const;
export type DayKind = (typeof DAY_KINDS)[number];
export const isDayKind: (v: unknown) => v is DayKind;
// in Plan: how much each weekday needs, Sunday first. Missing means all alike.
days?: DayKind[];

// days.ts
export const SAME_DAYS: readonly DayKind[]; // seven times "normal"
export function sharesOn(days: readonly DayKind[], date: string): number;
/** Both ends included. 0 when `to` is before `from`. */
export function sharesBetween(days: readonly DayKind[], from: string, to: string): number;
export function daysDiffer(days: readonly DayKind[], from: string, to: string): boolean;
/** "All days the same", or "Less: Wed, Sat, Sun. More: Fri." */
export function daysSay(days: readonly DayKind[]): string;

// budget.ts: the active status also has
average: number; // what dailyLimit was before this change: the even split
uneven: boolean; // daysDiffer from today to the last day
days: readonly DayKind[]; // the plan's, or SAME_DAYS
export type ActiveBudget = Extract<Budget, { status: "active" }>;
/** Sunday first. Null for a weekday that does not come by the last day, and for all of them when nothing is left to split. */
export function amountsByWeekday(budget: Budget, today: string): (number | null)[];
```

- [ ] **Step 1: write the failing tests**

`days.test.ts`:

```ts
const WEEK: DayKind[] = [
  "less",
  "normal",
  "normal",
  "less",
  "normal",
  "more",
  "less",
];

it("adds up shares, both ends included", () => {
  expect(sharesBetween(WEEK, "2026-01-05", "2026-01-11")).toBe(12); // Monday to Sunday
  expect(sharesBetween(WEEK, "2026-01-09", "2026-01-09")).toBe(3);
  expect(sharesBetween(WEEK, "2026-01-09", "2026-01-08")).toBe(0);
});
it("says how the week stands, from Monday", () => {
  expect(daysSay(WEEK)).toBe("Less: Wed, Sat, Sun. More: Fri.");
  expect(daysSay(["less", ...Array(5).fill("normal"), "less"])).toBe(
    "Less: Sat, Sun.",
  );
  for (const kind of DAY_KINDS)
    expect(daysSay(Array(7).fill(kind))).toBe("All days the same");
});
```

`budget.test.ts`, with its own `data`, `plan`, `got`, `spend` and `active` (₱1,000 on Monday Jan 5, until Wednesday Jan 14):

```ts
const WEEK: DayKind[] = [
  "less",
  "normal",
  "normal",
  "less",
  "normal",
  "more",
  "less",
];
const WEEKEND: DayKind[] = [
  "less",
  "normal",
  "normal",
  "normal",
  "normal",
  "normal",
  "less",
];

describe("days that need different amounts", () => {
  const week = (until = "2026-01-11", over: Partial<AppData> = {}) =>
    data({
      plan: plan({ days: WEEK, until }),
      incomes: [got("2026-01-05", 70000)],
      ...over,
    });
  const weekend = (...expenses: Expense[]) =>
    data({ plan: plan({ days: WEEKEND }), expenses });

  it("gives each day its share", () => {
    expect(active(week(), "2026-01-05")).toMatchObject({
      dailyLimit: 11666,
      average: 10000,
      uneven: true,
    });
    expect(
      amountsByWeekday(computeBudget(week(), "2026-01-05"), "2026-01-05"),
    ).toEqual([5833, 11666, 11666, 5833, 11666, 17500, 5833]);
  });
  it("has no amount for a weekday after the last day", () =>
    expect(
      amountsByWeekday(
        computeBudget(week("2026-01-07"), "2026-01-05"),
        "2026-01-05",
      ),
    ).toEqual([null, 28000, 28000, 14000, null, null, null]));
  it.each(DAY_KINDS)("is the even split when every day is %s", (kind) =>
    expect(
      active(data({ plan: plan({ days: Array(7).fill(kind) }) }), "2026-01-05"),
    ).toMatchObject({ dailyLimit: 10000, average: 10000, uneven: false }),
  );
  it("spreads leftovers and overspending by share", () => {
    expect(active(weekend(), "2026-01-05").dailyLimit).toBe(11111);
    expect(active(weekend(), "2026-01-06").dailyLimit).toBe(12500); // nothing spent on Monday
    expect(
      active(weekend(spend("2026-01-05", 20000)), "2026-01-06").dailyLimit,
    ).toBe(10000);
  });
  it("gives the last day everything, whatever its kind", () =>
    expect(active(week("2026-01-10"), "2026-01-10")).toMatchObject({
      dailyLimit: 70000,
      uneven: false,
    }));
  it("never hands out more than there is", () => {
    const expenses: Expense[] = [];
    for (let d = 5; d <= 11; d++) {
      const date = `2026-01-${String(d).padStart(2, "0")}`;
      expenses.push(
        spend(
          date,
          active(week(undefined, { expenses: [...expenses] }), date).dailyLimit,
        ),
      );
    }
    expect(expenses.reduce((t, e) => t + e.amount, 0)).toBe(70000); // the last day takes the rounding
  });
  it("puts today over its limit when it is marked Less after spending", () => {
    const less = plan({
      days: ["normal", "less", ...Array(5).fill("normal")] as DayKind[],
    });
    const b = active(
      data({ plan: less, expenses: [spend("2026-01-05", 9000)] }),
      "2026-01-05",
    );
    expect(b.dailyLimit).toBe(5555); // Mondays Jan 5 and 12 are Less: 18 shares
    expect(overspend(b)).toEqual({ kind: "today", amount: 3445 });
  });
  it("has no amounts when nothing is left, or nothing to go by", () => {
    const none = Array(7).fill(null);
    const at = (d: AppData) =>
      amountsByWeekday(computeBudget(d, "2026-01-06"), "2026-01-06");
    expect(at(weekend(spend("2026-01-05", 120000)))).toEqual(none);
    expect(at(data({ incomes: [] }))).toEqual(none);
    expect(at(data({ plan: plan({ until: null }) }))).toEqual(none);
  });
});
```

`backup.test.ts`, next to "keeps the day a bill is due": a plan whose `days` is a valid list comes back equal. `it.each` rejects a list of
six, a list with `"lots"`, `null` and `"less"`. The existing tests already cover a backup without the list.

`db.test.ts`: with no plan yet, `setPlan({ days })`, then `addIncome`. The snapshot's `plan.days` equals the list.

- [ ] **Step 2:** `npx vitest run src/core src/db.test.ts`. Expected: the new tests fail, the old ones pass.
- [ ] **Step 3: implement**
  - The daily limit is `floor((moneyLeft + spentToday) * sharesOn(today) / sharesBetween(today, until))`. `average` keeps the old formula.
  - `amountsByWeekday` uses the same formula with the shares of the first such weekday from today to `until`, and gives only nulls when
    `moneyLeft + spentToday <= 0`.
  - `readPlan` fails with "has an invalid list of days" unless the list is missing or has exactly seven valid kinds, and leaves the key out
    when it is missing.
  - `setPlan` in `db.ts` also accepts `days`.
- [ ] **Step 4:** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** commit these files: "Split the money by how much each day needs".

---

### Task 2: sentences and the early warning

**Files:** modify `src/core/message.ts`, `afford.ts`, `insights.ts`, `guide.ts`, `src/ui/IncomeSheet.tsx`, `src/ui/Utang.tsx`; tests in
`src/core/message.test.ts`, `insights.test.ts`, `guide.test.ts`.

**Interfaces, consumed:** `ActiveBudget` with `average`, `uneven`, `days`; `sharesOn` (Task 1).

**Interfaces, produced:**

```ts
// message.ts: what the Add money and utang forms say
export function perDaySays(budget: ActiveBudget): string;
// afford.ts: the "stretch" verdict gets `uneven: boolean`. When true, `before` is the planned average of the days after today.
// insights.ts: same signature. Now 0, never negative, when the money lasts.
export function daysShort(budget: Budget, average: number): number | null;
```

- [ ] **Step 1: write the failing tests.** All use ₱1,000 received on Jan 5 and `WEEKEND` from Task 1, unless said otherwise.

`perDaySays`:

| Today  | Until  | Days    | Says                                                |
| ------ | ------ | ------- | --------------------------------------------------- |
| Jan 5  | Jan 14 | none    | "About ₱100.00 a day until Jan 14, 2026"            |
| Jan 5  | Jan 14 | WEEKEND | "About ₱100.00 a day on average until Jan 14, 2026" |
| Jan 12 | Jan 14 | WEEKEND | "About ₱333.33 a day until Jan 14, 2026"            |
| Jan 14 | Jan 14 | WEEKEND | "About ₱1,000.00 for today, the last day"           |

`affordSays(canAfford(budget, price)).text`:

| Today                     | Until  | Days    | Price | Says                                                                         |
| ------------------------- | ------ | ------- | ----- | ---------------------------------------------------------------------------- |
| Jan 5                     | Jan 14 | none    | ₱400  | "You'd have ₱66.66 a day for the next 9 days. Your limit today is ₱100.00."  |
| Jan 5                     | Jan 14 | WEEKEND | ₱400  | "You'd have ₱66.66 a day on average for the next 9 days, instead of ₱98.76." |
| Jan 5, ₱200 already spent | Jan 14 | WEEKEND | ₱100  | "You'd have ₱77.77 a day on average for the next 9 days, instead of ₱88.88." |
| Jan 9                     | Jan 10 | WEEK    | ₱800  | "You'd have ₱200.00 for tomorrow, instead of ₱250.00."                       |

The last row is a sentence the spec does not have, because "on average for the next 1 day" makes no sense.

`daysShort(budget, 10000)`:

| Today      | Until      | Money received | Days    | Result |
| ---------- | ---------- | -------------- | ------- | ------ |
| Fri Jan 9  | Sun Jan 11 | ₱120           | none    | 1      |
| Fri Jan 9  | Sun Jan 11 | ₱120           | WEEKEND | 0      |
| Fri Jan 9  | Sun Jan 11 | ₱110           | WEEKEND | 1      |
| Fri Jan 9  | Sun Jan 11 | ₱500           | none    | 0      |
| Mon Jan 12 | Wed Jan 14 | ₱220           | none    | 0      |
| Mon Jan 12 | Wed Jan 14 | ₱220           | WEEKEND | 1      |

The last row has `uneven` false. The kinds still count there, because school days cost more than the week's average.

`dashboardSays`, with that file's `data` and `plan({ days: WEEKEND })`:

| Expenses                        | Says                                                                                |
| ------------------------------- | ----------------------------------------------------------------------------------- |
| `spent(11, 500)`                | "Let's slow down. Keep to each day's limit and you'll reach Jan 21."                |
| `spent(11, 500), spent(12, 90)` | "Let's slow down. From tomorrow, keep to each day's limit and you'll reach Jan 21." |

- [ ] **Step 2:** `npx vitest run src/core`. Expected: the new tests fail.
- [ ] **Step 3: implement**
  - `canAfford`, when uneven: `before = floor((moneyLeft - max(0, safeToday)) / days)`. Without the `max`, money already overspent today would be added back.
  - `daysShort`: a day costs `average * 7 * its shares / the shares of all seven days`. Count the days after today, in order, that `moneyLeft`
    still covers. The result is the days after today minus that count. Compare whole numbers by multiplying instead of dividing. Update
    its comment.
  - `tooFast` in `guide.ts` uses the new wording only when `budget.uneven`.
  - `IncomeSheet.tsx` and `Utang.tsx` call `perDaySays(preview)` in place of the template they both repeat. The conditions around it stay.
- [ ] **Step 4:** `npm test` and `npm run typecheck`. Expected: all pass.
- [ ] **Step 5:** commit these files: "Say a day on average when the days differ".

---

### Task 3: set the days on the Money tab

**Files:** create `src/ui/DaysSheet.tsx`; modify `src/ui/MoneyScreen.tsx`, `src/App.tsx`, `scripts/browser-check.mjs`,
`src/core/news.ts`, `docs/design.md`.

**Interfaces, consumed:** `amountsByWeekday`, `computeBudget`, `daysSay`, `SAME_DAYS`, `DAY_KINDS`, `setPlan({ days })`.

**Interfaces, produced:** `DaysForm({ data, today, onClose })`; `MoneyScreen` gets `onDays: () => void`; `App` gets the form kind `"days"`.

- [ ] **Step 1: write the failing browser check**, a scenario named `days`, opened on 2026-01-05 and loaded with `plan`:
  1. Today shows ₱100.00. On Money, the button "How much each day needs" says "All days the same".
  2. In the form, tap Less in the groups "Saturday" and "Sunday". Monday shows ₱111.11 and Saturday ₱55.55 before saving.
  3. Close without saving. The row still says "All days the same" and Today still shows ₱100.00.
  4. Set them again and Save. The row says "Less: Sat, Sun." and Today shows ₱111.11.
  5. In Add money, type 100: "About ₱110.00 a day on average until Jan 14, 2026".
  6. Reload. Today still shows ₱111.11.
  7. Open the form, tap "Make all days the same", then Save. Today shows ₱100.00.
  8. At 320px wide with ₱999,999.00 received and Friday set to More, in light and dark: nothing in the form is wider than its box, and the
     page fits across. Take a picture of each.
- [ ] **Step 2:** `npm run build`, then `npm run check:browser -- days`. Expected: it fails, because the button is missing.
- [ ] **Step 3: build the form**, following `DueSheet.tsx`:
  - `SheetHeader` titled "How much each day needs", then seven rows from Monday to Sunday. Each has the short day name with its amount
    under it, and a `role="group"` labeled with the full day name, holding three `aria-pressed` buttons, "Less", "Normal" and "More",
    styled like those in `UntilPicker`.
  - The draft starts from the plan's list or `SAME_DAYS`. Amounts come from `computeBudget` on the data with the draft in its plan
    (`EMPTY_PLAN` when there is none). Null shows nothing, and the row keeps its height.
  - "Save" calls `setPlan({ days: draft })` with the message "Days saved". "Make all days the same" only changes the draft, and is hidden
    when every day is already Normal.
- [ ] **Step 4: add the row** below `UntilEditor` inside "Make it last until" on the Money tab only, not in Today's copy of that card. It is
      one button with "How much each day needs" and `daysSay(...)` under it. `App.tsx` opens the form the way it opens `due`.
- [ ] **Step 5: news and documentation.** A new first entry in `NEWS`, with the day it is published in its id (`<date>-days`):

```ts
lines: [
  "Give school days more and free days less",
  "Set it in Money, under Make it last until",
],
```

In `docs/design.md`: the split by shares in the formula under "Decisions beyond the spec", and one point on the kinds, the form and why
the kinds follow the money instead of being exact amounts.

- [ ] **Step 6:** `npm run format`, `npm test`, `npm run build`, `npm run check:browser` and `npm run check:news`. Expected: all pass. Check
      with `git diff --stat` that formatting changed only this work's files. Look at both pictures from step 1.
- [ ] **Step 7:** commit these files: "Let people set how much each day needs".
