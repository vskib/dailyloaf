import { fromDaily } from "./accounts";
import {
  computeBudget,
  overspend,
  sum,
  type ActiveBudget,
  type Budget,
} from "./budget";
import { addDays, daysBetween, formatDay, shortDay } from "./dates";
import { comingUp, dueSays } from "./due";
import { keepTo } from "./guide";
import { daysShort, firstLogged, spendingReport } from "./insights";
import { catSays } from "./message";
import { formatMoney } from "./money";
import { onlyToday, thisMonth, thisWeek, type Period } from "./periods";
import { almost } from "./phrases";
import type { About, Question } from "./questions";
import type { AppData, Expense, Wallet } from "./types";
import { walletBalances } from "./wallets";
import { hasWords } from "./words";

/** What the cat says to a question. The numbers come from the same math as the other pages, so the two never disagree. */
export interface Reply {
  text: string;
  bad?: boolean;
}

export function statusReply(
  data: AppData,
  today: string,
  wallet?: Wallet,
): Reply {
  if (wallet)
    return {
      text: `Your ${wallet} has ${formatMoney(walletBalances(data, today)[wallet] ?? 0)}.`,
    };
  const budget = computeBudget(data, today);
  if (overspend(budget)) return { text: catSays(budget).text, bad: true };
  if (budget.status !== "active") return { text: catSays(budget).text };
  const { safeToday, moneyLeft, until, spentToday } = budget;
  return {
    text: `You have ${formatMoney(safeToday)} left today, and ${formatMoney(moneyLeft)} to last until ${formatDay(until, "short")}. You spent ${formatMoney(spentToday)} today.`,
  };
}

/** One typing slip away, for a single longer word. */
const hasAlmost =
  (item: string) =>
  ({ note }: Expense) =>
    /^\S{5,}$/.test(item) &&
    note
      .toLowerCase()
      .split(/\s+/)
      .some((word) => word.length > 4 && almost(word, item.toLowerCase()));

/** The expenses in a period, or only those about something. */
export function matching(
  expenses: readonly Expense[],
  { from, to }: Period,
  about?: About,
): Expense[] {
  const during = expenses.filter((e) => e.date >= from && e.date <= to);
  if (!about) return during;
  if ("category" in about)
    return during.filter((e) => e.category === about.category);
  const inside = hasWords(about.item);
  const exact = ({ note }: Expense) => inside(note);
  return during.filter(expenses.some(exact) ? exact : hasAlmost(about.item));
}

const onThing = (about?: About) =>
  !about
    ? ""
    : ` on ${"category" in about ? about.category : `“${about.item}”`}`;

/** What to say when there is nothing to add up. Not having logged yet is not the same as not having spent. */
function nothing(
  expenses: readonly Expense[],
  today: string,
  { to, label }: Period,
  about?: About,
): Reply {
  if (to < firstLogged(expenses, today))
    return { text: `I have nothing logged ${label}.` };
  if (about && "item" in about)
    return {
      text: `I don't see “${about.item}” in what you logged ${label}.`,
    };
  return { text: `You spent nothing${onThing(about)} ${label}.` };
}

/** Adds up spending over the days asked about. */
export function spentReply(
  expenses: readonly Expense[],
  today: string,
  period: Period,
  about?: About,
): Reply {
  const total = sum(matching(expenses, period, about));
  return total
    ? {
        text: `You spent ${formatMoney(total)}${onThing(about)} ${period.label}.`,
      }
    : nothing(expenses, today, period, about);
}

/** The same days of the week or month before. Only up to the same day, or a month that has just begun would always be less. */
function compareReply(
  expenses: readonly Expense[],
  today: string,
  by: "week" | "month",
  flipped: boolean,
): Reply {
  const now = by === "week" ? thisWeek(today) : thisMonth(today);
  const ended = addDays(now.from, -1);
  const from = by === "week" ? addDays(now.from, -7) : `${ended.slice(0, 8)}01`;
  const same = addDays(from, daysBetween(now.from, today));
  const before = { from, to: same < ended ? same : ended, label: "" };
  if (firstLogged(expenses, today) > from)
    return {
      text: `I don't have all of last ${by}, so I can't compare yet.`,
    };
  const total = sum(matching(expenses, now));
  const change = total - sum(matching(expenses, before));
  const then = `by the same day last ${by}`;
  if (change === 0)
    return {
      text: `The same: ${formatMoney(total)} ${now.label}, and ${then}.`,
    };
  return {
    text: `${change > 0 !== flipped ? "Yes" : "No"}. ${formatMoney(total)} ${now.label}, ${formatMoney(Math.abs(change))} ${change > 0 ? "more" : "less"} than ${then}.`,
  };
}

/** Being over only today's limit still leaves something to plan with. */
const canPlan = (budget: Budget): budget is ActiveBudget => {
  const over = overspend(budget);
  return (
    budget.status === "active" &&
    budget.moneyLeft > 0 &&
    (!over || over.kind === "today")
  );
};

function lastReply(
  data: AppData,
  today: string,
  { flipped, dated }: Question,
): Reply {
  const budget = computeBudget(data, today);
  if (!canPlan(budget)) return statusReply(data, today);
  const recent = spendingReport(fromDaily(data.expenses, data), today, 7);
  const { average, trackedDays } = recent;
  const short = daysShort(budget, recent);
  if (short === null)
    return {
      text:
        average > 0
          ? "I need at least 3 days of spending to tell. Ask me again soon."
          : "You logged nothing this past week, so I can't tell yet.",
    };
  const like =
    trackedDays < 7
      ? `like the last ${trackedDays} days`
      : "like this past week";
  const pace = `t about ${formatMoney(average)} a day`;
  const { until } = budget;
  if (short > 0)
    return {
      text: `${flipped || dated ? "" : "Not at this pace. "}A${pace} it runs out around ${shortDay(addDays(until, -short))}. ${keepTo(budget)}`,
    };
  // Their day may be after the last one, which nothing is planned for, so there is no yes.
  if (dated)
    return {
      text: `A${pace}, ${like}, your money lasts until ${shortDay(until)}, your last day.`,
    };
  return {
    text: `${flipped ? "" : "Yes. "}A${pace}, ${like}, ${flipped ? "your money" : "it"} lasts until ${shortDay(until)}.`,
  };
}

function tomorrowReply(data: AppData, today: string): Reply {
  if (!canPlan(computeBudget(data, today))) return statusReply(data, today);
  const next = computeBudget(data, addDays(today, 1));
  return {
    text:
      next.status === "active"
        ? `${formatMoney(next.dailyLimit)} tomorrow, if you spend nothing more today.`
        : "Your money is planned until today. Choose a new last day in the Money tab.",
  };
}

/** The one asked about, or all of them when it is gone or none was named. */
const chosen = <T extends { id: string }>(list: readonly T[], id?: string) => {
  const one = list.filter((r) => r.id === id);
  return one.length ? one : list;
};

function billsReply({ plan }: AppData, today: string, id?: string): Reply {
  const bills = plan?.setAside ?? [];
  if (bills.length === 0) return { text: "You have no bills set aside." };
  const dated = comingUp(bills).bills;
  const ordered = [...dated, ...bills.filter((b) => b.due === undefined)];
  return {
    text: chosen(ordered, id)
      .map(({ name, amount, due }) => {
        const says = due && dueSays(due, today);
        const when = !says
          ? "no due day"
          : says.when === "soon"
            ? says.text.toLowerCase()
            : `due ${shortDay(due!)}, ${says.text}`;
        return `${name}, ${formatMoney(amount)}: ${when}.`;
      })
      .join("\n"),
  };
}

function goalsReply({ plan }: AppData, id?: string): Reply {
  const goals = plan?.goals ?? [];
  if (goals.length === 0) return { text: "You have no goals yet." };
  return {
    text: chosen(goals, id)
      .map(({ name, target, saved }) =>
        saved >= target
          ? `You have all ${formatMoney(target)} for ${name}.`
          : `${formatMoney(target - saved)} more. You have ${formatMoney(saved)} of ${formatMoney(target)} for ${name}.`,
      )
      .join("\n"),
  };
}

export function answerTo(
  question: Question,
  data: AppData,
  today: string,
): Reply {
  const { topic, about, by = "week", id, flipped = false } = question;
  const { expenses } = data;
  const period =
    question.period ??
    (topic === "total" && !about ? onlyToday(today) : thisMonth(today));
  const { label } = period;
  switch (topic) {
    case "total":
      return spentReply(expenses, today, period, about);
    case "compare":
      return compareReply(expenses, today, by, flipped);
    case "last":
      return lastReply(data, today, question);
    case "tomorrow":
      return tomorrowReply(data, today);
    case "bills":
      return billsReply(data, today, id);
    case "goals":
      return goalsReply(data, id);
    case "received": {
      const got = sum(
        data.incomes.filter(
          (i) => i.date >= period.from && i.date <= period.to,
        ),
      );
      return {
        text: `You got ${got ? formatMoney(got) : "nothing"} ${label}.`,
      };
    }
  }

  if (expenses.length === 0) return { text: `I have nothing logged ${label}.` };
  const found = matching(expenses, period, about);
  if (found.length === 0) return nothing(expenses, today, period, about);
  const total = sum(found);
  if (topic === "average") {
    const first = firstLogged(expenses, today);
    const from = first > period.from ? first : period.from;
    const days = daysBetween(from, period.to) + 1;
    return {
      text: `About ${formatMoney(Math.round(total / days))} a day${onThing(about)} ${label}.`,
    };
  }
  if (topic === "biggest") {
    const top = found.reduce((a, b) => (b.amount > a.amount ? b : a));
    return {
      text: `Your biggest${onThing(about)} ${label} was ${top.note || top.category}, ${formatMoney(top.amount)} on ${shortDay(top.date)}.`,
    };
  }
  const totals = new Map<string, number>();
  for (const e of found)
    totals.set(e.category, (totals.get(e.category) ?? 0) + e.amount);
  const [name, amount] = [...totals].reduce((a, b) => (b[1] > a[1] ? b : a));
  const most = amount * 2 > total;
  if (topic === "save")
    return {
      text: most
        ? `Most of your money ${label} went to ${name}, ${formatMoney(amount)}. Start there.`
        : `${name} took the most of your money ${label}, ${formatMoney(amount)}. Start there.`,
    };
  return {
    text: `${most ? `Mostly ${name}` : `${name} the most`} ${label}: ${formatMoney(amount)} of ${formatMoney(total)}.`,
  };
}
