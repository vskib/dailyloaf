import type { ActiveBudget } from "./budget";
import { weekday } from "./dates";

const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MOST = 7;

/** The money as a loaf of bread: a slice for each day it has to last. */
export interface Slices {
  /** The name of each one that is drawn, today first. */
  days: string[];
  /** Days after those. */
  more: number;
  /** How much of today's slice is not eaten yet, from 0 to 1. */
  left: number;
  /** More was spent than today's slice. */
  over: boolean;
  /** No money is left for the days ahead. */
  empty: boolean;
}

export function slicesOf(
  { daysLeft, dailyLimit, safeToday, moneyLeft }: ActiveBudget,
  today: string,
): Slices {
  const drawn = Math.min(MOST, daysLeft);
  const empty = moneyLeft <= 0;
  return {
    days: Array.from({ length: drawn }, (_, i) =>
      i === 0 ? "Today" : WEEK[(weekday(today) + i) % 7]!,
    ),
    more: daysLeft - drawn,
    left:
      empty || dailyLimit <= 0
        ? 0
        : Math.min(1, Math.max(0, safeToday / dailyLimit)),
    over: safeToday < 0,
    empty,
  };
}

/** How many slices are left, and what the money left is for. Once today's is eaten, only the days after it count. */
export function breadLeft(
  budget: ActiveBudget,
  today: string,
): [slices: string, days: string] {
  const { daysLeft } = budget;
  const { left, empty } = slicesOf(budget, today);
  const eaten = left === 0 && !empty;
  const ahead = daysLeft - 1;
  if (daysLeft === 1)
    return [
      empty ? "No bread left" : "The last slice",
      "Left for today, the last day",
    ];
  if (eaten)
    return [
      `${ahead} slice${ahead === 1 ? "" : "s"} left after today`,
      `Left for ${ahead} more day${ahead === 1 ? "" : "s"}`,
    ];
  return [
    empty ? "No bread left" : `${daysLeft} slices left`,
    `Left for ${daysLeft} days`,
  ];
}
