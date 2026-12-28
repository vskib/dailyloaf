import { motion } from "motion/react";
import {
  AddIcon,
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
  { id: "dashboard", label: "Insights", icon: DashboardIcon },
  { id: "history", label: "History", icon: HistoryIcon },
  { id: "money", label: "Money", icon: WalletIcon },
];

const EASE =
  "duration-[400ms] ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none";
/** How far each tab goes to be inside the add button, in its own widths. */
const FOLD = ["165%", "80%", "-80%", "-165%"];
/** How far each tab is from the first one: tab widths, and past the 72px add button for the last two. */
const PLACE = ["0%", "100%", "200% + 72px", "300% + 72px"];

/** The bottom of a cat's paw. */
const PawIcon: Icon = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="currentColor">
    <ellipse
      cx="6.6"
      cy="17"
      rx="3.4"
      ry="4.6"
      transform="rotate(-24 6.6 17)"
    />
    <ellipse
      cx="13.4"
      cy="9.4"
      rx="3.6"
      ry="5"
      transform="rotate(-8 13.4 9.4)"
    />
    <ellipse
      cx="22.6"
      cy="9.4"
      rx="3.6"
      ry="5"
      transform="rotate(8 22.6 9.4)"
    />
    <ellipse
      cx="29.4"
      cy="17"
      rx="3.4"
      ry="4.6"
      transform="rotate(24 29.4 17)"
    />
    <path d="M18 16.5c3.6 0 5.4 2.7 7.2 5 1.9 2.4 2.5 4 1.9 6-.8 2.7-3.4 3.3-5.6 2.7-1.3-.4-2.3-.7-3.5-.7s-2.2.3-3.5.7c-2.2.6-4.8 0-5.6-2.7-.6-2 0-3.6 1.9-6 1.8-2.3 3.6-5 7.2-5Z" />
  </svg>
);

/** A floating bar with a round add button in its middle. Reading down the page folds the tabs into the button,
 *  which becomes a paw. Tapping the paw, scrolling up a little or reaching either end of the page brings them back. */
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
  const at = TABS.findIndex(({ id }) => id === tab);
  return (
    <div
      data-bar
      className="pointer-events-none fixed inset-x-4 bottom-[max(calc(env(safe-area-inset-bottom)-14px),20px)] z-30 mx-auto h-[66px] max-w-[408px] low:bottom-2 low:h-[50px] low:max-w-[330px]"
    >
      <span
        data-pill
        aria-hidden
        className={`absolute inset-0 glass rounded-[26px] transition-[scale,opacity] ${EASE} ${small ? "scale-x-[0.18] scale-y-75 opacity-0" : ""}`}
      />
      <nav
        aria-label="Main"
        inert={small}
        className="absolute inset-0 grid grid-cols-[1fr_1fr_72px_1fr_1fr] px-1.5"
      >
        {/* Slides to the tab that is open: black in light mode, white in dark mode. */}
        <span
          data-indicator
          aria-hidden
          style={{
            translate: `calc(${PLACE[at]}${small ? ` + ${FOLD[at]}` : ""})`,
            scale: small ? "0.3" : undefined,
          }}
          className={`absolute inset-y-[5px] left-1.5 w-[calc((100%-84px)/4)] rounded-[21px] bg-black transition-[translate,scale,opacity] dark:bg-white ${EASE} ${small ? "opacity-0" : ""}`}
        />
        {TABS.map(({ id, label, icon }, i) => {
          const on = tab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={on ? "page" : undefined}
              onClick={() => onTab(id)}
              style={small ? { translate: FOLD[i], scale: "0.3" } : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-[20px] text-xs leading-none font-semibold transition-[translate,scale,opacity,color] focus-visible:outline-white ${EASE} ${i === 2 ? "col-start-4" : ""} ${small ? "opacity-0" : "pointer-events-auto"} ${on ? "text-white dark:text-black" : "text-[#d2d2d2]"}`}
            >
              <PopIcon icon={icon} size={22} />
              <span className="low:sr-only">{label}</span>
            </button>
          );
        })}
      </nav>
      {/* One button, so a keyboard keeps its place when it changes. */}
      <motion.button
        type="button"
        aria-label={small ? "Show the tabs" : "Add expense"}
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 500, damping: 14 }}
        onClick={small ? showTabs : onAdd}
        className={`pointer-events-auto absolute top-[5px] left-1/2 -ml-[28px] grid size-[56px] low:top-[3px] low:-ml-[22px] low:size-11 place-items-center rounded-full focus-visible:outline-white ${small ? "glass text-white" : "bg-white text-black"}`}
      >
        <PopIcon
          icon={small ? PawIcon : AddIcon}
          size={small ? 34 : 27}
          pop={small}
        />
      </motion.button>
    </div>
  );
}
