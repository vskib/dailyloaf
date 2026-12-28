/** A backup file that opens only with its password. The browser does the encryption: AES-256-GCM, with a key made from the password by
 *  PBKDF2. The password is not in the file and is kept nowhere, so a forgotten one cannot be recovered. */
const APP = "self-daily-budget-planner";
/** Later than any plain backup's, so versions of the app from before passwords say that they cannot read it. */
const VERSION = 5;
const ROUNDS = 600_000;
/** What a file may ask for. More could hang the phone. */
const [FEWEST, MOST] = [100_000, 2_000_000];
export const MIN_PASSWORD = 8;

interface Protected {
  rounds: number;
  salt: string;
  iv: string;
  data: string;
}

/** Protecting needs this, and browsers have it only on a secure address. */
export const canProtect = () => Boolean(globalThis.crypto?.subtle);

function toText(bytes: Uint8Array): string {
  // In parts, because a function takes only so many arguments.
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
function toBytes(text: string): Uint8Array<ArrayBuffer> {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

async function keyFrom(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  rounds: number,
): Promise<CryptoKey> {
  const typed = await crypto.subtle.importKey(
    "raw",
    // Phones write a letter with a mark, such as ñ, in two ways.
    new TextEncoder().encode(password.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: rounds },
    typed,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function protectBackup(
  text: string,
  password: string,
): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await keyFrom(password, salt, ROUNDS),
    new TextEncoder().encode(text),
  );
  return JSON.stringify({
    app: APP,
    version: VERSION,
    protected: true,
    rounds: ROUNDS,
    salt: toText(salt),
    iv: toText(iv),
    data: toText(new Uint8Array(data)),
  });
}

function read(text: string): Protected | null {
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    return raw?.app === APP &&
      raw.protected === true &&
      typeof raw.rounds === "number" &&
      typeof raw.salt === "string" &&
      typeof raw.iv === "string" &&
      typeof raw.data === "string"
      ? (raw as unknown as Protected)
      : null;
  } catch {
    return null;
  }
}

export const isProtected = (text: string): boolean => read(text) !== null;

/** The plain backup, or null when the password is wrong or the file is damaged: nothing can tell which. */
export async function openProtected(
  text: string,
  password: string,
): Promise<string | null> {
  const file = read(text);
  if (
    !file ||
    !Number.isInteger(file.rounds) ||
    file.rounds < FEWEST ||
    file.rounds > MOST
  )
    return null;
  try {
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: toBytes(file.iv) },
      await keyFrom(password, toBytes(file.salt), file.rounds),
      toBytes(file.data),
    );
    return new TextDecoder().decode(plain);
  } catch {
    return null;
  }
}
