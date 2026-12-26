import { CATS } from "../core/cats";
import { COATS, MUZZLE } from "./coats";

interface Options {
  /** Starts the name of every id, so that two of these can be on one page. */
  id?: string;
  /** How far down Yuki shows. The wallet's top edge is at 330. */
  edge?: number;
  /** The part of the drawing to show, as an SVG viewBox. */
  view?: string;
}

/** Splits the logo (scripts/logo.svg) into parts that can move: the cat, the paws, the eyes, the ears and the wallet. The parts that
 *  have the coat's color get a name too, for openingCoats. vite.config.ts puts it in the page for the opening animation, and the update
 *  message uses it too. */
export function openingArt(
  logo: string,
  { id = "opening", edge = 342, view = "0 0 524 524" }: Options = {},
): string {
  let art = logo.trim();
  const swap = (from: string, to: string) => {
    if (art.split(from).length !== 2)
      throw new Error(
        `The logo changed, so the opening animation cannot find: ${from}`,
      );
    art = art.replace(from, () => to);
  };
  // Yuki rises from behind the wallet, so nothing of it may show below the wallet's top edge.
  swap(
    '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">',
    `<svg viewBox="${view}"><clipPath id="${id}-edge"><path d="M-200-400H800V${edge}H-200Z"/></clipPath>` +
      `<g clip-path="url(#${id}-edge)"><g class="rise"><g class="idle">`,
  );
  swap('scale(0.76)"><g><g>', 'scale(0.76)"><g><g class="ear-l">');
  swap('<g><path d="M420 180', '<g class="ear-r"><path d="M420 180');
  for (const [eye, angle] of [
    ["ba", "-14"],
    ["bb", "-26"],
  ]) {
    swap(`<clipPath id="${eye}">`, `<clipPath id="${id}-${eye}">`);
    swap(
      `<g clip-path="url(#${eye})"><g>`,
      `<g clip-path="url(#${id}-${eye})"><g class="gaze">`,
    );
    swap(`rotate(${angle})"><g>`, `rotate(${angle})"><g class="blink">`);
  }
  const name = (part: string, find: string, times: number) => {
    if (art.split(find).length !== times + 1)
      throw new Error(
        `The logo changed, so the coat of the chosen cat cannot find: ${find}`,
      );
    art = art.replaceAll(find, `class="${part}" ${find}`);
  };
  const face = '<path d="M512 312C552 340';
  swap(
    face,
    `<path class="muzzle" d="${MUZZLE}" fill="${COATS.sumi.white}" display="none"/>${face}`,
  );
  name("fur", `fill="${COATS.yuki.fur}"`, 5);
  name("inner", `fill="${COATS.yuki.inner}"`, 2);
  name("eye", `fill="${COATS.yuki.eye}"`, 2);
  name("mouth", 'd="M436 452C445 459', 1);
  name("nose", 'd="M416 436C428 428', 1);
  name("toes", 'd="M-11 30L-10 52', 2);
  const wallet = '<g transform="translate(0 46)';
  const left = '<g transform="translate(150 322)';
  const right = '<g transform="translate(232 322)';
  swap(wallet, `</g></g></g><g class="wallet">${wallet}`);
  swap(left, `</g><g class="paw-l">${left}`);
  swap(right, `</g><g class="paw-r">${right}`);
  swap("</svg>", "</g></svg>");
  return art;
}

/** The logo is Yuki. This gives the opening animation and the update message the coat of the chosen cat instead. It is CSS because the
 *  opening plays before the app's code has loaded: public/theme.js puts the cat's id on the page, and this does the rest. */
export const openingCoats = (): string =>
  CATS.filter(({ id }) => id !== "yuki")
    .flatMap(({ id }) => {
      const coat = COATS[id];
      const rules = [
        `.fur{fill:${coat.fur}}`,
        `.inner{fill:${coat.inner}}`,
        `.eye{fill:${coat.eye}}`,
        `.mouth{stroke:${coat.mouth}}`,
        `.nose{fill:${coat.nose}}`,
        `:is(.paw-l,.paw-r) .fur{fill:${coat.body}}`,
        `.toes{stroke:${coat.toes}}`,
        ...(coat.white ? [".muzzle{display:inline}"] : []),
      ];
      return [
        `html[data-cat="${id}"] #opening`,
        `.update-peek[data-cat="${id}"]`,
      ].flatMap((place) => rules.map((rule) => `${place} ${rule}`));
    })
    .join("\n");
