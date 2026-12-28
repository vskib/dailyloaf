import { describe, expect, it } from "vitest";
import { leftoverSlice } from "./leftover";
import type { Expense } from "./types";

const spent = (date: string, amount = 5500) => [{ date, amount } as Expense];
const note = { day: "2026-01-05", left: 4500, spent: 5500 };

describe("leftoverSlice", () => {
  it("is what was left of yesterday", () => {
    expect(leftoverSlice(note, spent("2026-01-05"), "2026-01-06")).toBe(4500);
  });

  it("is nothing when nothing was logged, because then nobody knows", () => {
    expect(leftoverSlice(note, [], "2026-01-06")).toBeNull();
    expect(leftoverSlice(note, spent("2026-01-04"), "2026-01-06")).toBeNull();
  });

  it("is nothing when all of it was spent, or more", () => {
    for (const left of [0, -100])
      expect(
        leftoverSlice({ ...note, left }, spent(note.day), "2026-01-06"),
      ).toBeNull();
  });

  it("follows what is logged for yesterday or changed later", () => {
    const now = (amount: number) =>
      leftoverSlice(note, spent(note.day, amount), "2026-01-06");
    expect(now(6500)).toBe(3500);
    expect(now(10000)).toBeNull();
    expect(now(4500)).toBe(5500);
  });

  it("is only about yesterday", () => {
    expect(leftoverSlice(note, spent(note.day), "2026-01-05")).toBeNull();
    expect(leftoverSlice(note, spent(note.day), "2026-01-07")).toBeNull();
    expect(leftoverSlice(null, spent(note.day), "2026-01-06")).toBeNull();
  });
});
