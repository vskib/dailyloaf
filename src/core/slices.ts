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
    empty,
  };
}
