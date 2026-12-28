import { expect, it } from "vitest";
import { computeBudget } from "./budget";
import { dayFor } from "./today";
import type { AppData, Utang } from "./types";

const income = (date: string) => ({
  id: date,
  date,
  amount: 70000,
  note: "",
  wallet: "Cash",
  createdAt: 1,
});
const data = (over: Partial<AppData> = {}): AppData => ({
  plan: { until: "2026-01-13", setAside: [], savings: 0, waiting: [] },
  incomes: [income("2026-01-07")],
  expenses: [],
  transfers: [],
  ...over,
});
const utang: Utang = {
  id: "u",
  kind: "borrowed",
  name: "Ana",
  amount: 100,
  date: "2026-01-02",
  wallet: "Cash",
  createdAt: 1,
  payments: [],
};

it("is the phone's day, from the last money on", () => {
  expect(dayFor(data(), "2026-01-07")).toBe("2026-01-07");
  expect(dayFor(data(), "2026-01-09")).toBe("2026-01-09");
  expect(dayFor(data({ incomes: [] }), "2026-01-07")).toBe("2026-01-07");
});

it("keeps money that was added before flying to an earlier time zone", () => {
  const today = dayFor(data(), "2026-01-06");
  expect(today).toBe("2026-01-07");
  expect(computeBudget(data(), today)).toMatchObject({
    status: "active",
    moneyLeft: 70000,
  });
});

it("looks at moves, utang and payments too, which are never for a later day", () => {
  const none = { incomes: [] };
  const move = { ...income("2026-01-07"), from: "Cash", to: "Maya" };
  expect(dayFor(data({ ...none, transfers: [move] }), "2026-01-06")).toBe(
    "2026-01-07",
  );
  const plan = data().plan!;
  for (const u of [
    { ...utang, date: "2026-01-07" },
    { ...utang, payments: [income("2026-01-07")] },
  ])
    expect(
      dayFor(data({ ...none, plan: { ...plan, utang: [u] } }), "2026-01-06"),
    ).toBe("2026-01-07");
});

it("is not moved by an expense planned for tomorrow, nor by a clock that was far off", () => {
  const later = { ...income("2026-01-07"), category: "Food" };
  expect(dayFor(data({ incomes: [], expenses: [later] }), "2026-01-06")).toBe(
    "2026-01-06",
  );
  expect(dayFor(data({ incomes: [income("2030-01-01")] }), "2026-01-06")).toBe(
    "2026-01-06",
  );
});
