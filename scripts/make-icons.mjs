// Makes the app icons from scripts/icon.svg: Luna, Yuki and Sumi peeking over a wallet. Run with: npm run icons
// The opening animation and the update message use scripts/logo.svg instead, where one cat has the wallet to itself.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BACKGROUND = "#ffe2b8";
const mark = (await readFile("scripts/icon.svg", "utf8")).replace(
  /^<svg[^>]*>|<\/svg>\s*$/g,
  "",
);

/** `scale` sizes the cats inside the square; at 1 they fill its width. The wallet is wide enough to reach the edges at any scale.
 *  `radius` rounds the corners. */
const icon = (
  scale,
  radius,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <clipPath id="square"><rect width="512" height="512" rx="${radius}"/></clipPath>
  <g clip-path="url(#square)">
    <rect width="512" height="512" fill="${BACKGROUND}"/>
    <g transform="translate(256 256) scale(${scale}) translate(-258 -262)">${mark}</g>
  </g>
</svg>
`;
const png = (svg, size, file) =>
  sharp(Buffer.from(svg), { density: 288 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(`public/${file}`);
const rounded = icon(0.94, 116);
await Promise.all([
  writeFile("public/favicon.svg", rounded),
  png(rounded, 192, "icon-192.png"),
  png(rounded, 512, "icon-512.png"),
  // Phones crop maskable icons, so the cats stay inside the central 80% circle.
  png(icon(0.75, 0), 512, "icon-maskable-512.png"),
  png(icon(0.92, 0), 180, "apple-touch-icon.png"),
]);
