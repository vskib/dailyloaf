/** The math of things that are moved by a finger: where a flick would end, how an edge gives way, and a spring that takes over the
 *  finger's speed. Speeds are in pixels a second. */

export interface Sample {
  /** In milliseconds. */
  at: number;
  y: number;
}

/** Only the last moments before letting go count, so a finger that rested first was not flicking. */
const RECENT_MS = 80;

/** How fast the finger went when it was let go at `now`. Several samples, because the last two alone jump about. */
export function speedAt(samples: Sample[], now: number): number {
  const recent = samples.filter((s) => now - s.at <= RECENT_MS);
  const first = recent[0];
  const last = recent.at(-1);
  if (!first || !last || last.at <= first.at) return 0;
  return ((last.y - first.y) / (last.at - first.at)) * 1000;
}

/** How much further something would glide, slowing down like a scrolled page. */
export function glide(speed: number, rate = 0.998): number {
  return ((speed / 1000) * rate) / (1 - rate);
}

/** How far an edge can give way at most. */
const GIVE_PX = 100;
const STIFF = 0.55;

/** Past an edge, something follows the finger less and less. */
export function resist(over: number): number {
  const d = Math.abs(over);
  return (Math.sign(over) * (d * GIVE_PX * STIFF)) / (GIVE_PX + STIFF * d);
}

/** Where the finger is for something that gave way this far: the opposite of `resist`. */
export function unresist(moved: number): number {
  const d = Math.min(Math.abs(moved), GIVE_PX - 1);
  return (Math.sign(moved) * (d * GIVE_PX)) / (STIFF * (GIVE_PX - d));
}

const FRAME_MS = 1000 / 60;
/** Seconds, like the forms on an iPhone. */
const RESPONSE = 0.32;

/** Every frame of a spring from `from` to 0 that starts at `speed`. It does not bounce by itself, only when it was thrown. */
export function springHome(from: number, speed: number): number[] {
  const w = (2 * Math.PI) / RESPONSE;
  const push = speed + w * from;
  const frames = [from];
  for (let i = 1; i < 90; i++) {
    const t = (i * FRAME_MS) / 1000;
    const fade = Math.exp(-w * t);
    const y = (from + push * t) * fade;
    const v = (push - w * (from + push * t)) * fade;
    if (Math.abs(y) < 0.3 && Math.abs(v) < 20) break;
    frames.push(y);
  }
  frames.push(0);
  return frames;
}

export const springMs = (frames: number[]) => (frames.length - 1) * FRAME_MS;

/** How something leaves over `distance` without a change of speed when the finger lets go. */
export function leave(distance: number, speed: number) {
  const v = Math.max(0, speed);
  const ms = Math.round(
    Math.min(260, Math.max(140, v ? (2000 * Math.max(0, distance)) / v : 260)),
  );
  // How steep the curve starts: the finger's speed, compared to going evenly.
  const steep = distance > 0 ? (v * ms) / 1000 / distance : 0;
  const y = Math.min(1, 0.3 * steep);
  return { ms, easing: `cubic-bezier(0.3, ${y.toFixed(3)}, 0.6, 1)` };
}
