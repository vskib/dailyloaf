import { describe, expect, it } from "vitest";
import {
  amountsByWeekday,
  computeBudget,
  isCounted,
  overspend,
} from "./budget";
import {
  DAY_KINDS,
  type AppData,
  type DayKind,
  type Expense,
  type Income,
  type Plan,
} from "./types";

let n = 0;
const got = (date: string, amount: number): Income => ({
  id: `i${n++}`,
  date,
  amount,
  note: "",
  wallet: "Cash",
  createdAt: n,
});
const spend = (date: string, amount: number): Expense => ({
  id: `e${n++}`,
  date,
  amount,
  category: "Food",
  note: "",
  wallet: "Cash",
  createdAt: n,
});
const plan = (over: Partial<Plan> = {}): Plan => ({
  until: "2026-01-14",
  setAside: [],
  savings: 0,
  waiting: [],
  ...over,
});
/** ₱1,000 on Monday Jan 5 to last 10 days. */
const data = (over: Partial<AppData> = {}): AppData => ({
  plan: plan(),
  incomes: [got("2026-01-05", 100000)],
  expenses: [],
  transfers: [],
  ...over,
});
const active = (d: AppData, today: string) => {
  const b = computeBudget(d, today);
  if (b.status !== "active")
    throw new Error(`expected active, got ${b.status}`);
  return b;
};

describe("computeBudget", () => {
  it("needs money first", () => {
    expect(computeBudget(data({ incomes: [] }), "2026-01-05").status).toBe(
      "no-money",
    );
    expect(computeBudget(data(), "2026-01-04").status).toBe("no-money");
  });
  it("spreads the money over every day including the last", () =>
    expect(active(data(), "2026-01-05")).toMatchObject({
      received: 100000,
      moneyLeft: 100000,
      daysLeft: 10,
      dailyLimit: 10000,
      safeToday: 10000,
    }));
  it("keeps today's limit fixed while today's spending lowers what is safe", () =>
    expect(
      active(
        data({
          expenses: [spend("2026-01-05", 1000), spend("2026-01-06", 3000)],
        }),
        "2026-01-06",
      ),
    ).toMatchObject({
      dailyLimit: 11000,
      safeToday: 8000,
      moneyLeft: 96000,
      spentToday: 3000,
    }));
  it("adds a second give to what is left, on whatever day it comes", () => {
    const incomes = [got("2026-01-05", 50000), got("2026-01-08", 50000)];
    const expenses = [spend("2026-01-06", 15000)];
    expect(active(data({ incomes, expenses }), "2026-01-07")).toMatchObject({
      received: 50000,
      dailyLimit: 4375,
    });
    expect(active(data({ incomes, expenses }), "2026-01-08")).toMatchObject({
      received: 100000,
      dailyLimit: Math.floor(85000 / 7),
    });
  });
  it("never counts money that is still being waited for", () =>
    expect(
      active(
        data({
          plan: plan({
            waiting: [{ id: "w", name: "2nd give", amount: 50000 }],
          }),
        }),
        "2026-01-05",
      ),
    ).toMatchObject({ moneyLeft: 100000, waiting: 50000 }));
  it("holds back bills and savings", () =>
    expect(
      active(
        data({
          plan: plan({
            setAside: [
              { id: "a", name: "Rent", amount: 30000 },
              { id: "b", name: "Fees", amount: 5000 },
            ],
            savings: 15000,
          }),
        }),
        "2026-01-05",
      ),
    ).toMatchObject({ held: 50000, moneyLeft: 50000, dailyLimit: 5000 }));
  it("is not changed by the day a bill is due", () => {
    const rent = { id: "a", name: "Rent", amount: 30000 };
    const on = (due?: string) =>
      active(
        data({ plan: plan({ setAside: [{ ...rent, ...(due && { due }) }] }) }),
        "2026-01-05",
      );
    expect(on("2026-01-01")).toEqual(on());
    expect(on("2026-03-01")).toEqual(on());
  });
  it("paying a bill at its set-aside amount changes nothing else", () => {
    const before = active(
      data({
        plan: plan({ setAside: [{ id: "a", name: "Rent", amount: 30000 }] }),
      }),
      "2026-01-05",
    );
    const after = active(
      data({ expenses: [spend("2026-01-05", 30000)] }),
      "2026-01-06",
    );
    expect(after.moneyLeft).toBe(before.moneyLeft);
  });
  it("counts expenses already logged for later days", () =>
    expect(
      active(data({ expenses: [spend("2026-01-10", 10000)] }), "2026-01-05"),
    ).toMatchObject({ dailyLimit: 9000, moneyLeft: 90000, spentToday: 0 }));
  it("ignores expenses from before the first money", () =>
    expect(
      active(
        data({
          expenses: [spend("2026-01-04", 999), spend("2026-01-05", 100)],
        }),
        "2026-01-06",
      ).moneyLeft,
    ).toBe(99900));
  it("rounds the limit down so it can never overspend", () => {
    expect(
      active(data({ incomes: [got("2026-01-05", 100009)] }), "2026-01-05")
        .dailyLimit,
    ).toBe(10000);
    expect(
      active(data({ plan: plan({ savings: 100001 }) }), "2026-01-05")
        .dailyLimit,
    ).toBe(-1);
  });
  it("gives the last day everything that is left", () =>
    expect(
      active(data({ expenses: [spend("2026-01-08", 40000)] }), "2026-01-14"),
    ).toMatchObject({ daysLeft: 1, dailyLimit: 60000 }));
  it("asks for a new day once the last one passes, keeping the money", () => {
    expect(
      computeBudget(
        data({ expenses: [spend("2026-01-08", 40000)] }),
        "2026-01-15",
      ),
    ).toMatchObject({ status: "no-date", moneyLeft: 60000 });
    expect(computeBudget(data({ plan: null }), "2026-01-05")).toMatchObject({
      status: "no-date",
      moneyLeft: 100000,
    });
  });
});

describe("overspend", () => {
  const check = (d: Partial<AppData>) =>
    overspend(computeBudget(data(d), "2026-01-05"));
  it("is null when on track, including exactly at the limit", () => {
    expect(check({})).toBeNull();
    expect(check({ expenses: [spend("2026-01-05", 10000)] })).toBeNull();
    expect(
      check({ expenses: [spend("2026-01-05", 10000)], incomes: [] }),
    ).toBeNull();
  });
  it("reports today", () =>
    expect(check({ expenses: [spend("2026-01-05", 10001)] })).toEqual({
      kind: "today",
      amount: 1,
    }));
  it("reports spending more than was received", () =>
    expect(check({ expenses: [spend("2026-01-05", 100500)] })).toEqual({
      kind: "money",
      amount: 500,
    }));
  it("reports dipping into bills and savings", () =>
    expect(
      check({
        plan: plan({ savings: 60000 }),
        expenses: [spend("2026-01-05", 50000)],
      }),
    ).toEqual({ kind: "held", amount: 10000 }));
});

it("isCounted starts at the first money received", () => {
  const d = data({ incomes: [got("2026-01-08", 1), got("2026-01-05", 1)] });
  expect(isCounted("2026-01-04", d)).toBe(false);
  expect(isCounted("2026-01-05", d)).toBe(true);
  expect(isCounted("2026-01-05", data({ incomes: [] }))).toBe(false);
});

describe("days that need different amounts", () => {
  // Sunday first.
  const WEEK: DayKind[] = [
    "less",
    "normal",
    "normal",
    "less",
    "normal",
    "more",
    "less",
  ];
  const WEEKEND: DayKind[] = ["less", ...Array(5).fill("normal"), "less"];
  const week = (until = "2026-01-11", over: Partial<AppData> = {}) =>
    data({
      plan: plan({ days: WEEK, until }),
      incomes: [got("2026-01-05", 70000)],
      ...over,
    });
  const weekend = (...expenses: Expense[]) =>
    data({ plan: plan({ days: WEEKEND }), expenses });
  const amounts = (d: AppData, today: string) =>
    amountsByWeekday(computeBudget(d, today), today);

  it("gives each day its share", () => {
    expect(active(week(), "2026-01-05")).toMatchObject({
      dailyLimit: 11666,
      average: 10000,
      uneven: true,
    });
    expect(amounts(week(), "2026-01-05")).toEqual([
      5833, 11666, 11666, 5833, 11666, 17500, 5833,
    ]);
  });
  it("has no amount for a weekday after the last day", () =>
    expect(amounts(week("2026-01-07"), "2026-01-05")).toEqual([
      null,
      28000,
      28000,
      14000,
      null,
      null,
      null,
    ]));
  it.each(DAY_KINDS)("is the even split when every day is %s", (kind) =>
    expect(
      active(data({ plan: plan({ days: Array(7).fill(kind) }) }), "2026-01-05"),
    ).toMatchObject({ dailyLimit: 10000, average: 10000, uneven: false }),
  );
  it("spreads leftovers and overspending by share", () => {
    expect(active(weekend(), "2026-01-05").dailyLimit).toBe(11111);
    // Nothing spent on Monday.
    expect(active(weekend(), "2026-01-06").dailyLimit).toBe(12500);
    expect(
      active(weekend(spend("2026-01-05", 20000)), "2026-01-06").dailyLimit,
    ).toBe(10000);
  });
  it("gives the last day everything, whatever its kind", () =>
    expect(active(week("2026-01-10"), "2026-01-10")).toMatchObject({
      dailyLimit: 70000,
      uneven: false,
    }));
  it("never hands out more than there is", () => {
    const expenses: Expense[] = [];
    for (let day = 5; day <= 11; day++) {
      const date = `2026-01-${String(day).padStart(2, "0")}`;
      const { dailyLimit } = active(
        week(undefined, { expenses: [...expenses] }),
        date,
      );
      expenses.push(spend(date, dailyLimit));
    }
    // The last day takes what rounding left.
    expect(expenses.reduce((t, e) => t + e.amount, 0)).toBe(70000);
  });
  it("puts today over its limit when it is marked Less after spending", () => {
    const days: DayKind[] = ["normal", "less", ...Array(5).fill("normal")];
    const budget = active(
      data({ plan: plan({ days }), expenses: [spend("2026-01-05", 9000)] }),
      "2026-01-05",
    );
    expect(budget.dailyLimit).toBe(5555); // Jan 5 and 12 are Less: 18 shares
    expect(overspend(budget)).toEqual({ kind: "today", amount: 3445 });
  });
  it("has no amounts when nothing is left, or nothing to go by", () => {
    const none = Array(7).fill(null);
    expect(amounts(weekend(spend("2026-01-05", 120000)), "2026-01-06")).toEqual(
      none,
    );
    expect(amounts(data({ incomes: [] }), "2026-01-06")).toEqual(none);
    expect(
      amounts(data({ plan: plan({ until: null }) }), "2026-01-06"),
    ).toEqual(none);
  });
});
