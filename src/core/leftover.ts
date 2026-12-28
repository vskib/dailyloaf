import { sum } from "./budget";
import { addDays } from "./dates";
import type { Expense } from "./types";

/** What Today last showed as safe to spend on a day. */
export interface DayNote {
  day: string;
  left: number;
  /** What was logged for that day by then. */
  spent: number;
}

/** What was left of yesterday, for the cat to be proud of. Null when nothing was logged, because then nobody knows. */
export function leftoverSlice(
  note: DayNote | null,
  expenses: readonly Expense[],
  today: string,
): number | null {
  if (!note || note.left <= 0 || note.day !== addDays(today, -1)) return null;
  const thatDay = expenses.filter((e) => e.date === note.day);
  // Something can still be logged for yesterday, or changed.
  const left = note.left + note.spent - sum(thatDay);
  return thatDay.length > 0 && left > 0 ? left : null;
}
