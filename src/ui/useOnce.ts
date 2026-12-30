import { useCallback, useRef, useState } from "react";
import { useSave, type Tone } from "./Toast";

/** "working" is a save that just started, which still looks like nothing. Most are done before it is worth showing. */
export type Phase = "idle" | "working" | "saving" | "saved";
const SLOW_MS = 150;
/** Long enough to see the tick. */
const SAVED_MS = 300;

type Run = (
  work: () => Promise<unknown>,
  done?: string,
  then?: () => void,
  tone?: Tone,
) => Promise<void>;

/** For a form: `submit` also says how far it is, for its SaveButton. `once` is for everything else in the form, like deleting.
 *  Both share one lock. With `pause` false the form goes on at once, for one that shows in its own way that it worked. */
export function useSubmit(pause = true): {
  once: Run;
  submit: Run;
  phase: Phase;
} {
  const save = useSave();
  const busy = useRef(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const once = useCallback<Run>(
    async (work, done, then, tone) => {
      if (busy.current) return;
      busy.current = true;
      const saved = await save(work, done, tone);
      if (saved && then)
        then(); // the form is closing, so it stays locked
      else
        setTimeout(
          () => {
            busy.current = false;
          },
          saved ? 500 : 0,
        );
    },
    [save],
  );
  const submit = useCallback<Run>(
    async (work, done, then, tone) => {
      if (busy.current) return;
      busy.current = true;
      setPhase("working");
      const slow = setTimeout(() => setPhase("saving"), SLOW_MS);
      const saved = await save(work, done, tone);
      clearTimeout(slow);
      if (!saved) {
        busy.current = false;
        return setPhase("idle");
      }
      setPhase("saved");
      if (pause) await new Promise((r) => setTimeout(r, SAVED_MS));
      then?.(); // the form is closing, so it stays locked
    },
    [save, pause],
  );
  return { once, submit, phase };
}

/** Runs one save at a time and ignores taps meanwhile, so a double tap can never save twice. */
export const useOnce = (): Run => useSubmit().once;

/** What `value` was before the form was sent. Once saved, the records already have what the form adds, and it would count that twice. */
export function useHeld<T>(value: T, phase: Phase): T {
  const [kept, setKept] = useState(value);
  if (phase !== "idle") return kept;
  if (kept !== value) setKept(value);
  return value;
}
