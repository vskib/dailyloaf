/** The shared pieces of the cats' drawings: colors, and shapes with bold black lines. COAT and SHADE are filled in by coats.ts. */
export const COAT = "{fur}",
  INK = "#1c1a1e",
  ORANGE = "#f47a14",
  SHADE = "{inner}",
  SHOE = "#f3f1ec",
  GOLD = "#ffc91f";

/** Fill, line, or both. */
export const f = (d: string, color: string) =>
  `<path d="${d}" fill="${color}"/>`;
export const l = (d: string, w = 11, color = INK) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const fl = (d: string, color: string, w = 11) => f(d, color) + l(d, w);
export const at = (
  x: number,
  y: number,
  angle: number,
  scale: number | string,
  content: string,
) =>
  `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${scale})">${content}</g>`;
