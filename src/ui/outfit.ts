/** What the cat wears. Kept in localStorage because it belongs to this phone; the badges themselves come from the records. */
import { createContext } from "react";
import { isOutfit, type Outfit } from "../core/badges";

const CHOICE_KEY = "yuki-outfit";
/** Read by the lock screen, which shows Yuki before any records are opened. */
const WORN_KEY = "yuki-wearing";

export const OutfitContext = createContext<Outfit>("cap");

/** Before there was a wardrobe, a new badge put its outfit on by itself, and a choice was saved with the highest badge there was. Such a
 *  phone keeps what the cat wore last, so an update never changes its clothes. */
export function readOutfitChoice(
  stored: string | null,
  worn: string | null,
): Outfit | null {
  const last = isOutfit(worn) ? worn : null;
  try {
    const raw = JSON.parse(stored ?? "null") as {
      outfit?: unknown;
      highest?: unknown;
    } | null;
    return raw && isOutfit(raw.outfit) && raw.highest === undefined
      ? raw.outfit
      : last;
  } catch {
    return last;
  }
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage is blocked, so this is forgotten when the app closes.
  }
}

export const saveOutfitChoice = (outfit: Outfit) =>
  write(CHOICE_KEY, JSON.stringify({ outfit }));
export function loadOutfitChoice(): Outfit | null {
  const choice = readOutfitChoice(read(CHOICE_KEY), read(WORN_KEY));
  // Saved, because what is worn becomes the cap while a badge is gone.
  if (choice) saveOutfitChoice(choice);
  return choice;
}
export const noteWorn = (outfit: Outfit) => write(WORN_KEY, outfit);
export function lastWorn(): Outfit {
  const worn = read(WORN_KEY);
  return isOutfit(worn) ? worn : "cap";
}
