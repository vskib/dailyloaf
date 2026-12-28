import Dexie, { type EntityTable } from "dexie";
import { accountsOf, activeAccounts, validateAccount } from "./core/accounts";
import { planFromVersion2 } from "./core/backup";
import {
  activeCategories,
  sameName,
  validateCategory,
} from "./core/categories";
import type { Edit } from "./core/corrections";
import {
  EMPTY_PLAN,
  isBuiltIn,
  type Account,
  type AppData,
  type CategoryIcon,
  type CustomCategory,
  type Expense,
  type ExpenseFields,
  type Income,
  type IncomeFields,
  type PaymentFields,
  type Plan,
  type Reserve,
  type ReserveFields,
  type Transfer,
  type TransferFields,
  type Utang,
  type UtangFields,
  type Wallet,
} from "./core/types";
import { MAX_RESERVES } from "./core/forms";
import { formatMoney, MAX_CENTAVOS, MAX_KEPT } from "./core/money";
import { isPhoto } from "./core/photo";
import { Refused } from "./core/refused";
import { MAX_PAYMENTS, MAX_UTANG, owedOn, writeOff } from "./core/utang";
import { walletBalances, walletCorrection } from "./core/wallets";

// Every site under username.github.io shares one storage area, so the name must be distinctive.
export const db = new Dexie("self-daily-budget-planner") as Dexie & {
  expenses: EntityTable<Expense, "id">;
  incomes: EntityTable<Income, "id">;
  transfers: EntityTable<Transfer, "id">;
  /** Five records: 'plan', 'nickname', 'photo', 'categories' and 'accounts'. */
  settings: EntityTable<
    {
      key: string;
      plan?: Plan;
      nickname?: string;
      photo?: string;
      categories?: CustomCategory[];
      accounts?: Account[];
    },
    "key"
  >;
};
db.version(1).stores({ expenses: "id, date", settings: "key" });
// Version 1 plans covered a whole semester, so their amounts mean something else now. Expenses stay.
db.version(2).upgrade((tx) => tx.table("settings").clear());
// Version 2 had one fixed allowance. Its bills and savings carry over.
db.version(3)
  .stores({ incomes: "id, date" })
  .upgrade((tx) =>
    tx
      .table("settings")
      .toCollection()
      .modify((record: { plan: unknown }) => {
        record.plan = planFromVersion2(record.plan);
      }),
  );

// Everything recorded before wallets existed counts as cash.
db.version(4)
  .stores({ transfers: "id, date" })
  .upgrade(async (tx) => {
    await tx.table("expenses").toCollection().modify({ wallet: "Cash" });
    await tx.table("incomes").toCollection().modify({ wallet: "Cash" });
  });

export type ReserveList = "setAside" | "waiting";
/** Puts back what was deleted, as it was. Doing it twice changes nothing more. */
export type Undo = () => Promise<void>;

const stamp = () => ({ id: crypto.randomUUID(), createdAt: Date.now() });

/** Changes the plan inside one transaction, so two quick edits cannot overwrite each other. */
const editPlan = (edit: (plan: Plan) => Partial<Plan>): Promise<void> =>
  db.transaction("rw", db.settings, async () => {
    const plan = (await db.settings.get("plan"))?.plan ?? EMPTY_PLAN;
    await db.settings.put({ key: "plan", plan: { ...plan, ...edit(plan) } });
  });

export const setPlan = (
  change: Partial<Pick<Plan, "until" | "days" | "savings">>,
): Promise<void> => editPlan(() => change);

/** Kept apart from the plan, because having a plan means the app has been used. */
export const setNickname = async (nickname: string): Promise<void> => {
  await db.settings.put({ key: "nickname", nickname });
};

/** Without one, the photo is removed. Only what a backup can bring back is kept. */
export const setPhoto = async (photo: string | undefined): Promise<void> => {
  if (photo === undefined) return db.settings.delete("photo");
  if (!isPhoto(photo)) throw new Error("Not a photo");
  await db.settings.put({ key: "photo", photo });
};

/** What a new user says about themselves. */
export interface Profile {
  nickname: string;
  photo?: string;
}
export const setProfile = ({ nickname, photo }: Profile): Promise<void> =>
  db.transaction("rw", db.settings, async () => {
    await setNickname(nickname);
    if (photo) await setPhoto(photo);
  });

const ownCategories = async (): Promise<CustomCategory[]> =>
  (await db.settings.get("categories"))?.categories ?? [];

/** Changes the user's own categories, and the old expenses along with them, in one transaction. */
const editCategories = (
  edit: (own: CustomCategory[]) => CustomCategory[] | Promise<CustomCategory[]>,
): Promise<void> =>
  db.transaction("rw", db.settings, db.expenses, async () => {
    const categories = await edit(await ownCategories());
    await db.settings.put({ key: "categories", categories });
  });

const checkedName = (name: string, own: CustomCategory[], id?: string) => {
  const result = validateCategory(name, own, id);
  if (!result.ok) throw new Refused(result.errors.name);
  return result.value;
};
const filedUnder = (name: string) =>
  db.expenses.filter((e) => e.category === name);
const findOwn = (own: CustomCategory[], id: string) => {
  const found = own.find((c) => c.id === id);
  if (!found) throw new Refused("This category no longer exists.");
  return found;
};

/** Adds one, or brings back a removed one with the same name. */
export const addCategory = (name: string, icon: CategoryIcon): Promise<void> =>
  editCategories(async (own) => {
    const value = checkedName(name, own);
    const before = own.find((c) => sameName(c.name, value));
    if (!before)
      return [...own, { id: crypto.randomUUID(), name: value, icon }];
    if (before.name !== value)
      await filedUnder(before.name).modify({ category: value });
    return own.map((c) => (c === before ? { id: c.id, name: value, icon } : c));
  });

export const updateCategory = (
  id: string,
  name: string,
  icon: CategoryIcon,
): Promise<void> =>
  editCategories(async (own) => {
    const before = findOwn(own, id);
    const value = checkedName(name, own, id);
    if (before.name !== value)
      await filedUnder(before.name).modify({ category: value });
    return own.map((c) => (c === before ? { ...c, name: value, icon } : c));
  });

/** Old expenses keep it. One that no expense uses is forgotten. */
export const removeCategory = (id: string): Promise<void> =>
  editCategories(async (own) => {
    const gone = findOwn(own, id);
    const used = (await filedUnder(gone.name).count()) > 0;
    return own.flatMap((c) =>
      c !== gone ? c : used ? { ...c, removed: true as const } : [],
    );
  });

/** Changes the bank accounts in one transaction, with everything there is, because records can use one that is not in the list. */
const editAccounts = (
  edit: (accounts: Account[], data: AppData) => Account[],
): Promise<void> =>
  db.transaction(
    "rw",
    db.settings,
    db.expenses,
    db.incomes,
    db.transfers,
    async () => {
      const data = await getSnapshot();
      const accounts = edit(accountsOf(data), data);
      await db.settings.put({ key: "accounts", accounts });
    },
  );
const changeAccount = (
  accounts: Account[],
  name: string,
  change: Partial<Account>,
) => {
  if (!accounts.some((a) => a.name === name))
    throw new Refused("This account no longer exists.");
  return accounts.map((a) => (a.name === name ? { ...a, ...change } : a));
};

/** Adds one, or brings back a removed one with the same name. */
export const addAccount = (
  account: Pick<Account, "name" | "kind" | "color">,
): Promise<void> =>
  editAccounts((accounts) => {
    const result = validateAccount(account.name, accounts);
    if (!result.ok) throw new Refused(result.errors.name);
    const added = { ...account, name: result.value };
    return accounts.some((a) => a.name === added.name)
      ? accounts.map((a) => (a.name === added.name ? added : a))
      : [...accounts, added];
  });

export const setAccountKind = (
  name: string,
  kind: Account["kind"],
): Promise<void> =>
  editAccounts((accounts) => changeAccount(accounts, name, { kind }));

/** Old records keep it. */
export const removeAccount = (name: string, today: string): Promise<void> =>
  editAccounts((accounts, data) => {
    if (walletBalances(data, today)[name])
      throw new Refused("Move or fix its balance to ₱0 first.");
    return changeAccount(accounts, name, { removed: true });
  });

export const addReserve = (
  list: ReserveList,
  fields: ReserveFields,
): Promise<void> =>
  editPlan((plan) => ({
    [list]: [...plan[list], { ...fields, id: crypto.randomUUID() }],
  }));

export const removeReserve = async (
  list: ReserveList,
  id: string,
): Promise<Undo> => {
  let place = -1;
  let gone: Reserve | undefined;
  await editPlan((plan) => {
    place = plan[list].findIndex((r) => r.id === id);
    gone = plan[list][place];
    if (!gone) throw new Refused("This entry no longer exists.");
    return { [list]: plan[list].filter((r) => r.id !== id) };
  });
  return () =>
    editPlan((plan) => {
      if (!gone || plan[list].some((r) => r.id === id)) return {};
      if (plan[list].length >= MAX_RESERVES)
        throw new Refused("The list is full.");
      return { [list]: plan[list].toSpliced(place, 0, gone) };
    });
};

/** Changes the day a bill is due, or takes it off when `due` is null. */
export const setBillDue = (id: string, due: string | null): Promise<void> =>
  editPlan(({ setAside }) => {
    if (!setAside.some((b) => b.id === id))
      throw new Refused("This bill no longer exists.");
    return {
      setAside: setAside.map(({ due: before, ...bill }) => {
        const day = bill.id === id ? due : before;
        return day ? { ...bill, due: day } : bill;
      }),
    };
  });

export const addGoal = (name: string, target: number): Promise<void> =>
  editPlan(({ goals = [] }) => ({
    goals: [...goals, { id: crypto.randomUUID(), name, target, saved: 0 }],
  }));

/** Puts money in a goal, or takes it back when `change` is negative. */
export const changeGoal = (id: string, change: number): Promise<void> =>
  editPlan(({ goals = [] }) => {
    const goal = goals.find((g) => g.id === id);
    if (!goal || goal.saved + change < 0)
      throw new Refused("This goal no longer has that much.");
    if (change > 0 && goal.saved + change > MAX_CENTAVOS)
      throw new Refused(`A goal can hold up to ${formatMoney(MAX_CENTAVOS)}.`);
    return {
      goals: goals.map((g) =>
        g.id === id ? { ...g, saved: g.saved + change } : g,
      ),
    };
  });

export const removeGoal = (id: string): Promise<void> =>
  editPlan(({ goals = [] }) => ({ goals: goals.filter((g) => g.id !== id) }));

export const addUtang = (fields: UtangFields): Promise<void> =>
  editPlan(({ utang = [] }) => {
    if (utang.length >= MAX_UTANG)
      throw new Refused("There is too much utang.");
    return { utang: [...utang, { ...fields, ...stamp(), payments: [] }] };
  });

/** Replaces one utang with what `edit` returns, or removes it when that is null. */
const editUtang = (id: string, edit: (utang: Utang) => Utang | null) =>
  editPlan(({ utang = [] }) => {
    if (!utang.some((u) => u.id === id))
      throw new Refused("This utang no longer exists.");
    return {
      utang: utang.flatMap((u) => (u.id === id ? (edit(u) ?? []) : u)),
    };
  });

export const payUtang = (id: string, fields: PaymentFields): Promise<void> =>
  editUtang(id, (u) => {
    if (fields.amount > owedOn(u) || u.payments.length >= MAX_PAYMENTS)
      throw new Refused("That is more than is still owed.");
    return { ...u, payments: [...u.payments, { ...fields, ...stamp() }] };
  });

export const removePayment = (id: string, paymentId: string): Promise<void> =>
  editUtang(id, (u) => ({
    ...u,
    payments: u.payments.filter((p) => p.id !== paymentId),
  }));

/** For one added by mistake. Everything it moved between wallets is undone too. */
export const removeUtang = (id: string): Promise<void> =>
  editUtang(id, () => null);

/** Closes an utang whose rest will never be paid, recording that rest as spending or as money. */
export const writeOffUtang = (id: string): Promise<void> =>
  db.transaction("rw", db.expenses, db.incomes, db.settings, async () => {
    let closed: ReturnType<typeof writeOff> | undefined;
    await editUtang(id, (u) => (closed = writeOff(u)).left);
    if (closed?.expense)
      await db.expenses.add({ ...closed.expense, id: crypto.randomUUID() });
    if (closed?.income)
      await db.incomes.add({ ...closed.income, id: crypto.randomUUID() });
  });

/** Files an expense under Other when its category is not in the list, as when a chat message is older than a change to the list.
 *  A backup with a category that is not in its list could not be read. */
const filed = <T extends ExpenseFields>(
  fields: T,
  own: readonly CustomCategory[],
): T =>
  isBuiltIn(fields.category) || own.some((c) => c.name === fields.category)
    ? fields
    : { ...fields, category: "Other" };

/** With `heldId`, also takes that bill or goal off the plan, so it is never counted twice. */
export const addExpense = (
  fields: ExpenseFields,
  heldId?: string,
): Promise<string> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    const offered = activeCategories(await ownCategories());
    const expense = { ...filed(fields, offered), ...stamp() };
    await db.expenses.add(expense);
    if (heldId) {
      const goals = (await db.settings.get("plan"))?.plan?.goals ?? [];
      await (goals.some((g) => g.id === heldId)
        ? removeGoal(heldId)
        : removeReserve("setAside", heldId));
    }
    return expense.id;
  });

/** Logs several expenses together. Either all of them are saved or none are. */
export const addExpenses = (list: ExpenseFields[]): Promise<Expense[]> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    const offered = activeCategories(await ownCategories());
    const added = list.map((fields) => ({
      ...filed(fields, offered),
      ...stamp(),
    }));
    await db.expenses.bulkAdd(added);
    return added;
  });

/** Records money that arrived. With `waitingId`, it is also no longer being waited for. */
export const addIncome = (
  fields: IncomeFields,
  waitingId?: string,
): Promise<string> =>
  db.transaction("rw", db.incomes, db.settings, async () => {
    const income = { ...fields, ...stamp() };
    await db.incomes.add(income);
    if (waitingId) await removeReserve("waiting", waitingId);
    return income.id;
  });

/** A new user's first answers. All of them or none, so trying again never adds the money twice. */
export const startUp = ({
  income,
  until,
  ...profile
}: Profile & {
  income: IncomeFields;
  until: string;
}): Promise<void> =>
  db.transaction("rw", db.incomes, db.settings, async () => {
    await addIncome(income);
    await setPlan({ until });
    await setProfile(profile);
  });

export const updateExpense = (
  id: string,
  fields: ExpenseFields,
): Promise<void> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    const existing = await db.expenses.get(id);
    if (!existing) throw new Refused("This expense no longer exists.");
    // An old expense can keep a removed category.
    const known = await ownCategories();
    await db.expenses.put({ ...existing, ...filed(fields, known) });
  });

export const updateIncome = (id: string, fields: IncomeFields): Promise<void> =>
  db.transaction("rw", db.incomes, async () => {
    const existing = await db.incomes.get(id);
    if (!existing) throw new Refused("This record no longer exists.");
    await db.incomes.put({ ...existing, ...fields });
  });

/** Makes a wallet match what it really holds, recording the difference as money or as spending. */
export const correctWallet = (
  wallet: Wallet,
  actual: number,
  today: string,
): Promise<void> =>
  db.transaction(
    "rw",
    db.expenses,
    db.incomes,
    db.transfers,
    db.settings,
    async () => {
      const amount = walletCorrection(
        await getSnapshot(),
        wallet,
        actual,
        today,
      );
      if (Math.abs(amount) > MAX_KEPT)
        throw new Refused("That changes the balance by too much.");
      const record = {
        date: today,
        amount: Math.abs(amount),
        note: `${wallet} balance update`,
        wallet,
        ...stamp(),
      };
      if (amount > 0) await db.incomes.add(record);
      if (amount < 0) await db.expenses.add({ ...record, category: "Other" });
    },
  );

/** Moves money between wallets. A fee is real spending, so it becomes an expense. */
export const addTransfer = (fields: TransferFields, fee = 0): Promise<void> =>
  db.transaction("rw", db.transfers, db.expenses, async () => {
    const { date, from, to } = fields;
    const feeExpense: Expense | null =
      fee > 0
        ? {
            ...stamp(),
            date,
            amount: fee,
            category: "Other",
            note: `Fee, ${from} to ${to}`,
            wallet: from,
          }
        : null;
    if (feeExpense) await db.expenses.add(feeExpense);
    await db.transfers.add({
      ...fields,
      ...stamp(),
      ...(feeExpense && { feeId: feeExpense.id }),
    });
  });

/** Its category may be gone since it was deleted, as one that nothing uses is forgotten. */
const putBackExpense = (gone: Expense | undefined): Promise<void> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    if (gone) await db.expenses.put(filed(gone, await ownCategories()));
  });

/** What an expense was and became. Null where there was none. */
export interface ExpenseChange {
  before: Expense | null;
  after: Expense | null;
}

export const changeExpense = (id: string, edit: Edit): Promise<ExpenseChange> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    const before = await db.expenses.get(id);
    if (!before) throw new Refused("This expense no longer exists.");
    const after = filed({ ...before, ...edit }, await ownCategories());
    await db.expenses.put(after);
    return { before, after };
  });

/** All of them or none. */
export const deleteExpenses = (
  ids: readonly string[],
): Promise<ExpenseChange[]> =>
  db.transaction("rw", db.expenses, async () => {
    const changes: ExpenseChange[] = [];
    for (const id of ids) {
      const before = await db.expenses.get(id);
      if (!before) throw new Refused("This expense no longer exists.");
      await db.expenses.delete(id);
      changes.push({ before, after: null });
    }
    return changes;
  });

const FIELDS = ["date", "amount", "category", "note", "wallet"] as const;
const isSame = (a: Expense | null, b: Expense | null) =>
  a && b ? FIELDS.every((field) => a[field] === b[field]) : a === b;

/** Takes changes back, unless any of these expenses is no longer as the change left it. Then nothing is touched. */
export const takeBack = (changes: readonly ExpenseChange[]): Promise<boolean> =>
  db.transaction("rw", db.expenses, db.settings, async () => {
    for (const { before, after } of changes) {
      const now = await db.expenses.get((before ?? after)!.id);
      if (!isSame(now ?? null, after)) return false;
    }
    const own = await ownCategories();
    for (const { before, after } of changes)
      await (before
        ? db.expenses.put(filed(before, own))
        : db.expenses.delete(after!.id));
    return true;
  });

/** Undoes a move, along with the fee it recorded. */
export const deleteTransfer = (id: string): Promise<Undo> =>
  db.transaction("rw", db.transfers, db.expenses, async () => {
    const move = await db.transfers.get(id);
    const fee = move?.feeId ? await db.expenses.get(move.feeId) : undefined;
    if (fee) await db.expenses.delete(fee.id);
    await db.transfers.delete(id);
    return () =>
      db.transaction("rw", db.transfers, db.expenses, db.settings, async () => {
        await putBackExpense(fee);
        if (move) await db.transfers.put(move);
      });
  });
export const deleteExpense = async (id: string): Promise<Undo> => {
  const gone = await db.expenses.get(id);
  await db.expenses.delete(id);
  return () => putBackExpense(gone);
};
export const deleteIncome = async (id: string): Promise<Undo> => {
  const gone = await db.incomes.get(id);
  await db.incomes.delete(id);
  return async () => {
    if (gone) await db.incomes.put(gone);
  };
};

const newestFirst = (a: Transfer | Income, b: Transfer | Income) =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

/** Newest day first, and newest entry first within a day. */
export const getSnapshot = (): Promise<AppData> =>
  db.transaction(
    "r",
    db.expenses,
    db.incomes,
    db.transfers,
    db.settings,
    async () => {
      const [expenses, incomes, transfers, record, name, pic, own, banks] =
        await Promise.all([
          db.expenses.toArray(),
          db.incomes.toArray(),
          db.transfers.toArray(),
          db.settings.get("plan"),
          db.settings.get("nickname"),
          db.settings.get("photo"),
          db.settings.get("categories"),
          db.settings.get("accounts"),
        ]);
      return {
        ...(name?.nickname && { nickname: name.nickname }),
        ...(pic?.photo && { photo: pic.photo }),
        ...(own?.categories?.length && { categories: own.categories }),
        ...(banks?.accounts?.length && { accounts: banks.accounts }),
        plan: record?.plan ?? null,
        incomes: incomes.sort(newestFirst),
        expenses: expenses.sort(newestFirst),
        transfers: transfers.sort(newestFirst),
      };
    },
  );

/** Leaves nothing behind, not even what an import keeps. */
export const eraseRecords = (): Promise<void> =>
  db.transaction(
    "rw",
    db.expenses,
    db.incomes,
    db.transfers,
    db.settings,
    async () => {
      await Promise.all([
        db.expenses.clear(),
        db.incomes.clear(),
        db.transfers.clear(),
        db.settings.clear(),
      ]);
    },
  );

/** Replaces everything in one transaction. If any write fails, the old data stays.
 *  The nickname, the photo, the user's own categories and the bank accounts are kept when the new data has none, as in older backups. */
export const replaceAll = ({
  nickname,
  photo,
  categories,
  accounts,
  plan,
  incomes,
  expenses,
  transfers,
}: AppData): Promise<void> =>
  db.transaction(
    "rw",
    db.expenses,
    db.incomes,
    db.transfers,
    db.settings,
    async () => {
      const name = nickname ?? (await db.settings.get("nickname"))?.nickname;
      const pic = photo ?? (await db.settings.get("photo"))?.photo;
      // The expenses that still used the removed ones are about to go.
      const own = categories ?? activeCategories(await ownCategories());
      const banks =
        accounts ??
        activeAccounts((await db.settings.get("accounts"))?.accounts);
      await Promise.all([
        db.expenses.clear(),
        db.incomes.clear(),
        db.transfers.clear(),
        db.settings.clear(),
      ]);
      await db.incomes.bulkAdd(incomes);
      await db.transfers.bulkAdd(transfers);
      await db.expenses.bulkAdd(expenses);
      if (plan) await db.settings.put({ key: "plan", plan });
      if (name) await setNickname(name);
      if (pic) await setPhoto(pic);
      if (own.length)
        await db.settings.put({ key: "categories", categories: own });
      if (banks.length)
        await db.settings.put({ key: "accounts", accounts: banks });
    },
  );
