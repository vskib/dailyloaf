import { isPhoto } from "../core/photo";

const SIZE = 256;

/** The middle of a picture as a small square, so that backups stay small. Fails for a file that is not a picture. */
export async function photoFrom(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const draw = canvas.getContext("2d");
  if (!draw) throw new Error("Nothing to draw on");
  // A JPEG has no see-through parts. They would turn black.
  draw.fillStyle = "#fff";
  draw.fillRect(0, 0, SIZE, SIZE);
  draw.imageSmoothingQuality = "high";
  const side = Math.min(picture.width, picture.height);
  draw.drawImage(
    picture,
    (picture.width - side) / 2,
    (picture.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  picture.close();
  const photo = canvas.toDataURL("image/jpeg", 0.85);
  if (!isPhoto(photo)) throw new Error("The photo could not be made");
  return photo;
}
