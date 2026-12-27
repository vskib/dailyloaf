import type { AppData, Expense } from "./types";

/** The records in the chat's design (docs/superpowers/specs/2026-12-27-smarter-chat-design.md). Only for tests. */

/** A Sunday. */
export const today = "2026-12-27";

const spent = (
  id: string,
  date: string,
  amount: number,
  category: string,
  note: string,
  createdAt: number,
): Expense => ({
  id,
  date,
  amount,
  category,
  note,
  wallet: "Cash",
  createdAt,
});

export const sample: AppData = {
  plan: {
    until: "2027-01-10",
    setAside: [
      { id: "b", name: "Boarding", amount: 150000, due: "2027-01-03" },
    ],
    savings: 0,
    waiting: [],
    goals: [{ id: "g", name: "Shoes", target: 200000, saved: 50000 }],
  },
  incomes: [
    {
      id: "i",
      date: "2026-12-01",
      amount: 1000000,
      note: "",
      wallet: "Cash",
      createdAt: 1,
    },
  ],
  expenses: [
    spent("lunch", today, 6500, "Food", "Lunch", 4),
    spent("jollibee", "2026-12-26", 12000, "Food", "Jollibee", 3),
    spent("jeep", "2026-12-20", 2600, "Transport", "Jeep", 2),
    spent("lunch10", "2026-12-10", 6500, "Food", "Lunch", 1),
  ],
  transfers: [],
};
