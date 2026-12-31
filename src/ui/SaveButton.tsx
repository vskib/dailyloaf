import { motion } from "motion/react";
import type { ReactNode } from "react";
import { CheckIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { Working } from "./Spinner";
import type { Phase } from "./useOnce";

/** The button that saves a form. It says when saving takes a while, and shows a tick once it is done. */
export function SaveButton({
  phase,
  className = "",
  children,
}: {
  phase: Phase;
  className?: string;
  children: ReactNode;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      type="submit"
      data-phase={phase}
      aria-disabled={phase !== "idle"}
      className={`h-14 w-full shrink-0 rounded-full bg-fill font-display text-lg font-bold text-on-fill ${className}`}
    >
      {phase === "saved" ? (
        <span className="flex items-center justify-center">
          <PopIcon icon={CheckIcon} size={28} />
          <span className="sr-only">Saved</span>
        </span>
      ) : phase === "saving" ? (
        <Working>Saving…</Working>
      ) : (
        children
      )}
    </motion.button>
  );
}
