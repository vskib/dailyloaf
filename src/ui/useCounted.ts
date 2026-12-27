import { animate, useReducedMotion } from "motion/react";
import { useLayoutEffect, useRef, useState } from "react";

/** An amount that stays as it was during `hold`, and then counts to what it has become. Without a hold it simply changes. */
export function useCounted(value: number, hold: boolean): number {
  const calm = useReducedMotion();
  const [shown, setShown] = useState<number | null>(hold ? value : null);
  const latest = useRef(shown);

  useLayoutEffect(() => {
    const show = (next: number | null) => {
      latest.current = next;
      setShown(next);
    };
    if (hold) {
      if (latest.current === null) show(value);
      return;
    }
    if (latest.current === null) return;
    if (calm || latest.current === value) return show(null);
    const counting = animate(latest.current, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate: (now) => show(Math.round(now)),
      onComplete: () => show(null),
    });
    return () => counting.stop();
  }, [value, hold, calm]);

  return shown ?? value;
}
