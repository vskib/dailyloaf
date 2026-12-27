/** What the cat wears in every outfit. */
import type { Outfit } from "../core/badges";
import type { Wear } from "./cloth";
import { EVERYDAY_WEAR } from "./everydayOutfits";
import { RARE_WEAR } from "./rareOutfits";

export const WEAR: Record<Outfit, Wear> = { ...EVERYDAY_WEAR, ...RARE_WEAR };
