import { overspend, sum, type Budget } from "./budget";
import { spentReply, statusReply, type Reply } from "./answers";
import {
  accountsOf,
  activeAccounts,
  BANKS,
  bankNamed,
  notForSpending,
} from "./accounts";
import { activeCategories, removedNames } from "./categories";
import type { Cat } from "./cats";
import { formatDay } from "./dates";
import { NO, readCorrection, type Correction } from "./corrections";
import { MAX_NAME } from "./forms";
import { catSays } from "./message";
import { formatMoney, MAX_CENTAVOS } from "./money";
import { normalize, takeDate } from "./phrases";
import {
  followUp,
  opensAsQuestion,
  readQuestion,
  type Question,
} from "./questions";
import { smallTalk } from "./smallTalk";
import {
  type AppData,
  type Expense,
  type ExpenseFields,
  type Reserve,
  type Utang,
  type Wallet,
} from "./types";
import { findUtang } from "./utang";
import { lastWallet } from "./wallets";
import {
  centavos,
  FILLER,
  inRegExp,
  findCategory,
  guessCategory,
  ownFinder,
  readPart,
  walletWord,
  WALLET_WORDS,
  type Part,
} from "./words";

/** What was understood about money that changed hands, to fill in a form with. */
export interface PaymentStart {
  amount: number;
  date: string;
  wallet?: Wallet;
}
export interface UtangStart extends PaymentStart {
  kind: Utang["kind"];
  /** Empty when no one was named. */
  name: string;
}

/** What a message to Yuki means. Anything uncertain is `unclear`, so a guess is never saved. */
export type Reading =
  | { kind: "log"; expenses: ExpenseFields[] }
  /** Matches a bill or goal already set aside, which would be counted twice if simply logged. */
  | { kind: "held"; held: Reserve; expense: ExpenseFields }
  | { kind: "ask"; expense: ExpenseFields }
  /** Probably bought, but the name could also be an answer like "tell me a joke". Logged with one tap. */
  | { kind: "confirm"; expense: ExpenseFields }
  | { kind: "left"; wallet?: Wallet }
  | { kind: "question"; question: Question }
  | Exclude<Correction, { kind: "unclear" }>
  | { kind: "talk"; text: string; mood: "wave" | "love" | "cool" }
  | { kind: "income" }
  /** Borrowing or lending. Always checked in the form before it is saved. */
  | { kind: "utang"; start: UtangStart }
  /** Paying back. `instead` is what it could be if it is not about that utang. */
  | {
      kind: "payback";
      utang: Utang;
      start: PaymentStart;
      instead?: ExpenseFields | "income";
    }
  /** Asking how much is owed. */
  | { kind: "owed" }
  | { kind: "move" }
  /** Only a length of time, like "2 weeks": how long the money should last, not something bought. */
  | { kind: "length" }
  /** Not understood at all. */
  | { kind: "lost" }
  | { kind: "unclear"; text: string; asked?: Half };

/** Half of a message, after which the cat asked for the rest. */
interface Half {
  need: "price" | "name";
  text: string;
}

/** What was said before, for messages that only make sense after it. */
export interface ChatContext {
  /** The day it is from. A question from another day is not followed up, because its "today" is over. */
  day: string;
  question?: Question;
  /** The last "can I buy", until something else is asked, logged or changed. */
  price?: ExpenseFields;
  /** What the chat last logged or changed, by id. Empty once something else was talked about, so "it" is never an older expense. */
  touched: string[];
  /** The last thing was a question, which "no, yesterday" is then about. */
  asking?: true;
  /** Only right after it was asked for. */
  asked?: Half;
}

export type { Reply };
export { spentReply, statusReply };

export const LOST =
  "I didn't get that. I can log what you spend and answer things like these:";
export const SUGGESTIONS = [
  "How much is left?",
  "Will my money last?",
  "What did I spend the most on?",
];

const QUESTION =
  /\?|\bafford\b|^(?:can|could|should|may) (?:i|we)\b|^(?:pwede|puwede|kaya|kasya|makakabili)\b|\b(?:want|planning|gusto)\b/;
const LEFT =
  /\b(?:left|balance|natira|natitira|budget|pera)\b|\bmagkano pa\b|\b(?:can|could|may|pwede|puwede)\b.*\b(?:spend|gastusin|gastos|gumastos)\b|\bdo i have\b/;
/** A question about spending that was not understood must not be answered with what is left. */
const SPENT = /\b(?:spen[dt]|spending|\w*gastos|\w*gumastos)\b/;
const MAY = /\b(?:can|could|may|pwede|puwede|left)\b/;
/** Only ever asks, even without "?", because voice typing leaves it out. */
const WHAT_ABOUT =
  /^(?:(?:and|eh|ok(?:ay)?)\s+)?(?:(?:what|how) about|why not)\s+/i;
/** Said before what was really meant. "No food 50" has no comma, so it can be a name. */
const I_MEAN = /^(?:(?:i mean|actually|(?:no|sorry|wait)(?=[,.!]))[,.!]*\s+)+/i;
const INCOME =
  /\b(?:received?|gave me|allowance|baon|salary|sweldo|sahod|refund(?:ed)?|natanggap|nakatanggap|binigyan ako|bigay (?:ni|ng|galing)|padala (?:ni|galing))\b|\bgot\b.*\bfrom\b|^(?:i )?got (?:₱|php|p)? ?[\d.,]+k?(?: ?(?:php|pesos?|p))?$/;
const MOVE =
  /\b(?:move|moved|transfer|transferred|lipat|nilipat|inilipat|cash ?in|cash ?out|withdraw|withdrew)\b/;
const LENT =
  /\b(?:lent|lend|loaned|pinahiram|nagpahiram|pinautang|nagpautang|pautang)\b|\bowes? me\b|\butang (?:ni|si)\b/;
const LENT_TO_ME =
  /\b(?:lent|lend|loaned) me\b|\b(?:pinahiram|pinautang)(?: \w+)? ako\b/;
const BORROWED =
  /\b(?:borrow|borrowed|umutang|nangutang|inutang|hiniram|nanghiram|humiram|utang)\b|\bi owe\b/;
/** Someone else did the borrowing: "Ben borrowed 200", "umutang si Ben". A message can start with the name of the chosen cat. */
const byOthers = (cat: Cat) =>
  new RegExp(
    `\\bfrom me\\b|\\b(?:si|ni)\\b|^(?!(?:i|we|just|already|have|had|today|also|${cat})\\b)[^\\s\\d]+(?: \\w+)? borrow(?:ed)?\\b`,
  );
/** The user did, whatever comes before it: "today I borrowed 500", "also borrowed 500 from Ana". */
const BY_ME = /\bi (?:\w+ )?borrow(?:ed)?\b|\bfrom (?!me\b|my\b)/;
const PAID_BACK =
  /\b(?:paid|pays?|gave|returned)\b.*\bback\b|\bpaid me\b|\bi?binalik\b|\bsinauli\b|\b(?:paid|pay|\w*bayad\w*)\b.*\butang\b|\butang\b.*\b(?:paid|\w*bayad\w*)\b|\bbinayaran (?:na )?(?:ako|ni)\b|\bnagbayad (?:na )?si\b/;
const PAID = /\b(?:paid|pay|gave|\w*bayad\w*|binayaran|bigay|binigay)\b/;
const OWED = /\b(?:owe[sd]?|utang|debts?)\b/;
/** Words around the person in a message about utang. */
const NOT_A_NAME = new Set(
  "lent lend loaned borrow borrowed owe owes pinahiram nagpahiram pinautang nagpautang pautang umutang nangutang inutang hiniram nanghiram humiram utang me him her them kay si siya money pera cash back just have already by".split(
    " ",
  ),
);
const SAVING = /\b(?:save|saved|saving|ipon|inipon)\b/;
const LENGTH =
  /^(?:(?:for|about|make it|it should|last) )*(?:\d{1,3}_|(?:an?|one|two|three|four|five|six|seven|eight|nine|isang|dalawang|tatlong) )(?:days?|weeks?|months?|araw|linggo|buwan)[.!]*$/;

const unclear = (text: string, asked?: Half): Reading => ({
  kind: "unclear",
  text,
  ...(asked && { asked }),
});

const MONEY =
  "(?:₱ ?|php ?|p)?\\d[\\d,]*(?:\\.\\d{1,2})?k?(?: ?(?:php|pesos?|p))?";
const SPOKEN = new RegExp(
  `.+?\\s${MONEY}(?:\\s${WALLET_WORDS.source.slice(2, -2)})?(?=[\\s.,]|$)[\\s.,]*`,
  "gi",
);

const isWhole = ({ amounts, name }: Part) =>
  amounts.length === 1 && name !== "";

/** Splits "jeep 26, lunch 65", but only when every piece is a full expense by itself. */
function readParts(text: string, known: (name: string) => boolean): Part[] {
  const typed = text
    .split(
      /\s*(?:[;\n+&]|,(?!\d{3}(?!\d))|\.(?=\s)|\b(?:and|at|plus|then|also|tsaka|saka|tapos)\b)\s*/i,
    )
    .filter((p) => /\w/.test(p))
    .map(readPart);
  if (typed.length > 1 && typed.every(isWhole)) return typed;
  // Speech has no commas: "jeep 26 lunch 65". Every name must be familiar, so "size 8 shoes 450" is not split.
  const pieces = text.match(SPOKEN) ?? [];
  const spoken = pieces.map(readPart);
  const tail = readPart(text.slice(pieces.join("").length));
  if (
    spoken.length > 1 &&
    tail.amounts.length === 0 &&
    !tail.name &&
    spoken.every((p) => isWhole(p) && known(p.name))
  )
    return spoken;
  return [readPart(text)];
}

/** Who the money was borrowed from or lent to. Anything after "for" is the reason, not the person. */
function personIn(text: string): string {
  const name = text
    .split(/\b(?:for|para)\b/i)[0]!
    .replace(WALLET_WORDS, " ")
    .split(/\s+/)
    .map((raw) => raw.replace(/^[("“₱]+|[)"”.,!?;:]+$/g, ""))
    .filter((word) => {
      const low = word.toLowerCase();
      return (
        word &&
        centavos(word) === null &&
        !FILLER.has(low) &&
        !NOT_A_NAME.has(low)
      );
    })
    .join(" ")
    .slice(0, MAX_NAME)
    .trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Money borrowed, lent or paid back. Null when the message is about something else. */
function readUtang(
  text: string,
  date: string | null,
  parts: Part[],
  { plan }: AppData,
  cat: Cat,
): Reading | null {
  const low = text.toLowerCase();
  const paidBack = PAID_BACK.test(low);
  const lent = LENT.test(low);
  if (!paidBack && !lent && !BORROWED.test(low)) return null;
  const [amount, another] = parts.flatMap((p) => p.amounts);
  if (another !== undefined)
    return unclear(
      "Send utang in its own message, with one amount, like “lent Ana 200”.",
    );
  if (!amount) return unclear("The amount needs to be above zero.");
  if (amount > MAX_CENTAVOS)
    return unclear(`The most you can enter is ${formatMoney(MAX_CENTAVOS)}.`);
  if (date === null)
    return unclear(
      "That day hasn't come yet, so I didn't write it down. Tell me once the money has moved.",
    );
  const wallet = parts[0]!.wallets[0];
  const start = { amount, date, ...(wallet && { wallet }) };
  if (paidBack) {
    const toMe =
      !/\b(?:kay|ko)\b/.test(low) && /\b(?:me|ako|ni|si|by)\b/.test(low);
    const utang =
      findUtang(plan, text, toMe ? "lent" : "borrowed") ??
      findUtang(plan, text);
    return utang
      ? { kind: "payback", utang, start }
      : unclear(
          "That sounds like utang being paid back, but I can't tell which one. Open it under Utang in the Money tab.",
        );
  }
  const kind =
    !LENT_TO_ME.test(low) &&
    (lent ||
      (!BY_ME.test(low.replace(WALLET_WORDS, " ")) && byOthers(cat).test(low)))
      ? "lent"
      : "borrowed";
  return { kind: "utang", start: { kind, name: personIn(text), ...start } };
}

/** A bill or goal that shares a real word with what was typed. */
export function findHeld(
  { plan }: AppData,
  { note, amount }: ExpenseFields,
): Reserve | null {
  const typed = new Set(
    note
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3),
  );
  const match = [...(plan?.setAside ?? []), ...(plan?.goals ?? [])].find(
    ({ name }) =>
      name
        .toLowerCase()
        .split(/\W+/)
        .some((w) => typed.has(w)),
  );
  return match ? { id: match.id, name: match.name, amount } : null;
}

/** Said instead of the rest of a message. Never something bought. */
const NEVER_MIND =
  /^(?:never ?mind|nvm|nothing|none|no|nope|nah|yes|yeah|yep|oo|opo|hindi|forget (?:it|that|about it)|stop(?: it)?|skip(?: (?:it|that))?|cancel(?: (?:it|that))?|i (?:don't|dont) (?:know|remember)|idk|dunno|not sure|(?:don't|dont)(?: .+)?|wala(?: lang| na| pala)*|ewan(?: ko)?|(?:hu)?wag(?: na| lang| muna)*|joke(?: lang)?|(?:hindi|di) ko (?:alam|maalala)|later|mamaya(?: na)?|next time(?: na lang| nalang)?|wait|teka(?: lang)?)(?: (?:po|please|thanks))*$/;
const IT_WAS =
  "(?:it|that|this)(?: was|'s| is| costs?(?: me)?)|its|no(?=[,.]|\\s+(?:it|that|\\d))|only|just|actually|i mean|for|para sa";
const NAME_LEAD = new RegExp(`^(?:(?:${IT_WAS})[,.]*\\s+)+`, "i");
const PRICE_LEAD = new RegExp(
  `^(?:(?:${IT_WAS}|make (?:it|that)|about|around|mga)[,.]*\\s+)+`,
  "i",
);
const OTHER_PRICE = new RegExp(
  `^(?:(?:${IT_WAS}|make (?:it|that)|and|eh|what about|how about|paano(?: kung)?|kung)[,.]*\\s+)+`,
  "i",
);
/** Where a name can only be where the money is: after "from", or last, after the price. */
const inPlace = (name: string) =>
  new RegExp(
    `((?:\\b(?:from|with|using|via|through|sa|gamit(?: ang)?) (?:my )?)|\\d (?:my )?)(${name})(?=[.!?]*$|[,;]| \\d)`,
    "gi",
  );

/** Puts the user's bank accounts in a form that is read like the wallets. A name of their own can be any word, so it needs its place. */
function markAccounts(input: string, data: AppData): string {
  let text = input.replace(/\s+/g, " ");
  const accounts = activeAccounts(accountsOf(data)).sort(
    (a, b) => b.name.length - a.name.length,
  );
  for (const { name } of accounts) {
    const word = walletWord(name);
    const bank = BANKS.find((b) => b.name === name);
    text = bank
      ? text.replace(new RegExp(`\\b(?:${bank.said})\\b`, "gi"), word)
      : text.replace(inPlace(inRegExp(name)), `$1${word}`);
  }
  return text;
}

/** A bank the app knows but the user does not have, named as where the money was. */
function missingBank(text: string): string | undefined {
  for (const { said } of BANKS) {
    const found = inPlace(said).exec(text);
    if (found) return bankNamed(found[2]!);
  }
  return undefined;
}

/** Phones type curly ones. */
const straight = (text: string) => text.trim().replaceAll("’", "'");

/** A word that is known, or bought before, and so not an answer to something else. */
function familiar(name: string, data: AppData): boolean {
  const low = name.toLowerCase();
  return (
    name.split(" ").length <= 4 &&
    !/^(?:no|not|wala|walang|don't|dont)\b/.test(low) &&
    Boolean(
      ownFinder(activeCategories(data.categories)).inside(low) ||
      findCategory(low) ||
      data.expenses.some((e) => e.note.trim().toLowerCase() === low),
    )
  );
}

/** Only an amount, with or without a wallet. */
const isAmount = (text: string) => {
  const { amounts, name } = readPart(normalize(text));
  return amounts.length === 1 && !name;
};

/** What the two halves say together, or null when this does not answer what the cat asked. */
function complete(
  { need, text }: Half,
  answer: string,
  data: AppData,
  today: string,
  cat: Cat,
): Reading | null {
  const mark = text.trim().endsWith("?") ? "?" : "";
  const half = text.trim().replace(/[?!.\s]+$/, "");
  const said = straight(answer).replace(/[!.\s]+$/, "");
  if (NEVER_MIND.test(said.toLowerCase()))
    return { kind: "talk", mood: "cool", text: "Okay, I didn't log anything." };
  if (need === "price") {
    const price = normalize(
      said
        .replace(PRICE_LEAD, "")
        .replace(/[?\s]+$/, "")
        .replace(/(?:\s+(?:only|pala|po))+$/i, ""),
    );
    const day = takeDate(price, today);
    if (!isAmount(day.text)) return null;
    // The day said last is the one that counts.
    const thing =
      day.text === price ? half : takeDate(normalize(half), today).text;
    return readMessage(`${thing} ${price}${mark}`, data, today, cat);
  }
  // Anything that already means something by itself is not a name.
  const name = said.replace(NAME_LEAD, "");
  const alone = readMessage(name, data, today, cat);
  const isName =
    alone.kind === "lost" ||
    (alone.kind === "unclear" && alone.asked?.need === "price");
  if (!isName || name.includes("?")) return null;
  const whole = readMessage(`${name} ${half}${mark}`, data, today, cat);
  if (whole.kind !== "log") return whole;
  const [expense, another] = whole.expenses;
  return expense && !another && !familiar(expense.note, data)
    ? { kind: "confirm", expense }
    : whole;
}

/** "What about 300?" and "make it 300", after asking whether something can be bought. */
function otherPrice(message: string): number | null {
  const text = straight(message);
  const price = text.replace(OTHER_PRICE, "");
  return (price !== text || text.endsWith("?")) && isAmount(price)
    ? readPart(price).amounts[0]!
    : null;
}

export function readMessage(
  typed: string,
  data: AppData,
  today: string,
  cat: Cat = "yuki",
  context?: ChatContext,
): Reading {
  const talk = smallTalk(typed, cat, data.nickname);
  if (talk) return { kind: "talk", ...talk };
  const input = markAccounts(typed, data);
  const whole = context?.asked
    ? complete(context.asked, input, data, today, cat)
    : null;
  if (whole) return whole;
  const text = normalize(input);
  const price = context?.price && otherPrice(text);
  if (price && price <= MAX_CENTAVOS)
    return {
      kind: "ask",
      expense: { ...context!.price!, amount: price, date: today },
    };
  const last = context?.day === today ? context.question : undefined;
  if (last && context?.asking) {
    const low = straight(text).toLowerCase();
    const instead = low.replace(NO, "");
    const other =
      instead !== low && followUp(`what about ${instead}`, last, data, today);
    if (other && typeof other === "object")
      return { kind: "question", question: other };
  }
  const correction = readCorrection(
    text,
    data,
    today,
    context?.touched ?? [],
    context?.asking,
  );
  if (correction) return correction;
  const question =
    followUp(text, last, data, today) ?? readQuestion(text, data, today);
  if (question === "coming") return unclear("That day hasn't come yet.");
  if (question === "two") return unclear("Ask me about one thing at a time.");
  return question
    ? { kind: "question", question }
    : readMoney(
        input.replace(I_MEAN, ""),
        text.replace(I_MEAN, ""),
        data,
        today,
        cat,
      );
}

/** "Is my money enough for shoes?" is the same as "can I buy shoes?". */
const ENOUGH_FOR =
  /\b(?:money|budget|allowance|pera|baon)\b.*\b(?:enough|kasya|sapat)\b.*?\b(?:to (?:buy|get)|for|para sa|sa)\s+(.+)$|\b(?:kasya|sapat)\b.*\b(?:pera|baon|budget)\b.*?\b(?:para sa|sa)\s+(.+)$/i;

/** What is left after everything about the conversation: money that is spent, or asked about before spending it. */
function readMoney(
  input: string,
  message: string,
  data: AppData,
  today: string,
  cat: Cat,
): Reading {
  const enough = ENOUGH_FOR.exec(message);
  const wanted = (enough?.[1] ?? enough?.[2])?.replace(/^(?:an?|the) /i, "");
  if (wanted) {
    const buy = `can I buy ${wanted.replace(/[?!.\s]+$/, "")}?`;
    return readMoney(buy, buy, data, today, cat);
  }
  const about = WHAT_ABOUT.test(message);
  const { date, text } = takeDate(message.replace(WHAT_ABOUT, ""), today);
  const low = text.toLowerCase();
  if (LENGTH.test(low)) return { kind: "length" };
  const before = (name: string) =>
    data.expenses.find(
      (e) => e.note.trim().toLowerCase() === name.toLowerCase(),
    );
  const own = ownFinder(activeCategories(data.categories));
  const removed = removedNames(data.categories);
  const parts = readParts(text, (name) =>
    Boolean(
      own.inside(name) || findCategory(name.toLowerCase()) || before(name),
    ),
  );
  const { amounts, name, wallets } = parts[0]!;
  const question = about || QUESTION.test(low);
  /** "Did I spend 500?" is about the past, and never something to log. */
  const asking = !about && opensAsQuestion(low);

  if (amounts.length === 0) {
    if (OWED.test(low)) return { kind: "owed" };
    const [wallet] = wallets;
    if (
      (!SPENT.test(low) || MAY.test(low)) &&
      (LEFT.test(low) || (wallet && (asking || question || !name)))
    )
      return { kind: "left", ...(wallet && { wallet }) };
    if (MOVE.test(low)) return { kind: "move" };
    const known =
      name.split(" ").length <= 4 &&
      (own.inside(low) || findCategory(low) || before(name));
    return !asking && !SAVING.test(low) && name && (known || QUESTION.test(low))
      ? unclear(
          `How much is it? Write the price too, like “${/\d/.test(name) ? "lunch" : name.toLowerCase()} 65”.`,
          { need: "price", text: input },
        )
      : { kind: "lost" };
  }
  if (asking) return { kind: "lost" };
  if (!question) {
    const utang = readUtang(text, date, parts, data, cat);
    if (utang) return utang;
    if (MOVE.test(low) || parts.some((p) => new Set(p.wallets).size > 1))
      return { kind: "move" };
    if (INCOME.test(low)) {
      const from = findUtang(data.plan, text, "lent");
      return from && date && amounts.length === 1 && amounts[0]! > 0
        ? {
            kind: "payback",
            utang: from,
            start: {
              amount: amounts[0]!,
              date,
              ...(wallets[0] && { wallet: wallets[0] }),
            },
            instead: "income",
          }
        : { kind: "income" };
    }
    if (SAVING.test(low))
      return unclear(
        "Savings aren't spending, so I didn't log that. You can put money in savings or a goal in the Money tab.",
      );
  }
  if (parts.length === 1 && amounts.length > 1)
    return unclear(
      "I see more than one number, so I'm not sure of the price. Send one price for each thing, like “jeep 26, lunch 65”.",
    );
  if (question && parts.length > 1)
    return unclear(
      "Ask me about one thing at a time, like “can I buy shoes 450?”",
    );
  if (parts.some((p) => p.amounts[0] === 0))
    return unclear("The price needs to be above zero.");
  if (parts.some((p) => p.amounts[0]! > MAX_CENTAVOS))
    return unclear(`The most you can enter is ${formatMoney(MAX_CENTAVOS)}.`);
  if (!name && !question)
    return unclear(
      `What was the ${formatMoney(amounts[0]!)} for? Write it like “lunch 65”.`,
      { need: "name", text: input },
    );
  if (!name && about)
    return unclear(`What is the ${formatMoney(amounts[0]!)} for?`, {
      need: "name",
      text: `${text}?`,
    });

  if (!question && date === null)
    return unclear(
      "That day hasn't come yet, so I didn't log it. Tell me once you've paid. You can also ask “can I buy shoes 450?”",
    );
  const skip = notForSpending(data);
  const expenses = parts.map(
    ({ amounts: [amount], name: note, wallets: [wallet] }): ExpenseFields => {
      const last = note ? before(note) : undefined;
      const category =
        own.exact(note) ??
        (last && !removed.has(last.category) ? last.category : undefined) ??
        own.inside(note) ??
        guessCategory(note.toLowerCase()) ??
        "Other";
      return {
        date: (!question && date) || today,
        amount: amount!,
        category,
        note,
        wallet:
          wallet ??
          (last && !skip.has(last.wallet) ? last.wallet : undefined) ??
          lastWallet(data.expenses, skip),
      };
    },
  );
  if (question) return { kind: "ask", expense: expenses[0]! };

  const to =
    PAID.test(low) &&
    (findUtang(data.plan, text, "borrowed") ?? findUtang(data.plan, text));
  if (to) {
    if (expenses.length > 1)
      return unclear(
        `You have utang with ${to.name}. Send that payment in its own message so it isn't logged as spending.`,
      );
    const [expense] = expenses as [ExpenseFields];
    const { amount, date, wallet } = expense;
    return {
      kind: "payback",
      utang: to,
      start: { amount, date, wallet },
      instead: expense,
    };
  }
  for (const expense of expenses) {
    const held = findHeld(data, expense);
    if (held)
      return expenses.length > 1
        ? unclear(
            `${held.name} is money you set aside. Send it in its own message so it isn't counted twice.`,
          )
        : { kind: "held", held, expense };
  }
  const missing = missingBank(text);
  if (missing && !parts.some((p) => p.wallets.includes(missing)))
    return unclear(
      `You don't have ${missing} here yet, so I didn't log that. Add it under Bank accounts in the Money tab first.`,
    );
  return { kind: "log", expenses };
}

/** What Yuki says once expenses are saved. `budget` already includes them. */
export function afterLogging(budget: Budget, count: number): Reply {
  const logged =
    count === 1
      ? "Logged."
      : count === 2
        ? "Logged both."
        : `Logged all ${count}.`;
  return withLeft(logged, budget);
}

/** What was done, and what that leaves. `budget` already includes it. */
const withLeft = (done: string, budget: Budget): Reply =>
  overspend(budget)
    ? { text: `${done} ${catSays(budget).text}`, bad: true }
    : {
        text: `${done} ${budget.status === "active" ? `${formatMoney(budget.safeToday)} left today.` : catSays(budget).text}`,
      };

const nameOf = ({ note, category }: Expense) => note || category;

export function afterChange(
  budget: Budget,
  before: Expense,
  after: Expense,
): Reply {
  const moved =
    after.date !== before.date && `to ${formatDay(after.date, "short")}`;
  const changes = [
    after.amount !== before.amount &&
      `from ${formatMoney(before.amount)} to ${formatMoney(after.amount)}`,
    after.wallet !== before.wallet &&
      `from ${before.wallet} to ${after.wallet}`,
    after.category !== before.category &&
      `from ${before.category} to ${after.category}`,
    moved,
  ].filter(Boolean);
  const name = nameOf(before);
  return withLeft(
    changes.length === 0
      ? `${name} is already like that.`
      : `${moved && changes.length === 1 ? "Moved" : "Changed"} ${name} ${changes.join(", ")}.`,
    budget,
  );
}

export const afterDeleting = (gone: readonly Expense[]): Reply => ({
  text: `Deleted ${gone.length === 1 ? nameOf(gone[0]!) : `${gone.length} expenses`}, ${formatMoney(sum(gone))}.`,
});

/** After these, "it" is still the last expense. */
const STILL_IT: ReadonlySet<Reading["kind"]> = new Set([
  "log",
  "change",
  "delete",
  "undo",
  "oops",
  "talk",
  "lost",
  "question",
  "left",
  "owed",
]);

/** What is remembered after a message. `ids` are the expenses it logged, changed or put back. */
export function nextContext(
  before: ChatContext | undefined,
  reading: Reading,
  today: string,
  ids?: string[],
): ChatContext {
  const kept = {
    day: today,
    touched: (ids ?? (STILL_IT.has(reading.kind) && before?.touched)) || [],
  };
  const asking = before?.asking && { asking: before.asking };
  const question = before?.day === today ? before.question : undefined;
  const price = before?.price;
  switch (reading.kind) {
    case "question":
      return { ...kept, question: reading.question, asking: true };
    case "left":
    case "owed":
      return { ...kept, asking: true };
    case "ask":
      return {
        ...kept,
        ...(question && { question }),
        price: reading.expense,
      };
    case "talk":
    case "lost":
    case "unclear":
      return {
        ...kept,
        ...(question && { question }),
        ...(price && { price }),
        ...asking,
        ...(reading.kind === "unclear" &&
          reading.asked && { asked: reading.asked }),
      };
    case "log":
    case "change":
    case "delete":
    case "which":
    case "undo":
    case "oops":
      return { ...kept, ...(question && { question }) };
    default:
      return kept;
  }
}
