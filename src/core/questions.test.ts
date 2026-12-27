import { expect, it } from "vitest";
import { normalize } from "./phrases";
import {
  followUp,
  opensAsQuestion,
  readQuestion,
  type Question,
} from "./questions";
import { sample, today } from "./sample";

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
  ["how much did i spend a month ago?", { topic: "total", period: NOV }],
  [
    "how much did i spend a week ago?",
    {
      topic: "total",
      period: {
        from: "2026-12-14",
        to: "2026-12-20",
        label: "last week (Dec 14 to 20)",
      },
    },
  ],
  ["what am i spending the most money on?", { topic: "most" }],
  ["what is my most expensive spending?", { topic: "biggest" }],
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
  ["when will i run out of money?", { topic: "last", flipped: true }],
  ["kailan mauubos pera ko", { topic: "last", flipped: true }],
  [
    "am i spending less than last week?",
    { topic: "compare", by: "week", flipped: true },
  ],
  ["when is my boarding due?", { topic: "bills", id: "b" }],
  ["kailan bayaran boarding", { topic: "bills", id: "b" }],
  ["what bills do i have?", { topic: "bills" }],
  ["anong bills ko", { topic: "bills" }],
  ["how much more for my shoes goal?", { topic: "goals", id: "g" }],
  ["magkano pa kulang sa shoes", { topic: "goals", id: "g" }],
  ["how much did i get last month?", { topic: "received", period: NOV }],
  ["magkano natanggap ko", { topic: "received" }],
  ["how can i save money?", { topic: "save" }],
  ["ano ang pinakamalaki kong gastos", { topic: "biggest" }],
  [
    "how much did i pay for lunch?",
    { topic: "total", about: { item: "lunch" } },
  ],
  ["how much food did i buy", { topic: "total", about: { category: "Food" } }],
  ["paano makatipid", { topic: "save" }],
])("%s", (text, question) => expect(ask(text)).toEqual(question));
it.each([
  "will my money last until january 20?",
  "will my money last until payday?",
  "is my money enough for 3 months?",
  "will my money last next month?",
  "will my money last this week?",
  "is my allowance enough for this month?",
])("a day of their own: %s", (text) =>
  expect(ask(text)).toEqual({ topic: "last", dated: true }),
);
it.each([
  "is my money enough to buy a laptop?",
  "is my money enough for shoes?",
  "kasya ba pera ko sa sapatos?",
  "is my budget enough for boarding?",
  "when will my load run out?",
  "did i run out of rice?",
  "what day did i spend the most?",
  "when did i spend the most?",
  "kailan ako pinakamagastos?",
  "who did i spend the most on?",
  "what food did i spend the most on?",
  "how much is left after bills?",
  "how much more for my laptop goal?",
  "how much more for my goal for a laptop?",
])("not answered as another question: %s", (text) =>
  expect(ask(text)).toBeNull(),
);
it.each([
  "how much did i spend the other day?",
  "how much did i spend 2 weeks ago?",
  "how much did i spend recently?",
  "my expenses are too high",
  "what did i spend the least on?",
  "what was my smallest expense?",
])("not taken for the name of something: %s", (text) =>
  expect(ask(text)).toBeNull(),
);
it("a goal without its name is any of them", () => {
  for (const text of ["how far is my goal?", "how are my savings goals?"])
    expect(ask(text), text).toEqual({ topic: "goals" });
});
it("bills that were paid are spending", () =>
  expect(ask("how much did i pay for my bills last month?")).toMatchObject({
    topic: "total",
  }));
it("“spent” with days or “?” asks", () => {
  for (const text of [
    "spent at 7-eleven last 2 weeks",
    "spent at 7-eleven last 2 weeks?",
  ])
    expect(ask(text), text).toMatchObject({
      topic: "total",
      about: { item: "7-eleven" },
    });
  expect(ask("spent on lunch")).toBeNull();
});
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
/** Better not understood than answered as something else. */
it.each([
  "did i spend 500 on food",
  "how much did I spend since monday?",
  "how much did I spend last weekend?",
  "how much did I spend with gcash?",
  "am i spending more on food than last week?",
  "am i spending more than yesterday?",
  "how much did i get from mama?",
  "what is my average per week?",
  "how much can i spend per day?",
])("not taken for another question: %s", (text) =>
  expect(ask(text)).toBeNull(),
);
it("two periods", () =>
  expect(ask("how much did I spend today and yesterday?")).toBe("two"));
it("a name with “and” in it is one thing", () =>
  expect(
    ask("how much did I spend on mac and cheese?", {
      ...sample,
      expenses: [{ ...sample.expenses[0]!, note: "Mac and cheese" }],
    }),
  ).toMatchObject({ about: { item: "mac and cheese" } }));
it("finds the right one of two bills", () => {
  const bill = (id: string, name: string) => ({ id, name, amount: 100 });
  const data = {
    ...sample,
    plan: {
      ...sample.plan!,
      setAside: [bill("w", "Water bill"), bill("e", "Electric bill")],
    },
  };
  expect(ask("when is my electric bill due?", data)).toEqual({
    topic: "bills",
    id: "e",
  });
});
it.each([
  "can I buy shoes?",
  "how much is left?",
  "how much did I spend today?",
  "paano makatipid",
])("a question of its own is not a follow-up: %s", (text) =>
  expect(then(text, jollibee)).toBeNull(),
);
it("a period onto what a period fits", () => {
  expect(then("and last month?", { topic: "most" })).toEqual({
    topic: "most",
    period: NOV,
  });
  expect(then("this month?")).toMatchObject({ topic: "total" });
});
