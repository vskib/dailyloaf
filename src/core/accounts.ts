import { isVisible, tidy, type Result } from "./forms";
import {
  WALLETS,
  type Account,
  type AppData,
  type Expense,
  type Wallet,
} from "./types";

export const MAX_ACCOUNT = 16;
/** At a time. */
export const MAX_ACCOUNTS = 12;
/** Together with the removed ones that old records still use. */
export const MAX_KEPT_ACCOUNTS = 200;

/** The banks whose logo the app has, and how people write them. */
export const BANKS = [
  { name: "BDO", said: "bdo|banco de oro" },
  { name: "BPI", said: "bpi" },
  { name: "Metrobank", said: "metro ?bank" },
  { name: "Landbank", said: "land ?bank" },
  { name: "UnionBank", said: "union ?bank" },
  { name: "Security Bank", said: "security ?bank" },
  { name: "RCBC", said: "rcbc" },
  { name: "PNB", said: "pnb" },
  { name: "China Bank", said: "china ?bank" },
  { name: "EastWest", said: "east ?west(?: bank)?" },
  { name: "GoTyme", said: "gotyme(?: bank)?" },
  { name: "MariBank", said: "mari ?bank" },
] as const;

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** The bank that this is a way to write, if the app knows it. */
export const bankNamed = (text: string): string | undefined =>
  BANKS.find(({ said }) => new RegExp(`^(?:${said})$`, "i").test(text))?.name;

type Kept = Pick<AppData, "accounts">;

/** Every account: the ones in the list, and any other that records use. GoTyme and MariBank were wallets before there was a list. */
export function accountsOf(data: AppData): Account[] {
  const accounts = [...(data.accounts ?? [])];
  const known = new Set<Wallet>([...WALLETS, ...accounts.map((a) => a.name)]);
  const used = (wallet: Wallet | null) => {
    if (wallet === null || known.has(wallet)) return;
    known.add(wallet);
    accounts.push({ name: wallet, kind: "spend" });
  };
  for (const i of data.incomes) used(i.wallet);
  for (const e of data.expenses) used(e.wallet);
  for (const t of data.transfers) {
    used(t.from);
    used(t.to);
  }
  for (const u of data.plan?.utang ?? []) {
    used(u.wallet);
    for (const p of u.payments) used(p.wallet);
  }
  return accounts;
}

export const activeAccounts = (accounts: readonly Account[] = []): Account[] =>
  accounts.filter((a) => !a.removed);

/** The ones to show. A removed one comes back while it holds anything, or its money would be counted and not seen. */
export const shownAccounts = (
  accounts: readonly Account[],
  balances: Readonly<Record<Wallet, number>>,
): Account[] => accounts.filter((a) => !a.removed || balances[a.name]);

/** Accounts that only records name are never savings, so the list is enough. */
export const savingsNames = ({ accounts = [] }: Kept): Set<Wallet> =>
  new Set(accounts.filter((a) => a.kind === "savings").map((a) => a.name));

export const removedAccounts = ({ accounts = [] }: Kept): Set<Wallet> =>
  new Set(accounts.filter((a) => a.removed).map((a) => a.name));

/** Not to be picked for the user: savings, and accounts that were removed. */
export const notForSpending = ({ accounts = [] }: Kept): Set<Wallet> =>
  new Set(
    accounts
      .filter((a) => a.kind === "savings" || a.removed)
      .map((a) => a.name),
  );

/** Without what was paid from savings, which the daily amount never counted. */
export function fromDaily(
  expenses: readonly Expense[],
  data: Kept,
): readonly Expense[] {
  const savings = savingsNames(data);
  return savings.size === 0
    ? expenses
    : expenses.filter((e) => !savings.has(e.wallet));
}

/** Checks the name of a new account. The name of a removed one brings that one back. */
export function validateAccount(
  text: string,
  accounts: readonly Account[] = [],
): Result<string> {
  const fail = (name: string): Result<string> => ({
    ok: false,
    errors: { name },
  });
  const typed = tidy(text);
  if (!isVisible(typed)) return fail("Enter a name.");
  if ([...typed].length > MAX_ACCOUNT)
    return fail(`Keep it to ${MAX_ACCOUNT} characters or fewer.`);
  const before = accounts.find((a) => same(a.name, typed));
  const name = before?.name ?? bankNamed(typed) ?? typed;
  if (
    WALLETS.some((w) => same(w, name)) ||
    accounts.some((a) => !a.removed && same(a.name, name))
  )
    return fail("You already have that one.");
  if (activeAccounts(accounts).length >= MAX_ACCOUNTS)
    return fail(`You can have ${MAX_ACCOUNTS} accounts. Remove one first.`);
  if (
    accounts.length >= MAX_KEPT_ACCOUNTS &&
    !accounts.some((a) => same(a.name, name))
  )
    return fail("You have made too many to add another.");
  return { ok: true, value: name };
}
