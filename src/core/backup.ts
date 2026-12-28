import {
  accountsOf,
  bankNamed,
  MAX_ACCOUNT,
  MAX_KEPT_ACCOUNTS,
} from "./accounts";
import {
  activeCategories,
  MAX_KEPT,
  MAX_OWN,
  validateCategory,
} from "./categories";
import { isValidDate } from "./dates";
import {
  MAX_GOALS,
  MAX_NAME,
  MAX_NOTE,
  MAX_RESERVES,
  isVisible,
  tidy,
  validateNickname,
} from "./forms";
import { isKept, isMoney } from "./money";
import { isPhoto } from "./photo";
import {
  FIRST_WALLETS,
  isAccountColor,
  isBuiltIn,
  isCategoryIcon,
  isDayKind,
  isWallet,
  WALLETS,
  type Account,
  type AppData,
  type CustomCategory,
  type DayKind,
  type Expense,
  type Goal,
  type Income,
  type Plan,
  type Reserve,
  type Transfer,
  type Utang,
  type UtangPayment,
} from "./types";
import { MAX_PAYMENTS, MAX_UTANG, owedOn } from "./utang";

const APP = "self-daily-budget-planner";
const VERSION = 4;
/** Far more than the app writes in many years, because a backup that it made must never be too large for it. */
export const MAX_BACKUP_BYTES = 60 * 1024 * 1024;
const MAX_RECORDS = 200_000;

export type BackupResult =
  { ok: true; data: AppData } | { ok: false; errors: string[] };

/** Any that records use must be in the file, except the first wallets, which every version knows. */
function accountsToKeep(data: AppData): Account[] | undefined {
  const listed = new Set(data.accounts);
  const accounts = accountsOf(data).filter(
    (a) => listed.has(a) || !isWallet(a.name),
  );
  return accounts.length > 0 ? accounts : undefined;
}

export const createBackup = (data: AppData, now: Date): string =>
  JSON.stringify(
    {
      app: APP,
      version: VERSION,
      exportedAt: now.toISOString(),
      nickname: data.nickname,
      photo: data.photo,
      categories: data.categories,
      accounts: accountsToKeep(data),
      plan: data.plan,
      incomes: data.incomes,
      expenses: data.expenses,
      transfers: data.transfers,
    },
    null,
    2,
  );

type Raw = Record<string, unknown>;
const isObject = (v: unknown): v is Raw =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0 && v.length <= 100;

/** The names that records in this file can use. */
type Wallets = readonly string[];
type Entry = Pick<Income, "id" | "date" | "amount" | "createdAt">;

function readEntry(raw: unknown): Entry | string {
  if (!isObject(raw)) return "is not a record";
  const { id, date, amount, createdAt } = raw;
  if (!isId(id)) return "has no valid id";
  if (!isValidDate(date)) return "has an invalid date";
  if (!isKept(amount, 1)) return "has an invalid amount";
  if (
    typeof createdAt !== "number" ||
    !Number.isSafeInteger(createdAt) ||
    createdAt < 0
  )
    return "has an invalid creation time";
  return { id, date, amount, createdAt };
}

function readIncome(raw: unknown, wallets: Wallets): Income | string {
  const entry = readEntry(raw);
  if (typeof entry === "string") return entry;
  const { note, wallet } = raw as Raw;
  if (typeof note !== "string" || note.length > MAX_NOTE)
    return "has an invalid note";
  if (!isWallet(wallet, wallets)) return "has an unknown wallet";
  return { ...entry, note, wallet };
}

function readTransfer(raw: unknown, wallets: Wallets): Transfer | string {
  const entry = readEntry(raw);
  if (typeof entry === "string") return entry;
  const { from, to, feeId } = raw as Raw;
  if (!isWallet(from, wallets) || !isWallet(to, wallets) || from === to)
    return "has invalid wallets";
  if (feeId !== undefined && !isId(feeId)) return "has an invalid fee";
  return { ...entry, from, to, ...(feeId !== undefined && { feeId }) };
}

function readExpense(
  raw: unknown,
  own: readonly CustomCategory[],
  wallets: Wallets,
): Expense | string {
  const entry = readIncome(raw, wallets);
  if (typeof entry === "string") return entry;
  const { category } = raw as Raw;
  return isBuiltIn(category) || own.some((c) => c.name === category)
    ? { ...entry, category: category as string }
    : "has an unknown category";
}

function readCategories(raw: unknown): CustomCategory[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_KEPT) return null;
  const own: CustomCategory[] = [];
  for (const item of raw) {
    if (!isObject(item)) return null;
    const { id, name, icon, removed } = item;
    if (
      !isId(id) ||
      own.some((c) => c.id === id) ||
      typeof name !== "string" ||
      !isCategoryIcon(icon) ||
      (removed !== undefined && removed !== true)
    )
      return null;
    // Checked as a changed name, so it is not in the list twice, not even as a removed one.
    const checked = validateCategory(name, own, id);
    if (!checked.ok || checked.value !== name) return null;
    own.push({ id, name, icon, ...(removed && { removed }) });
  }
  return activeCategories(own).length > MAX_OWN ? null : own;
}

function readAccounts(raw: unknown): Account[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_KEPT_ACCOUNTS) return null;
  const accounts: Account[] = [];
  const taken = new Set<string>(WALLETS.map((w) => w.toLowerCase()));
  for (const item of raw) {
    if (!isObject(item)) return null;
    const { name, kind, color, removed } = item;
    if (
      typeof name !== "string" ||
      !isVisible(name) ||
      tidy(name) !== name ||
      [...name].length > MAX_ACCOUNT ||
      (bankNamed(name) ?? name) !== name ||
      taken.has(name.toLowerCase()) ||
      (kind !== "spend" && kind !== "savings") ||
      (color !== undefined && !isAccountColor(color)) ||
      (removed !== undefined && removed !== true)
    )
      return null;
    taken.add(name.toLowerCase());
    accounts.push({
      name,
      kind,
      ...(color && { color }),
      ...(removed && { removed }),
    });
  }
  return accounts;
}

/** Reads every record in a list, noting each bad or repeated one. */
function readRecords<T extends { id: string }>(
  raw: unknown,
  label: string,
  read: (item: unknown) => T | string,
  errors: string[],
): T[] {
  if (!Array.isArray(raw)) {
    errors.push(`The ${label.toLowerCase()} list is missing.`);
    return [];
  }
  if (raw.length > MAX_RECORDS) {
    errors.push(`The ${label.toLowerCase()} list is too long.`);
    return [];
  }
  const ids = new Set<string>();
  const records: T[] = [];
  raw.forEach((item: unknown, i) => {
    const record = read(item);
    if (typeof record === "string") errors.push(`${label} ${i + 1} ${record}.`);
    else if (ids.has(record.id))
      errors.push(`${label} ${i + 1} repeats an earlier id.`);
    else {
      ids.add(record.id);
      records.push(record);
    }
  });
  return records;
}

/** Only bills have a due day, and not all of them do. */
function readReserves(raw: unknown, bills = false): Reserve[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_RESERVES) return null;
  const reserves: Reserve[] = [];
  for (const item of raw) {
    if (!isObject(item)) return null;
    const { id, name, amount } = item;
    if (
      !isId(id) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > MAX_NAME ||
      !isMoney(amount, 1)
    )
      return null;
    if (reserves.some((r) => r.id === id)) return null;
    const due = bills ? item.due : undefined;
    if (due !== undefined && !isValidDate(due)) return null;
    reserves.push({ id, name, amount, ...(due !== undefined && { due }) });
  }
  return reserves;
}

function readGoals(raw: unknown): Goal[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_GOALS) return null;
  const goals: Goal[] = [];
  for (const item of raw) {
    if (!isObject(item)) return null;
    const { id, name, target, saved } = item;
    if (
      !isId(id) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > MAX_NAME ||
      !isMoney(target, 1) ||
      !isKept(saved)
    )
      return null;
    if (goals.some((g) => g.id === id)) return null;
    goals.push({ id, name, target, saved });
  }
  return goals;
}

function readPayments(raw: unknown, wallets: Wallets): UtangPayment[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_PAYMENTS) return null;
  const payments: UtangPayment[] = [];
  for (const item of raw) {
    const entry = readEntry(item);
    if (typeof entry === "string") return null;
    const { wallet } = item as Raw;
    if (!isWallet(wallet, wallets) || payments.some((p) => p.id === entry.id))
      return null;
    payments.push({ ...entry, wallet });
  }
  return payments;
}

function readUtang(raw: unknown, wallets: Wallets): Utang[] | null {
  if (!Array.isArray(raw) || raw.length > MAX_UTANG) return null;
  const list: Utang[] = [];
  for (const item of raw) {
    const entry = readEntry(item);
    if (typeof entry === "string") return null;
    const { kind, name, wallet } = item as Raw;
    const payments = readPayments((item as Raw).payments, wallets);
    if (
      (kind !== "borrowed" && kind !== "lent") ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > MAX_NAME ||
      (wallet !== null && !isWallet(wallet, wallets)) ||
      !payments ||
      list.some((u) => u.id === entry.id)
    )
      return null;
    const utang: Utang = { ...entry, kind, name, wallet, payments };
    if (owedOn(utang) < 0) return null;
    list.push(utang);
  }
  return list;
}

/** One kind for each weekday. */
const readDays = (raw: unknown): DayKind[] | null =>
  Array.isArray(raw) && raw.length === 7 && raw.every(isDayKind) ? raw : null;

function readPlan(
  raw: unknown,
  errors: string[],
  wallets: Wallets,
): Plan | null {
  if (raw === null) return null;
  const fail = (message: string) => {
    errors.push(`The plan ${message}.`);
    return null;
  };
  if (!isObject(raw)) return fail("is missing or damaged");
  const { until, savings } = raw;
  const setAside = readReserves(raw.setAside, true);
  const waiting = readReserves(raw.waiting);
  if (until !== null && !isValidDate(until))
    return fail("has an invalid last day");
  if (!isMoney(savings)) return fail("has invalid savings");
  if (!setAside) return fail("has an invalid bill");
  if (!waiting) return fail("has an invalid entry for money still to come");
  // Backups made before goals or utang existed have none.
  const goals = raw.goals === undefined ? undefined : readGoals(raw.goals);
  if (goals === null) return fail("has an invalid savings goal");
  const utang =
    raw.utang === undefined ? undefined : readUtang(raw.utang, wallets);
  if (utang === null) return fail("has an invalid utang");
  // Missing until the days are set.
  const days = raw.days === undefined ? undefined : readDays(raw.days);
  if (days === null) return fail("has an invalid list of days");
  return {
    until,
    ...(days && { days }),
    setAside,
    savings,
    waiting,
    ...(goals && { goals }),
    ...(utang && { utang }),
  };
}

/** Version 2 had one fixed allowance. Its bills and savings still make sense; the schedule does not. */
export const planFromVersion2 = (raw: unknown): unknown =>
  isObject(raw)
    ? {
        until: null,
        setAside: raw.fixedCosts,
        savings: raw.savingsGoal,
        waiting: [],
      }
    : raw;

/** Checks the whole file. Returns clean data only when every record is valid. */
export function parseBackup(text: string): BackupResult {
  const reject = (...errors: string[]): BackupResult => ({ ok: false, errors });
  if (text.length > MAX_BACKUP_BYTES)
    return reject("This file is too large to be a backup from this app.");
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return reject("This file is not readable as a backup.");
  }
  if (!isObject(raw) || raw.app !== APP)
    return reject("This file is not a backup from this app.");
  if (raw.version !== VERSION && raw.version !== 3 && raw.version !== 2)
    return reject("This backup was made by a different version of the app.");

  const beforeMoney = raw.version === 2;
  const beforeWallets = raw.version !== VERSION;
  /** Records from before wallets existed count as cash. */
  const placed = (item: unknown) =>
    beforeWallets && isObject(item) ? { ...item, wallet: "Cash" } : item;
  const errors: string[] = [];
  // Backups made before bank accounts existed have none.
  const accounts =
    raw.accounts === undefined ? undefined : readAccounts(raw.accounts);
  if (accounts === null) return reject("The list of bank accounts is damaged.");
  const wallets = [...FIRST_WALLETS, ...(accounts ?? []).map((a) => a.name)];
  const plan = readPlan(
    beforeMoney ? planFromVersion2(raw.plan) : raw.plan,
    errors,
    wallets,
  );
  const incomes = beforeMoney
    ? []
    : readRecords(
        raw.incomes,
        "Money",
        (item) => readIncome(placed(item), wallets),
        errors,
      );
  // Backups made before these existed have none.
  const categories =
    raw.categories === undefined ? undefined : readCategories(raw.categories);
  if (categories === null)
    return reject("The list of your own categories is damaged.");
  const expenses = readRecords(
    raw.expenses,
    "Expense",
    (item) => readExpense(placed(item), categories ?? [], wallets),
    errors,
  );
  const transfers = beforeWallets
    ? []
    : readRecords(
        raw.transfers,
        "Transfer",
        (item) => readTransfer(item, wallets),
        errors,
      );
  // Backups made before nicknames existed have none.
  const name =
    raw.nickname === undefined
      ? null
      : validateNickname(typeof raw.nickname === "string" ? raw.nickname : "");
  if (name && !name.ok) errors.push("The nickname is not valid.");
  const photo = isPhoto(raw.photo) ? raw.photo : undefined;
  if (raw.photo !== undefined && !photo) errors.push("The photo is not valid.");
  return errors.length
    ? { ok: false, errors }
    : {
        ok: true,
        data: {
          ...(name?.ok && { nickname: name.value }),
          ...(photo && { photo }),
          ...(categories && { categories }),
          ...(accounts && { accounts }),
          plan,
          incomes,
          expenses,
          transfers,
        },
      };
}
