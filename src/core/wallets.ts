import { accountsOf } from "./accounts";
import { firstDay } from "./budget";
import { parseMoney } from "./money";
import {
  FIRST_WALLETS,
  WALLETS,
  isWallet,
  type AppData,
  type Expense,
  type Transfer,
  type Wallet,
} from "./types";
import { utangMoves } from "./utang";
import type { Errors, Result } from "./forms";

export type Balances = Record<Wallet, number>;

/** Every place money can be: the wallets, then the bank accounts, removed ones too. */
export const walletNames = (data: AppData): Wallet[] => [
  ...WALLETS,
  ...accountsOf(data).map((a) => a.name),
];

/** What each wallet and bank account holds today. Counts the same money and spending as the budget does. */
export function walletBalances(
  data: AppData,
  today: string,
  first = firstDay(data),
): Balances {
  const balances = Object.fromEntries(
    [...FIRST_WALLETS, ...walletNames(data)].map((w) => [w, 0]),
  );
  const add = (wallet: Wallet, amount: number) => {
    balances[wallet] = (balances[wallet] ?? 0) + amount;
  };
  for (const i of data.incomes) if (i.date <= today) add(i.wallet, i.amount);
  for (const e of data.expenses)
    if (first !== null && e.date >= first && e.date <= today)
      add(e.wallet, -e.amount);
  for (const t of data.transfers) {
    if (t.date > today) continue;
    add(t.from, -t.amount);
    add(t.to, t.amount);
  }
  for (const m of utangMoves(data.plan, first, today)) add(m.wallet, m.amount);
  return balances;
}

/** Names the wallets that hold less than nothing, or null when none does. */
export function belowZero(
  balances: Balances,
  names: readonly Wallet[] = Object.keys(balances),
): string | null {
  const below = names.filter((w) => (balances[w] ?? 0) < 0);
  const last = below.pop();
  if (!last) return null;
  return below.length > 0
    ? `${below.join(", ")} and ${last} are below zero`
    : `${last} is below zero`;
}

/** How much to record so the wallet holds `actual`: positive is money, negative is spending. */
export function walletCorrection(
  data: AppData,
  wallet: Wallet,
  actual: number,
  today: string,
): number {
  // Recording the very first money today also makes today's spending count.
  const first = firstDay(data) ?? today;
  const balances = walletBalances(data, today, first < today ? first : today);
  return actual - (balances[wallet] ?? 0);
}

/** The wallet used most recently, to preselect it. `skip` has those that are only used when chosen, like savings. */
export const lastWallet = (
  expenses: readonly Expense[],
  skip: ReadonlySet<Wallet> = new Set(),
): Wallet =>
  expenses.reduce<Expense | null>(
    (last, e) =>
      !skip.has(e.wallet) && (!last || e.createdAt > last.createdAt) ? e : last,
    null,
  )?.wallet ?? "Cash";

export function validateTransfer(
  draft: { amount: string; from: string; to: string; fee?: string },
  balances: Balances,
): Result<Pick<Transfer, "amount" | "from" | "to"> & { fee?: number }> {
  const errors: Errors = {};
  const { from, to } = draft;
  const known = Object.keys(balances);
  const amount = parseMoney(draft.amount);
  if (!amount.ok) errors.amount = amount.error;
  else if (amount.value === 0) errors.amount = "Enter an amount above zero.";
  const typedFee = draft.fee?.trim()
    ? parseMoney(draft.fee)
    : ({ ok: true, value: 0 } as const);
  const fee = typedFee.ok ? typedFee.value : 0;
  if (!typedFee.ok) errors.fee = typedFee.error;
  if (!isWallet(from, known) || !isWallet(to, known))
    return { ok: false, errors: { ...errors, wallet: "Choose both." } };
  if (from === to) errors.wallet = "Choose two different ones.";
  if (amount.ok && !errors.amount && amount.value + fee > (balances[from] ?? 0))
    errors.amount = `${from} doesn't have that much${fee ? " with the fee" : ""}. Update its balance first.`;
  return amount.ok && Object.keys(errors).length === 0
    ? {
        ok: true,
        value: { amount: amount.value, from, to, ...(fee > 0 && { fee }) },
      }
    : { ok: false, errors };
}
