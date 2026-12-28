import { fromDaily, savingsNames } from "./accounts";
import { addDays, daysBetween, weekday } from "./dates";
import { daysDiffer, SAME_DAYS, sharesBetween, sharesOn } from "./days";
import { EMPTY_PLAN, type AppData, type DayKind, type Plan } from "./types";
import { heldForUtang, utangMoves } from "./utang";
import { walletBalances } from "./wallets";

interface Totals {
  /** Money that has arrived, up to today. Utang adds what came in and takes off what went out. */
  received: number;
  /** Everything spent since the first money arrived, later days included. */
  spent: number;
  /** Bills set aside, savings, goals, and what is held to pay back utang. */
  held: number;
  /** The part of what is held that is savings: what savings accounts hold, or savings and goals when those come to more. */
  saved: number;
  /** What savings accounts hold beyond savings and goals. A goal can take it without changing what is left. */
  unassigned: number;
  /** Expected money that has not arrived. Shown, never counted. */
  waiting: number;
  moneyLeft: number;
}

export type Budget =
  | { status: "no-money" }
  | (Totals & { status: "no-date" })
  | (Totals & {
      status: "active";
      until: string;
      daysLeft: number;
      spentToday: number;
      dailyLimit: number;
      safeToday: number;
      /** What each day would get if all were alike. */
      average: number;
      /** The days from today to the last day are not all alike, so the daily limit changes along the way. */
      uneven: boolean;
      /** How much each weekday needs, Sunday first. */
      days: readonly DayKind[];
    });
export type ActiveBudget = Extract<Budget, { status: "active" }>;

export const sum = (items: readonly { amount: number }[]): number =>
  items.reduce((t, i) => t + i.amount, 0);

/** General savings plus what is in every goal. */
export const totalSaved = ({ savings, goals = [] }: Plan): number =>
  goals.reduce((t, g) => t + g.saved, savings);

/** What savings accounts hold. Like `spent`, it counts expenses dated later. */
function inSavings(data: AppData, today: string, first: string): number {
  const savings = savingsNames(data);
  if (savings.size === 0) return 0;
  const balances = walletBalances(data, today, first);
  const later = data.expenses.filter(
    (e) => e.date > today && savings.has(e.wallet),
  );
  return [...savings].reduce(
    (t, name) => t + (balances[name] ?? 0),
    -sum(later),
  );
}

type Money = Pick<AppData, "incomes" | "plan">;

/** The first day money came in, whether received, borrowed or paid back. */
export const firstDay = ({ incomes, plan }: Money): string | null =>
  [...incomes, ...utangMoves(plan)].reduce<string | null>(
    (first, { date }) => (first === null || date < first ? date : first),
    null,
  );

/** Expenses from before the first money are kept but not counted. */
export function isCounted(date: string, data: Money): boolean {
  const first = firstDay(data);
  return first !== null && date >= first;
}

/** A day's part of the money for the days from today to the last. */
const partOf = (
  money: number,
  days: readonly DayKind[],
  day: string,
  today: string,
  until: string,
): number =>
  Math.floor((money * sharesOn(days, day)) / sharesBetween(days, today, until));

export function computeBudget(data: AppData, today: string): Budget {
  const { plan, expenses } = data;
  const arrived = data.incomes.filter((i) => i.date <= today);
  const first = firstDay({ incomes: arrived, plan });
  if (first === null || first > today) return { status: "no-money" };

  const { until, setAside, waiting, days = SAME_DAYS } = plan ?? EMPTY_PLAN;
  const received = sum(arrived) + sum(utangMoves(plan, first, today));
  // The money for goals is taken to be in the savings accounts first, so it is never held twice.
  const planned = totalSaved(plan ?? EMPTY_PLAN);
  const banked = inSavings(data, today, first);
  const saved = Math.max(planned, banked);
  const held =
    sum(setAside) +
    saved +
    [...heldForUtang(data, today).values()].reduce((t, h) => t + h, 0);
  const counted = expenses.filter((e) => e.date >= first);
  const spent = sum(counted);
  const totals: Totals = {
    received,
    spent,
    held,
    saved,
    unassigned: saved - planned,
    waiting: sum(waiting),
    moneyLeft: received - held - spent,
  };
  if (until === null || until < today) return { status: "no-date", ...totals };

  const spentToday = sum(
    fromDaily(counted, data).filter((e) => e.date === today),
  );
  const daysLeft = daysBetween(today, until) + 1;
  const toSplit = totals.moneyLeft + spentToday;
  const dailyLimit = partOf(toSplit, days, today, today, until);
  return {
    status: "active",
    ...totals,
    until,
    daysLeft,
    spentToday,
    dailyLimit,
    safeToday: dailyLimit - spentToday,
    average: Math.floor(toSplit / daysLeft),
    uneven: daysDiffer(days, today, until),
    days,
  };
}

/** How much more, or less when negative, there is to spend once the data is `after`. Savings and goals can make this differ from
 *  the amount that moved. */
export function budgetChange(
  before: AppData,
  after: AppData,
  today: string,
): number {
  const left = (data: AppData) => {
    const budget = computeBudget(data, today);
    return budget.status === "no-money" ? 0 : budget.moneyLeft;
  };
  return left(after) - left(before);
}

/** What each weekday gets as things stand, Sunday first. Null for one that does not come by the last day, and for all of them when there
 *  is nothing to split. */
export function amountsByWeekday(
  budget: Budget,
  today: string,
): (number | null)[] {
  const amounts: (number | null)[] = Array(7).fill(null);
  if (budget.status !== "active") return amounts;
  const { moneyLeft, spentToday, daysLeft, days, until } = budget;
  const toSplit = moneyLeft + spentToday;
  if (toSplit <= 0) return amounts;
  for (let i = 0; i < Math.min(7, daysLeft); i++) {
    const day = addDays(today, i);
    amounts[weekday(day)] = partOf(toSplit, days, day, today, until);
  }
  return amounts;
}

export interface Overspend {
  kind: "money" | "held" | "today";
  amount: number;
}

/** The most serious overspending problem, or null when on track. */
export function overspend(budget: Budget): Overspend | null {
  if (budget.status === "no-money") return null;
  const cash = budget.received - budget.spent;
  if (cash < 0) return { kind: "money", amount: -cash };
  if (budget.moneyLeft < 0) return { kind: "held", amount: -budget.moneyLeft };
  if (budget.status === "active" && budget.safeToday < 0)
    return { kind: "today", amount: -budget.safeToday };
  return null;
}
