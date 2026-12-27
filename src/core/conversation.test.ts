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

/** Reads messages one after another, as in the chat, and gives what the last one meant. What is logged is there for the next one, as
 *  "n1", "n2" and so on. */
function talk(...texts: string[]): Reading {
  let context: ChatContext | undefined;
  let reading: Reading | undefined;
  const data = { ...sample, expenses: [...sample.expenses] };
  let count = 0;
  for (const text of texts) {
    reading = readMessage(text, data, today, "yuki", context);
    let ids: string[] | undefined;
    if (reading.kind === "log") {
      const added = reading.expenses.map((e) => {
        count++;
        return { ...e, id: `n${count}`, createdAt: 100 + count };
      });
      data.expenses.push(...added);
      ids = added.map((e) => e.id);
    }
    if (reading.kind === "change") ids = [reading.id];
    context = nextContext(context, reading, today, ids);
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

describe("a reply that is not what was bought", () => {
  it.each([
    "never mind",
    "nothing",
    "no",
    "forget it",
    "nvm",
    "stop",
    "skip",
    "cancel",
    "I don’t know",
    "wala",
    "ewan",
    "huwag na",
    "wag na",
    "joke lang",
    "next time na lang",
  ])("%s logs nothing", (text) => {
    expect(talk("50", text)).toMatchObject({ kind: "talk" });
    expect(talk("lunch", text)).toMatchObject({ kind: "talk" });
  });
  it.each(["tell me a joke", "wrapper", "no lunch today"])(
    "%s is only offered",
    (text) =>
      expect(talk("50", text)).toMatchObject({
        kind: "confirm",
        expense: { amount: 5000 },
      }),
  );
  it.each(["it was lunch", "that was lunch", "It’s lunch", "for lunch"])(
    "the name in “%s”",
    (text) =>
      expect(talk("50", text)).toMatchObject({
        kind: "log",
        expenses: [{ note: "Lunch", amount: 5000, date: today }],
      }),
  );
  it("a day with the name", () =>
    expect(talk("50", "for lunch yesterday")).toMatchObject({
      kind: "log",
      expenses: [{ note: "Lunch", amount: 5000, date: "2026-12-26" }],
    }));
});

describe("the price it asked for, and never another expense", () => {
  it.each([
    "that's 65",
    "that’s 65",
    "it’s 65",
    "it's only 65",
    "make it 65",
    "no, 65",
    "it cost 65",
    "65 pala",
  ])("%s", (text) =>
    expect(talk("jeep 26", "lunch", text)).toMatchObject({
      kind: "log",
      expenses: [{ note: "Lunch", amount: 6500, date: today }],
    }),
  );
  it.each(["65 yesterday", "65 kahapon", "it was 65 yesterday"])(
    "with a day: %s",
    (text) =>
      expect(talk("jeep 26", "dinner", text)).toMatchObject({
        kind: "log",
        expenses: [{ note: "Dinner", amount: 6500, date: "2026-12-26" }],
      }),
  );
  it("the day said last", () =>
    expect(talk("dinner yesterday", "65 kahapon")).toMatchObject({
      kind: "log",
      expenses: [{ note: "Dinner", date: "2026-12-26" }],
    }));
  it("something to buy", () =>
    expect(talk("jeep 26", "can i buy shoes?", "that's 450")).toMatchObject({
      kind: "ask",
      expense: { note: "Shoes", amount: 45000 },
    }));
});

describe("“it” is only what was just logged or changed", () => {
  it.each([
    ["make it 30", { amount: 3000 }],
    ["no, yesterday", { date: "2026-12-26" }],
    ["i mean food", { category: "Food" }],
  ])("%s right after it", (text, edit) =>
    expect(talk("how much did i spend today?", "jeep 26", text)).toEqual({
      kind: "change",
      id: "n1",
      edit,
    }),
  );
  it.each(["thanks", "how much is left?", "will my money last?"])(
    "still after “%s”",
    (between) =>
      expect(talk("jeep 26", between, "make it 30")).toMatchObject({
        id: "n1",
      }),
  );
  it.each([
    ["boarding 1500", "make it 1400"],
    ["lent ana 200", "make it 300"],
    ["lent ana 200", "that was yesterday"],
    ["got 500 from mama", "make it 600"],
    ["lunch 0", "make it 65"],
    ["lunch 65 70", "it was 70"],
    ["change jollibee to 99", "make it 90"],
    ["change pizza to 70", "make it 50"],
    ["how much is in maya?", "no, gcash"],
  ])("not after “%s”: %s", (between, text) =>
    expect(talk("jeep 26", between, text)).toMatchObject({
      kind: "unclear",
      text: expect.stringMatching(/^Which one/),
    }),
  );
  it.each(["no, 300", "it's 300", "i mean 300", "actually 300", "that’s 300"])(
    "another price of what can be bought: %s",
    (text) =>
      expect(talk("jeep 26", "can i buy slippers 450?", text)).toMatchObject({
        kind: "ask",
        expense: { note: "Slippers", amount: 30000 },
      }),
  );
  it.each(["no, yesterday", "i mean yesterday", "actually yesterday"])(
    "another day of the question: %s",
    (text) =>
      expect(talk("jeep 26", "how much did i spend today?", text)).toEqual({
        kind: "question",
        question: {
          topic: "total",
          period: {
            from: "2026-12-26",
            to: "2026-12-26",
            label: "yesterday",
          },
        },
      }),
  );
  it.each(["make it yesterday", "make it food", "make it gcash"])(
    "after a question, %s could be about the question",
    (text) =>
      expect(
        talk("jeep 26", "how much did i spend today?", text),
      ).toMatchObject({
        kind: "unclear",
        text: expect.stringMatching(/^Which one/),
      }),
  );
  it("another thing of the question", () =>
    expect(
      talk("jeep 26", "how much did i spend on transport?", "i mean food"),
    ).toMatchObject({ question: { about: { category: "Food" } } }));
  it("all of them, only when nothing else came between", () => {
    expect(talk("jeep 13, load 20", "delete all")).toEqual({
      kind: "delete",
      ids: ["n2", "n1"],
    });
    expect(
      talk("jeep 13, load 20", "how much is left?", "delete all"),
    ).toMatchObject({ kind: "unclear" });
  });
});
it("another price after midnight is for the new day", () => {
  const price = { ...sample.expenses[0]!, date: "2026-12-26" };
  expect(
    readMessage("what about 300?", sample, today, "yuki", {
      day: "2026-12-26",
      touched: [],
      price,
    }),
  ).toMatchObject({ kind: "ask", expense: { amount: 30000, date: today } });
});

describe("a day said with what something was", () => {
  it.each([
    "dinner yesterday was 70",
    "lunch yesterday was 70",
    "yesterday's lunch was 70",
    "lunch kahapon was 70",
    "lunch was 70 yesterday",
  ])("%s is logged when there is none on that day", (text) =>
    expect(talk(text)).toMatchObject({
      kind: "log",
      expenses: [{ amount: 7000, date: "2026-12-26" }],
    }),
  );
  it.each([
    "jollibee yesterday was 99",
    "jollibee was 99 yesterday",
    "change jollibee yesterday 99",
  ])("%s changes the one on that day", (text) =>
    expect(talk(text)).toEqual({
      kind: "change",
      id: "jollibee",
      edit: { amount: 9900 },
    }),
  );
});
it("change oil yesterday 350 is still an expense", () =>
  expect(talk("change oil yesterday 350")).toMatchObject({
    kind: "log",
    expenses: [{ note: "Change oil", amount: 35000, date: "2026-12-26" }],
  }));
it("“delete please” is about the last one, and not today's others", () => {
  for (const text of [
    "delete please",
    "delete it now",
    "delete that now",
    "delete that",
  ])
    expect(talk("jeep yesterday 26", text), text).toEqual({
      kind: "delete",
      ids: ["n1"],
    });
  expect(talk("jeep yesterday 26", "delete today")).toEqual({
    kind: "delete",
    ids: ["lunch"],
  });
});

describe("still logged", () => {
  it.each([
    ["change oil 350 sa gcash", "GCash", 35000],
    ["change tire 50 sa gcash", "GCash", 5000],
    ["fix cake from ana 50 sa gcash", "GCash", 5000],
    ["do my laundry 100", "Cash", 10000],
    ["have my hair cut 100", "Cash", 10000],
    ["did my nails 200", "Cash", 20000],
    ["make up 150", "Cash", 15000],
  ])("%s", (text, wallet, amount) =>
    expect(talk(text)).toMatchObject({
      kind: "log",
      expenses: [{ wallet, amount }],
    }),
  );
  it.each(["make this 50", "it's only 50", "it cost 50", "make the pizza 50"])(
    "but never “%s”",
    (text) => expect(talk(text)).toMatchObject({ kind: "unclear" }),
  );
});
it.each(["oops lunch 50", "mali dinner 50"])("%s only asks", (text) =>
  expect(talk(text)).toMatchObject({
    kind: "unclear",
    text: expect.stringMatching(/^To fix it, say “change (?:lunch|dinner) to/),
  }),
);
it("“no school today” changes nothing", () => {
  for (const text of ["no school today", "no food", "no load"])
    expect(talk("jeep 26", text).kind, text).not.toBe("change");
});

describe("whether the money is enough for something", () => {
  it.each([
    "is my money enough to buy a laptop?",
    "is my money enough for a laptop?",
    "kasya ba pera ko sa laptop?",
  ])("%s asks its price", (text) => {
    expect(talk(text)).toMatchObject({
      kind: "unclear",
      text: expect.stringMatching(/^How much is it/),
    });
    expect(talk(text, "20000")).toMatchObject({
      kind: "ask",
      expense: { note: "Laptop", amount: 2000000 },
    });
  });
});

describe("the name without the words around it", () => {
  it.each([
    ["lunch was 70 yesterday", "Lunch", "2026-12-26"],
    ["yesterday's lunch was 70", "Lunch", "2026-12-26"],
    ["yesterday’s dinner 70", "Dinner", "2026-12-26"],
    ["friday's dinner 70", "Dinner", "2026-12-25"],
    ["today's special 70", "Today's special", today],
    ["i mean dinner 70", "Dinner", today],
    ["no, dinner 70", "Dinner", today],
    ["set lunch 70", "Set lunch", today],
    ["who's burger 70", "Who's burger", today],
  ])("%s", (text, note, date) =>
    expect(talk("how much did i spend today?", text)).toMatchObject({
      kind: "log",
      expenses: [{ note, amount: 7000, date }],
    }),
  );
});
it("“why not coffee 45” only asks", () => {
  expect(talk("why not coffee 45")).toMatchObject({
    kind: "ask",
    expense: { note: "Coffee", amount: 4500 },
  });
  expect(talk("why not?")).toEqual({ kind: "lost" });
});
it("asked nicely, or as a question", () => {
  for (const text of [
    "can you delete lunch",
    "can you please delete lunch?",
    "i want to delete lunch",
    "pwede mo bang burahin ang lunch",
    "delete today's lunch",
  ])
    expect(talk(text), text).toEqual({ kind: "delete", ids: ["lunch"] });
  expect(talk("can you change lunch to 70?")).toMatchObject({
    kind: "change",
    edit: { amount: 7000 },
  });
  expect(talk("jeep 26", "could you make it 30?")).toMatchObject({
    kind: "change",
    id: "n1",
    edit: { amount: 3000 },
  });
  expect(talk("jeep 26", "can you undo that")).toEqual({ kind: "undo" });
  expect(talk("i want to delete pizza")).toMatchObject({ kind: "unclear" });
  // Still something to buy.
  for (const text of [
    "can i change oil 350?",
    "can i remove wisdom tooth 5000?",
    "i want to fix my phone 500",
  ])
    expect(talk(text), text).toMatchObject({ kind: "ask" });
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
