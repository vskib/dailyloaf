/** What tells the cats apart: fur, eyes and white markings. The drawing in catArt.ts is the same for all of them. It leaves a color to
 *  fill in, such as {fur}, wherever they differ. */
import type { Cat } from "../core/cats";
import { INK } from "./draw";

export interface Coat {
  /** The head and the tail. */
  fur: string;
  /** Everything below the head, down to the paws. */
  body: string;
  /** Inside the ears. */
  inner: string;
  /** Hair that sticks out from under a hat. */
  hair: string;
  eye: string;
  /** Lines on the head. They are light on black fur, where black ones would not show. */
  line: string;
  mouth: string;
  nose: string;
  /** Between the toes. */
  toes: string;
  /** The lower face, for a cat with a mask. */
  white?: string;
  /** Spots on the body. */
  patch?: string;
}

/* Charcoal, because on real black the outline and the limbs would be one dark shape. */
const BLACK = { fur: "#46444f", hair: "#6b6775", line: "#d9d5e0" };
export const COATS: Record<Cat, Coat> = {
  yuki: {
    fur: "#c9ced6",
    body: "#c9ced6",
    inner: "#a7aeba",
    hair: "#a7aeba",
    eye: "#3aa6ff",
    line: INK,
    mouth: INK,
    nose: INK,
    toes: INK,
  },
  luna: {
    ...BLACK,
    body: BLACK.fur,
    inner: BLACK.hair,
    eye: "#5fcf6a",
    mouth: BLACK.line,
    nose: BLACK.line,
    toes: BLACK.line,
  },
  /* Mostly white: a black mask, tail and spots, and a pink nose and ears. */
  sumi: {
    ...BLACK,
    body: "#ffffff",
    inner: "#dba3a6",
    eye: "#c98a4b",
    mouth: INK,
    nose: "#e58f98",
    toes: INK,
    white: "#ffffff",
    patch: BLACK.fur,
  },
};

/** The white of a masked face: a blaze between the eyes that widens into the muzzle, the chin and the jaw. */
export const MUZZLE =
  "M424 322C428 348 434 376 445 394C454 416 472 432 494 436C510 438 522 430 534 436C508 474 450 500 388 530L318 532C290 524 268 528 248 543C253 528 262 512 275 500C254 512 230 522 208 541C213 522 222 506 235 491C264 486 292 500 332 496C372 492 398 470 402 440C405 408 412 366 424 322Z";

/** Fills in the colors the drawing left open. */
export const paint = (drawing: string, coat: Coat) =>
  drawing.replace(/\{(\w+)\}/g, (_, part) => coat[part as keyof Coat]!);
