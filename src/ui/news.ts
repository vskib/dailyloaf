/** Reads what is new from the app's site, and remembers whether the "What's new" sheet was seen. */
import { newLines } from "../core/news";

/** The update message waits for the list, so a slow connection must not keep it away for long. */
const LONGEST_MS = 2000;
const KEY = "yuki-news-seen";

/** What the version on the site has that this one does not. Null when that cannot be read, such as offline. */
export async function loadNews(): Promise<string[] | null> {
  try {
    const answer = await fetch(`${import.meta.env.BASE_URL}news.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(LONGEST_MS),
    });
    return answer.ok ? newLines(await answer.json()) : null;
  } catch {
    return null;
  }
}

export function newsSeen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return true; // it could never be remembered, so it would show every time
  }
}

export function markNewsSeen() {
  try {
    localStorage.setItem(KEY, "1");
  } catch {
    // Storage is blocked, so newsSeen() already says yes.
  }
}
