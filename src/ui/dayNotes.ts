import type { DayNote } from "../core/leftover";

/** What Today last showed as safe to spend, for the newest day and the one before it. It is what the user saw, so it stays true when the
 *  plan changes overnight. It belongs to this phone, not the records. */
const KEY = "yuki-days";

interface Notes {
  now: DayNote | null;
  before: DayNote | null;
}
const isNote = (v: unknown): v is DayNote =>
  typeof (v as DayNote)?.day === "string" &&
  Number.isSafeInteger((v as DayNote).left) &&
  Number.isSafeInteger((v as DayNote).spent);

// Kept here too, for when storage is blocked.
let notes: Notes | undefined;
function read(): Notes {
  if (notes) return notes;
  try {
    const { now, before } = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    notes = {
      now: isNote(now) ? now : null,
      before: isNote(before) ? before : null,
    };
  } catch {
    notes = { now: null, before: null };
  }
  return notes;
}
function write(next: Notes) {
  notes = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Storage is blocked, so the leftover slice is missed after closing the app.
  }
}

export function noteDay(note: DayNote) {
  const { now, before } = read();
  if (
    now?.day === note.day &&
    now.left === note.left &&
    now.spent === note.spent
  )
    return;
  write({ now: note, before: now?.day === note.day ? before : now });
}
/** The last note from before this day. */
export function noteBefore(day: string): DayNote | null {
  const { now, before } = read();
  return now?.day === day ? before : now;
}
/** For when the records are replaced: the notes were about the old ones. */
export const forgetDays = () => write({ now: null, before: null });
