import { describe, expect, it } from "vitest";
import {
  BADGES,
  EVERYDAY,
  isOutfit,
  outfitToWear,
  streakBadges,
} from "./badges";
import { addDays } from "./dates";
import type { Expense } from "./types";

let n = 0;
const spend = (date: string): Expense => ({
  id: `e${n++}`,
  date,
  amount: 1,
  category: "Food",
  note: "",
  wallet: "Cash",
  createdAt: n,
});
/** One expense a day for `length` days, ending on `last`. */
const run = (last: string, length: number) =>
  Array.from({ length }, (_, i) => spend(addDays(last, -i)));
const earned = (expenses: Expense[], today: string) =>
  streakBadges(expenses, today)
    .badges.filter((b) => b.earnedOn)
    .map((b) => [b.days, b.earnedOn]);

describe("streakBadges", () => {
  const today = "2026-03-10";
  it("has nothing to show without expenses", () => {
    expect(streakBadges([], today).best).toBe(0);
    expect(earned([], today)).toEqual([]);
  });
  it("is earned on the day the streak reaches its length", () => {
    expect(earned(run(today, 2), today)).toEqual([]);
    expect(earned(run(today, 3), today)).toEqual([[3, today]]);
    expect(earned(run(today, 9), today)).toEqual([
      [3, "2026-03-04"],
      [7, "2026-03-08"],
    ]); // across the end of February
    expect(earned(run(today, 100), today).map(([days]) => days)).toEqual(
      BADGES.map((b) => b.days),
    );
  });
  it("stays after the streak breaks, and is not earned a second time", () => {
    const e = [...run("2026-01-10", 4), ...run(today, 3)];
    expect(earned(e, today)).toEqual([[3, "2026-01-09"]]);
    expect(streakBadges(e, today).best).toBe(4);
  });
  it("counts a day once and does not join runs across a gap", () => {
    expect(earned([...run(today, 2), ...run(today, 2)], today)).toEqual([]);
    expect(earned([...run(today, 2), ...run("2026-03-07", 2)], today)).toEqual(
      [],
    );
  });
  it("ignores days that have not come yet", () => {
    expect(streakBadges(run("2026-03-12", 4), today)).toMatchObject({
      best: 2,
    });
    expect(earned(run("2026-03-12", 4), today)).toEqual([]);
  });
});

describe("outfitToWear", () => {
  const having = (...days: number[]) =>
    BADGES.map((b) => ({
      ...b,
      earnedOn: days.includes(b.days) ? "2026-01-01" : null,
    }));
  it("is the cap until something is chosen, whatever was earned", () => {
    expect(outfitToWear(having(), null)).toBe("cap");
    expect(outfitToWear(having(3, 7), null)).toBe("cap");
  });
  it("lets anyone wear an everyday outfit", () => {
    for (const { outfit } of EVERYDAY)
      expect(outfitToWear(having(), outfit)).toBe(outfit);
  });
  it("needs the badge for a rare one, and keeps it when another is earned", () => {
    for (const { days, outfit } of BADGES) {
      expect(outfitToWear(having(), outfit)).toBe("cap");
      expect(outfitToWear(having(days), outfit)).toBe(outfit);
    }
    expect(outfitToWear(having(3, 7), "pirate")).toBe("pirate");
    expect(outfitToWear(having(3, 7), "barong")).toBe("barong");
  });
});

describe("the outfits", () => {
  it("are either everyday or rare, and named once", () => {
    const all = [...EVERYDAY, ...BADGES];
    expect(new Set(all.map((o) => o.outfit)).size).toBe(15);
    expect(new Set(all.map((o) => o.name)).size).toBe(15);
    expect(all.every((o) => isOutfit(o.outfit))).toBe(true);
    for (const other of ["constructor", "", null, 3])
      expect(isOutfit(other)).toBe(false);
  });
});
