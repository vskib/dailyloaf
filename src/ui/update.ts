/** Whether a new version is waiting, for the button beside Settings. UpdatePopup.tsx finds it and offers it. */
import { createContext } from "react";

export const UpdateContext = createContext<{
  waiting: boolean;
  /** Brings the message back after "Later". */
  offer: () => void;
}>({ waiting: false, offer: () => {} });

const KEY = "yuki-update-later";

/** What "Later" put away. */
export interface Later {
  /** A local date. The message stays away for the rest of it. */
  day: string;
  /** What the message said was new, or nothing when that could not be read. */
  lines: string[];
}

/** Whether "Later" still counts. It does not for an even newer version, which has news that was not on the message. */
export const isPutAway = (
  later: Later | null,
  today: string,
  news: string[],
): boolean =>
  later?.day === today &&
  (!later.lines.length || news.every((line) => later.lines.includes(line)));

export function readLater(): Later | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return typeof saved?.day === "string" && Array.isArray(saved.lines)
      ? saved
      : null;
  } catch {
    return null;
  }
}

export function saveLater(later: Later | null) {
  try {
    if (later === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(later));
  } catch {
    // Storage is blocked, so this is forgotten when the app closes.
  }
}
