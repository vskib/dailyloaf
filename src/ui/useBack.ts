import { useEffect, useRef } from "react";

/** Lets an Android phone's back button or gesture close what is open, one thing at a time, instead of leaving the app.
 *  Browsers without CloseWatcher, like the iPhone's, change nothing. */
export function useBack(open: boolean, onBack: () => void) {
  const latest = useRef(onBack);
  useEffect(() => {
    latest.current = onBack;
  });
  useEffect(() => {
    if (!open || !("CloseWatcher" in window)) return;
    const watcher = new CloseWatcher();
    watcher.onclose = () => latest.current();
    return () => watcher.destroy();
  }, [open]);
}
