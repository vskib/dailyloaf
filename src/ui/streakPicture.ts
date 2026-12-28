/** Draws a picture of a streak to show friends. Never put an amount of money, a note or the nickname in it. */
import type { Outfit } from "../core/badges";
import type { Cat } from "../core/cats";
import { download } from "./backupFile";
import { catArt } from "./catArt";

const [WIDTH, HEIGHT] = [1080, 1350];
const INK = "#1a1a1a";
/** Outside the page, the styles that keep these out of sight are missing. */
const HIDE = "<style>.yk-hearts,.yk-pleased,.yk-say{display:none}</style>";

async function drawCat(outfit: Outfit, cat: Cat): Promise<HTMLImageElement> {
  const svg = catArt("happy", outfit, "share", cat).replace(
    /<svg ([^>]*)>/,
    `<svg width="780" height="850" $1>${HIDE}`,
  );
  const image = new Image();
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

export async function streakPicture(
  days: number,
  outfit: Outfit,
  cat: Cat,
): Promise<File> {
  const family = getComputedStyle(document.querySelector("h1, h2")!).fontFamily;
  const [picture] = await Promise.all([
    drawCat(outfit, cat),
    document.fonts.load(`800 100px ${family}`, "0123456789"),
  ]);
  const canvas = Object.assign(document.createElement("canvas"), {
    width: WIDTH,
    height: HEIGHT,
  });
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#1c1c1c";
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.fillStyle = "#fff";
  pen.textBaseline = "alphabetic";
  pen.font = `800 340px ${family}`;
  pen.fillText(String(days), 72, 350);
  pen.font = `800 84px ${family}`;
  pen.fillText(days === 1 ? "day of knowing" : "days in a row of", 80, 466);
  pen.fillText(
    days === 1 ? "where my money goes" : "minding my money",
    80,
    560,
  );
  pen.drawImage(picture, 300, 560, 700, 763);
  // The loaf's edge, with the app's name and where to find it.
  pen.fillStyle = "#fff";
  pen.beginPath();
  pen.roundRect(0, 1180, WIDTH, 300, 80);
  pen.fill();
  pen.fillStyle = INK;
  pen.font = `800 64px ${family}`;
  pen.fillText("Loaf", 80, 1290);
  pen.font = `600 38px ${family}`;
  pen.textAlign = "right";
  pen.fillText(
    (location.host + location.pathname).replace(/\/(index\.html)?$/, ""),
    WIDTH - 80,
    1286,
  );
  const blob = await new Promise<Blob>((done, fail) =>
    canvas.toBlob(
      (made) => (made ? done(made) : fail(new Error("no picture"))),
      "image/png",
    ),
  );
  return new File([blob], `loaf-${days}-days.png`, { type: "image/png" });
}

/** Opens the phone's share sheet, or saves the picture where there is none. Says which one it was. */
export async function sharePicture(file: File): Promise<"shared" | "saved"> {
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return "shared";
  }
  download(file);
  return "saved";
}
