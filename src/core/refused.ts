/** The app itself said no. The message is for the user, unlike those of other errors. */
export class Refused extends Error {}

const isFull = (error: unknown): boolean =>
  error instanceof Error &&
  (error.name === "QuotaExceededError" ||
    // Dexie's own error can have the browser's inside it.
    isFull((error as { inner?: unknown }).inner));

/** What to say when something could not be saved. */
export function notSaved(error: unknown): string {
  if (error instanceof Refused) return `That was not saved. ${error.message}`;
  return isFull(error)
    ? "That was not saved. Your phone may be out of storage. Try again."
    : "That was not saved. Try again.";
}
