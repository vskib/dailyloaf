import { activeCategories } from "./categories";
import { addDays } from "./dates";
import { formatMoney, MAX_CENTAVOS } from "./money";
import { takeDate } from "./phrases";
import type { AppData, Expense, ExpenseFields } from "./types";
import { categoryNamed, hasWords, readPart, type Part } from "./words";

/** Reads messages that fix what was logged: "make it 50", "change lunch to 70", "delete that". One that starts like a change but does
 *  not fit is asked about, so it never becomes an expense. */

export type Edit = Partial<
  Pick<ExpenseFields, "amount" | "date" | "wallet" | "category">
>;
export type Correction =
  | { kind: "change"; id: string; edit: Edit }
  | { kind: "delete"; ids: string[] }
  /** More than one fits, or only older ones. Newest first. */
  | { kind: "which"; ids: string[]; then: Edit | "delete" }
  | { kind: "undo" }
  /** Something is wrong, but not what. */
  | { kind: "oops"; ids: string[] }
  | { kind: "unclear"; text: string };

/** How far back a name is looked for, in days. */
const RECENT = 30;
/** How many are offered to choose from. */
const CHOICES = 5;

const unclear = (text: string): Correction => ({ kind: "unclear", text });

export const NO =
  /^(?:(?:no|nope|hindi|sorry|oops|mali|actually|ay|wait|i mean|please|pls)\b[,.!]*\s*)+/;
const OOPS =
  /^(?:oops|mali|wrong|(?:it|that)(?:'s| is| was) wrong)(?:[,!.]* (?:wrong|mali|yun|yan|po|ako))*$/;
/** "Can you delete lunch?" is "delete lunch". After "can I" or "I want to" it can also be something to buy. */
const ASKED =
  /^(?:((?:can|could|will|would) (?:you|u)|pwede mo(?: ba(?:ng)?)?|paki)|(?:can|could|may) i|i (?:want|need|would like) to|i'd like to|i wanna|gusto ko(?:ng)?)(?: please)? (?=(?:delete|remove|cancel|erase|change|edit|update|correct|fix|undo|burahin|tanggalin|alisin|palitan|baguhin|itama|ibalik|make (?:it|that|this))\b)/;
const WRONG = /^(?:oops|mali)\b/;
const UNDO =
  /^(?:undo|ibalik)(?: (?:mo|that|it|yun|yan|the last one|last one|please|po))*$|^put (?:it|that) back$/;
const THAT =
  "(?:it|that|this|that one|this one|(?:the )?last(?: one)?|yun|yan|ito|iyon|iyan)";
const ITS =
  "(?:the |its |ang )?(?:price|amount|cost|presyo|halaga|day|date|wallet|category)";
/** What follows is what "it" should be. */
const MAKE_IT = new RegExp(
  `^(?:make ${THAT}|(?:it|that)(?: was|'s| is| should be| should have been| costs?(?: me)?)|its|dapat|gawing|gawin mong|(change|edit|update|correct|set|palitan|gawin)(?: mo)? (?:${THAT}|${ITS})(?: (?:to|into|ng|na|sa))?)\\s+(.+)$`,
);
const THAT_WAS = /^(.+?) (?:pala|(?:yun|yan|yon|iyon|iyan)(?: pala)?)$/;
/** "Lunch was 70", when there is a lunch today. */
const NAME_WAS = /^(.+?) (?:was|is|should be|should have been|dapat)\s+(.+)$/;
const CHANGE =
  /^(?:change|rename|edit|update|correct|fix|set|palitan|baguhin|itama)(?: (?:mo|na|nga|po))*\s+(.+)$/;
/** "Make lunch 50", but "make up 150" is something bought. */
const MAKE = /^make\s+(the |my |ang |yung )?(.+)$/;
/** To another day. Anything else that is moved is money. */
const MOVE = /^(?:move|ilipat)\s+(.+)$/;
const DELETE =
  /^(?:delete|remove|cancel|erase|burahin|tanggalin|alisin|i-?delete)(?: (?:mo|na|nga|po))*(?:\s+(.+))?$/;
const TODAY = /\b(?:today|ngayon|kanina)\b/;
const IT = new RegExp(`^${THAT}(?: (?:please|po))?$`);
const ALL =
  /^(?:both|all|them|them all|(?:both|all) of (?:them|it)|everything|lahat|pareho)$/;

/** What to look for. */
interface Target extends Part {
  day: string | null;
  coming: boolean;
}

interface Said {
  edit: Edit;
  /** Why it cannot be done. */
  wrong?: string;
}

/** Only an amount, a day, a wallet or a category's name. Null when there is anything else in it. */
function readValue(text: string, data: AppData, today: string): Said | null {
  const day = takeDate(text, today);
  const isToday = TODAY.test(day.text);
  const { amounts, name, wallets } = readPart(day.text);
  const category =
    name && categoryNamed(name, activeCategories(data.categories));
  if (name && (!category || amounts.length > 0)) return null;
  if (amounts.length > 1 || wallets.length > 1) return null;
  const [amount] = amounts;
  const edit: Edit = {
    ...(amount !== undefined && { amount }),
    ...((day.text !== text || isToday) && { date: day.date ?? today }),
    ...(wallets[0] && { wallet: wallets[0] }),
    ...(category && { category }),
  };
  if (Object.keys(edit).length === 0) return null;
  const wrong =
    amount === 0
      ? "The price needs to be above zero."
      : amount! > MAX_CENTAVOS
        ? `The most you can enter is ${formatMoney(MAX_CENTAVOS)}.`
        : day.date === null
          ? "That day hasn't come yet, so I left it as it was."
          : undefined;
  return { edit, ...(wrong && { wrong }) };
}

const newestFirst = (a: Expense, b: Expense) =>
  b.date.localeCompare(a.date) || b.createdAt - a.createdAt;

/** One without a name goes by its category, as in the lists. */
const nameOf = (e: Expense) => (e.note || e.category).trim().toLowerCase();

/** The whole name first, so "lunch" is not "Lunch for Ana" when there is a plain one too. */
function byName(list: Expense[], name: string): Expense[] {
  if (!name) return list;
  const low = name.toLowerCase();
  const exact = list.filter((e) => nameOf(e) === low);
  const inside = hasWords(low);
  return exact.length ? exact : list.filter((e) => inside(nameOf(e)));
}

export function readCorrection(
  text: string,
  data: AppData,
  today: string,
  /** What the chat last logged or changed: what "that" means. */
  touched: readonly string[],
  /** Right after a question, only "no, yesterday" can be about the question. */
  asking = false,
): Correction | null {
  const low = text
    .trim()
    .toLowerCase()
    .replaceAll("’", "'")
    .replace(/[?!.\s]+$/, "");
  const it = data.expenses
    .filter((e) => touched.includes(e.id))
    .sort(newestFirst);
  const ids = (list: Expense[]) => list.map((e) => e.id);
  const choose = (list: Expense[], then: Edit | "delete"): Correction => ({
    kind: "which",
    ids: ids(list.slice(0, CHOICES)),
    then,
  });
  const act = (list: Expense[], then: Edit | "delete"): Correction => {
    if (list.length > 1) return choose(list, then);
    const [only] = list;
    if (!only)
      return unclear(
        `Which one? Say its name too, like “${then === "delete" ? "delete lunch" : "change lunch to 70"}”, or tap it in History.`,
      );
    return then === "delete"
      ? { kind: "delete", ids: [only.id] }
      : { kind: "change", id: only.id, edit: then };
  };
  const actOnIt = ({ edit, wrong }: Said) =>
    wrong ? unclear(wrong) : act(it, edit);

  /** On the day that was said, or today's, or else older ones, which are always asked about. */
  const find = (
    { name, day, amounts: [amount], wallets: [wallet] }: Target,
    then: Edit | "delete",
  ): Correction => {
    const fits = data.expenses
      .filter(
        (e) =>
          (amount === undefined || e.amount === amount) &&
          (!wallet || e.wallet === wallet),
      )
      .sort(newestFirst);
    const on = (date: string) =>
      byName(
        fits.filter((e) => e.date === date),
        name,
      );
    const found = on(day ?? today);
    if (found.length > 0) return act(found, then);
    const older = day
      ? []
      : byName(
          fits.filter((e) => e.date >= addDays(today, -RECENT)),
          name,
        );
    return older.length > 0
      ? choose(older, then)
      : unclear(
          `I can't find ${name ? `“${name.toLowerCase()}”` : "that one"}${wallet ? ` in ${wallet}` : ""}. Look for it in History.`,
        );
  };
  /** What to look for: "yesterday's jollibee" is a name and a day. */
  const target = (words: string): Target => {
    const day = takeDate(words, today);
    const part = readPart(
      day.text.replace(/^(?:ang|yung|that|this|today's)\s+/, ""),
    );
    return {
      ...part,
      coming: day.date === null,
      day: day.text !== words ? day.date : TODAY.test(day.text) ? today : null,
    };
  };
  /** "Delete it now" says no more than "delete it". */
  const isIt = ({ name, day, amounts, wallets }: Target) =>
    !name && !day && amounts.length === 0 && wallets.length === 0;

  // "Cancel" alone may only mean "never mind".
  if (OOPS.test(low) || low === "cancel") return { kind: "oops", ids: ids(it) };
  const said = low.replace(NO, "");
  const asked = ASKED.exec(said);
  if (asked) {
    const rest = said.slice(asked[0].length);
    const meant = readCorrection(rest, data, today, touched, asking);
    return !asked[1] &&
      meant?.kind === "unclear" &&
      readPart(rest).amounts.length > 0
      ? null
      : meant;
  }
  if (UNDO.test(said)) return { kind: "undo" };
  if (/^undo\b/.test(said))
    return unclear(
      "Say just “undo” to take back the last thing, or tap the expense here or in History.",
    );

  const deleting = DELETE.exec(said);
  if (deleting) {
    const what = deleting[1] ?? "";
    if (!what || IT.test(what)) return act(it, "delete");
    if (ALL.test(what))
      return it.length > 1 && !asking
        ? { kind: "delete", ids: ids(it) }
        : unclear("One at a time, please.");
    const which = target(what);
    if (which.coming) return unclear("That day hasn't come yet.");
    return isIt(which) ? act(it, "delete") : find(which, "delete");
  }

  const making = MAKE_IT.exec(said);
  if (making) {
    const value = readValue(
      making[2]!.replace(/^from .+ to /, "").replace(/^(?:only|just) /, ""),
      data,
      today,
    );
    // After a question "make it yesterday" could be about the question. A price could not.
    if (value)
      return asking && !making[1] && value.edit.amount === undefined
        ? act([], value.edit)
        : actOnIt(value);
    // "Change that to something" can only be a change. "It was fun" is not one.
    if (making[1]) return unclear(HOW_TO_CHANGE);
  }
  const alone = THAT_WAS.exec(said)?.[1] ?? (said === low ? null : said);
  const value = alone ? readValue(alone, data, today) : null;
  // "No school today" is not about the last expense. "No, school" is.
  const noSuch =
    value?.edit.category && /^(?:no|hindi) (?!it |that )/.test(low);
  if (value && !noSuch) return asking ? act([], value.edit) : actOnIt(value);

  /** What is called exactly this, today if no other day was said. */
  const named = (name: string, day = today) =>
    data.expenses
      .filter((e) => e.date === day && nameOf(e) === name.toLowerCase())
      .sort(newestFirst);
  const was = NAME_WAS.exec(said);
  const should = was && readValue(was[2]!, data, today);
  if (should) {
    const { name, day } = target(was[1]!);
    // "Lunch was 70 yesterday" is about yesterday's. "Lunch was yesterday" moves today's.
    const { date, ...rest } = should.edit;
    const on = (day ?? (Object.keys(rest).length > 0 && date)) || today;
    const same = named(name, on);
    const edit = day ? should.edit : on === date ? rest : should.edit;
    if (same.length > 0)
      return should.wrong ? unclear(should.wrong) : act(same, edit);
  }
  const make = MAKE.exec(said);
  const made = make && target(make[2]!);
  if (made && made.name && made.amounts.length === 1) {
    const { amounts, wallets, ...which } = made;
    const [amount] = amounts as [number];
    const same = named(made.name, made.day ?? today);
    if (make[1] || same.length > 0) {
      if (amount === 0 || amount > MAX_CENTAVOS) return unclear(HOW_TO_CHANGE);
      return find(
        { ...which, amounts: [], wallets: [] },
        { amount, ...(wallets[0] && { wallet: wallets[0] }) },
      );
    }
  }

  const moving = MOVE.exec(said)?.[1];
  const changing = moving ?? CHANGE.exec(said)?.[1];
  if (!changing) {
    // It could be the right price of one, or something else that was bought.
    const { amounts, name } = readPart(said);
    return WRONG.test(low) && amounts.length === 1 && name
      ? unclear(
          `To fix it, say “change ${name.toLowerCase()} to ${amounts[0]! / 100}”. If you bought it, send it again without “${WRONG.exec(low)![0]}”.`,
        )
      : null;
  }
  // From the last "to", so a name can have one in it.
  const link = [...changing.matchAll(/\s(?:to|into|ng|na|sa)\s/g)]
    .reverse()
    .map((m) => ({
      before: changing.slice(0, m.index).replace(/\s+from .+$/, ""),
      priced: readPart(changing.slice(0, m.index)).amounts.length > 0,
      after: readValue(changing.slice(m.index + m[0].length), data, today),
    }))
    .find(
      ({ before, after, priced }) =>
        before &&
        after &&
        // "Change oil 350 sa gcash" is how it was paid.
        !(Object.keys(after.edit).join() === "wallet" && priced),
    );
  if (moving && !link?.after?.edit.date) return null;
  if (link) {
    const { edit, wrong } = link.after!;
    if (wrong) return unclear(wrong);
    if (IT.test(link.before)) return act(it, edit);
    const which = target(link.before);
    if (which.coming) return unclear("That day hasn't come yet.");
    return isIt(which) ? act(it, edit) : find(which, edit);
  }
  if (/\s(?:to|into)\s/.test(changing)) return unclear(HOW_TO_CHANGE);
  // A set lunch is something to eat.
  if (/^set\b/.test(said)) return null;
  // Without "to" it can be something bought, like "change oil 350". Only the whole name of one from today, or from the
  // day that was said, makes it a change.
  const { amounts, name, wallets, day, coming } = target(changing);
  const same = coming ? [] : named(name, day ?? today);
  if (same.length === 0 || amounts.length > 1) return null;
  const rest = readValue(
    [amounts[0] !== undefined && `${amounts[0] / 100}`, wallets[0]]
      .filter(Boolean)
      .join(" ")
      .toLowerCase(),
    data,
    today,
  );
  if (!rest) return unclear(HOW_TO_CHANGE);
  return rest.wrong ? unclear(rest.wrong) : act(same, rest.edit);
}

const HOW_TO_CHANGE =
  "I can change the price, day, wallet or category, like “change lunch to 70” or “change lunch to gcash”.";
