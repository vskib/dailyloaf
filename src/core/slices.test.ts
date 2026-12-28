import { describe, expect, it } from "vitest";
import type { ActiveBudget } from "./budget";
import { SAME_DAYS } from "./days";
import { breadLeft, slicesOf } from "./slices";

const TODAY = "2026-01-05"; // a Monday
const budget = (change: Partial<ActiveBudget> = {}): ActiveBudget => ({
  status: "active",
  received: 140000,
  spent: 5000,
  held: 0,
  saved: 0,
  unassigned: 0,
  waiting: 0,
  moneyLeft: 135000,
  until: "2026-01-11",
  daysLeft: 7,
  spentToday: 5000,
  dailyLimit: 20000,
  safeToday: 15000,
  average: 20000,
  uneven: false,
  days: SAME_DAYS,
  ...change,
});

describe("slicesOf", () => {
  it("has one slice for each day, today first and partly eaten", () => {
    expect(slicesOf(budget(), TODAY)).toEqual({
      days: ["Today", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
      more: 0,
      left: 0.75,
      over: false,
      empty: false,
    });
  });

  it("draws at most seven and counts the rest", () => {
    const { days, more } = slicesOf(budget({ daysLeft: 30 }), TODAY);
    expect(days).toHaveLength(7);
    expect(more).toBe(23);
  });

  it("has only today on the last day", () => {
    expect(slicesOf(budget({ daysLeft: 1 }), TODAY).days).toEqual(["Today"]);
  });

  it("has nothing left of today over the limit, and the other days stay whole", () => {
    const over = budget({ spentToday: 25000, safeToday: -5000 });
    expect(slicesOf(over, TODAY)).toMatchObject({
      left: 0,
      over: true,
      empty: false,
    });
    const spent = budget({ spentToday: 20000, safeToday: 0 });
    expect(slicesOf(spent, TODAY)).toMatchObject({ left: 0, over: false });
  });

  it("does not count today among what is left once it is eaten", () => {
    const eaten = { spentToday: 25000, safeToday: -5000 };
    const words = (change: Partial<ActiveBudget>) =>
      breadLeft(budget(change), TODAY);
    expect(words({})).toEqual(["7 slices left", "Left for 7 days"]);
    expect(words(eaten)).toEqual([
      "6 slices left after today",
      "Left for 6 more days",
    ]);
    expect(words({ ...eaten, daysLeft: 2 })).toEqual([
      "1 slice left after today",
      "Left for 1 more day",
    ]);
    expect(words({ daysLeft: 1 })[0]).toBe("The last slice");
    expect(words({ ...eaten, moneyLeft: 0 })).toEqual([
      "No bread left",
      "Left for 7 days",
    ]);
  });

  it("is empty when no money is left", () => {
    const none = budget({ moneyLeft: 0, dailyLimit: 0, safeToday: 0 });
    expect(slicesOf(none, TODAY)).toMatchObject({ left: 0, empty: true });
    const last = budget({ moneyLeft: 0, dailyLimit: 5000, safeToday: 0 });
    expect(slicesOf(last, TODAY)).toMatchObject({ left: 0, empty: true });
  });
});
