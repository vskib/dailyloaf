import { motion } from "motion/react";
import {
  DashboardIcon,
  HistoryIcon,
  HomeIcon,
  WalletIcon,
  type Icon,
} from "./icons";
import { PopIcon } from "./PopIcon";
import { useReadingDown } from "./useScroll";

export type Tab = "today" | "dashboard" | "history" | "money";
/** From left to right, with the add button in the middle. */
export const TABS: { id: Tab; label: string; icon: Icon }[] = [
  { id: "today", label: "Today", icon: HomeIcon },
  { id: "history", label: "History", icon: HistoryIcon },
  { id: "dashboard", label: "Insights", icon: DashboardIcon },
  { id: "money", label: "Money", icon: WalletIcon },
];

const EASE =
  "duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
/** How far each tab goes to be inside the add button, in its own widths. */
const FOLD = ["165%", "80%", "-80%", "-165%"];

/** A floating bar with the cat-eared add button in its middle. Reading down the page folds the tabs into the button; scrolling up a
 *  little or reaching either end of the page brings them back. */
export function TabBar({
  tab,
  onTab,
  onAdd,
}: {
  tab: Tab;
  onTab: (tab: Tab) => void;
  onAdd: () => void;
}) {
  const [small, showTabs] = useReadingDown(tab);
  return (
    <div
      data-bar
      className="pointer-events-none fixed inset-x-4 bottom-[max(calc(env(safe-area-inset-bottom)-14px),20px)] z-30 mx-auto h-[66px] max-w-[408px]"
    >
      <span
        data-pill
        aria-hidden
        className={`absolute inset-0 rounded-[26px] bg-bar shadow-[0_10px_28px_rgb(0_0_0/0.2)] transition-[scale,opacity] ${EASE} ${small ? "scale-x-[0.18] scale-y-75 opacity-0" : ""}`}
      />
      <nav
        aria-label="Main"
        inert={small}
        className="absolute inset-0 grid grid-cols-[1fr_1fr_72px_1fr_1fr] px-1.5"
      >
        {TABS.map(({ id, label, icon }, i) => {
          const on = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={on ? "page" : undefined}
              onClick={() => onTab(id)}
              style={small ? { translate: FOLD[i], scale: "0.3" } : undefined}
              className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] text-xs leading-none font-semibold transition-[translate,scale,opacity,color] focus-visible:outline-[#ffa35c] ${EASE} ${i === 2 ? "col-start-4" : ""} ${small ? "opacity-0" : "pointer-events-auto"} ${on ? "text-[#ffa35c]" : "text-white"}`}
            >
              <PopIcon icon={icon} size={22} />
              {label}
            </button>
          );
        })}
      </nav>
      <motion.button
        type="button"
        aria-label="Add expense"
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
        onClick={onAdd}
        className="pointer-events-auto absolute -top-[22px] left-1/2 -ml-9 h-[78px] w-[72px] rounded-[30px]"
      >
        <svg
          viewBox="0 0 72 78"
          aria-hidden
          className={`block size-full transition-[filter] ${EASE} ${small ? "drop-shadow-[0_6px_9px_rgb(0_0_0/0.3)]" : ""}`}
        >
          <path
            d="M8 36 9 9Q10 2 16 6L29 14H43L56 6Q62 2 63 9L64 36A29 29 0 1 1 8 36Z"
            className="fill-collar stroke-bar"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <path
            d="M36 31V57M23 44H49"
            className="stroke-collar-ink"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>
      </motion.button>
      {/* For a keyboard or a screen reader, which do not scroll. */}
      {small && (
        <button
          type="button"
          onClick={showTabs}
          className="pointer-events-auto sr-only bottom-full left-1/2 mb-8 -translate-x-1/2 rounded-full bg-bar px-4 font-semibold whitespace-nowrap text-white focus:not-sr-only focus:absolute focus:h-11"
        >
          Show the tabs
        </button>
      )}
    </div>
  );
}
