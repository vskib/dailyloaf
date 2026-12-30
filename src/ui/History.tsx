import { useEffect, useMemo, useState } from "react";
import { accountsOf } from "../core/accounts";
import { firstDay, isCounted, sum } from "../core/budget";
import { addDays, formatDay } from "../core/dates";
import { centavosToInput, formatMoney } from "../core/money";
import { CATEGORIES, WALLETS, type AppData, type Expense } from "../core/types";
import { Refused } from "../core/refused";
import { deleteExpenses, takeBack } from "../db";
import { ExpenseList } from "./ExpenseList";
import { Guide } from "./Guide";
import { SearchIcon } from "./icons";
import { Mascot } from "./Mascot";
import { SelectionBar } from "./SelectionBar";
import { useOnce } from "./useOnce";

const PAGE = 30;

const PERIODS: { label: string; from: (today: string) => string }[] = [
  { label: "Any time", from: () => "" },
  { label: "7 days", from: (today) => addDays(today, -6) },
  { label: "30 days", from: (today) => addDays(today, -29) },
  { label: "This month", from: (today) => `${today.slice(0, 7)}-01` },
];

function groupByDate(expenses: Expense[]): [string, Expense[]][] {
  const groups = new Map<string, Expense[]>();
  for (const e of expenses) {
    const group = groups.get(e.date);
    if (group) group.push(e);
    else groups.set(e.date, [e]);
  }
  return [...groups];
}

export function History({
  data,
  today,
  onEdit,
  onSelecting,
}: {
  data: AppData;
  today: string;
  onEdit: (e: Expense) => void;
  /** Whether expenses are being chosen, when the tabs make room for the bar. */
  onSelecting: (selecting: boolean) => void;
}) {
  const { expenses } = data;
  const [shown, setShown] = useState(PAGE);
  const [search, setSearch] = useState("");
  const [picked, setCategory] = useState("");
  const categories = useMemo(() => {
    const used = new Set(expenses.map((e) => e.category));
    const own = (data.categories ?? []).filter(
      (c) => !c.removed || used.has(c.name),
    );
    return [...CATEGORIES, ...own.map((c) => c.name)];
  }, [expenses, data.categories]);
  // One that was renamed or removed meanwhile no longer filters anything.
  const category = categories.includes(picked) ? picked : "";
  const banks = useMemo(() => {
    const used = new Set(expenses.map((e) => e.wallet));
    return accountsOf(data)
      .filter((a) => !a.removed || used.has(a.name))
      .map((a) => a.name);
  }, [expenses, data]);
  const [pickedWallet, setWallet] = useState("");
  const wallet =
    (WALLETS as readonly string[]).includes(pickedWallet) ||
    banks.includes(pickedWallet)
      ? pickedWallet
      : "";
  const [period, setPeriod] = useState(0);
  const filtering =
    search.trim() !== "" || category !== "" || wallet !== "" || period !== 0;
  const matches = useMemo(() => {
    const words = search.trim().toLowerCase();
    const from = PERIODS[period]!.from(today);
    return expenses.filter(
      (e) =>
        (!category || e.category === category) &&
        (!wallet || e.wallet === wallet) &&
        (period === 0 || (e.date >= from && e.date <= today)) &&
        `${e.note} ${e.category} ${e.wallet} ${centavosToInput(e.amount)}`
          .toLowerCase()
          .includes(words),
    );
  }, [expenses, search, category, wallet, period, today]);
  const reset = () => {
    setSearch("");
    setCategory("");
    setWallet("");
    setPeriod(0);
  };
  const groups = useMemo(() => groupByDate(matches), [matches]);

  /** Ids in the order they were chosen, or null while not choosing. */
  const [picks, setPicks] = useState<string[] | null>(null);
  const selecting = picks !== null;
  useEffect(() => {
    if (!selecting) return;
    onSelecting(true);
    return () => onSelecting(false);
  }, [selecting, onSelecting]);
  // Only what can be seen: a filter or the chat may have taken some away since.
  const chosen = useMemo(() => {
    const seen = new Map(
      groups
        .slice(0, shown)
        .flatMap(([, items]) => items.map((e) => [e.id, e])),
    );
    return (picks ?? []).flatMap((id) => seen.get(id) ?? []);
  }, [picks, groups, shown]);
  const chosenIds = useMemo(() => new Set(chosen.map((e) => e.id)), [chosen]);
  const toggle = ({ id }: Expense) =>
    setPicks(
      chosenIds.has(id)
        ? [...chosenIds].filter((other) => other !== id)
        : [...chosenIds, id],
    );
  const once = useOnce();
  const removeChosen = () =>
    void once(
      async () => {
        const changes = await deleteExpenses([...chosenIds]);
        setPicks(null);
        return async () => {
          if (!(await takeBack(changes)))
            throw new Refused("These expenses have changed since.");
        };
      },
      chosen.length === 1
        ? "Expense deleted"
        : `${chosen.length} expenses deleted`,
    );

  return (
    <div className="wide:mx-auto wide:w-full wide:max-w-2xl px-4">
      {expenses.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          <label className="relative col-span-3">
            <span className="sr-only">Search expenses</span>
            <SearchIcon
              size={18}
              className="absolute top-[15px] left-3.5 text-soft"
            />
            <input
              type="search"
              placeholder="Search a note or amount"
              value={search}
              maxLength={60}
              onChange={(e) => setSearch(e.target.value)}
              className="field !bg-card !pl-10"
            />
          </label>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="field min-w-0 !bg-card !px-2"
          >
            <option value="">Type</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Wallet"
            value={wallet}
            onChange={(e) => setWallet(e.target.value)}
            className="field min-w-0 !bg-card !px-2"
          >
            <option value="">Wallet</option>
            <optgroup label="Cash and e-wallets">
              {WALLETS.map((w) => (
                <option key={w}>{w}</option>
              ))}
            </optgroup>
            {banks.length > 0 && (
              <optgroup label="Bank accounts">
                {banks.map((w) => (
                  <option key={w}>{w}</option>
                ))}
              </optgroup>
            )}
          </select>
          <select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(Number(e.target.value))}
            className="field min-w-0 !bg-card !px-2"
          >
            {PERIODS.map(({ label }, i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}
      {expenses.length > 0 && (
        <div className="mt-2 flex min-h-11 items-center gap-1 px-1">
          {filtering && (
            <p role="status" className="min-w-0 text-soft">
              {matches.length === 0
                ? "No expenses match."
                : `${matches.length} found, ${formatMoney(sum(matches))} in total`}
            </p>
          )}
          <span className="flex-1" />
          {filtering && (
            <button
              type="button"
              onClick={reset}
              className="h-11 shrink-0 px-2 font-bold text-accent"
            >
              Clear
            </button>
          )}
          {!selecting && matches.length > 0 && (
            <button
              type="button"
              onClick={() => setPicks([])}
              className="h-11 shrink-0 px-2 font-bold text-accent"
            >
              Select
            </button>
          )}
        </div>
      )}
      {/* Below the filters, so the search box never moves while typing. */}
      {expenses.length > 0 && matches.length === 0 && (
        <div className="mt-6">
          <Guide
            tip={{
              mood: "think",
              text: "I can't find that. Try fewer words, or tap Clear.",
            }}
          />
        </div>
      )}
      {expenses.length === 0 && (
        <div className="mt-10 text-center">
          <Mascot pose="sleep" className="mx-auto w-40" />
          <p className="mt-4 text-lg font-semibold">No expenses yet</p>
          <p className="text-soft">
            Tap the plus button to log your first one.
          </p>
        </div>
      )}
      <div className="mt-2 space-y-6">
        {groups.slice(0, shown).map(([date, items]) => (
          <section key={date}>
            <div className="flex items-baseline justify-between gap-3 px-2 pb-2">
              <h2 className="font-bold">
                {date === today ? "Today" : formatDay(date)}
              </h2>
              <p className="font-semibold text-soft">
                <span className="sr-only">Total </span>
                {formatMoney(sum(items))}
              </p>
            </div>
            {firstDay(data) !== null && !isCounted(date, data) && (
              <p className="px-2 pb-2 text-sm text-soft">
                Not counted. This is before the first money you added.
              </p>
            )}
            <div className="rounded-[20px] bg-card shadow-card px-3 py-1">
              <ExpenseList
                expenses={items}
                onEdit={selecting ? toggle : onEdit}
                onHold={selecting ? toggle : (e) => setPicks([e.id])}
                chosen={selecting ? chosenIds : undefined}
              />
            </div>
          </section>
        ))}
      </div>
      {groups.length > shown && (
        <button
          type="button"
          onClick={() => setShown(shown + PAGE)}
          className="mt-4 h-12 w-full rounded-full bg-tint font-bold text-accent"
        >
          Show earlier days
        </button>
      )}
      {selecting && (
        <SelectionBar
          chosen={chosen}
          onCancel={() => setPicks(null)}
          onDelete={removeChosen}
        />
      )}
    </div>
  );
}
