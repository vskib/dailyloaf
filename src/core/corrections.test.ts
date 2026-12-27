import { describe, expect, it } from "vitest";
import { readCorrection } from "./corrections";
import { normalize } from "./phrases";
import { sample, today } from "./sample";
import type { AppData, Expense } from "./types";

const fix = (text: string, touched = ["lunch"], data: AppData = sample) =>
  readCorrection(normalize(text), data, today, touched);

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

describe("which one is meant", () => {
  const lunches = (count: number, date = today): AppData => ({
    ...sample,
    expenses: Array.from({ length: count }, (_, i): Expense => ({
      ...sample.expenses[0]!,
      id: `l${i}`,
      date,
      createdAt: i,
    })),
  });
  it("two today", () =>
    expect(fix("change lunch to 70", [], lunches(2))).toEqual({
      kind: "which",
      ids: ["l1", "l0"],
      then: { amount: 7000 },
    }));
  it("five at most, the newest", () =>
    expect(fix("delete lunch", [], lunches(7))).toMatchObject({
      ids: ["l6", "l5", "l4", "l3", "l2"],
    }));
  it("not older than 30 days", () => {
    expect(fix("delete lunch", [], lunches(1, "2026-11-27"))).toMatchObject({
      kind: "which",
    });
    expect(fix("delete lunch", [], lunches(1, "2026-11-26"))).toMatchObject({
      kind: "unclear",
    });
  });
  it("the exact name before one that only has it in it", () => {
    const data = {
      ...sample,
      expenses: [
        ...sample.expenses,
        { ...sample.expenses[0]!, id: "x", note: "Lunch for Ana" },
      ],
    };
    expect(fix("delete lunch", [], data)).toEqual({
      kind: "delete",
      ids: ["lunch"],
    });
    expect(fix("delete ana", [], data)).toEqual({ kind: "delete", ids: ["x"] });
  });
  it("an amount in what to delete narrows it down", () => {
    const data = lunches(2);
    data.expenses[0] = { ...data.expenses[0]!, amount: 9900 };
    expect(fix("delete lunch 99", [], data)).toEqual({
      kind: "delete",
      ids: ["l0"],
    });
  });
  it("one without a name is found by its category", () => {
    const data = {
      ...sample,
      expenses: [{ ...sample.expenses[0]!, note: "" }],
    };
    expect(fix("delete food", [], data)).toEqual({
      kind: "delete",
      ids: ["lunch"],
    });
  });
});

it("a day the change goes to, and a day it is looked for on", () => {
  expect(fix("change lunch to yesterday")).toEqual({
    kind: "change",
    id: "lunch",
    edit: { date: "2026-12-26" },
  });
  expect(fix("change yesterday's jollibee to 99")).toEqual({
    kind: "change",
    id: "jollibee",
    edit: { amount: 9900 },
  });
});
it("never saved as an expense, and says why", () => {
  expect(fix("change lunch to something nice")).toMatchObject({
    kind: "unclear",
  });
  expect(fix("change lunch")).toMatchObject({ kind: "unclear" });
  expect(fix("delete")).toMatchObject({ kind: "delete", ids: ["lunch"] });
  expect(fix("cancel netflix 549")).toMatchObject({ kind: "unclear" });
});
it("no, and then what it was, in Tagalog", () =>
  expect(fix("hindi, sa gcash yun")).toMatchObject({
    edit: { wallet: "GCash" },
  }));
it("change that", () =>
  expect(fix("change that to 80")).toEqual({
    kind: "change",
    id: "lunch",
    edit: { amount: 8000 },
  }));
it.each(["mali", "oops wrong", "mali yun"])("%s asks", (text) =>
  expect(fix(text)).toEqual({ kind: "oops", ids: ["lunch"] }),
);

it("a wallet in what to look for", () => {
  const data = {
    ...sample,
    expenses: [
      ...sample.expenses,
      { ...sample.expenses[0]!, id: "g", wallet: "GCash" as const },
    ],
  };
  expect(fix("delete lunch gcash", [], data)).toEqual({
    kind: "delete",
    ids: ["g"],
  });
  expect(fix("delete lunch gcash")).toMatchObject({ kind: "unclear" });
});
it.each([
  ["make this 50", { amount: 5000 }],
  ["it's only 50", { amount: 5000 }],
  ["it cost 50", { amount: 5000 }],
  ["make the lunch 50", { amount: 5000 }],
  ["make lunch 50", { amount: 5000 }],
  ["change lunch 50 sa gcash", { amount: 5000, wallet: "GCash" }],
  ["lunch was yesterday", { date: "2026-12-26" }],
])("%s", (text, edit) =>
  expect(fix(text)).toEqual({ kind: "change", id: "lunch", edit }),
);

describe("other ways to say it", () => {
  it.each([
    ["lunch was 70", { amount: 7000 }],
    ["lunch should be 70", { amount: 7000 }],
    ["sorry 50 pala", { amount: 5000 }],
    ["50 pala", { amount: 5000 }],
    ["change the price to 50", { amount: 5000 }],
    ["change the date to yesterday", { date: "2026-12-26" }],
    ["move lunch to yesterday", { date: "2026-12-26" }],
    ["move it to yesterday", { date: "2026-12-26" }],
    ["change it from 65 to 50", { amount: 5000 }],
  ])("%s", (text, edit) =>
    expect(fix(text)).toEqual({ kind: "change", id: "lunch", edit }),
  );
  it.each(["dinner was 70", "move 200 to gcash", "move money to maya"])(
    "still something else: %s",
    (text) => expect(fix(text)).toBeNull(),
  );
  it("“cancel” alone may only mean never mind", () => {
    expect(fix("cancel")).toEqual({ kind: "oops", ids: ["lunch"] });
    expect(fix("cancel that")).toMatchObject({ kind: "delete" });
  });
  it("names are changed in the form", () =>
    expect(fix("rename lunch to dinner")).toMatchObject({ kind: "unclear" }));
});
