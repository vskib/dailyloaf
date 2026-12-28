// Makes the app icons from scripts/icon.svg: a cat whose tail makes the L of Loaf, beside a coin. Run with: npm run icons
// The opening animation uses it too, by the names of its groups. The update message has scripts/logo.svg, a cat behind a wallet.
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const BACKGROUND = "#f47a14";
const mark = (await readFile("scripts/icon.svg", "utf8")).replace(
  /^<svg[^>]*>|<\/svg>\s*$/g,
  "",
);

/** `radius` rounds the corners. The logo is 382 wide and 380 high, with its middle at 275 248. */
const icon = (
  radius,
) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <clipPath id="square"><rect width="512" height="512" rx="${radius}"/></clipPath>
  <g clip-path="url(#square)">
    <rect width="512" height="512" fill="${BACKGROUND}"/>
    <g transform="translate(-19 8)">${mark}</g>
  </g>
</svg>
`;
const png = (svg, size, file) =>
  sharp(Buffer.from(svg), { density: 288 })
    .resize(size, size)
    .png({ compressionLevel: 9 })
    .toFile(`public/${file}`);
const rounded = icon(116);
await Promise.all([
  writeFile("public/favicon.svg", rounded),
  png(rounded, 192, "icon-192.png"),
  png(rounded, 512, "icon-512.png"),
  // Square, because the iPhone rounds it by itself.
  png(icon(0), 180, "apple-touch-icon.png"),
]);
