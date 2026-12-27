/** What the clothes in everydayOutfits.ts and rareOutfits.ts are made of. Each part is drawn in the same units as the cat in catArt.ts, and moves
 *  with the part it is worn on. Colors are plain hex, because a locked badge swaps them for grey. */
import { at, BODY, COAT, f, fl, GOLD, HAIR, INK, l } from "./draw";

export interface Wear {
  shoe: string;
  /** The flash of color on the shoes. */
  trim: string;
  /** Cloth over the body and arms. Without it they stay bare. */
  top?: string;
  cuff?: string;
  legs?: string;
  /** In place of the cap. */
  hat?: string;
  /** A cape, behind the whole cat. */
  behind?: string;
  /** The left and the right one, behind the whole cat. */
  wings?: readonly [left: string, right: string];
  behindHead?: string;
  overFace?: string;
  neck?: string;
  /** Cloth over the body only, which leaves the arms bare. */
  vest?: string;
  /** On the front of the body, under the arms and the legs. */
  chest?: string;
  /** Over the far knee. */
  knee?: string;
  /** Over the near leg, above the shoe. */
  lap?: string;
  /** Cloth around the ears, and inside them. */
  ear?: string;
  earIn?: string;
  /** Cloth around the tail, and what sticks out of it. */
  tail?: string;
  onTail?: string;
}

/* The bare top of the head, under any hat that is not the cap. */
export const DOME =
  f(
    "M262 380C240 336 236 296 248 262C276 206 330 180 424 184C470 196 494 222 502 262L516 316L300 420Z",
    COAT,
  ) +
  l("M253 326C244 300 243 280 248 262C276 206 330 180 424 184") +
  l("M524 268C522 288 518 300 512 312");
export const FRINGE = fl(
  "M258 316C276 238 340 196 418 194C474 204 504 240 508 296L480 270L464 318L432 280L402 342L372 300L332 370L312 326L272 380C260 360 254 338 258 316Z",
  HAIR,
  9,
);
const starPath = (x: number, y: number, r: number, k = 0.45, n = 5) =>
  "M" +
  Array.from({ length: n * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / n,
      d = i % 2 ? r * k : r;
    return `${(x + d * Math.cos(a)).toFixed(1)} ${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join("L") +
  "Z";
export const star = (x: number, y: number, r: number) =>
  fl(starPath(x, y, r), "#fff", 5);
export const peso = (x: number, y: number, r: number) =>
  at(
    x,
    y,
    0,
    r / 46,
    `<circle r="46" fill="${GOLD}" stroke="${INK}" stroke-width="12"/><circle r="32" fill="none" stroke="#c07d08" stroke-width="4"/>` +
      l("M-9 20V-19H3A12 12 0 0 1 3 6H-9M-18-10H20M-18-2H20", 7),
  );
/** A button or a gem. */
export const dot = (x: number, y: number, r: number, c: string, w = 6) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="${w}"/>`;
/** A gold star without a line around it. */
export const spark = (x: number, y: number, r: number) =>
  f(starPath(x, y, r), GOLD);
/** It twinkles, each `n` at its own time. */
export const twinkle = (x: number, y: number, r: number, n: number) =>
  `<g class="yk-glint yk-n${n}" style="transform-origin:${x}px ${y}px">${fl(starPath(x, y, r, 0.42, 4), GOLD, 5)}</g>`;

/** Bare leg showing under a hem that ends above the shoe. */
export const calf =
  f(
    "M191 884C182 846 184 816 190 790C226 810 262 812 306 802L306 900L260 900Z",
    BODY,
  ) +
  l("M191 884C183 846 184 816 189 790") +
  l("M188 790C222 812 262 814 306 800", 9);
export const calfR =
  f(
    "M500 646C536 664 584 666 612 654L612 716L560 760L468 832C470 780 478 742 488 698Z",
    BODY,
  ) +
  l("M500 646C536 664 584 666 612 654", 9) +
  l("M612 640L611 712");

/* A hood that goes around the whole face: the lining behind the cheeks, and the outside over the forehead. */
export const hoodBack = (lining: string) =>
  fl(
    "M170 428C108 462 112 556 214 582C330 606 470 588 540 512C574 470 582 410 556 352L400 300Z",
    lining,
  );
export const hoodFront = (cloth: string, rim: string) =>
  fl(
    "M172 432C170 376 212 334 244 268C276 200 338 160 410 164C484 170 526 222 542 294C552 322 560 344 560 372C536 306 440 296 346 346C292 374 238 412 188 452C176 450 172 442 172 432Z",
    cloth,
  ) + l("M196 432C246 390 292 356 344 330C436 284 516 292 546 336", 7, rim);

/** A feathered wing opening to the left, its root at 0, 0. */
export const wing = (c: string, shade: string, w = 11) =>
  fl(
    "M0 30C-40 60-96 66-140 48C-128 42-122 36-118 28C-160 22-196-4-214-40C-200-38-188-40-180-46C-216-76-236-120-236-164C-222-152-208-148-196-150C-214-186-216-226-204-262C-150-210-84-196-40-130C-10-88 6-30 0 30Z",
    c,
    w,
  ) +
  l(
    "M-196-150C-160-132-128-112-100-84M-180-46C-146-50-112-50-84-40M-118 28C-94 20-72 12-54 4",
    w * 0.75,
    shade,
  );
