/** Far more than a small square photo needs, and little enough to keep backups small. In characters. */
export const MAX_PHOTO = 200_000;

/** A picture that the app made itself (src/ui/photo.ts), as text. Nothing else is shown, so a backup can't bring an address to load. */
export const isPhoto = (v: unknown): v is string =>
  typeof v === "string" &&
  v.length <= MAX_PHOTO &&
  /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(v);
