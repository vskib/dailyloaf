import { expect, it } from "vitest";
import { daysSay, sharesBetween } from "./days";
import { DAY_KINDS, type DayKind } from "./types";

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
