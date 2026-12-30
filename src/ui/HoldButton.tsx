import { useEffect, useRef, useState, type PointerEvent } from "react";

const HOLD_MS = 1500;

/** A screen reader taps for its user, who cannot hold. Its taps have no size, or no pressure. */
const isSimulated = ({ nativeEvent: e }: PointerEvent) =>
  (e.width === 0 && e.height === 0) ||
  (e.width === 1 &&
    e.height === 1 &&
    e.pressure === 0 &&
    e.pointerType === "mouse");

/** Does something that cannot be undone, only after it was held down for a while. Letting go early does nothing.
 *  With a keyboard or a screen reader it takes a second press instead. */
export function HoldButton({
  action,
  active,
  onDone,
}: {
  /** Like "Erase". */
  action: string;
  /** False once the question is going away, when a hold must no longer count. */
  active: boolean;
  onDone: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const [armed, setArmed] = useState(false);
  const simulated = useRef(false);
  // A timer and not the end of the animation, which comes at once with reduced motion.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => {
    clearTimeout(timer.current);
    setHolding(false);
  };
  useEffect(() => {
    if (!active) stop();
    return () => clearTimeout(timer.current);
  }, [active]);

  const verb = action.toLowerCase();
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        simulated.current = isSimulated(e);
        if (simulated.current || e.button !== 0 || !e.isPrimary || !active)
          return;
        // Otherwise a finger that slides off the button would still count as on it.
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
        setArmed(false);
        setHolding(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setHolding(false);
          onDone();
        }, HOLD_MS);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      // A key that is kept down must not count as a second press.
      onKeyDown={(e) => e.repeat && e.preventDefault()}
      onBlur={() => {
        stop();
        setArmed(false);
      }}
      onClick={(e) => {
        // A short tap is no answer, or two quick ones would do it.
        if (!active || (e.detail !== 0 && !simulated.current)) return;
        if (armed) onDone();
        else setArmed(true);
      }}
      className="relative h-12 touch-none overflow-hidden rounded-full bg-[#bf2237] font-bold text-white select-none [-webkit-touch-callout:none]"
    >
      <span
        aria-hidden
        style={{ transitionDuration: holding ? `${HOLD_MS}ms` : "200ms" }}
        className={`absolute inset-0 origin-left bg-black/35 transition-transform ease-linear motion-reduce:hidden ${holding ? "scale-x-100" : "scale-x-0"}`}
      />
      <span className="relative" aria-live="polite">
        {holding
          ? "Keep holding…"
          : armed
            ? `Press again to ${verb}`
            : `Hold to ${verb}`}
      </span>
    </button>
  );
}
