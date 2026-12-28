import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { AlertIcon, DoneIcon } from "./icons";
import { Mascot } from "./Mascot";
import { lastWorn, OutfitContext } from "./outfit";
import { PopIcon } from "./PopIcon";

/** For a "cheer" the cat leaps on top of the message. */
export type Tone = "good" | "bad" | "cheer";
type Undo = () => Promise<unknown>;
type Show = (text: string, tone?: Tone, undo?: Undo) => void;
const NOT_SAVED =
  "That was not saved. Your phone may be out of storage. Try again.";
const ToastContext = createContext<Show>(() => {});

export const useToast = () => useContext(ToastContext);

/** Runs a save, says `done` if given, and says so plainly if the phone refuses it. Resolves true when it worked.
 *  When the work gives back a function, as deleting does, the message offers it as Undo. */
export function useSave() {
  const toast = useToast();
  return useCallback(
    async (
      work: () => Promise<unknown>,
      done?: string,
      tone: Tone = "good",
    ) => {
      try {
        const undo = await work();
        if (done)
          toast(
            done,
            tone,
            typeof undo === "function" ? (undo as Undo) : undefined,
          );
        return true;
      } catch (error) {
        console.error(error);
        toast(NOT_SAVED, "bad");
        return false;
      }
    },
    [toast],
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    tone: Tone;
    undo?: Undo;
  } | null>(null);
  const show = useCallback<Show>(
    (text, tone = "good", undo) =>
      setToast({ id: Date.now(), text, tone, undo }),
    [],
  );
  // The message goes at once, so a second tap finds nothing to undo.
  const putBack = async (undo: Undo) => {
    setToast(null);
    try {
      await undo();
      show("Put back");
    } catch (error) {
      console.error(error);
      show(NOT_SAVED, "bad");
    }
  };

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(null),
      // Two leaps take 5.6 seconds.
      toast.tone !== "good" || toast.undo ? 6000 : 2600,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      {/* aria-live is said outright so that an open form does not hide this from screen readers. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+124px)] z-[60] flex justify-center px-4"
      >
        <AnimatePresence>
          {toast && (
            <motion.div
              key={toast.id}
              initial={{ y: 30, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, transition: { duration: 0.15 } }}
              transition={{ type: "spring", stiffness: 480, damping: 26 }}
              className="absolute flex max-w-[calc(100%-2rem)] items-center gap-2.5 rounded-2xl bg-ink px-4 py-3 font-semibold text-page shadow-soft"
            >
              {toast.tone === "cheer" && (
                // Outside the app's own outfit, like the lock screen.
                <OutfitContext value={lastWorn()}>
                  <Mascot
                    pose="cheer"
                    className="absolute bottom-full left-1/2 -mb-1.5 -ml-14 w-28 [&_svg]:block [&_svg]:overflow-visible"
                  />
                </OutfitContext>
              )}
              <PopIcon
                icon={toast.tone === "bad" ? AlertIcon : DoneIcon}
                delay={0.12}
                size={20}
              />
              {/* A long name wraps, so that Undo stays on the screen. */}
              <span className="min-w-0 [overflow-wrap:anywhere]">
                {toast.text}
              </span>
              {toast.undo && (
                // An open form turns off taps outside it, so this turns them on again.
                <button
                  type="button"
                  onClick={() => void putBack(toast.undo!)}
                  className="pointer-events-auto -my-2 -mr-2 h-11 shrink-0 rounded-xl px-3 font-bold text-[#ffa35c] focus-visible:outline-current dark:text-[#a03e00]"
                >
                  Undo
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}
