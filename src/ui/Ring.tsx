import { useContext } from "react";
import { sum } from "../core/budget";
import type { SpendingReport } from "../core/insights";
import {
  CATEGORIES,
  isBuiltIn,
  type BuiltInCategory,
  type Category,
} from "../core/types";
import { CategoriesContext } from "./categories";

/** In this order, each color and the next were checked to be told apart by color-blind people, in light and dark. When a category is
 *  missing, others touch, so color is never the only sign: there is a gap between parts, and each has its icon and share in the list.
 *  Other is grey, because it is no one thing. */
const RING_COLOR: Record<BuiltInCategory, string> = {
  Food: "stroke-[#eb6834] bg-[#eb6834] dark:stroke-[#d95926] dark:bg-[#d95926]",
  Transport:
    "stroke-[#2a78d6] bg-[#2a78d6] dark:stroke-[#3987e5] dark:bg-[#3987e5]",
  School:
    "stroke-[#1baf7a] bg-[#1baf7a] dark:stroke-[#199e70] dark:bg-[#199e70]",
  "Load/Data":
    "stroke-[#eda100] bg-[#eda100] dark:stroke-[#c98500] dark:bg-[#c98500]",
  Boarding:
    "stroke-[#4a3aa7] bg-[#4a3aa7] dark:stroke-[#9085e9] dark:bg-[#9085e9]",
  Personal:
    "stroke-[#e87ba4] bg-[#e87ba4] dark:stroke-[#d55181] dark:bg-[#d55181]",
  Other:
    "stroke-[#8a8a8a] bg-[#8a8a8a] dark:stroke-[#8f8f8f] dark:bg-[#8f8f8f]",
};
/** Shared by all of the user's own, because many more colors could not be told apart. Checked between Personal and Other. */
const OWN_COLOR = "stroke-[#008300] bg-[#008300]";
export const ringColor = (category: Category) =>
  isBuiltIn(category) ? RING_COLOR[category] : OWN_COLOR;

const SIZE = 68;
const WIDTH = 10;
const RADIUS = (SIZE - WIDTH) / 2;
const AROUND = 2 * Math.PI * RADIUS;
const GAP = 2;

/** The parts keep the app's own order, whatever their size, with the user's own before Other. The biggest one's share is in the middle. */
export function Ring({
  categories,
}: {
  categories: SpendingReport["categories"];
}) {
  const own = useContext(CategoriesContext) ?? [];
  const place = (category: Category) =>
    own.findIndex((c) => c.name === category);
  const order = [
    ...CATEGORIES.filter((c) => c !== "Other"),
    ...categories
      .map((c) => c.category)
      .filter((c) => !isBuiltIn(c))
      .sort((a, b) => place(a) - place(b)),
    "Other",
  ];
  const total = sum(categories);
  const gap = categories.length > 1 ? GAP : 0;
  let start = 0;
  return (
    <svg
      aria-hidden
      data-color
      viewBox={`0 0 ${SIZE} ${SIZE}`}
      className="size-[92px] shrink-0"
    >
      <g transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} fill="none">
        {order.map((category) => {
          const part = categories.find((c) => c.category === category);
          if (!part) return null;
          const length = (part.amount / total) * AROUND;
          const offset = start;
          start += length;
          return (
            <circle
              key={category}
              data-part={category}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              strokeWidth={WIDTH}
              strokeDasharray={`${Math.max(1, length - gap)} ${AROUND}`}
              strokeDashoffset={-offset}
              className={ringColor(category)}
            />
          );
        })}
      </g>
      <text
        x="50%"
        y="50%"
        dy="0.36em"
        textAnchor="middle"
        className="fill-ink font-display text-[15px] font-bold"
      >
        {categories[0]!.percent}%
      </text>
    </svg>
  );
}
