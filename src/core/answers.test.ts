import { describe, expect, it } from "vitest";
import { answerTo, matching, spentReply, statusReply } from "./answers";
import { thisMonth } from "./periods";
import type { Question } from "./questions";
import { sample, today } from "./sample";
import type { AppData, Expense, Reserve } from "./types";

const NOV = { from: "2026-11-01", to: "2026-11-30", label: "in November" };
const say = (question: Question, data: AppData = sample, day = today) =>
  answerTo(question, data, day).text;
/** The sample with some expenses changed, by id. */
const but = (amounts: Record<string, number>): AppData => ({
  ...sample,
  expenses: sample.expenses.map((e) => ({
    ...e,
    amount: amounts[e.id] ?? e.amount,
  })),
});
const planned = (plan: Partial<NonNullable<AppData["plan"]>>): AppData => ({
  ...sample,
  plan: { ...sample.plan!, ...plan },
});
const empty = { ...sample, expenses: [] };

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

describe("will my money last", () => {
  const fast = but({ jollibee: 630000 });
  it("not at this pace", () =>
    expect(say({ topic: "last" }, fast)).toBe(
      "Not at this pace. At about ₱909.29 a day it runs out around Dec 28. Keep to about ₱107.26 a day and you'll reach Jan 10.",
    ));
  it("with days that differ", () =>
    expect(
      say(
        { topic: "last" },
        {
          ...fast,
          plan: {
            ...fast.plan!,
            days: [
              "more",
              "normal",
              "normal",
              "normal",
              "normal",
              "normal",
              "less",
            ],
          },
        },
      ),
    ).toContain("Keep to each day's limit and you'll reach Jan 10."));
  it("asked the other way round, there is no yes or no", () => {
    expect(say({ topic: "last", flipped: true })).toBe(
      "At about ₱26.43 a day, like this past week, your money lasts until Jan 10.",
    );
    expect(say({ topic: "last", flipped: true }, fast)).toMatch(
      /^At about ₱909\.29 a day it runs out around Dec 28\./,
    );
  });
  it("until a day of their own, there is no yes or no either", () => {
    expect(say({ topic: "last", dated: true })).toBe(
      "At about ₱26.43 a day, like this past week, your money lasts until Jan 10, your last day.",
    );
    expect(say({ topic: "last", dated: true }, fast)).toMatch(
      /^At about ₱909\.29 a day it runs out around Dec 28\./,
    );
  });
  it("only a few days to go by", () => {
    const since = (date: string) => ({
      ...sample,
      expenses: sample.expenses.filter((e) => e.date >= date),
    });
    expect(say({ topic: "last" }, since("2026-12-26"))).toBe(
      "I need at least 3 days of spending to tell. Ask me again soon.",
    );
    const three = since("2026-12-26");
    three.expenses.push({ ...three.expenses[0]!, id: "x", date: "2026-12-25" });
    expect(say({ topic: "last" }, three)).toBe(
      "Yes. At about ₱83.33 a day, like the last 3 days, it lasts until Jan 10.",
    );
  });
  it("nothing to go by", () =>
    expect(say({ topic: "last" }, empty)).toBe(
      "You logged nothing this past week, so I can't tell yet.",
    ));
  it.each([
    ["no money", { ...sample, incomes: [] }],
    ["no last day", planned({ until: null })],
    ["short of money", but({ lunch: 900000 })],
  ])("%s", (_, data) => {
    expect(answerTo({ topic: "last" }, data, today)).toEqual(
      statusReply(data, today),
    );
    expect(answerTo({ topic: "tomorrow" }, data, today)).toEqual(
      statusReply(data, today),
    );
  });
  it("only over today's limit still gets an answer", () => {
    const over = but({ lunch: 60000 });
    expect(say({ topic: "last" }, over)).toMatch(/until Jan 10|runs out/);
    expect(say({ topic: "tomorrow" }, over)).toMatch(/ tomorrow, if/);
  });
  it("tomorrow, on the last day", () =>
    expect(say({ topic: "tomorrow" }, planned({ until: today }))).toBe(
      "Your money is planned until today. Choose a new last day in the Money tab.",
    ));
});

describe("compared with before", () => {
  const week = (jeep: number, flipped?: true) =>
    say(
      { topic: "compare", by: "week", ...(flipped && { flipped }) },
      but({ jeep }),
    );
  it("less", () =>
    expect(week(30000)).toBe(
      "No. ₱185.00 this week, ₱115.00 less than by the same day last week.",
    ));
  it("the same", () =>
    expect(week(18500)).toBe(
      "The same: ₱185.00 this week, and by the same day last week.",
    ));
  it("asked whether it is less", () =>
    expect(week(30000, true)).toMatch(/^Yes\. .* less than/));
  it("only the same days count", () =>
    // On a Wednesday, the Sunday after last week's Wednesday is left out.
    expect(say({ topic: "compare", by: "week" }, sample, "2026-12-23")).toBe(
      "The same: ₱0.00 this week, and by the same day last week.",
    ));
  it("a shorter month ends sooner", () => {
    const on = (date: string, amount: number): Expense => ({
      ...sample.expenses[0]!,
      id: date,
      date,
      amount,
    });
    const data = {
      ...sample,
      expenses: [
        on("2026-01-05", 100),
        on("2026-02-28", 1000),
        on("2026-03-01", 5000),
        on("2026-03-31", 2000),
      ],
    };
    expect(say({ topic: "compare", by: "month" }, data, "2026-03-31")).toBe(
      "Yes. ₱70.00 this month, ₱60.00 more than by the same day last month.",
    );
  });
});

it.each<Question["topic"]>(["most", "biggest", "average", "save"])(
  "%s without anything logged",
  (topic) =>
    expect(say({ topic }, empty)).toBe("I have nothing logged this month."),
);
it("no single category has most of it", () => {
  const { expenses } = but({ jeep: 40000 });
  const school = {
    ...expenses[0]!,
    id: "x",
    category: "School",
    amount: 30000,
  };
  const data = { ...sample, expenses: [...expenses, school] };
  expect(say({ topic: "most" }, data)).toBe(
    "Transport the most this month: ₱400.00 of ₱950.00.",
  );
  expect(say({ topic: "save" }, data)).toBe(
    "Transport took the most of your money this month, ₱400.00. Start there.",
  );
});
it("the biggest and the average of one thing", () => {
  expect(say({ topic: "biggest", about: { item: "lunch" } })).toBe(
    "Your biggest on “lunch” this month was Lunch, ₱65.00 on Dec 27.",
  );
  expect(say({ topic: "average", about: { category: "Food" } })).toBe(
    "About ₱13.89 a day on Food this month.",
  );
});

describe("bills and goals", () => {
  const bill = (over: Partial<Reserve>) =>
    say(
      { topic: "bills" },
      planned({
        setAside: [{ id: "b", name: "Boarding", amount: 150000, ...over }],
      }),
    );
  it("each kind of due day", () => {
    expect(bill({ due: today })).toBe("Boarding, ₱1,500.00: due today.");
    expect(bill({ due: "2026-12-20" })).toBe(
      "Boarding, ₱1,500.00: due Dec 20, 7 days overdue.",
    );
    expect(bill({})).toBe("Boarding, ₱1,500.00: no due day.");
  });
  it("the earliest first, and those without a day last", () =>
    expect(
      say(
        { topic: "bills" },
        planned({
          setAside: [
            { id: "n", name: "Net", amount: 100 },
            { id: "b", name: "Boarding", amount: 200, due: "2027-01-03" },
            { id: "w", name: "Water", amount: 300, due: "2026-12-30" },
          ],
        }),
      )
        .split("\n")
        .map((line) => line.split(",")[0]),
    ).toEqual(["Water", "Boarding", "Net"]));
  it("none", () => {
    const none = planned({ setAside: [], goals: [] });
    expect(say({ topic: "bills" }, none)).toBe("You have no bills set aside.");
    expect(say({ topic: "goals" }, none)).toBe("You have no goals yet.");
    expect(say({ topic: "goals" }, { ...sample, plan: null })).toBe(
      "You have no goals yet.",
    );
  });
  it("a goal that is fully saved", () =>
    expect(
      say(
        { topic: "goals", id: "g" },
        planned({
          goals: [{ id: "g", name: "Shoes", target: 200000, saved: 200000 }],
        }),
      ),
    ).toBe("You have all ₱2,000.00 for Shoes."));
});

describe("finding an item", () => {
  const notes = (item: string, ...names: string[]) =>
    matching(
      names.map((note) => ({ ...sample.expenses[0]!, note })),
      thisMonth(today),
      { item },
    ).map((e) => e.note);
  it("whole words, one or many", () =>
    expect(notes("tea", "Milk tea", "Steak", "teas")).toEqual([
      "Milk tea",
      "teas",
    ]));
  it("special characters", () => {
    expect(notes("c++ (book)", "C++ (book)", "C")).toEqual(["C++ (book)"]);
    expect(notes("c++ (book)", "C++ book")).toEqual(["C++ book"]);
    expect(notes("🍜", "🍜 ramen", "ramen")).toEqual(["🍜 ramen"]);
  });
  it("a typing slip only when nothing is spelled that way", () =>
    expect(notes("shoes", "Shoes", "Shoos")).toEqual(["Shoes"]));
});

it("takes the label of any period", () =>
  expect(
    spentReply(sample.expenses, today, {
      from: "2026-12-14",
      to: today,
      label: "in the last 14 days",
    }).text,
  ).toBe("You spent ₱211.00 in the last 14 days."));
