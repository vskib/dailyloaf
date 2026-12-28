/** Light, dark, or whatever the phone uses. Kept in localStorage because it belongs to this phone, not the records.
 *  public/theme.js reads the same key before the first paint. */
const KEY = "yuki-theme";

export type ThemeChoice = "light" | "dark" | "system";

export const readChoice = (stored: string | null): ThemeChoice =>
  stored === "light" || stored === "dark" ? stored : "system";
export const isDark = (choice: ThemeChoice, phoneIsDark: boolean): boolean =>
  choice === "system" ? phoneIsDark : choice === "dark";

function load(): ThemeChoice {
  try {
    return readChoice(localStorage.getItem(KEY));
  } catch {
    return "system";
  }
}

// Kept here too, so the choice still works until the app closes when storage is blocked.
let current: ThemeChoice = "system";
export const themeChoice = () => current;

/** The color at the top of the app, the same as --color-collar. */
export const ORANGE = "#f47a14";
let barIsOurs = false;
let top: string | null = null;

function apply() {
  const dark = isDark(
    current,
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  // The phone's status bar, which matches the opening animation until that is over.
  if (!barIsOurs) return;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) =>
      meta.setAttribute("content", top ?? (dark ? "#0d0d0d" : "#f7f7f7")),
    );
}

/** Gives the status bar the color of the top of a page, or the page's own again with null. */
export function colorTop(color: string | null) {
  top = color;
  apply();
}

export function chooseTheme(choice: ThemeChoice) {
  current = choice;
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Storage is blocked, so the choice lasts until the app closes.
  }
  apply();
}

/** Call once, before drawing anything. `opened` settles when the opening animation is over. */
export function startTheme(opened: Promise<void>) {
  current = load();
  apply();
  void opened.then(() => {
    barIsOurs = true;
    apply();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
}
