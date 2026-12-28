import { addDays } from "./dates";
import type { Expense } from "./types";

/** What Today last showed as safe to spend on a day. */
export interface DayNote {
  day: string;
  left: number;
}

/** What was left of yesterday, for the cat to be proud of. Null when nothing was logged, because then nobody knows. */
export function leftoverSlice(
  note: DayNote | null,
  expenses: readonly Expense[],
  today: string,
): number | null {
  if (!note || note.left <= 0 || note.day !== addDays(today, -1)) return null;
  return expenses.some((e) => e.date === note.day) ? note.left : null;
}
