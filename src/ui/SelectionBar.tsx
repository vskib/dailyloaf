import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import { sum } from "../core/budget";
import { formatMoney } from "../core/money";
import type { Expense } from "../core/types";
import { useCategoryIcon } from "./categories";
import { FitText } from "./FitText";
import { CloseIcon, DeleteIcon } from "./icons";

/** In the place of the tabs while expenses are being chosen. The icons of the last three are stacked, the newest on top. */
export function SelectionBar({
  chosen,
  onCancel,
  onDelete,
}: {
  /** In the order they were chosen. */
  chosen: Expense[];
  onCancel: () => void;
  onDelete: () => void;
}) {
  const iconOf = useCategoryIcon();
  // Outside the page, which moves when it opens. Something fixed inside it would move along.
  return createPortal(
    <motion.div
      role="group"
      aria-label="Selected expenses"
      initial={{ y: 30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 480, damping: 32 }}
      className="fixed inset-x-4 bottom-[max(calc(env(safe-area-inset-bottom)-14px),20px)] z-30 mx-auto flex h-[66px] max-w-[408px] items-center gap-2 glass rounded-[26px] px-2.5 text-white low:bottom-2 low:h-[50px]"
    >
      {chosen.length > 0 && (
        <span aria-hidden data-stack className="flex shrink-0">
          <AnimatePresence initial={false} mode="popLayout">
            {chosen.slice(-3).map((e) => {
              const Icon = iconOf(e.category);
              return (
                <motion.span
                  key={e.id}
                  layout
                  initial={{ y: -26, scale: 0.4, opacity: 0 }}
                  animate={{ y: 0, scale: 1, opacity: 1 }}
                  exit={{ scale: 0.4, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 480, damping: 26 }}
                  className="grid size-9 place-items-center rounded-xl bg-white text-black shadow-[0_0_0_2px_#1f1f1f] not-first:-ml-5"
                >
                  <Icon size={18} />
                </motion.span>
              );
            })}
          </AnimatePresence>
        </span>
      )}
      <p role="status" className="min-w-0 flex-1 pl-1 leading-tight">
        {chosen.length === 0 ? (
          <span className="text-sm font-semibold">Tap expenses to select</span>
        ) : (
          <>
            <span className="block text-sm font-semibold whitespace-nowrap">
              {chosen.length} selected
            </span>
            <FitText
              as="span"
              text={formatMoney(sum(chosen))}
              max={16}
              min={11}
              className="block font-display font-bold whitespace-nowrap tabular-nums"
            />
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onCancel}
        className="press grid h-11 min-w-10 shrink-0 place-items-center rounded-full px-1.5 font-bold focus-visible:outline-white"
      >
        <span className="max-[359px]:sr-only">Cancel</span>
        <span aria-hidden className="min-[360px]:hidden">
          <CloseIcon size={20} />
        </span>
      </button>
      <button
        type="button"
        disabled={chosen.length === 0}
        onClick={onDelete}
        className="press h-11 shrink-0 rounded-full bg-[#bf2237] px-4 font-bold focus-visible:outline-white disabled:opacity-40 max-[359px]:px-3"
      >
        <span className="max-[359px]:sr-only">Delete</span>
        <span aria-hidden className="min-[360px]:hidden">
          <DeleteIcon size={20} />
        </span>
      </button>
    </motion.div>,
    document.body,
  );
}
