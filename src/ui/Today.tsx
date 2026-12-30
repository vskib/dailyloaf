import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  computeBudget,
  isCounted,
  overspend,
  type ActiveBudget,
  type Budget,
} from "../core/budget";
import { removedNames } from "../core/categories";
import { formatDay } from "../core/dates";
import { fromDaily, removedAccounts } from "../core/accounts";
import { quickPicks, weeklyRecap } from "../core/insights";
import { leftoverSlice } from "../core/leftover";
import { catSays, greeting, recapSays } from "../core/message";
import { formatMoney } from "../core/money";
import type { Badge, Outfit } from "../core/badges";
import { breadLeft, slicesOf } from "../core/slices";
import type { AppData, Expense, Reserve } from "../core/types";
import { utangTotals } from "../core/utang";
import { addExpense } from "../db";
import { BackupReminder } from "./BackupReminder";
import { useCategoryIcon } from "./categories";
import { useCat } from "./cat";
import { ComingUp } from "./ComingUp";
import { noteBefore, noteDay } from "./dayNotes";
import { ExpenseList } from "./ExpenseList";
import { FitText } from "./FitText";
import { AddIcon, CashIcon, InfoIcon, UtangIcon } from "./icons";
import { Mascot } from "./Mascot";
import { UntilEditor } from "./MoneyScreen";
import { PopIcon } from "./PopIcon";
import { LeftoverArt, Slices } from "./Slices";
import { NewBadge } from "./StreakBadges";
import { colorTop } from "./theme";
import { TopButtons } from "./TopBar";
import { useOnce } from "./useOnce";
import { useScene, WALK } from "./useScene";
import { useClock } from "./useToday";

const heading = "text-[22px] leading-tight font-bold";
/** Sections that stay together in a column. On a phone they are all in one. */
const GROUP = "contents wide:flex wide:min-w-0 wide:flex-col wide:gap-7";

interface Props {
  data: AppData;
  today: string;
  /** Nothing covers the page, so the phone's status bar takes its color. */
  shown: boolean;
  /** Days in a row. */
  streak: number;
  onEdit: (e: Expense) => void;
  onAddMoney: () => void;
  onPay: (bill: Reserve) => void;
  /** Goes to all the bills, on the Money tab. */
  onBills: () => void;
  /** Missing until there is something to talk about. */
  onChat?: () => void;
  /** Whether the cat's bubble, which opens the chat, is in sight. */
  onBubble: (seen: boolean) => void;
  badges: Badge[];
  onBadges: () => void;
  onSettings: () => void;
  onWear: (outfit: Outfit) => void;
}

export function Today({
  data,
  today,
  shown,
  streak,
  onEdit,
  onAddMoney,
  onPay,
  onBills,
  onChat,
  onBubble,
  badges,
  onBadges,
  onSettings,
  onWear,
}: Props) {
  const { name } = useCat();
  const { expenses, incomes, plan } = data;
  const budget = useMemo(() => computeBudget(data, today), [data, today]);
  const iconOf = useCategoryIcon();
  const picks = useMemo(
    () =>
      quickPicks(
        expenses,
        today,
        removedNames(data.categories),
        undefined,
        removedAccounts(data),
      ),
    [expenses, today, data],
  );
  const recap = useMemo(() => weeklyRecap(expenses, today), [expenses, today]);
  const newBadge = badges.find((b) => b.earnedOn === today);
  const once = useOnce();
  const hello = useClock(greeting);
  const todays = expenses.filter((e) => e.date === today);
  const message = catSays(budget);
  const worried = message.mood === "worried";
  const leftover = useMemo(
    () => leftoverSlice(noteBefore(today), fromDaily(expenses, data), today),
    [expenses, data, today],
  );
  const { pose, walking, away } = useScene(
    newBadge?.days ?? (leftover === null ? undefined : `leftover ${today}`),
    worried,
  );
  const noMoney = budget.status === "no-money";
  const active = budget.status === "active" ? budget : null;
  const left = active && !overspend(active) ? Math.max(0, active.safeToday) : 0;
  useEffect(() => {
    if (active) noteDay({ day: today, left, spent: active.spentToday });
  }, [active, today, left]);
  const [topSeen, setTopSeen] = useState(true);
  useEffect(() => {
    // An iPhone also paints this color past the end of the page, so not once the top is out of sight.
    if (!shown || !topSeen) return;
    colorTop(worried ? "over" : "hero");
    return () => colorTop(null);
  }, [shown, topSeen, worried]);

  // The chat moves to the top of the screen once the bubble is out of sight.
  const bubble = useRef<HTMLElement>(null);
  useEffect(() => {
    const watch = new IntersectionObserver(
      ([seen]) => {
        setTopSeen(seen!.isIntersecting);
        onBubble(seen!.isIntersecting);
      },
      { rootMargin: "-70px 0px 0px" }, // where the chat button would cover it
    );
    watch.observe(bubble.current!);
    return () => {
      watch.disconnect();
      onBubble(true);
    };
  }, [onBubble]);

  return (
    <>
      <header
        className={`on-dark text-white -mt-[calc(env(safe-area-inset-top)+20px)] pt-[calc(env(safe-area-inset-top)+14px)] pb-[34px] transition-colors duration-500 ${worried ? "bg-[#bf2237]" : "bg-hero"}`}
      >
        <div className="wide:mx-auto wide:w-full wide:max-w-[1016px] flex min-h-11 items-center justify-between gap-2 pr-2.5 pl-5">
          <FitText
            as="h1"
            text={`${hello}, ${data.nickname}!`}
            max={18}
            min={15}
            className="min-w-0 flex-1 font-sans leading-tight font-semibold break-words"
          />
          <TopButtons
            streak={streak}
            onStreak={onBadges}
            onSettings={onSettings}
          />
        </div>
        <div className="wide:mx-auto wide:w-full wide:max-w-[1016px] wide:flex wide:items-end wide:gap-6">
          <Numbers budget={budget} />

          <section
            ref={bubble}
            aria-label="Budget status"
            className={`relative mt-3 flex min-h-32 items-end gap-3 pr-3 pl-5 wide:min-w-0 wide:flex-1 ${walking ? "overflow-x-clip" : ""}`}
          >
            <motion.div
              key={message.text}
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                type: "spring",
                stiffness: 420,
                damping: 20,
                delay: 0.08,
              }}
              style={{ originX: 1 }}
              className="relative mb-6 min-w-0 flex-1 rounded-[22px] rounded-br-[5px] bg-bubble px-4 py-3 text-ink"
            >
              <p
                role="status"
                className={`text-[15px] leading-snug font-semibold ${worried ? "text-bad" : ""}`}
              >
                {message.text}
              </p>
              {onChat && (
                // The whole bubble can be tapped.
                <button
                  type="button"
                  onClick={onChat}
                  className="mt-1 text-left text-sm font-semibold text-accent after:absolute after:inset-0 after:rounded-[22px]"
                >
                  Tell {name} what you spent
                </button>
              )}
            </motion.div>
            {/* The cat walks into its place, so the bubble never moves. It is on the edge of the page, so all of it shows. */}
            <motion.div
              // A new one at the end, so a walk that is cut short does not slide on.
              key={walking ? "walking" : "here"}
              className="relative top-1.5 w-36 shrink-0"
              initial={false}
              animate={{ x: away ? WALK.from : 0 }}
              transition={
                walking && !away
                  ? { duration: WALK.seconds, ease: "linear" }
                  : { duration: 0 }
              }
            >
              <Mascot
                {...(pose
                  ? { pose, mood: worried ? message.mood : undefined }
                  : { mood: message.mood })}
                // Its walk is drawn to the right, and it comes from there.
                className={`[&_svg]:block [&_svg]:overflow-visible ${walking ? "[&_svg]:-scale-x-100" : ""}`}
              />
            </motion.div>
          </section>
        </div>
      </header>

      {/* On a wide screen the loaf and what comes after the expenses are on the left, and the expenses on the right. The order stays that
          of a phone, for a keyboard and a screen reader too. */}
      <div className="relative -mt-[34px] rounded-t-[34px] bg-page pt-6">
        <div className="wide:mx-auto wide:w-full wide:max-w-[1016px] flex flex-col gap-7 px-5 wide:grid wide:grid-cols-2 wide:grid-rows-[auto_1fr] wide:gap-x-10">
          <div className={GROUP}>
            {newBadge && (
              <NewBadge
                key={newBadge.days}
                badge={newBadge}
                streak={streak}
                onSee={onBadges}
                onWear={onWear}
              />
            )}
            {leftover !== null && (
              <section
                aria-label="Yesterday"
                className="flex items-center gap-4"
              >
                <LeftoverArt />
                <div className="min-w-0">
                  <h2 className="text-lg leading-tight font-bold">
                    You left some for later!
                  </h2>
                  <p className="mt-0.5 text-soft">
                    Yesterday ended with {formatMoney(leftover)} to spare. It
                    went back into the loaf.
                  </p>
                </div>
              </section>
            )}
            {active && <Loaf budget={active} today={today} />}
            {budget.status === "no-date" && (
              <section>
                <h2 className={`mb-3 ${heading}`}>Make it last until</h2>
                <UntilEditor until={plan?.until ?? null} today={today} />
              </section>
            )}
            {noMoney && (
              <button
                type="button"
                onClick={onAddMoney}
                className="press flex h-14 w-full items-center justify-center gap-2 rounded-full bg-fill font-display text-lg font-bold text-on-fill"
              >
                <PopIcon icon={CashIcon} pop={incomes.length} /> Add money
              </button>
            )}
          </div>

          <div
            className={`${GROUP} wide:col-start-2 wide:row-span-2 wide:row-start-1`}
          >
            <section>
              <div className="flex items-baseline justify-between">
                <h2 className={heading}>Today's expenses</h2>
                {todays.length > 1 && (
                  <span className="font-semibold text-soft">
                    {todays.length} logged
                  </span>
                )}
              </div>
              {todays.length ? (
                <div className="-mx-2 mt-1">
                  <ExpenseList expenses={todays} onEdit={onEdit} />
                </div>
              ) : (
                <p className="pt-1 text-soft">
                  Nothing logged yet. Tap the plus button to add one.
                </p>
              )}
              {todays.length > 0 && !isCounted(today, data) && (
                <p className="flex gap-2 text-sm text-soft">
                  <InfoIcon size={18} className="mt-0.5 shrink-0" /> You haven't
                  added any money yet, so these are kept but not counted.
                </p>
              )}
            </section>

            {picks.length > 0 && (
              <section aria-label="Add again">
                <h2 className={heading}>Add again</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {picks.map((pick) => (
                    <motion.button
                      key={`${pick.category}${pick.amount}${pick.note}`}
                      type="button"
                      whileTap={{ scale: 0.93 }}
                      onClick={() =>
                        void once(
                          () => addExpense({ ...pick, date: today }),
                          `${pick.note || pick.category} added`,
                        )
                      }
                      className="flex h-11 max-w-full items-center gap-2 rounded-full bg-card pr-4 pl-1.5 font-semibold shadow-card"
                    >
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tile text-white">
                        <PopIcon icon={iconOf(pick.category)} size={16} />
                      </span>
                      <span className="truncate">
                        {pick.note || pick.category}
                      </span>
                      <span className="font-display text-soft">
                        {formatMoney(pick.amount)}
                      </span>
                      <AddIcon size={16} className="shrink-0 text-accent" />
                    </motion.button>
                  ))}
                </div>
              </section>
            )}
          </div>

          <div className={`${GROUP} wide:col-start-1`}>
            <ComingUp
              bills={plan?.setAside ?? []}
              today={today}
              onPay={onPay}
              onAll={onBills}
            />

            {recap && (
              <section>
                <h2 className={heading}>Your week so far</h2>
                <p className="mt-1 font-display text-3xl font-bold break-words">
                  {formatMoney(recap.total)}
                </p>
                <p className="text-sm text-soft">spent since Monday</p>
                <p className="mt-2 font-semibold break-words">
                  {recapSays(recap)}
                </p>
              </section>
            )}

            <BackupReminder data={data} today={today} />
            <UtangNote data={data} />
          </div>
        </div>
      </div>
    </>
  );
}

/** The most important number in the app, straight on the color of the top. */
function Numbers({ budget }: { budget: Budget }) {
  if (budget.status === "no-money") return null;
  const over = overspend(budget);
  const active = budget.status === "active" ? budget : null;
  const main = over
    ? {
        label: {
          money: "Over the money you got by",
          held: "Into money you set aside by",
          today: "Over today's limit by",
        }[over.kind],
        value: over.amount,
      }
    : active
      ? { label: "Safe to spend today", value: active.safeToday }
      : { label: "Money you have", value: budget.moneyLeft };
  return (
    <section className="px-5 pt-3 wide:min-w-0 wide:flex-1 wide:pb-6">
      <h2 className="font-sans font-semibold">{main.label}</h2>
      <motion.div
        key={main.value}
        data-testid="main-number"
        initial={{ scale: 0.92 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 500, damping: 15 }}
        style={{ originX: 0 }}
      >
        <FitText
          text={formatMoney(main.value)}
          max={72}
          min={30}
          className="font-display leading-[1.05] font-extrabold tracking-[-0.03em]"
        />
      </motion.div>
      {active && (
        <p className="mt-1 font-medium">
          {formatMoney(active.spentToday)} spent of{" "}
          {formatMoney(Math.max(0, active.dailyLimit))}
        </p>
      )}
      {budget.waiting > 0 && (
        <p className="mt-1 text-sm font-medium">
          Still waiting for {formatMoney(budget.waiting)}. Not counted yet.
        </p>
      )}
    </section>
  );
}

/** The days ahead as slices, and the money for all of them. */
function Loaf({ budget, today }: { budget: ActiveBudget; today: string }) {
  const { daysLeft, until, moneyLeft } = budget;
  const [slices, days] = breadLeft(budget, today);
  return (
    <section>
      <h2 className={heading}>{slices}</h2>
      <p className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="text-soft">
          {daysLeft === 1
            ? days
            : `${days}, until ${formatDay(until, "short").replace(/, \d+$/, "")}`}
        </span>
        <span
          className={`font-display text-lg font-bold ${moneyLeft < 0 ? "text-bad" : ""}`}
        >
          {formatMoney(moneyLeft)}
        </span>
      </p>
      <Slices {...slicesOf(budget, today)} />
    </section>
  );
}

function UtangNote({ data }: { data: AppData }) {
  const { owe, owed } = utangTotals(data.plan);
  const notes = [
    owe > 0 && `You owe ${formatMoney(owe)}.`,
    owed > 0 &&
      `${formatMoney(owed)} is owed to you. Not counted until you get it back.`,
  ].filter(Boolean);
  if (notes.length === 0) return null;
  return (
    <p className="flex gap-2 text-sm text-soft">
      <UtangIcon size={18} className="mt-0.5 shrink-0" />
      {notes.join(" ")}
    </p>
  );
}
