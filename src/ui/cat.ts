/** Which cat is the mascot. Kept in localStorage because it belongs to this phone, and because the lock screen shows the cat before
 *  any records are opened. It is a store rather than a context: the lock and nickname screens are outside the app's own contexts. */
import { useSyncExternalStore } from "react";
import { catName, isCat, type Cat } from "../core/cats";

/** public/theme.js reads it too, for the opening animation. */
const KEY = "yuki-cat";

export const readCat = (stored: string | null): Cat =>
  isCat(stored) ? stored : "yuki";

function load(): Cat {
  try {
    return readCat(localStorage.getItem(KEY));
  } catch {
    return "yuki";
  }
}

// Kept here too, so the choice still works until the app closes when storage is blocked.
let current = load();
const listeners = new Set<() => void>();

export const chosenCat = () => current;
/** Calls `listener` after every choice, until the function it returns is called. */
export function onCat(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function chooseCat(cat: Cat) {
  current = cat;
  try {
    localStorage.setItem(KEY, cat);
  } catch {
    // Storage is blocked, so the choice lasts until the app closes.
  }
  listeners.forEach((listener) => listener());
}

export function useCat() {
  const cat = useSyncExternalStore(onCat, chosenCat);
  return { cat, name: catName(cat) };
}
