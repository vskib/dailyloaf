import { useLayoutEffect, useRef, type PointerEvent } from "react";

/** How far down, as a part of its height, a sheet closes when it is let go. */
const FAR = 0.3;
/** A quick flick, in pixels a millisecond, closes it from anywhere. */
const FAST = 0.5;
/** A finger that rested this long before letting go was not flicking. */
const RESTED_MS = 80;

/** Lets a sheet be pulled down to close it. A pull starts only on what is marked data-grab, so scrolling and buttons work as before.
 *  The sheet can be caught while it is still moving. */
export function useSwipeDown(open: boolean, onClose: () => void) {
  const sheet = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const pull = useRef<{
    pointer: number;
    /** Where the finger would be with the sheet all the way up. */
    top: number;
    y: number;
    at: number;
    speed: number;
  } | null>(null);

  const place = (y: number, glide = false) => {
    const el = sheet.current;
    if (!el) return;
    el.style.transition = glide
      ? "transform 260ms cubic-bezier(0.2, 0.9, 0.25, 1)"
      : "none";
    el.style.transform = `translateY(${y}px)`;
    if (shade.current)
      shade.current.style.opacity = `${1 - y / el.offsetHeight}`;
  };

  // One that is opened again while it slides away is the same element.
  useLayoutEffect(() => {
    if (!open) return;
    pull.current = null;
    sheet.current?.removeAttribute("data-pulled");
    for (const el of [sheet.current, shade.current])
      for (const style of ["transition", "transform", "opacity"])
        el?.style.removeProperty(style);
  }, [open]);

  const letGo = (e: PointerEvent, cancelled: boolean) => {
    const now = pull.current;
    if (!now || now.pointer !== e.pointerId) return;
    pull.current = null;
    const speed = e.timeStamp - now.at > RESTED_MS ? 0 : now.speed;
    const height = sheet.current?.offsetHeight ?? 0;
    if (!cancelled && now.y > 0 && (now.y > height * FAR || speed > FAST))
      onClose(); // it slides on from where it is
    else place(0, true);
  };

  return {
    shade,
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
        const y = new DOMMatrix(getComputedStyle(el).transform).m42;
        // Stops the way in, which would otherwise play over the pull.
        el.setAttribute("data-pulled", "");
        el.setPointerCapture(e.pointerId);
        pull.current = {
          pointer: e.pointerId,
          top: e.clientY - y,
          y,
          at: e.timeStamp,
          speed: 0,
        };
        place(y);
      },
      onPointerMove: (e: PointerEvent) => {
        const now = pull.current;
        if (!now || now.pointer !== e.pointerId) return;
        const y = Math.max(0, e.clientY - now.top);
        const time = e.timeStamp - now.at;
        if (time > 0) now.speed = (y - now.y) / time;
        now.at = e.timeStamp;
        now.y = y;
        place(y);
      },
      onPointerUp: (e: PointerEvent) => letGo(e, false),
      onPointerCancel: (e: PointerEvent) => letGo(e, true),
    },
  };
}
