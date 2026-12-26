/** Whether the opening animation has sound. Kept in localStorage because it belongs to this phone, and because public/opening-sound.js
 *  reads it before the app's code is there. */
const KEY = "yuki-sound";

export const readSound = (stored: string | null): boolean => stored !== "off";

function load(): boolean {
  try {
    return readSound(localStorage.getItem(KEY));
  } catch {
    return true;
  }
}

// Kept here too, so Settings still shows the choice until the app closes when storage is blocked.
let current = load();
export const soundIsOn = () => current;

export function chooseSound(on: boolean) {
  current = on;
  try {
    if (on) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, "off");
  } catch {
    // Storage is blocked, so the choice lasts until the app closes.
  }
}
