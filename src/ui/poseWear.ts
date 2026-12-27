/** What an outfit needs to fit a cat that is not sitting. Hats, collars and shoes are the same ones; the rest was drawn around the raised knee of
 *  the sitting cat. Every outfit has an entry, so a new one is always fitted here too. */
import type { Outfit } from "../core/badges";
import { dot, spark } from "./cloth";
import { f, fl, GOLD, l } from "./draw";

export interface PoseWear {
  /** On the front of an upright cat, in place of the sitting cat's `chest`. */
  chest?: string;
  /** Over the hips and legs of an upright cat. */
  skirt?: string;
  /** The legs of the clothes end above the ankle, with this line along the end. */
  short?: string;
  cape?: { cloth: string; fold: string; stars?: boolean };
  /** The color of the spikes along the tail. */
  spikes?: string;
}

const PLAIN: PoseWear = {};
export const POSE_WEAR: Record<Outfit, PoseWear> = {
  cap: PLAIN,
  raincoat: { short: "#d99a06" },
  chef: {
    skirt:
      fl(
        "M250 700C310 716 410 716 474 700C486 748 490 792 484 828C420 844 304 844 240 828C234 792 238 748 250 700Z",
        "#e8453c",
      ) + l("M252 806C310 818 414 818 472 806", 7, "#ffb3ad"),
  },
  barong: PLAIN,
  basketball: { short: "#ffffff" },
  cozy: PLAIN,
  street: PLAIN,
  dj: PLAIN,
  graduate: PLAIN,
  pirate: {
    chest:
      fl("M322 560L296 640L290 742H434L430 640L404 560Z", "#fff8ea", 9) +
      f("M230 690H500V744H230Z", "#6b452c") +
      l("M230 692C310 702 420 702 500 692", 9) +
      fl("M334 690H390V748H334Z", GOLD, 8),
  },
  wizard: {
    chest:
      l("M362 568V800", 9, GOLD) +
      fl(
        "M230 676C310 700 420 700 496 676V708C420 732 310 732 230 708Z",
        GOLD,
        9,
      ),
    cape: { cloth: "#261d6b", fold: "#4a3fb0", stars: true },
  },
  hero: {
    chest:
      fl(
        "M306 556C284 606 262 648 250 688C310 712 420 712 476 688C466 648 448 606 424 556Z",
        GOLD,
        9,
      ) +
      l("M270 656C320 678 408 678 458 656", 7, "#b97c00") +
      dot(362, 632, 20, "#ff5a7a", 8) +
      l("M354 626L362 620", 6, "#fff"),
    skirt: fl(
      "M250 690C310 710 416 710 474 690C488 724 494 762 490 796L456 776L430 812L396 786L362 818L328 786L294 812L268 776L234 796C230 762 236 724 250 690Z",
      "#fff",
      10,
    ),
  },
  dragon: {
    chest:
      fl(
        "M322 560C294 610 282 670 288 804H436C442 670 430 610 402 560Z",
        "#ffe9b0",
        9,
      ) +
      l(
        "M306 616C340 630 384 630 418 616M292 664C336 680 388 680 432 664M288 712C336 728 388 728 436 712M288 760C336 776 388 776 436 760",
        8,
        "#d09a35",
      ),
    spikes: GOLD,
  },
  astronaut: PLAIN,
  royal: { cape: { cloth: "#c4203f", fold: "#8f1230" } },
};

/** The cape by what the cat does: hanging, or over its back. */
const CAPES = {
  hanging: {
    cloth:
      "M300 528C236 600 190 780 160 960C220 1000 300 1010 372 1006C450 1010 520 1000 572 956C548 780 500 600 436 528Z",
    folds: "M216 960C226 860 246 780 266 710M520 956C510 860 496 780 474 710",
    stars: [
      [206, 900, 17],
      [236, 800, 13],
      [530, 890, 18],
      [502, 800, 13],
    ],
  },
  stretching: {
    cloth:
      "M520 850C410 716 290 640 160 638C94 640 50 676 34 740C24 800 6 840-24 880C52 902 118 880 170 836C280 830 380 890 440 970Z",
    folds: "M60 850C96 820 112 780 118 730M420 880C350 800 270 756 180 742",
    stars: [
      [78, 780, 15],
      [260, 726, 18],
      [390, 806, 14],
    ],
  },
  lying: {
    cloth:
      "M580 900C460 800 330 754 196 754C104 756 48 806 26 868C10 920-14 966-48 1006C40 1046 130 1020 196 962C320 1000 460 1004 580 976Z",
    folds: "M40 980C80 940 100 890 112 850M500 936C400 880 300 850 200 850",
    stars: [
      [66, 920, 15],
      [270, 812, 18],
      [420, 884, 14],
    ],
  },
} as const;
export const capeOf = (outfit: Outfit, how: keyof typeof CAPES): string => {
  const { cape } = POSE_WEAR[outfit],
    { cloth, folds, stars } = CAPES[how];
  return cape
    ? fl(cloth, cape.cloth) +
        l(folds, 9, cape.fold) +
        (cape.stars ? stars.map(([x, y, r]) => spark(x, y, r)).join("") : "")
    : "";
};
