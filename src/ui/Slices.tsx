import { useId } from "react";
import type { Slices as Loaf } from "../core/slices";

const SLICE =
  "M7 58V29C-3 24-1 4 19 4H37C57 4 59 24 49 29V58Q49 65 42 65H14Q7 65 7 58Z";
const CRUMB =
  "M13 56V28C5 24 6 10 19 10H37C50 10 51 24 43 28V56Q43 59 40 59H16Q13 59 13 56Z";
/** What is left on the plate: the x, y and size of each crumb. */
const CRUMBS = [
  [18, 55, 2.6],
  [26, 59, 1.7],
  [33, 53, 2],
  [39, 58, 2.8],
  [29, 46, 1.4],
] as const;
const [TOP, HEIGHT] = [4, 61];

/** A slice of bread for each day the money has to last. Today's is eaten from the top as it is spent, and
 *  only crumbs are left in the end. Hidden from screen readers, which get
 *  the days and the amounts in words beside it. */
export function Slices({ days, more, left, over, empty }: Loaf) {
  const id = useId().replace(/\W/g, "");
  const edge = left < 1 ? TOP + (1 - left) * HEIGHT : -20;
  return (
    <div aria-hidden>
      <div className="mt-4 grid grid-cols-7 gap-1">
        {days.map((day, i) => (
          <div
            key={i}
            data-slice={i === 0 ? left.toFixed(2) : empty ? "0" : "1"}
            className={`min-w-0 text-center text-xs ${i === 0 ? `font-bold ${over ? "text-bad" : "text-accent"}` : "font-semibold text-soft"}`}
          >
            <svg viewBox="-1 1 58 67" className="mb-1 block w-full">
              {i === 0 && left === 0 ? (
                <>
                  <path
                    d={SLICE}
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                    className={`fill-none ${over ? "stroke-bad" : "stroke-soft"}`}
                  />
                  {CRUMBS.map(([x, y, r]) => (
                    <circle
                      key={x}
                      cx={x}
                      cy={y}
                      r={r}
                      className="fill-today"
                    />
                  ))}
                </>
              ) : i === 0 ? (
                <>
                  <clipPath id={id}>
                    <path d={SLICE} />
                  </clipPath>
                  <path d={SLICE} className="fill-today" />
                  <g clipPath={`url(#${id})`}>
                    {/* What is eaten, with the marks of teeth along its edge. */}
                    <g
                      style={{ translate: `0 ${edge}px` }}
                      className="fill-(--c-eaten) transition-[translate] duration-700 ease-[cubic-bezier(0.3,1.4,0.5,1)] motion-reduce:transition-none"
                    >
                      <path d="M-4-90H64V-4H-4Z" />
                      {[4, 16, 28, 40, 52].map((x) => (
                        <circle key={x} cx={x} cy="-5" r="7" />
                      ))}
                    </g>
                  </g>
                </>
              ) : empty ? (
                <path d={SLICE} className="fill-(--c-eaten)" />
              ) : (
                <>
                  <path d={SLICE} className="fill-(--c-crust)" />
                  <path d={CRUMB} className="fill-(--c-crumb)" />
                </>
              )}
            </svg>
            {day}
          </div>
        ))}
      </div>
      {more > 0 && (
        <p className="mt-2 text-sm text-soft">
          and {more} more after {days.at(-1)}
        </p>
      )}
    </div>
  );
}

/** One whole slice, for the day after some was left. */
export const LeftoverArt = () => (
  <svg aria-hidden viewBox="-1 1 58 67" className="w-14 shrink-0 -rotate-6">
    <path d={SLICE} className="fill-(--c-crust)" />
    <path d={CRUMB} className="fill-(--c-crumb)" />
  </svg>
);
