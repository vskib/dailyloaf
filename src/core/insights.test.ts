import { describe, expect, it } from "vitest";
import { computeBudget } from "./budget";
import {
  daysShort,
  quickPicks,
  spendingReport,
  streak,
  weeklyRecap,
} from "./insights";
import type { Category, DayKind, Expense } from "./types";

let n = 0;
const spend = (
  date: string,
  amount: number,
  category: Category = "Food",
  note = "",
): Expense => ({
  id: `e${n++}`,
  date,
  amount,
  category,
  note,
  wallet: "Cash",
  createdAt: n,
});

describe("spendingReport", () => {
  const today = "2026-01-14";
  it("covers exactly the last days, today included", () => {
    const r = spendingReport(
      [
        spend("2026-01-07", 1),
        spend("2026-01-08", 200),
        spend("2026-01-14", 500),
        spend("2026-01-15", 9999),
      ],
      today,
      7,
    );
    expect(r.days.map((d) => d.date)).toEqual([
      "2026-01-08",
      "2026-01-09",
      "2026-01-10",
      "2026-01-11",
      "2026-01-12",
      "2026-01-13",
      "2026-01-14",
    ]);
    expect(r).toMatchObject({ total: 700, previousTotal: 1 });
    expect(r.days[0]!.amount).toBe(200);
  });
  it("averages from the first day anything was logged", () => {
    expect(
      spendingReport(
        [spend("2026-01-13", 300), spend("2026-01-14", 500)],
        today,
        7,
      ),
    ).toMatchObject({ average: 400, trackedDays: 2 });
    expect(
      spendingReport(
        [spend("2025-12-01", 1), spend("2026-01-14", 700)],
        today,
        7,
      ),
    ).toMatchObject({ average: 100, trackedDays: 7 });
    expect(spendingReport([], today, 7)).toMatchObject({
      total: 0,
      average: 0,
      categories: [],
      hasPrevious: false,
    });
  });
  it("ranks categories", () => {
    const r = spendingReport(
      [spend(today, 100), spend(today, 700, "School"), spend(today, 200)],
      today,
      7,
    );
    expect(r.categories).toEqual([
      { category: "School", amount: 700, percent: 70 },
      { category: "Food", amount: 300, percent: 30 },
    ]);
  });
  it("only compares when the earlier days were fully tracked", () => {
    expect(
      spendingReport([spend("2026-01-02", 5), spend(today, 5)], today, 7)
        .hasPrevious,
    ).toBe(false);
    expect(
      spendingReport([spend("2026-01-01", 5), spend(today, 5)], today, 7)
        .hasPrevious,
    ).toBe(true);
  });
});

describe("streak", () => {
  it("counts days in a row with something logged", () => {
    const e = [
      spend("2026-01-10", 1),
      spend("2026-01-12", 1),
      spend("2026-01-13", 1),
      spend("2026-01-14", 1),
      spend("2026-01-14", 1),
    ];
    expect(streak(e, "2026-01-14")).toBe(3);
  });
  it("is still alive until today ends", () => {
    expect(streak([spend("2026-01-13", 1)], "2026-01-14")).toBe(1);
    expect(streak([spend("2026-01-12", 1)], "2026-01-14")).toBe(0);
    expect(streak([], "2026-01-14")).toBe(0);
  });
});

describe("quickPicks", () => {
  it("offers repeated expenses, most frequent first", () => {
    const e = [
      spend("2026-01-10", 1300, "Transport", "Jeep"),
      spend("2026-01-11", 1300, "Transport", "jeep "),
      spend("2026-01-12", 1300, "Transport", "Jeep"),
      spend("2026-01-10", 6000, "Food", "Lunch"),
      spend("2026-01-11", 6000, "Food", "Lunch"),
      spend("2026-01-12", 99900, "School", "Book"),
    ];
    expect(quickPicks(e, "2026-01-14")).toMatchObject([
      { amount: 1300, category: "Transport" },
      { amount: 6000, category: "Food", note: "Lunch" },
    ]);
  });
  it("forgets old habits", () =>
    expect(
      quickPicks(
        [spend("2025-10-01", 5), spend("2025-10-02", 5)],
        "2026-01-14",
      ),
    ).toEqual([]));
});

describe("weeklyRecap", () => {
  const sunday = "2026-01-11";
  it("covers Monday to Sunday", () => {
    const e = [
      spend("2026-01-04", 9999),
      spend("2026-01-05", 200),
      spend(sunday, 500, "School"),
      spend("2026-01-12", 9999),
    ];
    expect(weeklyRecap(e, sunday)).toEqual({
      total: 700,
      top: { category: "School", amount: 500 },
      change: null,
    });
  });
  it("shows only on a Sunday", () => {
    const e = [spend("2026-01-09", 200)];
    expect(weeklyRecap(e, "2026-01-10")).toBeNull();
    expect(weeklyRecap(e, sunday)).not.toBeNull();
    expect(weeklyRecap(e, "2026-01-12")).toBeNull();
  });
  it("stays away when nothing was spent this week", () => {
    expect(weeklyRecap([], sunday)).toBeNull();
    expect(weeklyRecap([spend("2026-01-04", 200)], sunday)).toBeNull();
  });
  it("compares only when the whole week before was tracked", () => {
    expect(
      weeklyRecap([spend("2025-12-30", 300), spend(sunday, 500)], sunday)!
        .change,
    ).toBeNull();
    expect(
      weeklyRecap([spend("2025-12-29", 300), spend(sunday, 500)], sunday)!
        .change,
    ).toBe(200);
    expect(
      weeklyRecap([spend("2025-12-29", 800), spend(sunday, 500)], sunday)!
        .change,
    ).toBe(-300);
  });
});

it("quick picks leave out removed categories, without taking up a place", () => {
  const twice = (category: string, createdAt: number) =>
    [0, 1].map((i) => ({
      ...spend("2026-01-13", 500),
      id: `${category}${i}`,
      category,
      createdAt: createdAt + i,
    }));
  const e = [...twice("Gym", 5), ...twice("Food", 1)];
  expect(quickPicks(e, "2026-01-14", new Set(["Gym"]), 1)).toMatchObject([
    { category: "Food" },
  ]);
});

describe("daysShort", () => {
  const WEEKEND: DayKind[] = ["less", ...Array(5).fill("normal"), "less"];
  /** At a pace of ₱100 a day. */
  const short = (
    today: string,
    until: string,
    amount: number,
    days?: DayKind[],
    trackedDays = 7,
  ) =>
    daysShort(
      computeBudget(
        {
          plan: { until, days, setAside: [], savings: 0, waiting: [] },
          incomes: [
            {
              id: "i",
              date: "2026-01-05",
              amount,
              note: "",
              wallet: "Cash",
              createdAt: 1,
            },
          ],
          expenses: [],
          transfers: [],
        },
        today,
      ),
      { average: 10000, trackedDays },
    );

  it("tells nothing before there are three days to go by", () => {
    const after = (tracked: number) =>
      short("2026-01-09", "2026-01-11", 12000, undefined, tracked);
    expect([1, 2, 3].map(after)).toEqual([null, null, 1]);
  });
  it("counts the days after today that the money does not reach", () => {
    expect(short("2026-01-09", "2026-01-11", 12000)).toBe(1);
    expect(short("2026-01-09", "2026-01-11", 50000)).toBe(0);
  });
  it("does not raise an alarm before a cheap weekend", () => {
    expect(short("2026-01-09", "2026-01-11", 12000, WEEKEND)).toBe(0);
    expect(short("2026-01-09", "2026-01-11", 11000, WEEKEND)).toBe(1);
  });
  it("knows that the days left cost more than the week's average, even when they are alike", () => {
    expect(short("2026-01-12", "2026-01-14", 22000)).toBe(0);
    expect(short("2026-01-12", "2026-01-14", 22000, WEEKEND)).toBe(1);
  });
});
