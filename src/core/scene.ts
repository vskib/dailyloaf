/** What the cat does on Today before it settles down. Only one thing at a time, and never a party while the budget is in trouble. */
export type Scene = "cheer" | "stretch" | "walk";

export function nextScene(now: {
  hour: number;
  /** The app was just opened. */
  opening: boolean;
  /** The cat had its stretch this morning. */
  stretched: boolean;
  /** There is something to cheer for today, like a badge, and it was not done yet. */
  party: boolean;
  worried: boolean;
  /** The phone asks for less motion. */
  calm: boolean;
}): Scene | null {
  if (now.party && !now.worried) return "cheer";
  if (now.calm) return null;
  if (now.hour >= 5 && now.hour < 12 && !now.stretched && !now.worried)
    return "stretch";
  return now.opening ? "walk" : null;
}

/** From 9 in the evening the cat lies down. The small hours still count, as in the greeting. */
export const isLate = (now: Date) => now.getHours() >= 21 || now.getHours() < 5;
