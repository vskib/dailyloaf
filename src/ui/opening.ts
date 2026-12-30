/** Ends the opening animation, which is already playing in the page when this runs (see vite.config.ts and src/opening.css).
 *  It leaves once the logo is complete and there is a screen to show behind it, or when the records take too long. A tap leaves out the rest of the animation. */
const STILL_MS = 500; // with reduced motion, how long the logo shows
const LONGEST_MS = 3500; // in case the browser never says that the animation ended
const FADE_MS = 400;
/** How much longer than the animation it waits for the records. After that the app shows that it is loading. */
const GRACE_MS = 300;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let markReady = () => {};
const ready = new Promise<void>((done) => {
  markReady = done;
});
/** Call when the first screen is drawn, whichever it is: the app, the nickname, the lock or an error. */
export const appReady = () => markReady();

let markStarted = () => {};
/** Settles once there is a nickname, so that a message does not cover the first questions. */
export const started = new Promise<void>((done) => {
  markStarted = done;
});
export const appStarted = () => markStarted();

async function play(splash: HTMLElement) {
  const tapped = new Promise<void>((done) => {
    splash.addEventListener("click", () => done());
  });
  // A dialog underneath would take a tap here as a tap outside it, and close.
  for (const type of ["pointerdown", "click"])
    splash.addEventListener(type, (event) => event.stopPropagation());
  const moving = splash.getAnimations({ subtree: true });
  const last = moving.find(
    (a) => (a as CSSAnimation).animationName === "opening-coin",
  );
  // On a slow start it has already ended, and only the idling is left.
  const seen = last
    ? Promise.race([last.finished, wait(LONGEST_MS)])
    : wait(moving.length > 0 ? 0 : STILL_MS);
  await Promise.race([
    Promise.all([ready, Promise.race([seen, tapped])]),
    seen.then(() => wait(GRACE_MS)),
  ]);
  splash.classList.add("out");
  setTimeout(() => splash.remove(), FADE_MS);
}

const splash = document.getElementById("opening");
/** Settles when the animation starts to fade. */
export const opened: Promise<void> = splash ? play(splash) : Promise.resolve();
