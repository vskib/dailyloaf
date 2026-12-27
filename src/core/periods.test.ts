import { expect, it } from "vitest";
import { takePeriod } from "./periods";
import { normalize } from "./phrases";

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
it.each([
  ["last year", "2025-01-01", "2025-12-31", "in 2025"],
  ["in november 2025", "2025-11-01", "2025-11-30", "in November 2025"],
  ["last three days", "2026-12-25", "2026-12-27", "in the last 3 days"],
  ["in may", "2026-05-01", "2026-05-31", "in May"],
  ["noong mayo", "2026-05-01", "2026-05-31", "in May"],
  ["linggong ito", "2026-12-21", "2026-12-27", "this week"],
  ["ngayon", "2026-12-27", "2026-12-27", "today"],
  ["3 days ago", "2026-12-24", "2026-12-24", "on Dec 24, 2026"],
])("%s", (text, from, to, label) =>
  expect(at(text)).toEqual({ from, to, label }),
);
it.each(["may", "mayo sandwich", "march"])("%s is not a month", (text) =>
  expect(at(text)).toBeNull(),
);
it("noong linggo on a Sunday is the one before", () =>
  expect(at("noong linggo")).toMatchObject({ from: "2026-12-20" }));
it.each([
  ["jollibee on friday", "jollibee"],
  ["food in november", "food"],
  ["pagkain noong nakaraang linggo", "pagkain"],
  ["how much did i spend last week on food", "how much did i spend on food"],
])("takes only the period out of %s", (text, rest) =>
  expect(takePeriod(text, "2026-12-27").text).toBe(rest),
);
