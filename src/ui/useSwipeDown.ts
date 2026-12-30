import { useLayoutEffect, useRef, type PointerEvent } from "react";
import {
  glide,
  leave,
  resist,
  speedAt,
  springHome,
  springMs,
  unresist,
  type Sample,
} from "../core/fling";

/** How far down, as a part of its height, a sheet closes when it is let go. A flick counts as where it would end. */
const FAR = 0.3;
/** A finger that moved less than this was only touching. */
const MEANT_PX = 10;

const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const heightNow = (el: Element) =>
  new DOMMatrix(getComputedStyle(el).transform).m42;

/** Lets a sheet be pulled down to close it. A pull starts only on what is marked data-grab, so scrolling and buttons work as before.
 *  The sheet can be caught while it is still moving, and goes on at the speed of the finger when it is let go. */
export function useSwipeDown(open: boolean, onClose: () => void) {
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const pull = useRef<{
    pointer: number;
    /** Where the finger would be with the sheet all the way up. */
    top: number;
    /** Where the finger went down. */
    from: number;
    y: number;
    samples: Sample[];
  } | null>(null);
  const home = useRef<Animation[]>([]);

  const dim = (y: number, height: number) =>
    `${Math.min(1, 1 - y / Math.max(1, height))}`;
  const place = (y: number) => {
    const el = sheet.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = `translateY(${y}px)`;
    if (shade.current) shade.current.style.opacity = dim(y, el.offsetHeight);
  };
  /** Stops the way back where it is now. */
  const stop = () => {
    const el = sheet.current;
    if (!el || !home.current.length) return;
    const y = heightNow(el);
    for (const move of home.current) move.cancel();
    home.current = [];
    place(y);
    heightNow(el); // has it drawn there, so that a transition starts from it
  };
  const goHome = (from: number, speed: number) => {
    const el = sheet.current;
    place(0);
    if (!el || isCalm()) return;
    const frames = springHome(from, speed);
    const height = el.offsetHeight;
    const duration = springMs(frames);
    const moves = [
      el.animate(
        { transform: frames.map((y) => `translateY(${y}px)`) },
        duration,
      ),
    ];
    if (shade.current)
      moves.push(
        shade.current.animate(
          { opacity: frames.map((y) => dim(y, height)) },
          duration,
        ),
      );
    home.current = moves;
    moves[0]!.onfinish = () => {
      if (home.current === moves) home.current = [];
    };
  };
  /** Back to what the style sheet says, from wherever it is. */
  const release = () => {
    stop();
    for (const el of [sheet.current, shade.current])
      for (const style of [
        "transition",
        "transform",
        "opacity",
        "animation-duration",
        "animation-timing-function",
      ])
        el?.style.removeProperty(style);
  };

  // One that is opened again while it slides away is the same element.
  useLayoutEffect(() => {
    if (!open) return stop();
    pull.current = null;
    sheet.current?.removeAttribute("data-pulled");
    release();
  }, [open]);

  const letGo = (e: PointerEvent, cancelled: boolean) => {
    const now = pull.current;
    const el = sheet.current;
    if (!now || !el || now.pointer !== e.pointerId) return;
    pull.current = null;
    const speed = cancelled ? 0 : speedAt(now.samples, e.timeStamp);
    const height = el.offsetHeight;
    const last = now.samples.at(-1)!.y;
    if (
      cancelled ||
      now.y <= 0 ||
      Math.abs(last - now.from) < MEANT_PX ||
      now.y + glide(speed) <= height * FAR
    )
      return goHome(now.y, speed);
    // It slides on from where it is, as fast as it was going.
    const { ms, easing } = leave(height - now.y, speed);
    for (const part of [el, shade.current]) {
      part?.style.setProperty("animation-duration", `${ms}ms`);
      part?.style.setProperty("animation-timing-function", easing);
    }
    onClose();
  };

  return {
    shade,
    release,
    sheet: {
      ref: sheet,
      onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
        const on = e.target as Element;
        const el = e.currentTarget;
        if (
          !open ||
          pull.current ||
          e.button !== 0 ||
          !el.contains(on) || // React also sends what happens in dialogs opened from this one
          !on.closest("[data-grab]") ||
          on.closest("button")
        )
          return;
        stop();
        const y = heightNow(el);
        // Stops the way in, which would otherwise play over the pull.
        el.setAttribute("data-pulled", "");
        el.setPointerCapture(e.pointerId);
        pull.current = {
          pointer: e.pointerId,
          top: e.clientY - (y < 0 ? unresist(y) : y),
          from: e.clientY,
          y,
          samples: [{ at: e.timeStamp, y: e.clientY }],
        };
        place(y);
      },
      onPointerMove: (e: PointerEvent) => {
        const now = pull.current;
        if (!now || now.pointer !== e.pointerId) return;
        const y = e.clientY - now.top;
        now.samples.push({ at: e.timeStamp, y: e.clientY });
        if (now.samples.length > 20) now.samples.shift();
        now.y = y < 0 ? resist(y) : y;
        place(now.y);
      },
      onPointerUp: (e: PointerEvent) => letGo(e, false),
      onPointerCancel: (e: PointerEvent) => letGo(e, true),
    },
  };
}
