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

/** What the top of Today can be, in light and dark: --c-hero, or red over the budget. */
const TOPS = { hero: ["#1c1c1c", "#262626"], over: ["#bf2237", "#bf2237"] };
type Top = keyof typeof TOPS;
let barIsOurs = false;
let top: Top | null = null;

function apply() {
  const dark = isDark(
    current,
    matchMedia("(prefers-color-scheme: dark)").matches,
  );
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  // The phone's status bar, which matches the opening animation until that is over.
  if (!barIsOurs) return;
  const [light, night] = top ? TOPS[top] : ["#f7f7f7", "#0d0d0d"];
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute("content", (dark ? night : light)!));
}

/** Gives the status bar the color of the top of a page, or the page's own again with null. */
export function colorTop(next: Top | null) {
  top = next;
  apply();
}

/** `from` is where it was tapped: the new theme spreads from there. */
export function chooseTheme(
  choice: ThemeChoice,
  from?: { x: number; y: number },
) {
  current = choice;
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    // Storage is blocked, so the choice lasts until the app closes.
  }
  const changes =
    isDark(choice, matchMedia("(prefers-color-scheme: dark)").matches) !==
    (document.documentElement.dataset.theme === "dark");
  if (from && changes && canSpread()) spread(from);
  else apply();
}

/** Older browsers cannot, and then the colors just change. */
const canSpread = () =>
  typeof document.startViewTransition === "function" &&
  !matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Draws the page in the new theme over a picture of the old one, inside a circle that grows (see index.css). */
function spread({ x, y }: { x: number; y: number }) {
  const change = document.startViewTransition(apply);
  const radius = Math.hypot(
    Math.max(x, innerWidth - x),
    Math.max(y, innerHeight - y),
  );
  change.ready
    .then(() =>
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0 at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 450,
          easing: "cubic-bezier(0.32, 0.72, 0, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    )
    // A second choice cut it short, or the app went out of sight. The colors have changed anyway.
    .catch(() => {});
  change.finished.catch(() => {});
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
