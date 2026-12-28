import { motion } from "motion/react";
import { useContext } from "react";
import { useCat } from "./cat";
import { CatFace } from "./CatFace";
import { SettingsIcon, StreakIcon, UpdateIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { UpdateContext } from "./update";

/** The streak, an update that waits, and Settings. In the color of the text around them. */
export function TopButtons({
  streak = 0,
  onStreak,
  onSettings,
}: {
  /** Days in a row. Left out below 2. */
  streak?: number;
  onStreak?: () => void;
  onSettings: () => void;
}) {
  const update = useContext(UpdateContext);
  return (
    <div className="flex h-11 items-center">
      {streak > 1 && (
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={onStreak}
          className="flex h-11 min-w-11 items-center justify-center gap-1 rounded-full px-1.5 font-display text-lg font-bold"
        >
          <PopIcon icon={StreakIcon} size={22} pop={streak} />
          {streak}
          <span className="sr-only">days in a row logged. See badges</span>
        </motion.button>
      )}
      {update.waiting && (
        <motion.button
          type="button"
          aria-label="Update the app"
          whileTap={{ scale: 0.88 }}
          onClick={update.offer}
          className="grid size-11 place-items-center"
        >
          <span className="grid size-8 place-items-center rounded-full bg-bar text-[#ffa35c]">
            <PopIcon icon={UpdateIcon} size={20} />
          </span>
        </motion.button>
      )}
      <motion.button
        type="button"
        aria-label="Settings"
        whileTap={{ scale: 0.88 }}
        onClick={onSettings}
        className="grid size-11 place-items-center rounded-full"
      >
        <PopIcon icon={SettingsIcon} size={23} />
      </motion.button>
    </div>
  );
}

/** Opens the chat from anywhere the cat's bubble is not in sight. It stays while the page moves under it. */
export function ChatFace({
  onChat,
  className,
}: {
  onChat: () => void;
  /** As wide as the page it is over. */
  className: string;
}) {
  const { name } = useCat();
  return (
    <div
      className={`pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+14px)] z-20 mx-auto max-w-md ${className}`}
    >
      <motion.button
        type="button"
        aria-label={`Tell ${name} what you spent`}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 460, damping: 24 }}
        onClick={onChat}
        className="pointer-events-auto absolute right-4 size-[54px] overflow-hidden rounded-[19px] glass"
      >
        <CatFace close className="absolute inset-0" />
      </motion.button>
    </div>
  );
}
