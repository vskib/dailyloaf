import { addDays, formatDay, shortDay, weekday } from "./dates";
import { takeDate } from "./phrases";

/** The days a question is about, such as "last month". */
export interface Period {
  from: string;
  to: string;
  /** Ends a sentence: "today", "last week (Dec 14 to 20)", "in November". */
  label: string;
}

const pad = (n: number) => String(n).padStart(2, "0");
const firstOf = (year: number, month: number) => `${year}-${pad(month)}-01`;
const yearOf = (date: string) => Number(date.slice(0, 4));
const monthOf = (date: string) => Number(date.slice(5, 7));
/** The Monday of that day's week. */
const mondayOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7));

export const onlyToday = (today: string): Period => ({
  from: today,
  to: today,
  label: "today",
});
export const thisWeek = (today: string): Period => ({
  from: mondayOf(today),
  to: today,
  label: "this week",
});
export const thisMonth = (today: string): Period => ({
  from: `${today.slice(0, 8)}01`,
  to: today,
  label: "this month",
});

function lastWeek(today: string): Period {
  const from = addDays(mondayOf(today), -7);
  const to = addDays(from, 6);
  const end =
    monthOf(from) === monthOf(to) ? Number(to.slice(8)) : shortDay(to);
  return { from, to, label: `last week (${shortDay(from)} to ${end})` };
}

const MONTH = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
});
/** Null when it has not begun. */
function wholeMonth(year: number, month: number, today: string): Period | null {
  const from = firstOf(year, month);
  if (from > today) return null;
  if (from === thisMonth(today).from) return thisMonth(today);
  const next = month === 12 ? firstOf(year + 1, 1) : firstOf(year, month + 1);
  const name = MONTH.format(Date.UTC(year, month - 1, 1));
  return {
    from,
    to: addDays(next, -1),
    label: `in ${name}${year === yearOf(today) ? "" : ` ${year}`}`,
  };
}

const LAST = "(?:last|past|previous|nakaraang|nagdaang|(?:noong|nung) isang)";
const THIS = "(?:this|ngayong|nitong|itong|current)";
/** What comes before a period and belongs to it. */
const LEAD = "(?:(?:on|in|for|during|over|noong|nung|sa) )?(?:the )?";
const said = (words: string) => new RegExp(`\\b${LEAD}(?:${words})\\b`, "i");

const COMING = said(
  "next (?:week|month|year)|(?:sa )?susunod na (?:linggo|buwan|taon)",
);
const LAST_WEEK = said(`${LAST} (?:week|linggo)|(?:an?|one|1) week ago`);
const THIS_WEEK = said(
  `${THIS} (?:week|linggo)|linggong ito|week|(?<!(?:noong|nung) )linggo`,
);
const LAST_MONTH = said(`${LAST} (?:month|buwan)|(?:an?|one|1) month ago`);
const THIS_MONTH = said(`${THIS} (?:month|buwan)|buwang ito`);
const LAST_YEAR = said(`${LAST} (?:year|taon)`);
const THIS_YEAR = said(`${THIS} (?:year|taon)|taong ito`);
const TODAY = said("today|tonight|ngayong araw|ngayon|kanina");

const COUNTS = "one two three four five six seven eight nine ten".split(" ");
const LAST_FEW = said(
  `(?:last|past|previous|nakaraang|huling) (\\d{1,3}|${COUNTS.join("|")})[_ ](days?|weeks?|months?|araw|linggo|buwan)`,
);

const MONTH_NAMES = [
  "jan(?:uary)?|enero",
  "feb(?:ruary)?|pebrero",
  "mar(?:ch)?|marso",
  "apr(?:il)?|abril",
  "may|mayo",
  "june?|hunyo",
  "july?|hulyo",
  "aug(?:ust)?|agosto",
  "sept?(?:ember)?|setyembre",
  "oct(?:ober)?|oktubre",
  "nov(?:ember)?|nobyembre",
  "dec(?:ember)?|disyembre",
];
/** "In" is needed, because "may" and "mayo" are also other words. "Dec 20" is a day, not a month. */
const IN_MONTH = new RegExp(
  `\\b(?:in|during|for|of|last|noong|nung|nitong) (${MONTH_NAMES.join("|")})\\b\\.?(?: (20\\d\\d)\\b)?(?! \\d)`,
  "i",
);

/** Finds the days a question is about and removes them. `period` is null when none were said, and `coming` is true when they have not come. */
export function takePeriod(
  text: string,
  today: string,
): { period: Period | null; coming: boolean; text: string } {
  const year = yearOf(today);
  const month = monthOf(today);
  const lastMonth = () =>
    month === 1
      ? wholeMonth(year - 1, 12, today)
      : wholeMonth(year, month - 1, today);
  const readers: [RegExp, (match: RegExpExecArray) => Period | null][] = [
    [COMING, () => null],
    [
      LAST_FEW,
      ([, count, unit]) => {
        const n = Number(count) || COUNTS.indexOf(count!.toLowerCase()) + 1;
        const size = /^[wl]/i.test(unit!) ? 7 : /^[mb]/i.test(unit!) ? 30 : 1;
        const days = Math.max(1, n * size);
        return {
          from: addDays(today, 1 - days),
          to: today,
          label: `in the last ${days} days`,
        };
      },
    ],
    [LAST_WEEK, () => lastWeek(today)],
    [LAST_MONTH, lastMonth],
    [
      LAST_YEAR,
      () => ({
        from: `${year - 1}-01-01`,
        to: `${year - 1}-12-31`,
        label: `in ${year - 1}`,
      }),
    ],
    [THIS_WEEK, () => thisWeek(today)],
    [THIS_MONTH, () => thisMonth(today)],
    [
      THIS_YEAR,
      () => ({ from: `${year}-01-01`, to: today, label: "this year" }),
    ],
    [
      IN_MONTH,
      ([, name, which]) => {
        const index = MONTH_NAMES.findIndex((names) =>
          new RegExp(`^(?:${names})$`, "i").test(name!),
        );
        return which
          ? wholeMonth(Number(which), index + 1, today)
          : (wholeMonth(year, index + 1, today) ??
              wholeMonth(year - 1, index + 1, today));
      },
    ],
    [TODAY, () => onlyToday(today)],
  ];
  for (const [pattern, read] of readers) {
    const match = pattern.exec(text);
    if (!match) continue;
    const period = read(match);
    return { period, coming: !period, text: without(text, match) };
  }
  // "Noong linggo" is a Sunday that has passed.
  const plain = text.replace(/\b(?:noong|nung) linggo\b/i, "last sunday");
  const day = takeDate(plain, today, Infinity);
  if (day.text === plain) return { period: null, coming: false, text };
  const { date } = day;
  return {
    period:
      date === null
        ? null
        : {
            from: date,
            to: date,
            label:
              date === today
                ? "today"
                : date === addDays(today, -1)
                  ? "yesterday"
                  : `on ${formatDay(date, "short")}`,
          },
    coming: !date,
    text: day.text.replace(/\s*\b(?:on|in|noong|nung|sa)$/i, ""),
  };
}

const without = (text: string, { index, 0: found }: RegExpExecArray) =>
  (text.slice(0, index) + text.slice(index + found.length))
    .replace(/\s+/g, " ")
    .trim();
