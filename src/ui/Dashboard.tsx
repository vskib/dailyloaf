import { motion } from "motion/react";
import { useMemo, useState, type PointerEvent } from "react";
import { fromDaily } from "../core/accounts";
import { computeBudget, sum, type Budget } from "../core/budget";
import { formatDay } from "../core/dates";
import { dashboardSays } from "../core/guide";
import {
  daysShort,
  spendingReport,
  type Pace,
  type SpendingReport,
} from "../core/insights";
import { formatMoney } from "../core/money";
import { WALLETS, type AppData, type Wallet } from "../core/types";
import { heldForUtang } from "../core/utang";
import { walletBalances } from "../core/wallets";
import { useCategoryIcon } from "./categories";
import { FitText } from "./FitText";
import { Guide } from "./Guide";
import { WaitingIcon } from "./icons";
import { Mascot } from "./Mascot";
import { PopIcon } from "./PopIcon";
import { Ring, ringColor } from "./Ring";
import { useAccounts, WalletBadge } from "./wallets";

const RANGES = [7, 30];

interface Props {
  data: AppData;
  today: string;
  onWallet: (wallet: Wallet) => void;
}

export function Dashboard({ data, today, onWallet }: Props) {
  const { expenses, incomes } = data;
  const budget = useMemo(() => computeBudget(data, today), [data, today]);
  const balances = useMemo(() => walletBalances(data, today), [data, today]);
  const { shown } = useAccounts();
  const [length, setLength] = useState(7);
  const iconOf = useCategoryIcon();
  const report = useMemo(
    () => spendingReport(expenses, today, length),
    [expenses, today, length],
  );
  const pace = useMemo(
    () => spendingReport(fromDaily(expenses, data), today, 7),
    [expenses, data, today],
  );
  const arrived = sum(
    incomes.filter((i) => i.date >= report.days[0]!.date && i.date <= today),
  );
  const tip = dashboardSays(data, today);
  const change = report.total - report.previousTotal;

  return (
    <div className="wide:mx-auto wide:w-full wide:max-w-[1016px] space-y-4 px-4 pt-3">
      {tip && <Guide tip={tip} />}
      <div className="grid grid-cols-1 gap-4 wide:grid-cols-2 wide:items-start">
        <section className="rounded-[20px] bg-card shadow-card p-5">
          <h2 className="font-sans font-semibold text-soft">All your money</h2>
          <p className="font-display text-4xl font-bold break-words">
            {formatMoney(Object.values(balances).reduce((t, b) => t + b, 0))}
          </p>
          {budget.status !== "no-money" && (
            <Split
              budget={budget}
              utang={[...heldForUtang(data, today).values()].reduce(
                (t, held) => t + held,
                0,
              )}
            />
          )}
          <Forecast budget={budget} pace={pace} />
          {[
            { title: "Cash and e-wallets", names: [...WALLETS] as Wallet[] },
            { title: "Bank accounts", names: shown.map((a) => a.name) },
          ].map(
            ({ title, names }) =>
              names.length > 0 && (
                <div key={title} className="mt-4 border-t border-line pt-3">
                  <h3 className="text-sm font-semibold text-soft">{title}</h3>
                  <div className="grid grid-cols-2 gap-x-4">
                    {names.map((wallet) => {
                      const holds = balances[wallet] ?? 0;
                      return (
                        <button
                          key={wallet}
                          type="button"
                          onClick={() => onWallet(wallet)}
                          className="flex min-w-0 items-center gap-2.5 rounded-2xl py-2 text-left"
                        >
                          <WalletBadge wallet={wallet} />
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm break-words text-soft">
                              {wallet}
                            </span>
                            <FitText
                              as="span"
                              text={formatMoney(holds)}
                              max={16}
                              min={11}
                              className={`block font-display font-bold break-words tabular-nums ${holds < 0 ? "text-bad" : ""}`}
                            />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ),
          )}
        </section>

        <section className="rounded-[20px] bg-card shadow-card p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold">Spending</h2>
            <div
              role="group"
              aria-label="Range"
              className="flex rounded-full bg-well p-1"
            >
              {RANGES.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={length === n}
                  aria-label={`Last ${n} days`}
                  onClick={() => setLength(n)}
                  className="h-11 rounded-full px-4 text-sm font-semibold text-soft aria-pressed:bg-card aria-pressed:text-ink"
                >
                  {n} days
                </button>
              ))}
            </div>
          </div>
          {report.total === 0 ? (
            <div className="py-6 text-center">
              {!tip && <Mascot pose="sleep" className="mx-auto mb-4 w-40" />}
              <p className="text-lg font-semibold">
                No spending in the last {length} days
              </p>
              <p className="text-soft">
                Log an expense to see where your money goes.
              </p>
            </div>
          ) : (
            <>
              <div className="mt-3 flex items-center justify-between gap-4">
                <p className="min-w-0 font-display text-4xl font-bold break-words">
                  {formatMoney(report.total)}
                </p>
                <Ring categories={report.categories} />
              </div>
              <p className="mt-1 text-soft">
                About {formatMoney(report.average)} a day.{" "}
                {report.hasPrevious &&
                  (change === 0
                    ? `The same as the ${length} days before.`
                    : `${formatMoney(Math.abs(change))} ${change < 0 ? "less" : "more"} than the ${length} days before.`)}
              </p>
              <DayBars key={length} days={report.days} />
              <ul className="mt-5 border-t border-line pt-1">
                {report.categories.map(({ category, amount, percent }) => {
                  return (
                    <li
                      key={category}
                      className="flex min-h-[52px] items-center gap-3"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile text-white">
                        <PopIcon icon={iconOf(category)} size={18} />
                      </span>
                      {/* A huge amount moves under the name instead of widening the page. */}
                      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                        <span className="font-semibold">
                          <span
                            aria-hidden
                            data-color
                            className={`mr-1.5 inline-block size-2.5 rounded-full ${ringColor(category)}`}
                          />
                          {category}{" "}
                          <span className="text-sm font-normal text-soft">
                            {percent}%
                          </span>
                        </span>
                        <span className="font-display text-lg font-bold tabular-nums">
                          {formatMoney(amount)}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {arrived > 0 && (
                <p className="mt-2 border-t border-line pt-3 text-soft">
                  {formatMoney(arrived)} came in over the same days.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

type ActiveMoney = Exclude<Budget, { status: "no-money" }>;

/** How the money you hold divides between spending, bills, savings and paying back utang. */
function Split({ budget, utang }: { budget: ActiveMoney; utang: number }) {
  const parts = [
    {
      label: "To spend",
      amount: budget.moneyLeft,
      color: "bg-fill",
    },
    {
      label: "Bills",
      amount: budget.held - budget.saved - utang,
      color: "bg-[#2a78d6] dark:bg-[#3987e5]",
    },
    {
      label: "Savings",
      amount: budget.saved,
      color: "bg-[#1baf7a] dark:bg-[#199e70]",
    },
    ...(utang > 0
      ? [
          {
            label: "Utang",
            amount: utang,
            color: "bg-[#9b51c9] dark:bg-[#a865d3]",
          },
        ]
      : []),
  ];
  return (
    <div className="mt-3">
      {budget.moneyLeft >= 0 && budget.received > budget.spent && (
        <div
          aria-hidden
          className="flex h-3 gap-0.5 overflow-hidden rounded-full"
        >
          {parts
            .filter((p) => p.amount > 0)
            .map((p) => (
              <motion.span
                key={p.label}
                data-color
                className={`min-w-1 ${p.color}`}
                initial={{ flexGrow: 0 }}
                animate={{ flexGrow: p.amount }}
                style={{ flexBasis: 0 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
              />
            ))}
        </div>
      )}
      <dl
        className={`mt-3 grid gap-2 ${utang > 0 ? "grid-cols-2" : "grid-cols-3"}`}
      >
        {parts.map((p) => (
          <div key={p.label} className="min-w-0">
            <dt className="flex items-center gap-1.5 text-sm text-soft">
              <span
                aria-hidden
                data-color
                className={`size-2.5 shrink-0 rounded-full ${p.color}`}
              />
              {p.label}
            </dt>
            <dd>
              <FitText
                as="span"
                text={formatMoney(p.amount)}
                max={16}
                min={11}
                className={`block font-display font-bold break-words tabular-nums ${p.amount < 0 ? "text-bad" : ""}`}
              />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Whether the money lasts at the pace of the past week. Not there until a few days are logged. */
function Forecast({ budget, pace }: { budget: Budget; pace: Pace }) {
  const short = daysShort(budget, pace);
  if (budget.status !== "active" || short === null) return null;
  const plural = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
  return (
    <div className="mt-4 flex gap-2.5 border-t border-line pt-4">
      <WaitingIcon
        size={20}
        className={`mt-0.5 shrink-0 ${short > 0 ? "text-bad" : "text-soft"}`}
      />
      <div>
        <p className={`font-semibold ${short > 0 ? "text-bad" : ""}`}>
          {short > 0
            ? `Your money may run out ${plural(short)} early.`
            : `Your money should last until ${formatDay(budget.until, "short")}.`}
        </p>
        <p className="text-sm text-soft">
          Based on {formatMoney(pace.average)} a day, your average{" "}
          {pace.trackedDays < 7
            ? `over the last ${pace.trackedDays} days`
            : "this past week"}
          .
        </p>
      </div>
    </div>
  );
}

/** One bar per day. Touch or slide across it to read any day; each bar is also a labeled button. */
function DayBars({ days }: { days: SpendingReport["days"] }) {
  const [selected, setSelected] = useState(days.length - 1);
  const most = Math.max(...days.map((d) => d.amount));
  const day = days[selected]!;

  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const index = Math.floor(
      ((event.clientX - box.left) / box.width) * days.length,
    );
    setSelected(Math.min(days.length - 1, Math.max(0, index)));
  };

  return (
    <div className="mt-4">
      <p className="text-sm" aria-live="polite">
        <span className="font-bold">{formatMoney(day.amount)}</span>{" "}
        <span className="text-soft">on {formatDay(day.date)}</span>
      </p>
      <div
        onPointerDown={point}
        onPointerMove={point}
        className="mt-2 flex h-32 touch-pan-y items-end border-b border-line"
      >
        {days.map(({ date, amount }, i) => (
          <button
            key={date}
            type="button"
            aria-label={`${formatDay(date)}: ${formatMoney(amount)}`}
            aria-pressed={i === selected}
            onFocus={() => setSelected(i)}
            className="flex h-full flex-1 items-end justify-center"
          >
            <motion.span
              className={`w-[calc(100%-2px)] max-w-6 rounded-t-[4px] ${i === selected ? "bg-accent" : "bg-fill/45"}`}
              initial={{ height: 0 }}
              animate={{
                height: amount
                  ? `${Math.max(3, (amount * 100) / most)}%`
                  : "0%",
              }}
              transition={{
                type: "spring",
                stiffness: 200,
                damping: 22,
                delay: Math.min(i * 0.02, 0.3),
              }}
            />
          </button>
        ))}
      </div>
      <div
        className="mt-1.5 flex justify-between text-xs text-soft"
        aria-hidden
      >
        {days.length <= 7
          ? days.map(({ date }) => (
              <span key={date} className="flex-1 text-center">
                {formatDay(date).slice(0, 3)}
              </span>
            ))
          : [days[0]!, days[days.length - 1]!].map(({ date }) => (
              <span key={date}>{formatDay(date, "short")}</span>
            ))}
      </div>
    </div>
  );
}
