import type { ActiveBudget } from "./budget";

export type Verdict =
  | { kind: "yes"; leftToday: number }
  /** Over today's limit but still within the money left. */
  | {
      kind: "stretch";
      /** What a day gets after buying it, for the days after today. An average when the days are uneven. */
      perDay: number;
      /** Without buying it: today's limit, or the average of the days after today when the days are uneven. */
      before: number;
      days: number;
      uneven: boolean;
    }
  | { kind: "no"; short: number };

/** What buying something today would do to the budget. */
export function canAfford(budget: ActiveBudget, price: number): Verdict {
  const { moneyLeft, safeToday, dailyLimit, daysLeft, uneven } = budget;
  if (price > moneyLeft)
    return { kind: "no", short: price - Math.max(0, moneyLeft) };
  if (price <= safeToday) return { kind: "yes", leftToday: safeToday - price };
  const days = Math.max(1, daysLeft - 1);
  return {
    kind: "stretch",
    perDay: Math.floor((moneyLeft - price) / days),
    // What is already overspent today is gone, so it is not added back.
    before: uneven
      ? Math.floor((moneyLeft - Math.max(0, safeToday)) / days)
      : dailyLimit,
    days,
    uneven,
  };
}
