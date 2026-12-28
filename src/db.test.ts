import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createBackup, parseBackup } from "./core/backup";
import { MAX_RESERVES } from "./core/forms";
import { MAX_CENTAVOS } from "./core/money";
import { walletBalances } from "./core/wallets";
import type { AppData, DayKind, Expense } from "./core/types";
import {
  db,
  addCategory,
  addAccount,
  addExpense,
  addGoal,
  removeAccount,
  setAccountKind,
  addExpenses,
  addIncome,
  addReserve,
  addTransfer,
  addUtang,
  changeExpense,
  changeGoal,
  correctWallet,
  deleteExpense,
  deleteExpenses,
  deleteIncome,
  deleteTransfer,
  eraseRecords,
  getSnapshot,
  payUtang,
  removeCategory,
  removePayment,
  removeReserve,
  removeUtang,
  replaceAll,
  setBillDue,
  setNickname,
  setPhoto,
  setProfile,
  startUp,
  setPlan,
  takeBack,
  updateCategory,
  updateExpense,
  updateIncome,
  writeOffUtang,
} from "./db";

const empty: AppData = { plan: null, incomes: [], expenses: [], transfers: [] };
const fields = {
  date: "2026-01-05",
  amount: 100,
  category: "Food" as const,
  note: "",
  wallet: "Cash" as const,
};
const money = {
  date: "2026-01-05",
  amount: 50000,
  note: "1st give",
  wallet: "GCash" as const,
};
const photo = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
const other: Expense = { id: "new", ...fields, createdAt: 1 };

beforeEach(async () => {
  await db.settings.clear(); // an import keeps the nickname and categories, so they need clearing by hand
  await replaceAll(empty);
});

it("starts empty", async () => expect(await getSnapshot()).toEqual(empty));

it("adds, edits and deletes an expense", async () => {
  const id = await addExpense(fields);
  await updateExpense(id, { ...fields, amount: 250 });
  expect((await getSnapshot()).expenses).toMatchObject([{ id, amount: 250 }]);
  await deleteExpense(id);
  expect((await getSnapshot()).expenses).toEqual([]);
});
it("adds, edits and deletes money received", async () => {
  const id = await addIncome(money);
  await updateIncome(id, { ...money, amount: 70000 });
  expect((await getSnapshot()).incomes).toMatchObject([{ id, amount: 70000 }]);
  await deleteIncome(id);
  expect((await getSnapshot()).incomes).toEqual([]);
});
it("adding money never sets or changes the last day", async () => {
  await addIncome(money);
  expect((await getSnapshot()).plan).toBeNull();
  await setPlan({ until: "2026-01-14" });
  await addIncome(money);
  expect(await getSnapshot()).toMatchObject({
    plan: { until: "2026-01-14" },
    incomes: [{ amount: 50000 }, { amount: 50000 }],
  });
});
it("saves a new user's first answers together, or none of them", async () => {
  await expect(
    startUp({
      income: money,
      until: "2026-01-14",
      nickname: (() => "not text") as unknown as string, // cannot be stored
    }),
  ).rejects.toThrow();
  expect(await getSnapshot()).toMatchObject({ plan: null, incomes: [] });
  await startUp({ income: money, until: "2026-01-14", nickname: "Kai" });
  expect(await getSnapshot()).toMatchObject({
    nickname: "Kai",
    plan: { until: "2026-01-14" },
    incomes: [{ amount: 50000 }],
  });
});
it("says so when the record being edited is gone", async () => {
  await expect(updateExpense("missing", fields)).rejects.toThrow();
  await expect(updateIncome("missing", money)).rejects.toThrow();
});
it("changes one part of the plan without touching the rest", async () => {
  await setPlan({ savings: 500 });
  await addReserve("setAside", { name: "Rent", amount: 200 });
  await setPlan({ until: "2026-01-14" });
  expect((await getSnapshot()).plan).toMatchObject({
    savings: 500,
    until: "2026-01-14",
    setAside: [{ name: "Rent", amount: 200 }],
  });
});
it("paying a bill logs the expense and removes the bill together", async () => {
  await addReserve("setAside", { name: "Rent", amount: 200 });
  const id = (await getSnapshot()).plan!.setAside[0]!.id;
  await addExpense(fields, id);
  expect(await getSnapshot()).toMatchObject({
    plan: { setAside: [] },
    expenses: [{ amount: 100 }],
  });
  await expect(addExpense(fields, id)).rejects.toThrow();
  expect((await getSnapshot()).expenses).toHaveLength(1);
});
it("sets, changes and removes the day a bill is due", async () => {
  await addReserve("setAside", { name: "Rent", amount: 200 });
  await addReserve("setAside", { name: "Load", amount: 50, due: "2026-01-09" });
  const bills = async () => (await getSnapshot()).plan!.setAside;
  const [rent, load] = await bills();
  await setBillDue(rent!.id, "2026-01-08");
  await setBillDue(rent!.id, "2026-01-10");
  expect(await bills()).toEqual([{ ...rent, due: "2026-01-10" }, load]);
  await setBillDue(rent!.id, null);
  expect(await bills()).toEqual([rent, load]);
  expect("due" in (await bills())[0]!).toBe(false);
  await expect(setBillDue("missing", "2026-01-08")).rejects.toThrow();
});
it("money that arrives stops being waited for", async () => {
  await setPlan({ until: "2026-01-14" });
  await addReserve("waiting", { name: "2nd give", amount: 50000 });
  const id = (await getSnapshot()).plan!.waiting[0]!.id;
  await addIncome(money, id);
  expect(await getSnapshot()).toMatchObject({
    plan: { waiting: [], until: "2026-01-14" },
    incomes: [{ amount: 50000 }],
  });
});
it("keeps how much each day needs from before the first money", async () => {
  const days: DayKind[] = [
    "less",
    "normal",
    "normal",
    "less",
    "normal",
    "more",
    "less",
  ];
  await setPlan({ days });
  await addIncome(money);
  expect((await getSnapshot()).plan).toMatchObject({ days, until: null });
});
it("removes a reserve", async () => {
  await addReserve("waiting", { name: "x", amount: 1 });
  await removeReserve("waiting", (await getSnapshot()).plan!.waiting[0]!.id);
  expect((await getSnapshot()).plan!.waiting).toEqual([]);
});
it("saves a nickname without making a plan, and lets it change", async () => {
  await setNickname("Kai");
  expect(await getSnapshot()).toEqual({ ...empty, nickname: "Kai" });
  await setPlan({ savings: 500 });
  await setNickname("Yan");
  expect(await getSnapshot()).toMatchObject({
    nickname: "Yan",
    plan: { savings: 500 },
  });
});
it("an import brings its nickname, or keeps the one here when it has none", async () => {
  await setNickname("Kai");
  await replaceAll(empty);
  expect((await getSnapshot()).nickname).toBe("Kai");
  await replaceAll({ ...empty, nickname: "Yan" });
  expect((await getSnapshot()).nickname).toBe("Yan");
});
it("keeps the photo when the nickname changes, and lets it be removed", async () => {
  await setProfile({ nickname: "Kai", photo });
  await setNickname("Yan");
  expect(await getSnapshot()).toEqual({ ...empty, nickname: "Yan", photo });
  await setPhoto(undefined);
  expect(await getSnapshot()).toEqual({ ...empty, nickname: "Yan" });
});
it("does not keep something that is not a photo", async () => {
  await expect(setPhoto("https://example.com/me.jpg")).rejects.toThrow();
  expect(await getSnapshot()).toEqual(empty);
});
it("saves a new user's photo with the first answers", async () => {
  await startUp({ income: money, until: "2026-01-14", nickname: "Kai", photo });
  expect(await getSnapshot()).toMatchObject({ nickname: "Kai", photo });
});
it("an import brings its photo, or keeps the one here when it has none", async () => {
  await setPhoto(photo);
  await replaceAll(empty);
  expect((await getSnapshot()).photo).toBe(photo);
  const other = `${photo.slice(0, -4)}AAAA`;
  await replaceAll({ ...empty, photo: other });
  expect((await getSnapshot()).photo).toBe(other);
});
it("replaces everything on import", async () => {
  await addExpense(fields);
  await addIncome(money);
  await replaceAll({ ...empty, expenses: [other] });
  expect(await getSnapshot()).toEqual({ ...empty, expenses: [other] });
});
it("keeps the old data when an import fails part-way", async () => {
  await addIncome(money);
  await addExpense(fields);
  const before = await getSnapshot();
  await expect(
    replaceAll({ ...empty, expenses: [other, { ...other }] }),
  ).rejects.toThrow();
  expect(await getSnapshot()).toEqual(before);
});
it("correcting a wallet records the difference as money or spending", async () => {
  const balance = async () =>
    walletBalances(await getSnapshot(), "2026-01-10").Maya;
  await correctWallet("Maya", 30000, "2026-01-10");
  expect(await balance()).toBe(30000);
  await correctWallet("Maya", 12000, "2026-01-10");
  expect(await balance()).toBe(12000);
  await correctWallet("Maya", 12000, "2026-01-10");
  expect(await getSnapshot()).toMatchObject({
    incomes: [{ amount: 30000, wallet: "Maya" }],
    expenses: [{ amount: 18000, wallet: "Maya", category: "Other" }],
  });
});
it("moves money between wallets, and can take it back", async () => {
  await addTransfer({
    date: "2026-01-10",
    amount: 500,
    from: "GCash",
    to: "Cash",
  });
  const { transfers } = await getSnapshot();
  expect(transfers).toMatchObject([{ amount: 500, from: "GCash", to: "Cash" }]);
  await deleteTransfer(transfers[0]!.id);
  expect((await getSnapshot()).transfers).toEqual([]);
});

const lent = {
  kind: "lent" as const,
  name: "Ben",
  amount: 20000,
  date: "2026-01-05",
  wallet: "Cash" as const,
};
const part = { date: "2026-01-06", amount: 5000, wallet: "GCash" as const };
const utang = async () => (await getSnapshot()).plan?.utang ?? [];
it("adds utang, takes part payments, and can undo either", async () => {
  await addUtang(lent);
  const { id } = (await utang())[0]!;
  await payUtang(id, part);
  expect(await utang()).toMatchObject([{ ...lent, payments: [part] }]);
  await removePayment(id, (await utang())[0]!.payments[0]!.id);
  expect((await utang())[0]!.payments).toEqual([]);
  await removeUtang(id);
  expect(await utang()).toEqual([]);
  await expect(removeUtang(id)).rejects.toThrow();
});
it("never takes more than is still owed, even from two quick taps", async () => {
  await addUtang(lent);
  const { id } = (await utang())[0]!;
  const all = { ...part, amount: 20000 };
  const results = await Promise.allSettled([
    payUtang(id, all),
    payUtang(id, all),
  ]);
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected"]);
  expect((await utang())[0]!.payments).toHaveLength(1);
});
it("writes off the rest of an utang as spending, keeping what was paid", async () => {
  await addUtang(lent);
  const { id } = (await utang())[0]!;
  await payUtang(id, part);
  await writeOffUtang(id);
  expect(await getSnapshot()).toMatchObject({
    plan: { utang: [{ amount: 5000, payments: [{ amount: 5000 }] }] },
    expenses: [{ amount: 15000, date: "2026-01-05", note: "Utang: Ben" }],
    incomes: [],
  });
});
it("forgiven utang becomes ordinary money", async () => {
  await addUtang({ ...lent, kind: "borrowed" });
  await writeOffUtang((await utang())[0]!.id);
  expect(await getSnapshot()).toMatchObject({
    plan: { utang: [] },
    incomes: [{ amount: 20000, note: "From Ben" }],
  });
});
it("correcting a wallet allows for utang", async () => {
  await addUtang({ ...lent, kind: "borrowed" });
  await correctWallet("Cash", 15000, "2026-01-05");
  expect((await getSnapshot()).expenses).toMatchObject([{ amount: 5000 }]);
});

describe("categories of your own", () => {
  const own = async () => (await getSnapshot()).categories ?? [];
  const used = async () =>
    (await getSnapshot()).expenses.map((e) => e.category);
  it("adds them, and refuses one there already is", async () => {
    await addCategory("Laundry", "laundry");
    await expect(addCategory("laundry", "tag")).rejects.toThrow();
    await expect(addCategory("Food", "tag")).rejects.toThrow();
    expect(await own()).toMatchObject([{ name: "Laundry", icon: "laundry" }]);
  });
  it("renames it in old expenses too, and in no others", async () => {
    await addCategory("Laundry", "laundry");
    await addExpense({ ...fields, category: "Laundry" });
    await addExpense(fields);
    await updateCategory((await own())[0]!.id, "Washing", "shirt");
    expect(await own()).toMatchObject([{ name: "Washing", icon: "shirt" }]);
    expect((await used()).sort()).toEqual(["Food", "Washing"]);
  });
  it("changes nothing when the new name is taken", async () => {
    await addCategory("Laundry", "laundry");
    await addExpense({ ...fields, category: "Laundry" });
    await expect(
      updateCategory((await own())[0]!.id, "Food", "tag"),
    ).rejects.toThrow();
    expect(await own()).toMatchObject([{ name: "Laundry", icon: "laundry" }]);
    expect(await used()).toEqual(["Laundry"]);
  });
  it("keeps a removed one while old expenses use it, and can bring it back", async () => {
    await addCategory("Laundry", "laundry");
    await addExpense({ ...fields, category: "Laundry" });
    const { id } = (await own())[0]!;
    await removeCategory(id);
    expect(await own()).toMatchObject([{ name: "Laundry", removed: true }]);
    expect(await used()).toEqual(["Laundry"]);
    await addCategory("LAUNDRY", "shirt");
    expect(await own()).toEqual([{ id, name: "LAUNDRY", icon: "shirt" }]);
    expect(await used()).toEqual(["LAUNDRY"]);
  });
  it("forgets a removed one that nothing uses", async () => {
    await addCategory("Laundry", "laundry");
    const { id } = (await own())[0]!;
    await removeCategory(id);
    expect(await own()).toEqual([]);
    await expect(removeCategory(id)).rejects.toThrow();
  });
  it("an old chat message cannot save a category that is gone, which would spoil every backup", async () => {
    const laundry = { ...fields, category: "Laundry" };
    await addCategory("Laundry", "laundry");
    const id = await addExpense(laundry);
    await removeCategory((await own())[0]!.id);
    await addExpense(laundry); // no longer offered
    await updateExpense(id, { ...laundry, amount: 250 }); // an old one keeps it
    expect((await used()).sort()).toEqual(["Laundry", "Other"]);
    await updateExpense(id, fields);
    await addCategory("Laundry", "laundry");
    await removeCategory((await own())[0]!.id); // now nothing uses it
    expect(await own()).toEqual([]);
    const [logged] = await addExpenses([laundry]);
    expect(logged!.category).toBe("Other");
    await updateExpense(id, laundry);
    expect(
      parseBackup(createBackup(await getSnapshot(), new Date(0))),
    ).toMatchObject({ ok: true });
  });
  it("an import brings its own, or leaves yours alone when it has no list", async () => {
    await addCategory("Laundry", "laundry");
    await addCategory("Gym", "gym");
    await addExpense({ ...fields, category: "Gym" });
    await removeCategory((await own())[1]!.id);
    await replaceAll(empty);
    expect(await own()).toMatchObject([{ name: "Laundry" }]);
    const pets = { id: "p", name: "Pets", icon: "pet" as const };
    await replaceAll({ ...empty, categories: [pets] });
    expect(await own()).toEqual([pets]);
    await replaceAll({ ...empty, categories: [] });
    expect(await own()).toEqual([]);
  });
});

describe("putting back what was deleted", () => {
  const same = async (remove: () => Promise<() => Promise<void>>) => {
    const before = await getSnapshot();
    const undo = await remove();
    expect(await getSnapshot()).not.toEqual(before);
    await undo();
    expect(await getSnapshot()).toEqual(before);
    await undo(); // a second tap adds nothing
    expect(await getSnapshot()).toEqual(before);
  };
  it("an expense", async () => {
    const id = await addExpense({ ...fields, wallet: "MariBank" });
    await addExpense(fields);
    await same(() => deleteExpense(id));
  });
  it("money", async () => {
    const id = await addIncome(money);
    await same(() => deleteIncome(id));
  });
  it("a move, with its fee", async () => {
    await addTransfer(
      { date: "2026-01-10", amount: 500, from: "GCash", to: "Cash" },
      15,
    );
    const { transfers, expenses } = await getSnapshot();
    expect(expenses).toHaveLength(1);
    await same(() => deleteTransfer(transfers[0]!.id));
  });
  it("a bill, in its old place", async () => {
    for (const name of ["Rent", "Load", "Water"])
      await addReserve("setAside", { name, amount: 200, due: "2026-01-09" });
    const { id } = (await getSnapshot()).plan!.setAside[1]!;
    await same(() => removeReserve("setAside", id));
  });
  it("a bill only while there is room, as a longer list could not be imported", async () => {
    const fill = () => addReserve("setAside", { name: "x", amount: 1 });
    for (let i = 0; i < MAX_RESERVES; i++) await fill();
    const undo = await removeReserve(
      "setAside",
      (await getSnapshot()).plan!.setAside[0]!.id,
    );
    await fill();
    await expect(undo()).rejects.toThrow();
    expect((await getSnapshot()).plan!.setAside).toHaveLength(MAX_RESERVES);
  });
  it("an expense whose category is gone since, under Other", async () => {
    await addCategory("Laundry", "laundry");
    const id = await addExpense({ ...fields, category: "Laundry" });
    const undo = await deleteExpense(id);
    await removeCategory((await getSnapshot()).categories![0]!.id);
    await undo();
    const now = await getSnapshot();
    expect(now.expenses).toMatchObject([{ id, category: "Other" }]);
    expect(parseBackup(createBackup(now, new Date(0)))).toMatchObject({
      ok: true,
    });
  });
});

describe("changes made in the chat", () => {
  const expenses = async () => (await getSnapshot()).expenses;
  it("changes one and takes it back", async () => {
    const id = await addExpense({ ...fields, note: "Lunch" });
    const before = await getSnapshot();
    const change = await changeExpense(id, { amount: 7000 });
    expect(change.before).toEqual(before.expenses[0]);
    expect(await expenses()).toEqual([
      { ...before.expenses[0]!, amount: 7000 },
    ]);
    expect(change.after).toEqual((await expenses())[0]);
    expect(await takeBack([change])).toBe(true);
    expect(await getSnapshot()).toEqual(before);
    expect(await takeBack([change])).toBe(false); // a second tap
    expect(await getSnapshot()).toEqual(before);
  });
  it("cannot change one that is gone", async () =>
    await expect(changeExpense("gone", { amount: 1 })).rejects.toThrow());
  it("deletes two together and takes both back", async () => {
    const added = await addExpenses([fields, { ...fields, amount: 200 }]);
    const before = await getSnapshot();
    const changes = await deleteExpenses(added.map((e) => e.id));
    expect(await expenses()).toEqual([]);
    expect(await takeBack(changes)).toBe(true);
    expect(await getSnapshot()).toEqual(before);
    expect(await takeBack(changes)).toBe(false);
  });
  it("a missing one stops the whole deletion", async () => {
    const id = await addExpense(fields);
    await expect(deleteExpenses([id, "gone"])).rejects.toThrow();
    expect(await expenses()).toMatchObject([{ id }]);
  });
  it("takes back what was logged", async () => {
    const added = await addExpenses([fields, fields]);
    const changes = added.map((after) => ({ before: null, after }));
    expect(await takeBack(changes)).toBe(true);
    expect(await expenses()).toEqual([]);
  });
  it("leaves what was changed since", async () => {
    const [one, two] = await addExpenses([fields, fields]);
    const changes = [
      await changeExpense(one!.id, { amount: 200 }),
      await changeExpense(two!.id, { amount: 200 }),
    ];
    await updateExpense(two!.id, { ...fields, amount: 300 });
    const now = await getSnapshot();
    expect(await takeBack(changes)).toBe(false);
    expect(await getSnapshot()).toEqual(now); // neither of them
  });
  it("one that is back already is not put back over", async () => {
    const id = await addExpense(fields);
    const changes = await deleteExpenses([id]);
    await db.expenses.put({ ...changes[0]!.before!, amount: 999 });
    expect(await takeBack(changes)).toBe(false);
    expect(await expenses()).toMatchObject([{ amount: 999 }]);
  });
  it("one whose category is gone since comes back under Other", async () => {
    await addCategory("Laundry", "laundry");
    const id = await addExpense({ ...fields, category: "Laundry" });
    const changes = await deleteExpenses([id]);
    await removeCategory((await getSnapshot()).categories![0]!.id);
    expect(await takeBack(changes)).toBe(true);
    expect(await expenses()).toMatchObject([{ id, category: "Other" }]);
  });
});

describe("bank accounts", () => {
  const list = async () => (await getSnapshot()).accounts;
  const day = "2026-01-10";
  const income = (wallet: string) =>
    addIncome({ date: day, amount: 5000, note: "", wallet });

  it("adds, changes, removes and brings back", async () => {
    await addAccount({ name: "bdo", kind: "savings" });
    expect(await list()).toEqual([{ name: "BDO", kind: "savings" }]);
    await expect(addAccount({ name: "BDO", kind: "spend" })).rejects.toThrow(
      "already",
    );
    await setAccountKind("BDO", "spend");
    await removeAccount("BDO", day);
    expect(await list()).toEqual([
      { name: "BDO", kind: "spend", removed: true },
    ]);
    await addAccount({ name: "BDO", kind: "savings" });
    expect(await list()).toEqual([{ name: "BDO", kind: "savings" }]);
  });

  it("keeps one that holds money", async () => {
    await addAccount({ name: "BPI", kind: "spend" });
    await income("BPI");
    await expect(removeAccount("BPI", day)).rejects.toThrow("₱0");
    expect(await list()).toEqual([{ name: "BPI", kind: "spend" }]);
  });

  it("can change GoTyme, which was never added", async () => {
    await income("GoTyme");
    expect(await list()).toBeUndefined();
    await setAccountKind("GoTyme", "savings");
    expect(await list()).toEqual([{ name: "GoTyme", kind: "savings" }]);
  });

  it("are kept by an older backup, and replaced by a newer one", async () => {
    await addAccount({ name: "BPI", kind: "spend" });
    await replaceAll(empty);
    expect(await list()).toEqual([{ name: "BPI", kind: "spend" }]);
    await replaceAll({ ...empty, accounts: [{ name: "PNB", kind: "spend" }] });
    expect(await list()).toEqual([{ name: "PNB", kind: "spend" }]);
  });
});

describe("large amounts", () => {
  const most = { ...money, amount: MAX_CENTAVOS, wallet: "Cash" };
  const restored = async () =>
    parseBackup(createBackup(await getSnapshot(), new Date()));

  it("a correction of more than one entry can hold can be restored", async () => {
    await addIncome(most);
    await addIncome(most);
    await correctWallet("Cash", 0, "2026-01-10");
    expect(await restored()).toEqual({ ok: true, data: await getSnapshot() });
  });

  it("a goal stops at the most it can hold, but a fuller one from before can be restored", async () => {
    await addGoal("House", MAX_CENTAVOS);
    const goal = (await getSnapshot()).plan!.goals![0]!;
    await changeGoal(goal.id, MAX_CENTAVOS);
    await expect(changeGoal(goal.id, 1)).rejects.toThrow(/hold/);
    const plan = (await getSnapshot()).plan!;
    await setPlanGoals([{ ...goal, saved: MAX_CENTAVOS * 2 }]);
    expect(await restored()).toEqual({ ok: true, data: await getSnapshot() });
    async function setPlanGoals(goals: typeof plan.goals) {
      await db.settings.put({ key: "plan", plan: { ...plan, goals } });
    }
  });
});

it("erases every record", async () => {
  await addIncome(money);
  await addExpense(fields);
  await addCategory("Laundry", "laundry");
  await addAccount({ name: "BDO", kind: "spend" });
  await setProfile({ nickname: "Kai", photo });
  await eraseRecords();
  expect(await getSnapshot()).toEqual(empty);
});
