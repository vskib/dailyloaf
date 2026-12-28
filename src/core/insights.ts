import { sum, type Budget } from "./budget";
import { addDays, daysBetween, weekday } from "./dates";
import { sharesBetween, sharesOn } from "./days";
import type { Category, Expense } from "./types";

export interface SpendingReport {
  total: number;
  /** Per day, from the first day anything was logged. */
  average: number;
  /** How many days that average is taken over. */
  trackedDays: number;
  days: { date: string; amount: number }[];
  categories: { category: Category; amount: number; percent: number }[];
  previousTotal: number;
  /** False when the earlier stretch was not fully tracked, so comparing would mislead. */
  hasPrevious: boolean;
}

function totalsBy<K>(
  expenses: readonly Expense[],
  key: (e: Expense) => K,
): Map<K, number> {
  const totals = new Map<K, number>();
  for (const e of expenses)
    totals.set(key(e), (totals.get(key(e)) ?? 0) + e.amount);
  return totals;
}

/** The first day anything was logged, or today. */
export const firstLogged = (
  expenses: readonly Expense[],
  today: string,
): string =>
  expenses.reduce((first, e) => (e.date < first ? e.date : first), today);

/** Spending over the last `length` days, today included. */
export function spendingReport(
  expenses: readonly Expense[],
  today: string,
  length: number,
): SpendingReport {
  const start = addDays(today, 1 - length);
  const previousStart = addDays(start, -length);
  const inside = expenses.filter((e) => e.date >= start && e.date <= today);
  const byDay = totalsBy(inside, (e) => e.date);
  const total = sum(inside);
  const firstEver = firstLogged(expenses, today);
  const trackedDays =
    daysBetween(firstEver > start ? firstEver : start, today) + 1;
  return {
    total,
    average: Math.round(total / trackedDays),
    trackedDays,
    days: Array.from({ length }, (_, i) => {
      const date = addDays(start, i);
      return { date, amount: byDay.get(date) ?? 0 };
    }),
    categories: [...totalsBy(inside, (e) => e.category)]
      .map(([category, amount]) => ({
        category,
        amount,
        percent: Math.round((amount * 100) / total),
      }))
      .sort((a, b) => b.amount - a.amount),
    previousTotal: sum(
      expenses.filter((e) => e.date >= previousStart && e.date < start),
    ),
    hasPrevious: firstEver <= previousStart,
  };
}

/** One or two days say little about the ones ahead. */
const ENOUGH_DAYS = 3;

/** What a pace of spending is, and how much there is to go by. */
export type Pace = Pick<SpendingReport, "average" | "trackedDays">;

/** How many days too early the money runs out at this daily average, 0 when it lasts. Null when there is nothing to tell, or too little to go by.
 *  The average is taken as that of a whole week, so a day that needs less also costs less. */
export function daysShort(
  budget: Budget,
  { average, trackedDays }: Pace,
): number | null {
  if (budget.status !== "active" || budget.moneyLeft <= 0 || average <= 0)
    return null;
  if (trackedDays < ENOUGH_DAYS) return null;
  const { moneyLeft, days, until } = budget;
  // Money left already excludes today's spending, so this counts the days after today.
  const today = addDays(until, 1 - budget.daysLeft);
  const week = sharesBetween(days, today, addDays(today, 6));
  let short = budget.daysLeft - 1;
  let shares = 0;
  for (let i = 1; short > 0; i++) {
    shares += sharesOn(days, addDays(today, i));
    // What the days so far cost, without dividing: average * 7 * shares / week.
    if (average * 7 * shares > moneyLeft * week) break;
    short--;
  }
  return short;
}

export interface WeeklyRecap {
  total: number;
  top: { category: Category; amount: number };
  /** Against the week before: negative is less. Null when that week was not fully tracked. */
  change: number | null;
}

/** Monday to Sunday, summed up on the Sunday. Null on other days and after a week without spending. */
export function weeklyRecap(
  expenses: readonly Expense[],
  today: string,
): WeeklyRecap | null {
  if (weekday(today) !== 0) return null;
  const {
    total,
    categories: [top],
    previousTotal,
    hasPrevious,
  } = spendingReport(expenses, today, 7);
  if (!top) return null;
  return {
    total,
    top: { category: top.category, amount: top.amount },
    change: hasPrevious ? total - previousTotal : null,
  };
}

/** Days in a row with something logged. Today can still be empty without breaking it. */
export function streak(expenses: readonly Expense[], today: string): number {
  const logged = new Set(expenses.map((e) => e.date));
  let day = logged.has(today) ? today : addDays(today, -1);
  let count = 0;
  for (; logged.has(day); day = addDays(day, -1)) count++;
  return count;
}

export type QuickPick = Pick<
  Expense,
  "amount" | "category" | "note" | "wallet"
>;

/** Expenses logged at least twice in the last 45 days, for adding again in one tap. */
export function quickPicks(
  expenses: readonly Expense[],
  today: string,
  /** Categories that are no longer offered. */
  removed: ReadonlySet<string> = new Set(),
  limit = 4,
  /** Bank accounts that are no longer offered. */
  closed: ReadonlySet<string> = new Set(),
): QuickPick[] {
  const since = addDays(today, -45);
  const groups = new Map<string, { count: number; latest: Expense }>();
  for (const e of expenses) {
    if (e.date < since || e.date > today) continue;
    if (removed.has(e.category) || closed.has(e.wallet)) continue;
    const key = `${e.category}|${e.amount}|${e.note.trim().toLowerCase()}`;
    const group = groups.get(key);
    if (!group) groups.set(key, { count: 1, latest: e });
    else {
      group.count++;
      if (e.createdAt > group.latest.createdAt) group.latest = e;
    }
  }
  return [...groups.values()]
    .filter((g) => g.count >= 2)
    .sort(
      (a, b) => b.count - a.count || b.latest.createdAt - a.latest.createdAt,
    )
    .slice(0, limit)
    .map(({ latest: { amount, category, note, wallet } }) => ({
      amount,
      category,
      note,
      wallet,
    }));
}
