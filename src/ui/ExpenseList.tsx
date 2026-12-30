import type { Expense } from "../core/types";
import { formatMoney } from "../core/money";
import { useEffect, useRef } from "react";
import { useCategoryIcon } from "./categories";
import { CheckIcon } from "./icons";
import { PopIcon } from "./PopIcon";

const HOLD_MS = 450;
/** A finger that moves further than this is scrolling. */
const STILL_PX = 10;

/** Calls `onHold` for an expense that is held down. `ended` says whether a tap was the end of a hold, which is no tap. */
function useHoldRow(onHold?: (e: Expense) => void) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef({ x: 0, y: 0 });
  const held = useRef(false);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const on = (expense: Expense) =>
    onHold && {
      onPointerDown: (e: React.PointerEvent) => {
        stop();
        held.current = false;
        if (e.button !== 0 || !e.isPrimary) return;
        start.current = { x: e.clientX, y: e.clientY };
        timer.current = setTimeout(() => {
          held.current = true;
          onHold(expense);
        }, HOLD_MS);
      },
      onPointerMove: (e: React.PointerEvent) => {
        const { x, y } = start.current;
        if (Math.hypot(e.clientX - x, e.clientY - y) > STILL_PX) stop();
      },
      onPointerUp: stop,
      onPointerCancel: stop,
      onPointerLeave: stop,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  const ended = (detail: number) => {
    const was = held.current && detail !== 0;
    held.current = false;
    return was;
  };
  return { on, ended };
}

export function ExpenseList({
  expenses,
  onEdit,
  onHold,
  chosen,
}: {
  expenses: Expense[];
  /** A tap, which also chooses or leaves out while choosing. */
  onEdit: (e: Expense) => void;
  onHold?: (e: Expense) => void;
  /** The ids that are chosen, only while choosing. */
  chosen?: ReadonlySet<string>;
}) {
  const hold = useHoldRow(onHold);
  const iconOf = useCategoryIcon();
  return (
    <ul>
      {expenses.map((e, i) => {
        const on = chosen?.has(e.id) ?? false;
        return (
          <li key={e.id} className="border-line not-first:border-t">
            <button
              type="button"
              aria-pressed={chosen && on}
              {...hold.on(e)}
              onClick={({ detail }) => !hold.ended(detail) && onEdit(e)}
              className={`flex min-h-[60px] w-full items-center gap-3 rounded-2xl px-2 py-2.5 text-left active:bg-well ${onHold ? "select-none [-webkit-touch-callout:none]" : ""} ${on ? "bg-tint" : ""}`}
            >
              <span
                className={`grid size-9 shrink-0 place-items-center rounded-xl ${on ? "bg-fill text-on-fill" : "bg-tile text-white"}`}
              >
                <PopIcon
                  icon={on ? CheckIcon : iconOf(e.category)}
                  size={18}
                  pop={on}
                  delay={chosen ? 0 : Math.min(i, 6) * 0.05}
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {e.note || e.category}
                </span>
                <span className="block text-sm text-soft">
                  {e.note ? `${e.category}, ${e.wallet}` : e.wallet}
                </span>
              </span>
              <span className="font-display text-lg font-bold tabular-nums">
                {formatMoney(e.amount)}
              </span>
              {!chosen && <span className="sr-only">Edit</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
