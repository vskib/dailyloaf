# Smarter Chat Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The chat answers questions about any past period, follows up on the last one, and changes, deletes and undoes expenses, offline and without AI.

**Architecture:** `readMessage` stays the one entry point and gets the conversation's context as an input. Periods, questions, answers, corrections and small talk each get a file in `src/core`. `ChatSheet` keeps the context on the cat's messages and does the saving through new functions in `src/db.ts`.

**Tech Stack:** TypeScript, React 19, Dexie, Vitest, Playwright (`scripts/browser-check.mjs`). No new packages.

**Spec:** `docs/superpowers/specs/2026-12-27-smarter-chat-design.md`

## Global Constraints

- No AI, no network, no new dependency. The conversation is never stored.
- `src/core` has no React and no database.
- Every message works in English and Tagalog.
- All `describe("logging")` tests, and all others about logging, pass without being edited.
- Amounts are integer centavos. Dates are local `YYYY-MM-DD`.
- The cat's name comes from `catName(cat)`, never written as "Yuki".
- Work on the branch `smarter-chat`. Do not push: a push to `main` publishes the app.
- Run Vitest from `C:\PLANNER` with a capital C (PowerShell: `Set-Location C:\PLANNER`), or every test fails to load.
- During a task run only its own test file. Before each commit run `npx tsc --noEmit` and `npx vitest run` at the same time.

## Review Focus

- A name with special characters ("c++ (book)", "🍜 ramen") in a question or change: taken literally, never an error. (Task 2, Task 4)
- An expense without a name: replies and buttons use its category. (Task 5)
- A number in a question that is not a price ("spent at 7-eleven last 2 weeks"): still a question. (Task 2)
- A word that is both a bill and an expense ("how much did I spend on boarding?"): answers the spending. (Task 2)
- A follow-up after midnight: the old "today" is not used again. (Task 5)

## Files

| File                                                                   | Responsibility                                                                    |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `src/core/words.ts` (new)                                              | Amounts, wallets, names and categories in a piece of text, moved out of `chat.ts` |
| `src/core/periods.ts` (new)                                            | "Last month" and the like, with their label                                       |
| `src/core/questions.ts` (new)                                          | A question's parts, and follow-ups                                                |
| `src/core/answers.ts` (new)                                            | The reply to a question                                                           |
| `src/core/corrections.ts` (new)                                        | Change, delete and undo                                                           |
| `src/core/smallTalk.ts` (new)                                          | Greetings, thanks, help                                                           |
| `src/core/sample.ts` (new)                                             | The spec's sample data, imported only by tests                                    |
| `src/core/chat.ts`                                                     | The order things are tried in, the context, logging                               |
| `src/db.ts`                                                            | Changing, deleting and undoing with a check                                       |
| `src/ui/ChatSheet.tsx`, `App.tsx`, `Settings.tsx`, `BackupSection.tsx` | Replies, buttons, clearing after an import                                        |

---

### Task 1: Shared words, and periods

**Files:**

- Create: `src/core/words.ts`, `src/core/periods.ts`, `src/core/periods.test.ts`, `src/core/sample.ts`
- Modify: `src/core/chat.ts`, `src/core/dates.ts`, `src/core/guide.ts`

**Interfaces:**

- Produces, from `words.ts`, moved unchanged out of `chat.ts`: `centavos`, `findWallets`, `WALLET_WORDS`, `FILLER`, `Part`, `readPart`, `inRegExp`, `ownFinder`, `KEYWORDS`, `findCategory`, `guessCategory`
- Produces, from `dates.ts`: `shortDay(date: string): string`, "Jan 10" without the year. `guide.ts` uses it in place of its own `.replace(/, \d+$/, "")`.
- Produces, from `periods.ts`:

```ts
export interface Period {
  from: string;
  to: string;
  /** Ends a sentence: "today", "last week (Dec 14 to 20)", "in November". */
  label: string;
}
/** `period` is null when none was said. `coming` is true for a day that has not come. `text` is the rest. */
export function takePeriod(
  text: string,
  today: string,
): { period: Period | null; coming: boolean; text: string };
export const thisMonth: (today: string) => Period;
export const thisWeek: (today: string) => Period;
export const onlyToday: (today: string) => Period;
```

- [ ] **Step 1: Move the helpers to `words.ts`** with no other change. Run `npx vitest run src/core/chat.test.ts`. Expected: PASS, with the test file untouched.

- [ ] **Step 2: Write `sample.ts`**, exporting `today = "2026-12-27"` and `sample: AppData` with the spec's sample data. Ids: income `i`, expenses `lunch10`, `jeep`, `jollibee`, `lunch` (today's), bill `b`, goal `g`. All in Cash. Categories Food, Transport, Food, Food. Notes "Lunch", "Jeep", "Jollibee", "Lunch".

- [ ] **Step 3: Write the failing tests in `periods.test.ts`**

```ts
const at = (text: string, day = "2026-12-27") =>
  takePeriod(normalize(text), day).period;
it.each([
  ["today", "2026-12-27", "2026-12-27", "today"],
  ["kahapon", "2026-12-26", "2026-12-26", "yesterday"],
  ["on friday", "2026-12-25", "2026-12-25", "on Dec 25, 2026"],
  ["on Sept 3", "2026-09-03", "2026-09-03", "on Sep 3, 2026"], // further back than logging allows
  ["this week", "2026-12-21", "2026-12-27", "this week"],
  ["ngayong linggo", "2026-12-21", "2026-12-27", "this week"],
  ["last week", "2026-12-14", "2026-12-20", "last week (Dec 14 to 20)"],
  ["nakaraang linggo", "2026-12-14", "2026-12-20", "last week (Dec 14 to 20)"],
  [
    "noong isang linggo",
    "2026-12-14",
    "2026-12-20",
    "last week (Dec 14 to 20)",
  ],
  ["this month", "2026-12-01", "2026-12-27", "this month"],
  ["last month", "2026-11-01", "2026-11-30", "in November"],
  ["noong isang buwan", "2026-11-01", "2026-11-30", "in November"],
  ["noong Nobyembre", "2026-11-01", "2026-11-30", "in November"],
  ["in december", "2026-12-01", "2026-12-27", "this month"],
  ["last 3 days", "2026-12-25", "2026-12-27", "in the last 3 days"],
  ["past 2 weeks", "2026-12-14", "2026-12-27", "in the last 14 days"],
  ["ngayong taon", "2026-01-01", "2026-12-27", "this year"],
])("%s", (text, from, to, label) =>
  expect(at(text)).toEqual({ from, to, label }),
);
it("noong linggo is Sunday, not the week", () =>
  expect(at("noong linggo", "2026-12-30")).toMatchObject({
    from: "2026-12-27",
    to: "2026-12-27",
  }));
it.each([
  [
    "last week",
    "2027-01-04",
    "2026-12-28",
    "2027-01-03",
    "last week (Dec 28 to Jan 3)",
  ],
  ["this week", "2026-12-21", "2026-12-21", "2026-12-21", "this week"], // a Monday
  ["last month", "2027-01-01", "2026-12-01", "2026-12-31", "in December 2026"],
  ["in november", "2027-01-15", "2026-11-01", "2026-11-30", "in November 2026"],
])("%s on %s", (text, day, from, to, label) =>
  expect(at(text, day)).toEqual({ from, to, label }),
);
it("nothing said is not today", () => expect(at("jollibee")).toBeNull());
it("removes what it read", () =>
  expect(takePeriod("jollibee last month", "2026-12-27").text).toBe(
    "jollibee",
  ));
it.each(["tomorrow", "bukas", "next week", "next month"])(
  "%s has not come",
  (text) =>
    expect(takePeriod(text, "2026-12-27")).toMatchObject({
      period: null,
      coming: true,
    }),
);
```

A month's year is in the label only when it is not this year. `normalize` turns "3 days" into "3_days", so patterns must accept both. A bare "may" is not a month; "in may" and "noong mayo" are.

- [ ] **Step 4: Run** `npx vitest run src/core/periods.test.ts`. Expected: FAIL, `takePeriod` is not defined.
- [ ] **Step 5: Implement `periods.ts`.** Weeks and months first, then a single day through `takeDate`. Give `takeDate` an optional `furthest = FAR_BACK` parameter so questions can pass `Infinity`; its other behavior stays.
- [ ] **Step 6: Run** the full checks. Expected: PASS.
- [ ] **Step 7: Commit** "Read periods like last month, for questions in the chat".

---

### Task 2: Questions and follow-ups

**Files:** Create `src/core/questions.ts`, `src/core/questions.test.ts`

**Interfaces:**

- Consumes: `takePeriod`, `Period`, `ownFinder`, `centavos`, `sample`
- Produces:

```ts
export type Topic =
  | "total"
  | "most"
  | "biggest"
  | "average"
  | "compare"
  | "received"
  | "tomorrow"
  | "last"
  | "bills"
  | "goals"
  | "save";
export type About = { category: Category } | { item: string };
export interface Question {
  topic: Topic;
  about?: About;
  /** Missing when none was said. The answer picks the default. */
  period?: Period;
  /** For "compare". */
  by?: "week" | "month";
  /** The bill or goal asked about, by id. */
  id?: string;
}
export type Asked = Question | "coming" | "two";
/** Null when it is not one of these questions. `text` has been through `normalize`. */
export function readQuestion(
  text: string,
  data: AppData,
  today: string,
): Asked | null;
/** A message with only a period, a thing or both, put into the last question. Null when it is not that. */
export function followUp(
  text: string,
  last: Question | undefined,
  data: AppData,
  today: string,
): Asked | null;
/** Opens the way a question does, in English or Tagalog, with or without "?". */
export function opensAsQuestion(text: string): boolean;
```

- [ ] **Step 1: Write the failing tests**

```ts
const ask = (text: string, data = sample) =>
  readQuestion(normalize(text), data, today);
const NOV = { from: "2026-11-01", to: "2026-11-30", label: "in November" };
it.each([
  ["how much did i spend last month?", { topic: "total", period: NOV }],
  ["magkano nagastos ko noong isang buwan", { topic: "total", period: NOV }],
  [
    "how much did I spend on jollibee?",
    { topic: "total", about: { item: "jollibee" } },
  ],
  [
    "magkano nagastos ko sa jollibee",
    { topic: "total", about: { item: "jollibee" } },
  ],
  [
    "how much did I spend on milk tea last month",
    { topic: "total", about: { item: "milk tea" }, period: NOV },
  ],
  [
    "how much did I spend on food?",
    { topic: "total", about: { category: "Food" } },
  ],
  [
    "magkano nagastos ko sa pagkain",
    { topic: "total", about: { category: "Food" } },
  ],
  [
    "how much did I spend on boarding?",
    { topic: "total", about: { category: "Boarding" } },
  ],
  ["what did i spend the most on?", { topic: "most" }],
  ["saan ako pinakagumastos", { topic: "most" }],
  ["what was my biggest expense?", { topic: "biggest" }],
  ["pinakamalaking gastos ko", { topic: "biggest" }],
  ["average per day?", { topic: "average" }],
  ["magkano kada araw", { topic: "average" }],
  ["am i spending more than last week?", { topic: "compare", by: "week" }],
  [
    "mas malaki ba gastos ko kaysa noong isang buwan",
    { topic: "compare", by: "month" },
  ],
  ["how much can i spend tomorrow?", { topic: "tomorrow" }],
  ["magkano pwede bukas", { topic: "tomorrow" }],
  ["will my money last?", { topic: "last" }],
  ["aabot ba pera ko", { topic: "last" }],
  ["when will i run out of money?", { topic: "last" }],
  ["kailan mauubos pera ko", { topic: "last" }],
  ["when is my boarding due?", { topic: "bills", id: "b" }],
  ["kailan bayaran boarding", { topic: "bills", id: "b" }],
  ["what bills do i have?", { topic: "bills" }],
  ["anong bills ko", { topic: "bills" }],
  ["how much more for my shoes goal?", { topic: "goals", id: "g" }],
  ["magkano pa kulang sa shoes", { topic: "goals", id: "g" }],
  ["how much did i get last month?", { topic: "received", period: NOV }],
  ["magkano natanggap ko", { topic: "received" }],
  ["how can i save money?", { topic: "save" }],
  ["paano makatipid", { topic: "save" }],
])("%s", (text, question) => expect(ask(text)).toEqual(question));
it("numbers that are not prices", () =>
  expect(ask("how much did I spend at 7-eleven last 2 weeks?")).toMatchObject({
    topic: "total",
    about: { item: "7-eleven" },
    period: { from: "2026-12-14" },
  }));
it("special characters are plain text", () =>
  expect(ask("how much did I spend on c++ (book)?")).toMatchObject({
    about: { item: "c++ (book)" },
  }));
it("two things", () =>
  expect(ask("how much did I spend on food and transport?")).toBe("two"));
it("a period to come", () =>
  expect(ask("how much did I spend next week?")).toBe("coming"));
it.each([
  "how much is left?",
  "magkano pa",
  "how much is in gcash?",
  "how much do I owe?",
  "lunch 65",
  "can I buy shoes 450?",
  "how much is a jeep?",
])("not one of these: %s", (text) => expect(ask(text)).toBeNull());

const then = (text: string, last?: Question) =>
  followUp(normalize(text), last, sample, today);
const jollibee: Question = {
  topic: "total",
  about: { item: "jollibee" },
  period: NOV,
};
it.each(["and yesterday?", "what about yesterday", "eh kahapon", "kahapon?"])(
  "%s changes only the day",
  (text) =>
    expect(then(text, jollibee)).toMatchObject({
      topic: "total",
      about: { item: "jollibee" },
      period: { label: "yesterday" },
    }),
);
it("what about food? changes only the thing", () =>
  expect(then("what about food?", jollibee)).toEqual({
    ...jollibee,
    about: { category: "Food" },
  }));
it("without a question before it", () => {
  expect(then("what about food?")).toEqual({
    topic: "total",
    about: { category: "Food" },
  });
  expect(then("lunch?")).toBeNull(); // still asks for its price
});
it("after a question that has no thing or day", () =>
  expect(then("what about food?", { topic: "bills" })).toEqual({
    topic: "total",
    about: { category: "Food" },
  }));
it.each(["and then lunch 65", "what about 300", "and jeep 26"])(
  "not a follow-up: %s",
  (text) => expect(then(text, jollibee)).toBeNull(),
);
it.each([
  "how much is it",
  "did i spend 500",
  "magkano 50",
  "is my money ok",
  "kailan yun",
])("%s opens as a question", (t) => expect(opensAsQuestion(t)).toBe(true));
it.each(["will 200", "may 50", "do it yourself book 200", "jeep 26"])(
  "%s does not",
  (t) => expect(opensAsQuestion(t)).toBe(false),
);
```

- [ ] **Step 2: Run** `npx vitest run src/core/questions.test.ts`. Expected: FAIL, not defined.
- [ ] **Step 3: Implement `questions.ts`.** Take the period first, then find the topic, then what follows on/at/for/in/sa/ng. A thing is a category only when the whole thing is a category's name (own ones included, also removed) or one of: food, pagkain, transport, transportation, pamasahe, commute, school, load, data, boarding, personal. Otherwise it is an item, in lower case. Topics that take a thing: `total`, `biggest`, `average`. A follow-up onto any other topic becomes `total`, except a period alone onto `most` or `received`, which keeps the topic. "Will" opens a question only before my, i, it or the.
- [ ] **Step 4: Run** the full checks. Expected: PASS.
- [ ] **Step 5: Commit** "Break chat questions into what, about what, and when".

---

### Task 3: Answers

**Files:** Create `src/core/answers.ts`, `src/core/answers.test.ts`. Modify `src/core/chat.ts` (move `spentReply` and `statusReply` out), `src/core/chat.test.ts` (their imports and period arguments), `src/core/insights.ts`.

**Interfaces:**

- Consumes: `Question`, `Period`, `thisMonth`, `thisWeek`, `onlyToday`, `daysShort`, `comingUp`, `dueSays`, `computeBudget`, `shortDay`
- Produces:

```ts
export interface Reply {
  text: string;
  bad?: boolean;
} // moved here, still exported from chat.ts
export function answerTo(
  question: Question,
  data: AppData,
  today: string,
): Reply;
export function spentReply(
  expenses: readonly Expense[],
  today: string,
  period: Period,
  about?: About,
): Reply;
export function statusReply(
  data: AppData,
  today: string,
  wallet?: Wallet,
): Reply; // unchanged
/** Expenses inside a period and about something, for every topic. */
export function matching(
  expenses: readonly Expense[],
  period: Period,
  about?: About,
): Expense[];
```

- Produces, from `insights.ts`: `firstLogged(expenses, today): string`, taken out of `spendingReport`.

- [ ] **Step 1: Write the failing tests.** `say(q, data = sample)` is `answerTo(q, data, today).text`.

```ts
const LAST_WEEK = {
  from: "2026-12-14",
  to: "2026-12-20",
  label: "last week (Dec 14 to 20)",
};
it.each<[Question, string]>([
  [{ topic: "total" }, "You spent ₱65.00 today."],
  [
    { topic: "total", period: LAST_WEEK },
    "You spent ₱26.00 last week (Dec 14 to 20).",
  ],
  [{ topic: "total", period: NOV }, "I have nothing logged in November."],
  [
    { topic: "total", about: { item: "jollibee" } },
    "You spent ₱120.00 on “jollibee” this month.",
  ],
  [
    { topic: "total", about: { item: "jolibee" } },
    "You spent ₱120.00 on “jolibee” this month.",
  ],
  [
    { topic: "total", about: { item: "kfc" } },
    "I don't see “kfc” in what you logged this month.",
  ],
  [
    { topic: "total", about: { category: "Food" } },
    "You spent ₱250.00 on Food this month.",
  ],
  [
    { topic: "total", about: { category: "School" } },
    "You spent nothing on School this month.",
  ],
  [{ topic: "most" }, "Mostly Food this month: ₱250.00 of ₱276.00."],
  [
    { topic: "biggest" },
    "Your biggest this month was Jollibee, ₱120.00 on Dec 26.",
  ],
  [{ topic: "average" }, "About ₱15.33 a day this month."],
  [
    { topic: "compare", by: "week" },
    "Yes. ₱185.00 this week, ₱159.00 more than by the same day last week.",
  ],
  [
    { topic: "compare", by: "month" },
    "I don't have all of last month, so I can't compare yet.",
  ],
  [{ topic: "tomorrow" }, "₱551.71 tomorrow, if you spend nothing more today."],
  [
    { topic: "last" },
    "Yes. At about ₱26.43 a day, like this past week, it lasts until Jan 10.",
  ],
  [{ topic: "bills", id: "b" }, "Boarding, ₱1,500.00: due Jan 3, 7 days left."],
  [
    { topic: "goals", id: "g" },
    "₱1,500.00 more. You have ₱500.00 of ₱2,000.00 for Shoes.",
  ],
  [{ topic: "received" }, "You got ₱10,000.00 this month."],
  [{ topic: "received", period: NOV }, "You got nothing in November."],
  [
    { topic: "save" },
    "Most of your money this month went to Food, ₱250.00. Start there.",
  ],
])("%j", (question, text) => expect(say(question)).toBe(text));
```

Then one test for each of these:

| Change to the sample                                  | Question                     | Reply                                                                                                                      |
| ----------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Jollibee is ₱6,300.00                                 | last                         | "Not at this pace. At about ₱909.29 a day it runs out around Dec 28. Keep to about ₱107.26 a day and you'll reach Jan 10." |
| the same, with `days` uneven                          | last                         | contains "Keep to each day's limit and you'll reach Jan 10."                                                               |
| no expenses                                           | last                         | "You logged nothing this past week, so I can't tell yet."                                                                  |
| no incomes; `until: null`; today's lunch is ₱9,000.00 | last, tomorrow               | exactly `statusReply(data, today)`                                                                                         |
| `until` is today                                      | tomorrow                     | "Your money is planned until today. Choose a new last day in the Money tab."                                               |
| the jeep on Dec 20 is ₱300.00                         | compare week                 | "No. ₱185.00 this week, ₱115.00 less than by the same day last week."                                                      |
| the jeep on Dec 20 is ₱185.00                         | compare week                 | "The same: ₱185.00 this week, and by the same day last week."                                                              |
| no expenses                                           | most, biggest, average, save | "I have nothing logged this month."                                                                                        |
| Boarding due today; due Dec 20; without a due day     | bills                        | "Boarding, ₱1,500.00: due today."; "…: due Dec 20, 7 days overdue."; "…: no due day."                                      |
| bills Net (no day), Boarding (Jan 3), Water (Dec 30)  | bills                        | in the order Water, Boarding, Net, one per line                                                                            |
| no bills; no goals                                    | bills, goals                 | "You have no bills set aside."; "You have no goals yet."                                                                   |
| the goal is fully saved                               | goals                        | "You have all ₱2,000.00 for Shoes."                                                                                        |

And for months of different length: with today 2026-03-31 and everything tracked since January, `compare` by month sums February 1 to 28.

- [ ] **Step 2: Run** `npx vitest run src/core/answers.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `answers.ts`.** Default period: today for `total` without a thing, this month otherwise. "I have nothing logged" is for a period that ends before `firstLogged`, or with no expenses at all for the four topics in the table. "You spent nothing" is for one that was tracked. Items match whole words of the note through `inRegExp`, or `almost` for single words longer than 4 letters. The average divides by the days from the later of the period's start and `firstLogged`, to its end. `last` uses `spendingReport(expenses, today, 7).average` with `daysShort`, and the same "keep to" amount as `tooFast` in `guide.ts`: export the shared sentence from there instead of copying it. The day it runs out is `until` minus the days short. Newlines between bills need `whitespace-pre-line` on the reply (Task 7).
- [ ] **Step 4: Update `chat.test.ts`** where `spentReply` is called: pass `{ from, to, label }`, with every expected sentence unchanged.
- [ ] **Step 5: Run** the full checks. Expected: PASS.
- [ ] **Step 6: Commit** "Answer questions about spending, bills, goals and how long money lasts".

---

### Task 4: Corrections and small talk

**Files:** Create `src/core/corrections.ts`, `src/core/corrections.test.ts`, `src/core/smallTalk.ts`, `src/core/smallTalk.test.ts`

**Interfaces:**

- Consumes: `readPart`, `findWallets`, `centavos`, `takeDate`, `inRegExp`, `sample`
- Produces:

```ts
export type Edit = Partial<
  Pick<ExpenseFields, "amount" | "date" | "wallet" | "category">
>;
export type Correction =
  | { kind: "change"; id: string; edit: Edit }
  | { kind: "delete"; ids: string[] }
  /** More than one fits, or only older ones. Newest first, five at most. */
  | { kind: "which"; ids: string[]; then: Edit | "delete" }
  | { kind: "undo" }
  /** "Oops": shows the last expense and asks. */
  | { kind: "oops"; ids: string[] }
  | { kind: "unclear"; text: string };
/** Null when it is not a correction, so it can still be logged. `touched` is what "that" means. */
export function readCorrection(
  text: string,
  data: AppData,
  today: string,
  touched: readonly string[],
): Correction | null;
export function smallTalk(
  text: string,
  cat: Cat,
  nickname?: string,
): { text: string; mood: Mood } | null;
```

`Mood` lives in `src/ui`, so `smallTalk` types its mood as `"wave" | "love" | "cool"`.

- [ ] **Step 1: Write the failing tests.** `fix(text, touched = ["lunch"], data = sample)`.

```ts
it.each([
  ["make it 50", { amount: 5000 }],
  ["it was 50", { amount: 5000 }],
  ["no, 50", { amount: 5000 }],
  ["gawing 50", { amount: 5000 }],
  ["that was yesterday", { date: "2026-12-26" }],
  ["kahapon yun", { date: "2026-12-26" }],
  ["no, it was gcash", { wallet: "GCash" }],
  ["sa gcash yun", { wallet: "GCash" }],
  ["that was school", { category: "School" }],
  ["change lunch to 70", { amount: 7000 }],
  ["palitan ang lunch ng 70", { amount: 7000 }],
  ["change lunch 70", { amount: 7000 }],
  ["change lunch to gcash", { wallet: "GCash" }],
])("%s", (text, edit) =>
  expect(fix(text)).toEqual({ kind: "change", id: "lunch", edit }),
);
it.each(["delete that", "burahin mo yun", "delete lunch", "remove the lunch"])(
  "%s",
  (text) => expect(fix(text)).toEqual({ kind: "delete", ids: ["lunch"] }),
);
it("a day finds an older one", () =>
  expect(fix("delete jollibee yesterday")).toEqual({
    kind: "delete",
    ids: ["jollibee"],
  }));
it("an older one is always asked about", () => {
  expect(fix("change jollibee to 99")).toEqual({
    kind: "which",
    ids: ["jollibee"],
    then: { amount: 9900 },
  });
  expect(fix("delete jeep")).toEqual({
    kind: "which",
    ids: ["jeep"],
    then: "delete",
  });
});
it("several, or nothing, to go by", () => {
  expect(fix("make it 50", ["lunch", "jollibee"])).toMatchObject({
    kind: "which",
    then: { amount: 5000 },
  });
  expect(fix("make it 50", [])).toMatchObject({
    kind: "unclear",
    text: expect.stringMatching(/which/i),
  });
  expect(fix("delete that", ["gone"])).toMatchObject({ kind: "unclear" });
});
it("both", () => {
  expect(fix("delete both", ["lunch", "jollibee"])).toEqual({
    kind: "delete",
    ids: ["lunch", "jollibee"],
  });
  expect(fix("delete all")).toEqual({
    kind: "unclear",
    text: "One at a time, please.",
  });
});
it("nothing found is never logged", () => {
  expect(fix("change pizza to 70")).toEqual({
    kind: "unclear",
    text: "I can't find “pizza”. Look for it in History.",
  });
  expect(fix("delete c++ (book)")).toMatchObject({ kind: "unclear" });
});
it.each([
  ["make it 0", /above zero/],
  ["make it 99999999999", /most you can enter/],
  ["that was tomorrow", /hasn't come/],
])("%s", (text, why) =>
  expect(fix(text)).toMatchObject({
    kind: "unclear",
    text: expect.stringMatching(why),
  }),
);
it("undo and oops", () => {
  expect(fix("undo")).toEqual({ kind: "undo" });
  expect(fix("oops")).toEqual({ kind: "oops", ids: ["lunch"] });
});
it.each([
  "change oil 350",
  "makeup 150",
  "make it 2 weeks",
  "jeep 26",
  "no",
  "it was fun",
  "that was yesterday lunch 65",
])("not a correction: %s", (text) => expect(fix(text)).toBeNull());
```

Two lunches today: "change lunch to 70" gives `which` with both, newest first. Seven: the newest five. A lunch 31 days ago and none since: `unclear`.

```ts
it.each(["hi", "Hello!", "hey luna", "kumusta", "good morning"])("%s", (t) =>
  expect(smallTalk(t, "luna", "James")).toMatchObject({
    mood: "wave",
    text: expect.stringContaining("James"),
  }),
);
it("says who it is", () =>
  expect(smallTalk("who are you?", "luna")!.text).toBe(
    "I'm Luna. I help your money last.",
  ));
it("thanks", () => expect(smallTalk("salamat", "yuki")!.text).toBe("Anytime!"));
it("help gives an example of each", () => {
  const { text } = smallTalk("what can you do?", "yuki")!;
  for (const example of ["jeep 26", "will my money last?", "make it 50"])
    expect(text).toContain(example);
});
it.each(["hi-c juice 20", "thanks gift 50", "ok lunch 65", "hello kitty bag"])(
  "only whole messages: %s",
  (t) => expect(smallTalk(t, "yuki")).toBeNull(),
);
```

- [ ] **Step 2: Run** both files. Expected: FAIL.
- [ ] **Step 3: Implement both.** "It" and "that" ignore ids no longer in `data.expenses`. Names match the whole note first, and otherwise whole words inside it. With "to" (to, into, ng, na, sa) no match is `unclear`; without it, null. "It was" and "that was" are corrections only when all that follows is an amount, a day, a wallet or a category's exact name.
- [ ] **Step 4: Run** the full checks. Expected: PASS.
- [ ] **Step 5: Commit** "Read corrections and small talk in the chat".

---

### Task 5: The order, and the context

**Files:** Modify `src/core/chat.ts`, `src/core/chat.test.ts`

**Interfaces:**

- Consumes: everything above
- Produces:

```ts
export interface ChatContext {
  /** The day it is from. A question from another day is not followed up. */
  day: string;
  question?: Question;
  /** The last "can I buy", until something else is asked, logged or changed. */
  price?: ExpenseFields;
  /** What the chat last logged or changed, by id. */
  touched: string[];
  /** Set only right after the cat asked for the missing half. */
  asked?: { need: "price" | "name"; text: string };
}
export type Reading =
  /* as before, without "spent" */
  | { kind: "question"; question: Question }
  | Exclude<Correction, { kind: "unclear" }>
  | { kind: "talk"; text: string; mood: "wave" | "love" | "cool" }
  /** Not understood. */
  | { kind: "lost" }
  | { kind: "unclear"; text: string; asked?: ChatContext["asked"] };
export function readMessage(
  input: string,
  data: AppData,
  today: string,
  cat?: Cat,
  context?: ChatContext,
): Reading;
/** The context after a reading. `ids` are the expenses it logged, changed or put back. */
export function nextContext(
  before: ChatContext | undefined,
  reading: Reading,
  today: string,
  ids?: string[],
): ChatContext;
export function afterChange(
  budget: Budget,
  before: Expense,
  after: Expense,
): Reply;
export function afterDeleting(gone: readonly Expense[]): Reply;
export const LOST =
  "I didn't get that. I can log what you spend and answer things like these:";
export const SUGGESTIONS = [
  "How much is left?",
  "Will my money last?",
  "What did I spend the most on?",
];
```

- [ ] **Step 1: Write the failing tests.** `talk(...texts)` reads the messages in turn over `sample`, passing `nextContext` along, and gives the last reading.

```ts
it("a price it asked for", () => {
  expect(talk("lunch", "65")).toMatchObject({
    kind: "log",
    expenses: [{ note: "Lunch", amount: 6500 }],
  });
  expect(talk("can I buy shoes?", "450")).toMatchObject({
    kind: "ask",
    expense: { note: "Shoes", amount: 45000 },
  });
  expect(talk("65", "lunch")).toMatchObject({
    kind: "log",
    expenses: [{ note: "Lunch", amount: 6500 }],
  });
  expect(talk("lunch", "hi", "65")).toMatchObject({ kind: "unclear" }); // only the very next message
});
it.each(["what about 300", "make it 300", "how about 300?"])(
  "another price: %s",
  (text) =>
    expect(talk("can I buy slippers 450?", text)).toMatchObject({
      kind: "ask",
      expense: { note: "Slippers", amount: 30000 },
    }),
);
it("what about 300, about nothing", () =>
  expect(talk("what about 300")).toMatchObject({
    kind: "unclear",
    text: "What is the ₱300.00 for?",
  }));
it("what about socks 90 only asks", () =>
  expect(talk("what about socks 90")).toMatchObject({ kind: "ask" }));
it("a chain of follow-ups", () =>
  expect(
    talk(
      "how much on jollibee last month?",
      "what about food?",
      "and this month?",
    ),
  ).toEqual({
    kind: "question",
    question: {
      topic: "total",
      about: { category: "Food" },
      period: { from: "2026-12-01", to: today, label: "this month" },
    },
  }));
it("a question from before midnight is not followed up", () => {
  const old = {
    day: "2026-12-26",
    question: { topic: "bills" as const },
    touched: [],
  };
  expect(readMessage("this month?", sample, today, "yuki", old)).toMatchObject({
    question: { topic: "total" },
  });
});
it.each([
  "did i spend 500 on food",
  "magkano ang 50",
  "is my 500 enough",
  "how much is a jeep?",
  "blah blah",
  "make it 50",
  "change pizza to 70",
])("never logged: %s", (text) => expect(talk(text).kind).not.toBe("log"));
it.each(["how much is a jeep?", "blah blah", "sino ang presidente"])(
  "lost: %s",
  (text) => expect(talk(text)).toEqual({ kind: "lost" }),
);
it("change oil 350 is an expense", () =>
  expect(talk("change oil 350")).toMatchObject({
    kind: "log",
    expenses: [{ note: "Change oil", amount: 35000 }],
  }));
```

For the replies, with `sample`'s today's lunch:

| Edit                   | Reply                                                      |
| ---------------------- | ---------------------------------------------------------- |
| amount 7000            | "Changed Lunch from ₱65.00 to ₱70.00. ₱449.26 left today." |
| wallet GCash           | "Changed Lunch from Cash to GCash. ₱454.26 left today."    |
| category School        | "Changed Lunch from Food to School. ₱454.26 left today."   |
| date 2026-12-26        | starts with "Moved Lunch to Dec 26, 2026. "                |
| amount, without a note | starts with "Changed Food from"                            |
| delete one             | "Deleted Lunch, ₱65.00."                                   |
| delete two             | "Deleted 2 expenses, ₱185.00." (lunch and Jollibee)        |

- [ ] **Step 2: Run** `npx vitest run src/core/chat.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.** The order is the spec's: small talk, the answer to what was asked, corrections, follow-ups, questions, then the current code. An answer is the earlier text and this one put together ("lunch" + "65") and read again; for `price` it must be only an amount, with or without a wallet, and for `name` it must have no amount. "Undo" with no context stays `{ kind: "undo" }`; Task 7 handles having nothing to undo. `left` needs more than "how much": left, balance, budget, natira, natitira, pera, "magkano pa", "can I spend", "do I have", or a wallet's name. `afterLogging` and `afterChange` share the part about what is left.
- [ ] **Step 4: Update the existing tests that change on purpose, and only these:** the four `spent` rows and the two own-category ones expect `{ kind: "question", question }`; "this week" on Wednesday 2026-12-16 starts on 2026-12-14; "undo" expects `{ kind: "undo" }`.
- [ ] **Step 5: Run** the full checks. Expected: PASS. Check with `git diff src/core/chat.test.ts` that no logging test was edited.
- [ ] **Step 6: Commit** "Remember the conversation while reading a chat message".

---

### Task 6: Changing and undoing in the database

**Files:** Modify `src/db.ts`, `src/db.test.ts`

**Interfaces:**

- Produces:

```ts
/** What an expense was and became. Null for one that did not exist. */
export interface ExpenseChange {
  before: Expense | null;
  after: Expense | null;
}
export const changeExpense: (id: string, edit: Edit) => Promise<ExpenseChange>;
/** All of them or none. */
export const deleteExpenses: (
  ids: readonly string[],
) => Promise<ExpenseChange[]>;
/** Takes changes back, unless any of these expenses is no longer as the change left it. Then nothing is touched. */
export const takeBack: (changes: readonly ExpenseChange[]) => Promise<boolean>;
```

- [ ] **Step 1: Write the failing tests**, in the style of the file's own:
  - "changes one and takes it back": after `changeExpense(id, { amount: 7000 })` the other fields are the same; after `takeBack([change])`, which gives `true`, `getSnapshot()` equals the one from before.
  - "deletes two together and takes both back": the snapshot equals the one from before.
  - "a missing one stops the whole deletion": `deleteExpenses([id, "gone"])` rejects and `id` is still there.
  - "takes back a logging": `takeBack(added.map((after) => ({ before: null, after })))` leaves no expenses.
  - "leaves what was changed since": after `updateExpense`, `takeBack` gives `false` and the newer values stay. The same when one of two changed: neither is touched.
  - "a second tap does nothing": the second `takeBack` of the same change gives `false`.
  - "a deleted one whose category is gone comes back under Other".
- [ ] **Step 2: Run** `npx vitest run src/db.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement**, each in one `rw` transaction over `db.expenses` and `db.settings`, using `filed` as `updateExpense` does.
- [ ] **Step 4: Run** the full checks. Expected: PASS.
- [ ] **Step 5: Commit** "Change and delete expenses in a way that can be taken back".

---

### Task 7: The chat screen

**Files:** Modify `src/ui/ChatSheet.tsx`, `src/App.tsx`, `src/ui/Settings.tsx`, `src/ui/BackupSection.tsx`, `scripts/browser-check.mjs`

**Interfaces:**

- Consumes: everything above
- Produces, on the cat's `Said`: `context?: ChatContext`, `undo?: ExpenseChange[]`, `which?: { ids: string[]; then: Edit | "delete" }`, `suggest?: boolean`. On `Settings` and `BackupSection`: `onImported: () => void`.

- [ ] **Step 1: Extend the `chat` scenario** in `browser-check.mjs`, before its context closes and on data of its own steps:
  - "jeep 26" then "make it 30": the card shows ₱30.00 and the reply "Changed Jeep from ₱26.00 to ₱30.00." Tapping Undo brings back ₱26.00, says "Put back." and the Undo button is gone.
  - "delete that": the card says "Deleted". "undo" brings it back.
  - Two jeeps today, then "delete jeep": two buttons, each with name, amount and day. A double tap on one deletes exactly one.
  - Change an expense from the chat, then edit it in its form, then tap the old Undo: "That was changed after, so I left it." and the form's amount stays.
  - "how much did I spend on jeep?" then "and yesterday?": the second reply contains "yesterday".
  - "blah blah": three suggestion buttons; tapping "Will my money last?" sends it and gets an answer.
  - "hi": `.yk-wave`.
- [ ] **Step 2: Add a scenario `chatImport`:** log something in the chat, import a backup, open the chat: only the welcome bubble is there. And in `chat-small` (320px, dark): a "which one?" list with long names, and the suggestions, are no wider than the screen.
- [ ] **Step 3: Run** `npm run build` and then `node scripts/browser-check.mjs chat chatImport`. Expected: FAIL at the first new step.
- [ ] **Step 4: Implement in `ChatSheet.tsx`:**
  - The context is that of the newest message that has one. Every reply that reads or logs carries one, also the quick picks, "I bought it" and "Just log it".
  - Logging also stores `undo`, for typing "undo", but shows no button. Changing and deleting show the card and an "Undo" button.
  - "Undo" typed takes back the newest message that still has `undo`. After success that message loses it. With none: "Nothing to undo here. To change or delete something, tap the expense here or in History."
  - Only the newest `which` list has buttons, and none once one is tapped. An expense that is gone by then: "That one is gone already."
  - `oops` shows the card and "What should I change? Try “make it 50”, “that was yesterday” or “delete that”." With none, the same text as nothing to undo.
  - `lost` shows `LOST` and `SUGGESTIONS` as `Action` buttons that send themselves, mood `think`.
  - "coming": "That day hasn't come yet." "two": "Ask me about one thing at a time."
  - `last` and `tomorrow` also get `open: asksForDay(budget)`, and `open: "income"` without money.
  - A card says "Deleted" when its expense is missing and was either missing on arrival or seen in `data` before. Keep the seen ids in a ref filled by an effect.
  - Replies get `whitespace-pre-line`. The welcome bubble adds: "Got one wrong? Say “make it 50”."
- [ ] **Step 5: Clear the chat after an import:** `App` passes `onImported={() => setChat([])}` through `Settings` to `BackupSection`, called when `replaceAll` succeeded.
- [ ] **Step 6: Run** at the same time: `npx tsc --noEmit`, `npx vitest run`, and `npm run build` followed by `node scripts/browser-check.mjs chat chatImport chatKeyboard`. Expected: PASS. Look at the saved screenshots of the chat in light and dark.
- [ ] **Step 7: Commit** "Change, delete and undo from the chat, and suggest what to ask".

---

### Task 8: News, the design document and the whole check

**Files:** Modify `src/core/news.ts`, `docs/design.md`

- [ ] **Step 1: Add at the top of `NEWS`:**

```ts
  {
    id: "2026-12-27-chat",
    lines: [
      "The chat answers many more questions",
      "Say “make it 50” or “delete that” to fix one",
      "Ask on with “and yesterday?”",
    ],
  },
```

- [ ] **Step 2: Update `docs/design.md`:** the "Tell Yuki" paragraph (the order things are read in, what it remembers and for how long, which expense is meant, that it asks when unsure); the Undo paragraph (no time limit in the chat, but nothing newer is overwritten); that "this week" in the chat is Monday to today, while the Dashboard shows 7 days; that an import clears the chat.
- [ ] **Step 3: Run everything.** At the same time: `npx tsc --noEmit`, `npx vitest run`, `npm run check:news`. Then `npm run build` and `npm run check:browser`, which runs its scenarios side by side already. Expected: all pass, with no "Problems".
- [ ] **Step 4: Send the 41 sample messages again** through `readMessage` and compare with the spec's tables. Expected: none logs or answers something that was not said.
- [ ] **Step 5: Commit** "Tell what is new in the chat". Do not push.
