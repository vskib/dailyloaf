import { useState, type FormEvent } from "react";
import { amountsByWeekday, computeBudget } from "../core/budget";
import { KIND_NAMES, SAME_DAYS, WEEK } from "../core/days";
import { formatMoney } from "../core/money";
import {
  DAY_KINDS,
  EMPTY_PLAN,
  type AppData,
  type DayKind,
} from "../core/types";
import { setPlan } from "../db";
import { SheetHeader } from "./Sheet";
import { useOnce } from "./useOnce";

/** Marks each weekday Less, Normal or More, and shows what each would get. Nothing is kept until Save. */
export function DaysForm({
  data,
  today,
  onClose,
}: {
  data: AppData;
  today: string;
  onClose: () => void;
}) {
  const plan = data.plan ?? EMPTY_PLAN;
  const [days, setDays] = useState<DayKind[]>([...(plan.days ?? SAME_DAYS)]);
  const once = useOnce();
  const amounts = amountsByWeekday(
    computeBudget({ ...data, plan: { ...plan, days } }, today),
    today,
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void once(() => setPlan({ days }), "Days saved", onClose);
  };
  return (
    <form onSubmit={submit} noValidate>
      <SheetHeader title="How much each day needs" />
      <ul className="mt-3 space-y-2">
        {WEEK.map(({ day, short, name }) => (
          <li
            key={day}
            className="grid min-h-11 grid-cols-[5.5rem_1fr] items-center gap-2"
          >
            <span>
              <span className="block leading-tight font-semibold">{short}</span>
              {amounts[day] !== null && (
                <span className="block text-sm leading-tight text-soft">
                  {formatMoney(amounts[day]!)}
                </span>
              )}
            </span>
            <span
              role="group"
              aria-label={name}
              className="grid grid-cols-3 gap-1.5"
            >
              {DAY_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={days[day] === kind}
                  onClick={() =>
                    setDays(days.map((k, i) => (i === day ? kind : k)))
                  }
                  className="h-11 rounded-2xl bg-well text-sm font-semibold aria-pressed:bg-collar aria-pressed:text-collar-ink"
                >
                  {KIND_NAMES[kind]}
                </button>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <button
        type="submit"
        className="mt-4 h-14 w-full rounded-full bg-collar font-display text-lg font-bold text-collar-ink"
      >
        Save
      </button>
      {days.some((kind) => kind !== "normal") && (
        <button
          type="button"
          onClick={() => setDays([...SAME_DAYS])}
          className="mt-2 h-11 w-full font-semibold text-accent"
        >
          Make all days the same
        </button>
      )}
    </form>
  );
}
