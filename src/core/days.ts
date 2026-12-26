import { addDays, weekday } from "./dates";
import { DAY_KINDS, type DayKind } from "./types";

/** Less is half of a normal day, and More is one and a half times. */
const SHARES: Record<DayKind, number> = { less: 1, normal: 2, more: 3 };

/** What a plan without its own days uses: the even split. */
export const SAME_DAYS: readonly DayKind[] = Array(7).fill("normal");

/** From Monday, as the week is shown. The numbers are the places in the list, which starts on Sunday. */
export const WEEK = [
  { day: 1, short: "Mon", name: "Monday" },
  { day: 2, short: "Tue", name: "Tuesday" },
  { day: 3, short: "Wed", name: "Wednesday" },
  { day: 4, short: "Thu", name: "Thursday" },
  { day: 5, short: "Fri", name: "Friday" },
  { day: 6, short: "Sat", name: "Saturday" },
  { day: 0, short: "Sun", name: "Sunday" },
] as const;

export const KIND_NAMES: Record<DayKind, string> = {
  less: "Less",
  normal: "Normal",
  more: "More",
};

const kindOn = (days: readonly DayKind[], date: string): DayKind =>
  days[weekday(date)]!;

export const sharesOn = (days: readonly DayKind[], date: string): number =>
  SHARES[kindOn(days, date)];

/** Both ends included. 0 when `to` is before `from`. */
export function sharesBetween(
  days: readonly DayKind[],
  from: string,
  to: string,
): number {
  let shares = 0;
  for (let date = from; date <= to; date = addDays(date, 1))
    shares += sharesOn(days, date);
  return shares;
}

/** Whether the days from one to the other, both included, are not all alike. */
export function daysDiffer(
  days: readonly DayKind[],
  from: string,
  to: string,
): boolean {
  for (let date = from; date <= to; date = addDays(date, 1))
    if (kindOn(days, date) !== kindOn(days, from)) return true;
  return false;
}

/** How the week stands, like "Less: Wed, Sat, Sun. More: Fri." */
export function daysSay(days: readonly DayKind[]): string {
  if (days.every((kind) => kind === days[0])) return "All days the same";
  return DAY_KINDS.filter((kind) => kind !== "normal" && days.includes(kind))
    .map((kind) => {
      const names = WEEK.filter(({ day }) => days[day] === kind);
      return `${KIND_NAMES[kind]}: ${names.map((d) => d.short).join(", ")}.`;
    })
    .join(" ");
}
