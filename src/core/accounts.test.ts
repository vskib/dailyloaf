import { describe, expect, it } from "vitest";
import {
  accountsOf,
  fromDaily,
  MAX_ACCOUNTS,
  notForSpending,
  shownAccounts,
  validateAccount,
} from "./accounts";
import { createBackup, parseBackup } from "./backup";
import { budgetChange, computeBudget, type ActiveBudget } from "./budget";
import { readMessage } from "./chat";
import { heldForUtang } from "./utang";
import {
  EMPTY_PLAN,
  type Account,
  type AppData,
  type Expense,
  type Income,
  type Plan,
  type Transfer,
} from "./types";
import { lastWallet, validateTransfer, walletBalances } from "./wallets";

const today = "2026-01-10";
let n = 0;
const got = (amount: number, wallet: string, date = "2026-01-05"): Income => ({
  id: `i${n++}`,
  date,
  amount,
  note: "",
  wallet,
  createdAt: n,
});
const spent = (amount: number, wallet: string, date = today): Expense => ({
  ...got(amount, wallet, date),
  category: "Food",
});
const move = (amount: number, from: string, to: string): Transfer => ({
  id: `t${n++}`,
  date: today,
  amount,
  from,
  to,
  createdAt: n,
});
const BDO: Account = { name: "BDO", kind: "savings" };
const BPI: Account = { name: "BPI", kind: "spend" };
/** ₱1,000 in Cash and ₱20,000 in BDO savings, for ten days. */
const data = (
  over: Partial<AppData> = {},
  plan: Partial<Plan> = {},
): AppData => ({
  accounts: [BDO, BPI],
  plan: { ...EMPTY_PLAN, until: "2026-01-19", ...plan },
  incomes: [got(100_000, "Cash"), got(2_000_000, "BDO")],
  expenses: [],
  transfers: [],
  ...over,
});
const budget = (d: AppData) => computeBudget(d, today) as ActiveBudget;

describe("accountsOf", () => {
  it("adds what records use, so GoTyme and MariBank need no change", () => {
    const old = data({
      accounts: undefined,
      incomes: [got(100, "GoTyme"), got(100, "Cash")],
      expenses: [spent(100, "MariBank")],
    });
    expect(accountsOf(old)).toEqual([
      { name: "GoTyme", kind: "spend" },
      { name: "MariBank", kind: "spend" },
    ]);
    expect(
      accountsOf({
        ...old,
        accounts: [{ name: "GoTyme", kind: "savings" }],
      })[0],
    ).toEqual({ name: "GoTyme", kind: "savings" });
  });
  it("finds the ones only utang and moves use", () => {
    const utang = {
      id: "u",
      kind: "lent" as const,
      name: "Ana",
      amount: 500,
      date: today,
      createdAt: 1,
      wallet: "GoTyme",
      payments: [
        { id: "p", date: today, amount: 100, wallet: "MariBank", createdAt: 2 },
      ],
    };
    const names = (d: AppData) => accountsOf(d).map((a) => a.name);
    const none = { accounts: undefined, incomes: [] };
    expect(names(data(none, { utang: [utang] }))).toEqual([
      "GoTyme",
      "MariBank",
    ]);
    expect(
      names(data({ ...none, transfers: [move(1, "Cash", "Other")] })),
    ).toEqual(["Other"]);
  });
  it("shows a removed one only while it holds something", () => {
    const gone = { ...BPI, removed: true as const };
    expect(shownAccounts([gone], { BPI: 0 })).toEqual([]);
    expect(shownAccounts([gone], { BPI: 5 })).toEqual([gone]);
  });
});

describe("the daily amount", () => {
  it("leaves savings out and counts spending accounts", () => {
    expect(budget(data()).dailyLimit).toBe(10_000);
    expect(
      budget(data({ accounts: [{ ...BDO, kind: "spend" }] })),
    ).toMatchObject({ dailyLimit: 210_000, saved: 0 });
  });
  it("is the same as before for people without savings accounts", () => {
    const d = data({}, { savings: 5_000 });
    const plain = {
      ...d,
      accounts: undefined,
      incomes: [got(100_000, "GoTyme")],
    };
    expect(budget(plain)).toMatchObject({ moneyLeft: 95_000, saved: 5_000 });
  });
  it("never holds a goal twice", () => {
    const goals = [
      { id: "g", name: "Laptop", target: 900_000, saved: 500_000 },
    ];
    expect(budget(data({}, { goals }))).toMatchObject({
      saved: 2_000_000,
      moneyLeft: 100_000,
      unassigned: 1_500_000,
    });
    // More is planned than the savings account holds, so the rest is held from elsewhere.
    expect(budget(data({}, { goals, savings: 1_530_000 }))).toMatchObject({
      moneyLeft: 70_000,
      unassigned: 0,
    });
  });
  it("does not change when savings are spent, now or later", () => {
    const before = budget(data());
    for (const day of ["2026-01-07", today, "2026-01-15"])
      expect(
        budget(data({ expenses: [spent(50_000, "BDO", day)] })),
      ).toMatchObject({
        moneyLeft: before.moneyLeft,
        safeToday: before.safeToday,
        dailyLimit: before.dailyLimit,
        spentToday: 0,
      });
  });
  it("rises when money leaves savings and falls when it goes in", () => {
    const left = (from: string, to: string) =>
      budget(data({ transfers: [move(20_000, from, to)] })).moneyLeft;
    expect(left("BDO", "GCash")).toBe(120_000);
    expect(left("Cash", "BDO")).toBe(80_000);
    expect(left("Cash", "BPI")).toBe(100_000);
  });
  it("is what spending accounts hold, less what is held from them", () => {
    const d = data(
      {
        expenses: [spent(3_000, "Cash"), spent(7_000, "BDO")],
        transfers: [move(11_000, "BDO", "BPI"), move(2_000, "BPI", "GCash")],
      },
      {
        savings: 2_000_000,
        setAside: [{ id: "b", name: "Rent", amount: 9_000 }],
      },
    );
    const { BDO: saved = 0, ...rest } = walletBalances(d, today);
    const spendable = Object.values(rest).reduce((t, b) => t + b, 0);
    expect(budget(d).moneyLeft).toBe(
      spendable - 9_000 - Math.max(0, 2_000_000 - saved),
    );
  });
  it("tells what really changes when goals need more than savings hold", () => {
    // ₱50 of the ₱20,050 planned is held from Cash.
    const d = data({}, { savings: 2_005_000 });
    const change = (over: Partial<AppData>) =>
      budgetChange(d, { ...d, ...over }, today);
    const incomes = [...d.incomes, got(8_000, "BDO", today)];
    expect(change({ incomes })).toBe(5_000);
    expect(change({ expenses: [spent(1_000, "BDO")] })).toBe(-1_000);
    expect(change({ transfers: [move(1_000, "BDO", "Cash")] })).toBe(0);
    expect(change({ transfers: [move(1_000, "Cash", "BDO")] })).toBe(0);
    // Here ₱30 is beyond what is planned, so only the rest of ₱40 is missed.
    const more = { ...d, incomes };
    const paid = { ...more, expenses: [spent(4_000, "BDO")] };
    expect(budgetChange(more, paid, today)).toBe(-1_000);
  });
  it("does not hold money for utang that is held as savings", () => {
    const utang = [
      {
        id: "u",
        kind: "borrowed" as const,
        name: "Ana",
        amount: 30_000,
        date: "2026-01-01",
        wallet: null,
        createdAt: 0,
        payments: [],
      },
    ];
    const d = data({ incomes: [got(50_000, "BDO")] }, { utang });
    expect(heldForUtang(d, today).size).toBe(0);
    expect(budget(d).moneyLeft).toBe(0);
  });
  it("leaves savings out of the pace", () => {
    const expenses = [spent(1, "BDO"), spent(2, "Cash")];
    expect(fromDaily(expenses, data())).toEqual([expenses[1]]);
  });
});

it("never picks savings or a removed account for a new expense", () => {
  const skip = notForSpending({
    accounts: [BDO, { ...BPI, removed: true }],
  });
  const expenses = [spent(1, "GCash"), spent(1, "BPI"), spent(1, "BDO")];
  expect(lastWallet(expenses, skip)).toBe("GCash");
});

it("moves money to and from any account", () => {
  const balances = walletBalances(data(), today);
  const check = (to: string) =>
    validateTransfer({ amount: "10", from: "BDO", to }, balances).ok;
  expect(check("Cash")).toBe(true);
  expect(check("BPI")).toBe(true);
  expect(check("PayPal")).toBe(false);
});

describe("validateAccount", () => {
  const error = (text: string, accounts: Account[] = []) => {
    const r = validateAccount(text, accounts);
    return r.ok ? null : r.errors.name;
  };
  it("writes known banks as they are", () => {
    expect(validateAccount(" bdo ")).toEqual({ ok: true, value: "BDO" });
    expect(validateAccount("land bank")).toEqual({
      ok: true,
      value: "Landbank",
    });
  });
  it("refuses what is already there, but brings back a removed one", () => {
    expect(error("gcash")).toBe("You already have that one.");
    expect(error("Banco de Oro", [BDO])).toBe("You already have that one.");
    expect(validateAccount("bdo", [{ ...BDO, removed: true }])).toEqual({
      ok: true,
      value: "BDO",
    });
  });
  it("refuses empty, long and too many", () => {
    expect(error(" \u200b ")).toBe("Enter a name.");
    expect(error("x".repeat(17))).toMatch(/16 characters/);
    const many = Array.from({ length: MAX_ACCOUNTS }, (_, i) => ({
      name: `B${i}`,
      kind: "spend" as const,
    }));
    expect(error("One more", many)).toMatch(/Remove one first/);
  });
});

describe("backups", () => {
  const trip = (d: AppData) => parseBackup(createBackup(d, new Date(0)));
  it("round-trips accounts, removed ones too", () => {
    const d = data({
      accounts: [
        BDO,
        { ...BPI, removed: true },
        { name: "Coop ₱", kind: "spend", color: "teal" },
      ],
      expenses: [spent(5, "BPI")],
      transfers: [move(5, "BDO", "Coop ₱")],
    });
    expect(trip(d)).toEqual({ ok: true, data: d });
  });
  it("lists an account that only records name", () => {
    const d = data({ accounts: undefined, incomes: [got(5, "Coop")] });
    expect(trip(d)).toEqual({
      ok: true,
      data: { ...d, accounts: [{ name: "Coop", kind: "spend" }] },
    });
  });
  it("opens a file from before accounts, with GoTyme in it", () => {
    const d = data({ accounts: undefined, incomes: [got(5, "GoTyme")] });
    const text = createBackup(d, new Date(0));
    expect(JSON.parse(text)).not.toHaveProperty("accounts");
    expect(parseBackup(text)).toEqual({
      ok: true,
      data: (({ accounts: _, ...rest }) => rest)(d),
    });
  });
  it("refuses a damaged list", () => {
    const file = JSON.parse(createBackup(data({ incomes: [] }), new Date(0)));
    for (const accounts of [
      5,
      [{ ...BDO, kind: "loan" }],
      [{ ...BDO, name: "" }],
      [{ ...BDO, name: "GCash" }],
      [BDO, { ...BDO, name: "bdo" }],
      [{ ...BDO, color: "plaid" }],
      [{ ...BDO, removed: false }],
    ])
      expect(parseBackup(JSON.stringify({ ...file, accounts }))).toEqual({
        ok: false,
        errors: ["The list of bank accounts is damaged."],
      });
  });
});

describe("the chat", () => {
  const d = data({
    accounts: [
      BDO,
      { name: "Land Bank 2", kind: "spend" },
      { name: "Lunch", kind: "spend" },
      BPI,
      { name: "Security Bank", kind: "spend" },
    ],
  });
  const logged = (text: string) => {
    const r = readMessage(text, d, today);
    return r.kind === "log"
      ? r.expenses.map((e) => [e.note, e.amount, e.wallet])
      : r;
  };
  it("knows your accounts by name", () => {
    expect(logged("lunch 100 bpi")).toEqual([["Lunch", 10_000, "BPI"]]);
    expect(logged("jeep 26 from my BPI, coffee 45 gcash")).toEqual([
      ["Jeep", 2_600, "BPI"],
      ["Coffee", 4_500, "GCash"],
    ]);
    expect(logged("coffee 45 using securitybank")).toEqual([
      ["Coffee", 4_500, "Security Bank"],
    ]);
    expect(logged("coffee 45 from land bank 2")).toEqual([
      ["Coffee", 4_500, "Land Bank 2"],
    ]);
  });
  it("takes a name of your own for an account only in its place", () => {
    expect(logged("lunch 65")).toEqual([["Lunch", 6_500, "Cash"]]);
    expect(logged("coffee 45 from lunch")).toEqual([
      ["Coffee", 4_500, "Lunch"],
    ]);
  });
  it("tells what an account holds", () =>
    expect(readMessage("how much is in my bdo?", d, today)).toEqual({
      kind: "left",
      wallet: "BDO",
    }));
  it("saves nothing for a bank you have not added", () => {
    for (const text of ["lunch 100 metrobank", "lunch 100 from PNB"])
      expect(readMessage(text, d, today)).toMatchObject({
        kind: "unclear",
        text: expect.stringMatching(/^You don't have (Metrobank|PNB) here yet/),
      });
  });
  it("still knows GoTyme without an account", () =>
    expect(logged("lunch 100 gotyme")).toEqual([["Lunch", 10_000, "GoTyme"]]));
});
