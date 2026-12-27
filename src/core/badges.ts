import { addDays } from "./dates";
import type { Expense } from "./types";

/** What anyone can wear, in the order of the Mascot page. */
export const EVERYDAY = [
  { outfit: "cap", name: "Orange cap" },
  { outfit: "raincoat", name: "Raincoat" },
  { outfit: "chef", name: "Chef" },
  { outfit: "barong", name: "Barong" },
  { outfit: "basketball", name: "Basketball" },
  { outfit: "cozy", name: "Cozy" },
  { outfit: "street", name: "Street" },
  { outfit: "dj", name: "DJ" },
  { outfit: "graduate", name: "Graduate" },
] as const;

/** Each badge comes with a rare outfit that cannot be had in any other way. */
export const BADGES = [
  { days: 3, outfit: "pirate", name: "Pirate" },
  { days: 7, outfit: "wizard", name: "Wizard" },
  { days: 14, outfit: "hero", name: "Winged hero" },
  { days: 30, outfit: "dragon", name: "Dragon" },
  { days: 60, outfit: "astronaut", name: "Astronaut" },
  { days: 100, outfit: "royal", name: "Royal" },
] as const;

export type Everyday = (typeof EVERYDAY)[number]["outfit"];
export type Rare = (typeof BADGES)[number]["outfit"];
/** Phones have these saved, so an outfit is never renamed. */
export type Outfit = Everyday | Rare;

export type Badge = (typeof BADGES)[number] & {
  /** The day a streak first got this long. Null until then. */
  earnedOn: string | null;
};

export const isOutfit = (v: unknown): v is Outfit =>
  [...EVERYDAY, ...BADGES].some((o) => o.outfit === v);

/** Badges for the longest streaks so far. Worked out from the expenses, so nothing extra is stored or backed up. */
export function streakBadges(
  expenses: readonly Expense[],
  today: string,
): { best: number; badges: Badge[] } {
  const days = [...new Set(expenses.map((e) => e.date))]
    .filter((date) => date <= today)
    .sort();
  /** The day the best streak first reached each length, from 1 up. */
  const reached: string[] = [];
  let length = 0;
  days.forEach((date, i) => {
    length = i > 0 && addDays(days[i - 1]!, 1) === date ? length + 1 : 1;
    if (length > reached.length) reached.push(date);
  });
  return {
    best: reached.length,
    badges: BADGES.map((b) => ({
      ...b,
      earnedOn: reached[b.days - 1] ?? null,
    })),
  };
}

/** The chosen outfit. While the badge of a rare one is gone, and before anything is chosen, it is the cap. */
export function outfitToWear(
  badges: readonly Badge[],
  choice: Outfit | null,
): Outfit {
  const badge = badges.find((b) => b.outfit === choice);
  return choice && (!badge || badge.earnedOn) ? choice : "cap";
}
