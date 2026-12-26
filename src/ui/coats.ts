/** What tells the cats apart: fur, eyes and white markings. The drawing in catArt.ts is the same for all of them. It leaves a color to
 *  fill in, such as {fur}, wherever they differ. */
import type { Cat } from "../core/cats";
import { INK } from "./draw";

export interface Coat {
  fur: string;
  /** Inside the ears, and hair that sticks out from under a hat. */
  inner: string;
  eye: string;
  /** Lines on the fur. They are light on black fur, where black ones would not show. */
  line: string;
  mouth: string;
  nose: string;
  paw: string;
  /** Between the toes. */
  toes: string;
  /** Muzzle, chest and paws, for a tuxedo. */
  white?: string;
}

/* Charcoal, because on real black the outline and the limbs would be one dark shape. */
const BLACK = { fur: "#46444f", inner: "#6b6775", line: "#d9d5e0" };
export const COATS: Record<Cat, Coat> = {
  yuki: {
    fur: "#c9ced6",
    inner: "#a7aeba",
    eye: "#3aa6ff",
    line: INK,
    mouth: INK,
    nose: INK,
    paw: "#c9ced6",
    toes: INK,
  },
  luna: {
    ...BLACK,
    eye: "#5fcf6a",
    mouth: BLACK.line,
    nose: BLACK.line,
    paw: BLACK.fur,
    toes: BLACK.line,
  },
  sumi: {
    ...BLACK,
    eye: "#c98a4b",
    mouth: INK,
    nose: INK,
    paw: "#ffffff",
    toes: INK,
    white: "#ffffff",
  },
};

/** From between the eyes down to the chin, on a cat with white markings. */
export const MUZZLE =
  "M436 398C446 412 460 424 480 432C496 440 508 452 510 466C480 494 440 508 388 530C366 539 344 540 326 533C322 500 350 474 382 458C408 446 426 424 436 398Z";

/** Fills in the colors the drawing left open. */
export const paint = (drawing: string, coat: Coat) =>
  drawing.replace(/\{(\w+)\}/g, (_, part) => coat[part as keyof Coat]!);
