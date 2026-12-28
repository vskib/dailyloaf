import { useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { toLocalDate } from "../core/dates";
import { isLate, nextScene, type Scene } from "../core/scene";
import { opened } from "./opening";
import { useClock } from "./useToday";

/** The day of the last morning stretch. */
const KEY = "yuki-stretched";
/** How far off the right of the screen the cat starts, and how long the walk takes at the speed its feet move. */
export const WALK = { from: 190, seconds: 2.6 };
/** Each one ends where the drawing is at rest: a walk when it arrives, two leaps, one stretch. */
const LASTS: Record<Scene, number> = {
  walk: WALK.seconds * 1000,
  cheer: 5600,
  stretch: 4700,
};

// Today is drawn again after every other tab, so these last until the app closes.
let arrived = false;
let stretchedOn: string | null = null;
const cheered = new Set<number | string>();

function stretchDay(): string | null {
  try {
    return localStorage.getItem(KEY) ?? stretchedOn;
  } catch {
    return stretchedOn;
  }
}
function noteStretch(day: string) {
  stretchedOn = day;
  try {
    localStorage.setItem(KEY, day);
  } catch {
    // Storage is blocked, so the cat stretches again the next time the app is opened.
  }
}
const lateNow = (now: Date) => (isLate(now) ? "late" : "");

/** The cat's position on Today, or nothing when it just sits. `party` names what there is to cheer for today, if anything. */
export function useScene(party: number | string | undefined, worried: boolean) {
  const calm = useReducedMotion() ?? false;
  const late = useClock(lateNow) !== "";
  // Out of sight until the opening animation is over.
  const [scene, setScene] = useState<Scene | "waiting" | null>(() =>
    arrived || calm ? null : "waiting",
  );

  useEffect(() => {
    let gone = false;
    const start = () => {
      if (gone || document.visibilityState !== "visible") return;
      const now = new Date();
      const today = toLocalDate(now);
      const next = nextScene({
        hour: now.getHours(),
        opening: !arrived,
        stretched: stretchDay() === today,
        party: party !== undefined && !cheered.has(party),
        worried,
        calm,
      });
      arrived = true;
      if (next === "cheer") cheered.add(party!);
      if (next === "stretch") noteStretch(today);
      setScene((was) => next ?? (was === "waiting" ? null : was));
    };
    // An installed app is often only brought back in the morning, not opened again.
    document.addEventListener("visibilitychange", start);
    void opened.then(start);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", start);
    };
  }, [party, worried, calm]);

  useEffect(() => {
    if (!scene || scene === "waiting") return;
    const timer = setTimeout(() => setScene(null), LASTS[scene]);
    return () => clearTimeout(timer);
  }, [scene]);

  const walking = scene === "walk" || scene === "waiting";
  const pose = walking
    ? ("walk" as const)
    : worried
      ? undefined
      : (scene ?? (late ? ("lie" as const) : undefined));
  return { pose, walking, away: scene === "waiting" };
}
