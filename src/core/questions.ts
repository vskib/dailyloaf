import { takePeriod, type Period } from "./periods";
import type { AppData, Category } from "./types";
import { categoryNamed, centavos, findWallets } from "./words";

/** Breaks a question into what is asked, about what, and for which days. Anything it is not sure of is null, because an answer to
 *  another question is worse than none. */

export type Topic =
  | "total"
  | "most"
  | "biggest"
  | "average"
  | "compare"
  | "received"
  | "tomorrow"
  | "last"
  | "bills"
  | "goals"
  | "save";
/** A whole category, or a word in the names of expenses. */
export type About = { category: Category } | { item: string };
export interface Question {
  topic: Topic;
  about?: About;
  /** Missing when none was said. The answer picks the default. */
  period?: Period;
  /** For "compare". */
  by?: "week" | "month";
  /** Asked the other way round: "spending less?" or "when will I run out?", so a yes would mean the opposite. */
  flipped?: true;
  /** For "last": until a day of their own, which may be after the last day of the plan. */
  dated?: true;
  /** The bill or goal asked about. Missing for all of them. */
  id?: string;
}
/** "coming": about days that have not come. "two": about two things at once. */
export type Asked = Question | "coming" | "two";

const HOW_MUCH = /\b(?:how much|magkano|gaano)\b/;
const SPEND =
  /\b(?:spen[dt]|spending|expenses?|gastos|gumastos|nagastos|ginastos|gumagastos|nagagastos)\b/;
const CAN = /\b(?:can|could|may|should|pwede|puwede|dapat|left)\b/;

const SAVE =
  /\bhow (?:can|do|to|should)\b.*\bsave\b|\bpa?ano\b.*\b(?:tipid|\w*katipid|magtipid|\w*kaipon|mag-?ipon)\b/;
const MONEY = "(?:money|budget|allowance|pera|baon)";
const LASTS = "(?:last|lasts|enough|aabot|umabot|tatagal|kasya|sapat)";
const WILL_LAST = new RegExp(
  `\\b${MONEY}\\b.*\\b${LASTS}\\b|\\b(?:aabot|tatagal|kasya|sapat)\\b.*\\b${MONEY}\\b|\\brun(?:ning)? out\\b|\\bma?uub(?:os|usan)\\b`,
);
const RUNS_OUT = /\brun(?:ning)? out\b|\bma?uub(?:os|usan)\b/;
/** Everything from here on is a day. */
const UNTIL =
  /\b(?:until|till|til|up to|before|bago|hanggang(?: sa)?)\b(?! (?:when|kailan)\b).*$/;
const SOME_DAYS = /\b\d+_(?:days?|weeks?|months?|araw|linggo|buwan)\b/;
/** With any other word it is about something else: "enough for shoes", "run out of rice". */
const LAST_WORDS = new Set(
  "will is are does do can could my the our this that money budget allowance pera baon last lasts enough aabot umabot tatagal kasya sapat ba ko ako na pa po naman nga ang yung ng sa when how long kailan hanggang run runs running out of am i i'm we be going to gonna for mauubos maubos uubos mauubusan maubusan uubusan it still me us whole rest at rate pace even really actually think if".split(
    " ",
  ),
);
const TOMORROW = /\b(?:tomorrow|bukas)\b/;
const COMPARE =
  /\b(?:more|less|higher|lower)\b.*\bthan\b|\bcompared?\b|\bmas (?:malaki|marami|mataas|maliit|mababa|konti|kaunti|magastos)\b/;
const LESS = /\b(?:less|lower|maliit|mababa|konti|kaunti)\b/;
const BILLS =
  /\b(?:what|which|any|show|list|when|how much|anong?|magkano|kailan|mga)\b.*\b(?:bills?|bayarin)\b|^(?:my )?bills$|\bdue\b|\bkailan\b.*\b(?:bayaran|babayaran|bayad)\b/;
/** What was already paid, or is left after them. */
const PAST_BILLS = /\b(?:left|after|paid|natira|matitira)\b|\bdid\b.*\bpay\b/;
const GOALS = /\bgoals?\b/;
/** A goal called something. Only trusted when there is one with that name. */
const GOAL_CALLED =
  /\b(?!(?:my|the|a|our|this|that|any|all|what|which|of|savings?|money|each|every|ang|mga|yung|sa|ko|have|are|is|first|next|other|more|reach|meet|hit)\b)[^\s]+ goals?\b|\bgoals? (?:for|sa|para)\b/;
const TOWARDS = /\b(?:more|kulang|saved?|have|need|far|close|naipon|ipon)\b/;
const PRICE_OF = /^(?:how much is my|magkano (?:ang|yung))\b/;
const RECEIVED =
  /\b(?:get|got|received?|earn(?:ed)?|natanggap|nakuha|kinita)\b/;
const MOST =
  /\bspen(?:[dt]|ding)\b.*\bmost\b|\bmost\b.*\bspen[dt]\b|\bpinaka(?:gumastos|gastos|nagastos|ginastos|magastos)\b|\b(?:biggest|top) (?:category|spending)\b|\bwhere\b.*\bmoney\b.*\bgo(?:es|ing)?\b|\bsaan\b.*\bnapupunta\b/;
const NOT_A_CATEGORY =
  /\b(?:when|kailan|who|whom|sino|kanino)\b|\b(?:what|which|anong) (?:day|araw|time|week|linggo|month|buwan)\b/;
const MOST_WORDS = new Set(
  "where does go goes going went saan napupunta pinakagumastos pinakagastos pinakanagastos pinakaginastos pinakamagastos category categories kategorya kategoryang top thing things".split(
    " ",
  ),
);
const BIGGEST =
  /\b(?:biggest|largest|highest|most expensive|pinakamalaki(?:ng)?|pinakamahal)\b/;
const AVERAGE =
  /\b(?:average|avg)\b|\b(?:how much|magkano)\b.*\b(?:per day|a day|daily|every day|kada araw|bawat araw|araw-araw)\b/;
const PER_LONGER =
  /\b(?:per|a|every|each|kada|bawat) (?:week|month|year|linggo|buwan|taon)\b/;
const TOTAL = new RegExp(
  `^how much\\b.*\\b(?:did|have) (?:i|we) (?:buy|bought|pay|paid)\\b|\\b(?:how much|magkano|gaano|what|total)\\b.*${SPEND.source}|^(?:my |total |ang )?(?:spending|expenses|gastos|nagastos)\\b|^(?:how much|magkano) (?:on|sa)\\b`,
);
/** Without "how much" it can also be the start of something to log. */
const SPENT_SO_FAR = /^(?:i )?spent\b/;
/** Ways to say which days or expenses that are not understood, so the rest should not be answered as if they were not there. */
const BEYOND =
  /\b(?:other day|ago|recently|lately|too (?:much|many|high|big|low|little)|least|smallest|lowest|cheapest|pinakamaliit|pinakamababa|pinakamura|since|until|till|between|before|after|from|galing|except|without|weekends?|mornings?|afternoons?|evenings?|nights?|income|wallets?|times)\b/;

/** Words of the question itself. What is left after them is the thing it is about. */
const PLAIN_WORDS = new Set(
  "how much magkano gaano what which was is are were did do does have has had i i've ive we my me our the a an of on at in for to sa ng ang yung yun mga ko ako ba na nga po naman nang para spend spent spending expense expenses purchase buy bought gastos gumastos nagastos ginastos nagagastos gumagastos total all lahat so far money pera ano anong kong pay paid cost average avg per day daily every kada bawat araw araw-araw biggest largest highest most expensive single one pinakamalaki pinakamalaking pinakamahal get got receive received earn earned natanggap nakuha kinita more less higher lower than am mas malaki marami mataas maliit mababa konti kaunti magastos kaysa compare compared vs with really already actually lang just and".split(
    " ",
  ),
);
const strip = (text: string) => {
  const words = text.replace(/[?!.,\s]+$/, "").split(/\s+/);
  const plain = (word?: string) =>
    word !== undefined && PLAIN_WORDS.has(word.replace(/[?!.,]+$/, ""));
  while (plain(words[0])) words.shift();
  while (plain(words.at(-1))) words.pop();
  return words.join(" ");
};

/** Null when nothing is named. */
function readThing(text: string, data: AppData): About | "two" | null {
  const thing = strip(text);
  if (!thing) return null;
  // Removed ones too, because old expenses still use them.
  const category = categoryNamed(thing, data.categories);
  if (category) return { category };
  const logged = data.expenses.some((e) =>
    e.note.toLowerCase().includes(thing),
  );
  if (!logged && /\s(?:and|or|at|o|plus|tsaka|saka)\s|[,&]/.test(thing))
    return "two";
  return { item: thing };
}

/** The bill or goal that shares the most words with the message. */
function named(
  list: readonly { id: string; name: string }[] | undefined,
  text: string,
): string | undefined {
  const typed = new Set(text.split(/[^\p{L}\p{N}]+/u));
  const shared = ({ name }: { name: string }) =>
    name
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(
        (w) =>
          w.length > 2 &&
          !/^(?:the|for|bills?|goals?)$/.test(w) &&
          typed.has(w),
      ).length;
  return (list ?? [])
    .filter((r) => shared(r) > 0)
    .sort((a, b) => shared(b) - shared(a))[0]?.id;
}

const hasAmount = (text: string) =>
  text
    .split(/\s+/)
    .some((w) => centavos(w.replace(/^[("“]+|[)"”.,!?;:]+$/g, "")) !== null);

/** Opens the way a question does, in English or Tagalog, with or without "?". "Will 200" can be a person's name. */
export const opensAsQuestion = (text: string): boolean =>
  /^(?:how|what|when|where|who(?!['’]s \S)|why(?! not \S)|which|magkano|gaano|ilan|kailan|anong|saan|sino|bakit|pa?ano)\b|^ano (?:ang|yung|ba|mga|pa|na|ko|ako)\b|^(?:will|is|are|was|were|does) (?:my|i|it|the|there)\b|^(?:am|did|do|have|has) (?:i|we)\b/i.test(
    text.trim(),
  );

/** Null when it is not one of these questions. `text` has been through `normalize`. */
export function readQuestion(
  text: string,
  data: AppData,
  today: string,
): Asked | null {
  const whole = text.toLowerCase().trim();
  const low = whole.replace(/[?!.\s]+$/, "");
  const { period, coming, text: rest } = takePeriod(low, today);
  if (hasAmount(rest)) return null;
  const asks = opensAsQuestion(low) || whole.endsWith("?");
  const spending = SPEND.test(low);

  if (SAVE.test(low)) return { topic: "save" };
  if (WILL_LAST.test(low) && !spending && !HOW_MUCH.test(low)) {
    const words = takePeriod(low.replace(UNTIL, ""), today)
      .text.replace(SOME_DAYS, "")
      .split(/[\s,]+/);
    if (words.every((w) => !w || LAST_WORDS.has(w)))
      return {
        topic: "last",
        ...(RUNS_OUT.test(low) && { flipped: true }),
        ...((period || coming || UNTIL.test(low) || SOME_DAYS.test(low)) && {
          dated: true,
        }),
      };
  }
  if (TOMORROW.test(low) && HOW_MUCH.test(low) && CAN.test(low))
    return { topic: "tomorrow" };

  if (COMPARE.test(low) && spending) {
    const by = /\b(?:month|buwan)\b/.test(low) ? "month" : "week";
    const known = !period || /\b(?:week|linggo|month|buwan)\b/.test(low);
    return known && !BEYOND.test(rest) && !strip(rest)
      ? { topic: "compare", by, ...(LESS.test(low) && { flipped: true }) }
      : null;
  }
  if (!spending) {
    const { setAside, goals } = data.plan ?? {};
    const goal = named(goals, low);
    if (asks || /^(?:my )?goals$/.test(low)) {
      if (GOALS.test(low) && !goal && GOAL_CALLED.test(low)) return null;
      if (GOALS.test(low) || (goal && TOWARDS.test(low)))
        return { topic: "goals", ...(goal && { id: goal }) };
    }
    const bill = named(setAside, low);
    if (
      (BILLS.test(low) && !PAST_BILLS.test(low)) ||
      (bill && PRICE_OF.test(low))
    )
      return { topic: "bills", ...(bill && { id: bill }) };
  }

  const topic: Topic | null =
    RECEIVED.test(low) &&
    !spending &&
    (HOW_MUCH.test(low) || /^what\b/.test(low))
      ? "received"
      : MOST.test(low)
        ? "most"
        : BIGGEST.test(low)
          ? "biggest"
          : AVERAGE.test(low)
            ? "average"
            : TOTAL.test(low) ||
                (SPENT_SO_FAR.test(low) &&
                  (whole.endsWith("?") || (period && period.from < period.to)))
              ? "total"
              : null;
  if (
    !topic ||
    BEYOND.test(rest) ||
    findWallets(rest).length > 0 ||
    (topic === "average" && PER_LONGER.test(low)) ||
    (topic !== "biggest" && topic !== "most" && CAN.test(low))
  )
    return null;
  if (coming) return "coming";
  if (period && takePeriod(rest, today).period) return "two";
  const when = period && { period };
  if (topic === "most")
    return NOT_A_CATEGORY.test(low) ||
      rest
        .split(/[\s,]+/)
        .some((w) => w && !PLAIN_WORDS.has(w) && !MOST_WORDS.has(w))
      ? null
      : { topic, ...when };
  const about = readThing(rest, data);
  if (about === "two") return "two";
  // Money received has no categories to look in.
  if (topic === "received" && about) return null;
  return { topic, ...(about && { about }), ...when };
}

const LEADS =
  /^(?:(?:and|then|at|ok(?:ay)?|what about|how about|eh|e|pa?ano(?: naman)?)\b,?\s*)+/;
/** These alone can also begin something new: "and lunch". */
const NEEDS_LAST = /^(?:(?:and|then|at|ok(?:ay)?)\b,?\s*)+$/;
const WITH_THING: readonly Topic[] = ["total", "biggest", "average"];
const WITH_PERIOD: readonly Topic[] = [...WITH_THING, "most", "received"];

/** A message with only a period, a thing or both, put into the last question. Null when it is not that. */
export function followUp(
  text: string,
  last: Question | undefined,
  data: AppData,
  today: string,
): Asked | null {
  const whole = text.toLowerCase().trim();
  const lead = LEADS.exec(whole)?.[0] ?? "";
  const asks = whole.endsWith("?");
  const said = whole.slice(lead.length).replace(/[?!.\s]+$/, "");
  if ((!lead && !asks) || !said || readQuestion(text, data, today)) return null;
  const { period, coming, text: rest } = takePeriod(said, today);
  if (
    hasAmount(rest) ||
    opensAsQuestion(said) ||
    /\b(?:utang|owed?|debts?|left|natira|balance)\b/.test(rest) ||
    /^(?:can|could|should|may|pwede|puwede|kaya|kasya)\b/.test(said) ||
    BEYOND.test(rest) ||
    findWallets(rest).length > 0 ||
    rest.split(/\s+/).length > 4
  )
    return null;
  if (coming) return "coming";
  const about = readThing(rest, data);
  if (about === "two") return "two";
  if (!about && !period) return null;
  // "Lunch?" by itself is something to buy, and so is "and lunch".
  if (!last && about && (!lead || NEEDS_LAST.test(lead))) return null;
  const topics = about ? WITH_THING : WITH_PERIOD;
  const topic = last && topics.includes(last.topic) ? last.topic : "total";
  const kept = last && WITH_THING.includes(last.topic) ? last.about : undefined;
  const thing = about ?? kept;
  const days =
    period ??
    (last && WITH_PERIOD.includes(last.topic) ? last.period : undefined);
  return {
    topic,
    ...(thing && { about: thing }),
    ...(days && { period: days }),
  };
}
