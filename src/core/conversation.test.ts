import { describe, expect, it } from "vitest";
import { computeBudget } from "./budget";
import {
  afterChange,
  afterDeleting,
  nextContext,
  readMessage,
  type ChatContext,
  type Reading,
} from "./chat";
import { sample, today } from "./sample";
import type { Expense } from "./types";

/** Reads messages one after another, as in the chat, and gives what the last one meant. */
function talk(...texts: string[]): Reading {
  let context: ChatContext | undefined;
  let reading: Reading | undefined;
  for (const text of texts) {
    reading = readMessage(text, sample, today, "yuki", context);
    context = nextContext(context, reading, today);
  }
  return reading!;
}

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

describe("what the cat just asked", () => {
  it("in a sentence", () =>
    expect(talk("jeep", "it was 13 gcash")).toMatchObject({
      kind: "log",
      expenses: [{ note: "Jeep", amount: 1300, wallet: "GCash" }],
    }));
  it("still only asks", () => {
    expect(talk("shoes?", "450")).toMatchObject({ kind: "ask" });
    expect(talk("what about 300", "shoes")).toMatchObject({
      kind: "ask",
      expense: { note: "Shoes", amount: 30000 },
    });
  });
  it("a name it has never seen", () =>
    expect(talk("65", "kwek kwek")).toMatchObject({
      kind: "log",
      expenses: [{ note: "Kwek kwek", amount: 6500 }],
    }));
  it("something else instead", () => {
    expect(talk("65", "how much is left?")).toEqual({ kind: "left" });
    expect(talk("65", "undo")).toEqual({ kind: "undo" });
    expect(talk("lunch", "jeep 26")).toMatchObject({
      kind: "log",
      expenses: [{ note: "Jeep" }],
    });
  });
});

describe("what a follow-up is about", () => {
  const context = (over: Partial<ChatContext>): ChatContext => ({
    day: today,
    touched: ["lunch"],
    ...over,
  });
  it("after logging, “make it 50” is about the expense again", () => {
    const price = { ...sample.expenses[0]!, amount: 45000 };
    const after = nextContext(
      context({ price }),
      { kind: "log", expenses: [] },
      today,
      ["jeep"],
    );
    expect(after).toEqual({ day: today, touched: ["jeep"] });
    expect(readMessage("make it 50", sample, today, "yuki", after)).toEqual({
      kind: "change",
      id: "jeep",
      edit: { amount: 5000 },
    });
  });
  it("what is left is another question", () =>
    expect(
      nextContext(
        context({ question: { topic: "most" } }),
        { kind: "left" },
        today,
      ).question,
    ).toBeUndefined());
  it("small talk in between changes nothing", () =>
    expect(
      talk("how much on jollibee last month?", "thanks", "and yesterday?"),
    ).toMatchObject({
      question: {
        about: { item: "jollibee" },
        period: { label: "yesterday" },
      },
    }));
  it("utang is not something bought", () =>
    expect(talk("how much on food?", "what about utang?")).toEqual({
      kind: "owed",
    }));
});

it("never answers what is left to another question", () => {
  for (const text of [
    "how much did I spend with gcash?",
    "how much did I spend since monday?",
    "how much did I get from mama?",
  ])
    expect(talk(text), text).toEqual({ kind: "lost" });
  expect(talk("how much can I spend per day?")).toEqual({ kind: "left" });
});
it("says why it cannot answer", () => {
  expect(talk("how much did I spend next week?")).toMatchObject({
    text: "That day hasn't come yet.",
  });
  expect(talk("how much did I spend on food and transport?")).toMatchObject({
    text: "Ask me about one thing at a time.",
  });
});
it("asks for a price only of something to buy", () =>
  expect(talk("should i save money")).toEqual({ kind: "lost" }));
it("greets by nickname", () =>
  expect(
    readMessage("hi", { ...sample, nickname: "James" }, today),
  ).toMatchObject({ kind: "talk", text: expect.stringContaining("James") }));

describe("what it says after a change", () => {
  const lunch = sample.expenses[0]!;
  const change = (edit: Partial<Expense>, before = lunch) => {
    const after = { ...before, ...edit };
    const expenses = sample.expenses.map((e) =>
      e.id === after.id ? after : e,
    );
    return afterChange(
      computeBudget({ ...sample, expenses }, today),
      before,
      after,
    ).text;
  };
  it.each<[Partial<Expense>, string]>([
    [
      { amount: 7000 },
      "Changed Lunch from ₱65.00 to ₱70.00. ₱449.26 left today.",
    ],
    [
      { wallet: "GCash" },
      "Changed Lunch from Cash to GCash. ₱454.26 left today.",
    ],
    [
      { category: "School" },
      "Changed Lunch from Food to School. ₱454.26 left today.",
    ],
    [
      { amount: 7000, wallet: "GCash" },
      "Changed Lunch from ₱65.00 to ₱70.00, from Cash to GCash. ₱449.26 left today.",
    ],
    [{}, "Lunch is already like that. ₱454.26 left today."],
  ])("%j", (edit, text) => expect(change(edit)).toBe(text));
  it("a day", () =>
    expect(change({ date: "2026-12-26" })).toMatch(
      /^Moved Lunch to Dec 26, 2026\. /,
    ));
  it("without a name", () =>
    expect(change({ amount: 7000 }, { ...lunch, note: "" })).toMatch(
      /^Changed Food from/,
    ));
  it("over the limit", () => {
    const after = { ...lunch, amount: 60000 };
    const expenses = [after, ...sample.expenses.slice(1)];
    expect(
      afterChange(computeBudget({ ...sample, expenses }, today), lunch, after),
    ).toMatchObject({ bad: true, text: expect.stringContaining("over today") });
  });
  it("deleting", () => {
    expect(afterDeleting([lunch]).text).toBe("Deleted Lunch, ₱65.00.");
    expect(afterDeleting(sample.expenses.slice(0, 2)).text).toBe(
      "Deleted 2 expenses, ₱185.00.",
    );
  });
});
