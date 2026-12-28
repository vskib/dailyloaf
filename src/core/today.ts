import { addDays } from "./dates";
import type { AppData } from "./types";

/** The day it is in the app: the one the phone shows, or the next one when money already moved on it. Money is never written down for a
 *  later day, so then the phone went to an earlier time zone, and the day it left has to go on or that money would be missing. */
export function dayFor(
  { incomes, transfers, plan }: AppData,
  phone: string,
): string {
  const next = addDays(phone, 1);
  const isNext = ({ date }: { date: string }) => date === next;
  const utang = plan?.utang ?? [];
  return incomes.some(isNext) ||
    transfers.some(isNext) ||
    utang.some((u) => isNext(u) || u.payments.some(isNext))
    ? next
    : phone;
}
