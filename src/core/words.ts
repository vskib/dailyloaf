import { MAX_NOTE } from "./forms";
import { almost, normalize } from "./phrases";
import {
  FIRST_WALLETS,
  type BuiltInCategory,
  type Category,
  type CustomCategory,
  type Wallet,
} from "./types";

/** What the words of a message are: amounts, wallets, categories and names. Shared by everything that reads the chat. */

export const KEYWORDS: [BuiltInCategory, string][] = [
  [
    "Transport",
    "jeep|jeepney|bus|tricycle|trike|traysikel|grab|taxi|angkas|joyride|moveit|fare|pamasahe|commute|transportation|transport|train|mrt|lrt|uv express|van|gas|gasolina|diesel|parking|toll|barko|ferry",
  ],
  ["Load/Data", "load|data|wifi|internet|promo|globe|smart|tnt|dito"],
  [
    "School",
    "print|printing|school|book|libro|notebook|photocopy|xerox|project|lab|pen|ballpen|pencil|lapis|paper|papel|tuition|uniform|bond paper|thesis|module",
  ],
  [
    "Boarding",
    "rent|upa|renta|boarding|dorm|water bill|electric|electricity|electric bill|kuryente|meralco|laundry|labada",
  ],
  [
    "Personal",
    "shampoo|conditioner|soap|sabon|toothpaste|toothbrush|deodorant|lotion|napkin|tissue|haircut|gupit|shoe|sapatos|slipper|tsinelas|shirt|clothe|damit|pants|pantalon|short|sock|medyas|bag|medicine|gamot|vitamin|checkup|skincare|makeup",
  ],
  [
    "Food",
    "lunch|dinner|breakfast|brunch|snack|food|pagkain|rice|kanin|bigas|coffee|kape|merienda|meryenda|milk ?tea|tea|drink|inumin|ulam|siomai|siopao|burger|bread|tinapay|pandesal|almusal|tanghalian|hapunan|water|tubig|tuna|sardinas|chicken|manok|pork|baboy|beef|fish|isda|gulay|vegetable|pizza|fries|spaghetti|sandwich|ramen|pasta|noodle|pancit|lugaw|fishball|kwek ?kwek|turon|banana|fruit|prutas|grocerie|grocery|palengke|jollibee|mcdo|kfc|chowking|inasal|egg|itlog|juice|softdrink|soda|coke|ice cream|chocolate|chip|cake|karinderya|canteen",
  ],
];
/** First match wins. Whole words only, so "train" is not found in "training". */
const PATTERNS = KEYWORDS.map(([category, list]): [BuiltInCategory, RegExp] => [
  category,
  new RegExp(`\\b(?:${list})s?\\b`),
]);
const SPELLINGS = KEYWORDS.flatMap(([category, list]) =>
  list
    .split("|")
    .filter((w) => /^\w{5,}$/.test(w))
    .map((word) => ({ category, word })),
);

export const findCategory = (text: string) =>
  PATTERNS.find(([, pattern]) => pattern.test(text))?.[0];
/** Forgives one typing slip in a longer word. Only ever used to pick a category. */
export const guessCategory = (text: string) =>
  findCategory(text) ??
  SPELLINGS.find(({ word }) =>
    text.split(/\W+/).some((typed) => typed.length > 4 && almost(typed, word)),
  )?.category;

const EACH = /\b(?:each|per piece|isa|bawat isa)[.!]*$/i;

/** Words around the thing itself. Removed only from the two ends, so "gift for Ana" stays whole. */
export const FILLER = new Set(
  "can could should may i we you buy buying bought get got afford still pa spend spent pay paid want planning to log add for on at from with using via a an the my some of ba bang bumili bili bilhin binili nagbayad binayaran kumain uminom nag ng sa ni ako ko po kong this each isa kanina was ngayong din rin then pwede kaya kasya gusto na lang today also now ngayon php peso pesos is it please and".split(
    " ",
  ),
);
export const WALLET_WORDS =
  /\b(?:(?:from|with|using|via|through|in|on|sa|gamit(?: ang)?) )?(?:my )?(gcash|maya|gotyme|maribank|cash|zzw_(?:[0-9a-f]{2})+)\b/gi;

/** An account's name as one word that nobody types, so that it is read like a wallet's whatever is in it. */
export const walletWord = (name: string): string =>
  `zzw_${Array.from(new TextEncoder().encode(name), (b) => b.toString(16).padStart(2, "0")).join("")}`;
const fromWord = (word: string): string =>
  new TextDecoder().decode(
    Uint8Array.from(word.slice(4).match(/../g) ?? [], (b) => parseInt(b, 16)),
  );
const AMOUNT =
  /^(₱|php|p)?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(k)?(?:php|pesos?|p)?$/i;

export const findWallets = (text: string) =>
  [...text.matchAll(WALLET_WORDS)].map((m) =>
    m[1]!.toLowerCase().startsWith("zzw_")
      ? fromWord(m[1]!.toLowerCase())
      : FIRST_WALLETS.find((w) => w.toLowerCase() === m[1]!.toLowerCase())!,
  );

/** Whole centavos, without going through a decimal number. */
export function centavos(token: string): number | null {
  const match = AMOUNT.exec(token);
  if (!match) return null;
  const [, , pesos = "", cents = "", thousands] = match;
  return (
    (Number(pesos.replaceAll(",", "")) * 100 + Number(cents.padEnd(2, "0"))) *
    (thousands ? 1000 : 1)
  );
}

export interface Part {
  amounts: number[];
  /** The words left over: what the money was for. */
  name: string;
  wallets: Wallet[];
}

export function readPart(text: string): Part {
  const amounts: number[] = [];
  const rest: string[] = [];
  for (const raw of text.replace(WALLET_WORDS, " ").split(/\s+/)) {
    const token = raw.replace(/^[("“]+|[)"”.,!?;:]+$/g, "");
    const amount = centavos(token);
    if (amount !== null) amounts.push(amount);
    else if (token && token !== "₱") rest.push(token.replaceAll("_", " "));
  }
  const each = EACH.test(text);
  const filler = (word?: string) =>
    word !== undefined && FILLER.has(word.toLowerCase());
  while (filler(rest[0]) && !/^can of\b/i.test(rest.join(" "))) rest.shift();
  while (filler(rest.at(-1))) rest.pop();
  // "2 coffee 45 each"
  const count = amounts[0]! / 100;
  if (
    each &&
    amounts.length === 2 &&
    Number.isInteger(count) &&
    count > 0 &&
    count < 100
  ) {
    amounts.splice(0, 2, count * amounts[1]!);
    rest.unshift(String(count));
  }
  const name = rest.join(" ").slice(0, MAX_NOTE);
  return {
    amounts,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    wallets: findWallets(text),
  };
}

export const inRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Finds the user's own categories by name, one or many: "gift" and "gifts". The name goes through the same cleaning as a message. */
export function ownFinder(own: readonly CustomCategory[]) {
  const names = own
    .map(({ name }) => {
      const words = normalize(name);
      const part = readPart(words);
      const key = (part.amounts.length === 0 && part.name) || words;
      const one = key.toLowerCase().replace(/(?<=.{3}[^s])s$/, "");
      return { name, pattern: `${inRegExp(one)}(?:e?s)?` };
    })
    .sort((a, b) => b.pattern.length - a.pattern.length);
  const find = (before: string, after: string) => {
    const tests = names.map(({ name, pattern }) => ({
      name,
      test: new RegExp(before + pattern + after, "u"),
    }));
    return (text: string): Category | undefined =>
      tests.find(({ test }) => test.test(text.toLowerCase()))?.name;
  };
  return {
    /** The whole text is the name. */
    exact: find("^", "$"),
    /** The name is somewhere in the text, as whole words. */
    inside: find("(?<![\\p{L}\\p{N}])", "(?![\\p{L}\\p{N}])"),
  };
}

/** Whether a text has this in it, as whole words, one or many: "shoe" and "shoes". Brackets and quotes are left out, as when it is
 *  logged. */
export function hasWords(item: string): (text: string) => boolean {
  const plain = (text: string) => text.toLowerCase().replace(/[()"“”]/g, "");
  const one = plain(item).replace(/(?<=.{3}[^s])s$/, "");
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])${inRegExp(one)}(?:e?s)?(?![\\p{L}\\p{N}])`,
    "u",
  );
  return (text) => pattern.test(plain(text));
}

const CATEGORY_WORDS: [BuiltInCategory, string][] = [
  ["Food", "food|foods|pagkain"],
  ["Transport", "transport|transportation|pamasahe|commute"],
  ["School", "school"],
  ["Load/Data", "load|data|load/data"],
  ["Boarding", "boarding"],
  ["Personal", "personal"],
  ["Other", "other|others"],
];
/** The category whose name this is, and not only a word that belongs to one: "food", but not "lunch". */
export const categoryNamed = (
  text: string,
  own: readonly CustomCategory[] = [],
): Category | undefined =>
  ownFinder(own).exact(text) ??
  CATEGORY_WORDS.find(([, words]) =>
    words.split("|").includes(text.toLowerCase()),
  )?.[0];
