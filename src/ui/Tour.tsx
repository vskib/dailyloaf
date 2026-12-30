import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
} from "motion/react";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { glide, resist } from "../core/fling";
import { WALLETS } from "../core/types";
import type { Mood } from "./catArt";
import {
  AddIcon,
  BackupIcon,
  BadgeIcon,
  BillIcon,
  BusIcon,
  CatIcon,
  CheckIcon,
  DashboardIcon,
  FoodIcon,
  GoalIcon,
  HistoryIcon,
  HomeIcon,
  LockIcon,
  PhoneIcon,
  ShieldIcon,
  TagIcon,
  UtangIcon,
  WalletIcon,
  type Icon,
} from "./icons";
import { Mascot } from "./Mascot";
import { onFeet } from "./poses";
import { PopIcon } from "./PopIcon";
import { cardStyle, WalletBadge } from "./wallets";

interface Step {
  mood: Mood;
  title: string;
  text: string;
  Demo: () => ReactNode;
}

const STEPS: Step[] = [
  {
    mood: "wave",
    title: "Let me show you around",
    text: "I'll help you make your money last. This takes about a minute.",
    Demo: TabsDemo,
  },
  {
    mood: "happy",
    title: "Add money when you get it",
    text: "Tap your wallet, then the card it went into. Any amount, any day.",
    Demo: MoneyDemo,
  },
  {
    mood: "think",
    title: "I do the math",
    text: "Choose how long your money should last, and I'll split it across those days. Anything you don't spend carries over.",
    Demo: DailyDemo,
  },
  {
    mood: "cool",
    title: "Some days need more",
    text: "Give school days more and free days less. It's in the Money tab, under Make it last until.",
    Demo: DaysDemo,
  },
  {
    mood: "happy",
    title: "Tap plus when you spend",
    text: "Log it right away and I'll tell you what's still safe to spend today.",
    Demo: SpendDemo,
  },
  {
    mood: "wave",
    title: "Or just tell me",
    text: "Type what you bought in the chat. You can ask me things too, like what's left or if you can buy something.",
    Demo: ChatDemo,
  },
  {
    mood: "love",
    title: "Plan ahead",
    text: "Set money aside for bills and goals, and I'll keep it out of your daily amount. Write down utang too.",
    Demo: PlanDemo,
  },
  {
    mood: "happy",
    title: "Make it yours",
    text: "Log every day to earn badges and rare outfits. You can dress me up in Settings too.",
    Demo: YoursDemo,
  },
  {
    mood: "cool",
    title: "Your records stay with you",
    text: "They're saved only on this phone, so back them up often. I'll remind you.",
    Demo: SafeDemo,
  },
];

const pop = (delay: number) => ({
  initial: { scale: 0, opacity: 0 },
  animate: { scale: 1, opacity: 1 },
  transition: { type: "spring" as const, stiffness: 420, damping: 17, delay },
});
const slide = (delay: number) => ({
  initial: { x: 60, opacity: 0 },
  animate: { x: 0, opacity: 1 },
  transition: { type: "spring" as const, stiffness: 320, damping: 24, delay },
});

interface Props {
  open: boolean;
  onClose: () => void;
  /** Closes the tour and opens the add-money form. */
  onStart: () => void;
}

export function Tour({ open, onClose, onStart }: Props) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="fixed inset-0 z-50 overflow-y-auto bg-page outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <Pages onClose={onClose} onStart={onStart} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Pages({ onClose, onStart }: Omit<Props, "open">) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const { mood, title, text, Demo } = STEPS[step]!;
  const last = step === STEPS.length - 1;

  const calm = useReducedMotion() ?? false;
  /** How far a finger has moved the page, and whether it is moving it sideways at all. */
  const pulled = useMotionValue(0);
  const sideways = useRef(false);

  const go = (change: 1 | -1) => {
    const next = step + change;
    if (next < 0 || next >= STEPS.length) return;
    setDirection(change);
    setStep(next);
  };

  return (
    <motion.div
      onPanStart={(_, { offset }) => {
        sideways.current = Math.abs(offset.x) > Math.abs(offset.y) * 1.5;
      }}
      onPan={(_, { offset }) => {
        if (!sideways.current) return;
        const edge = offset.x > 0 ? step === 0 : last;
        pulled.set(edge ? resist(offset.x) : offset.x);
      }}
      onPanEnd={(_, { offset, velocity }) => {
        if (!sideways.current) return;
        sideways.current = false;
        const change = offset.x < 0 ? 1 : -1;
        // Where it would end by itself, so a short flick is enough and one that turns back is not.
        const ends = (offset.x + glide(velocity.x)) * -change;
        // The old page leaves from where the finger left it (see onExitComplete).
        if (ends > 60 && STEPS[step + change]) go(change);
        else if (calm) pulled.set(0);
        else
          animate(pulled, 0, {
            type: "spring",
            bounce: 0,
            duration: 0.35,
            velocity: velocity.x,
          });
      }}
      className="mx-auto flex min-h-dvh max-w-md touch-pan-y flex-col overflow-x-clip pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+16px)]"
    >
      <div className="flex h-14 shrink-0 items-center justify-between px-4">
        <p className="px-1 text-sm font-semibold text-soft">
          {step + 1} of {STEPS.length}
        </p>
        {!last && (
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-full px-4 font-bold text-accent"
          >
            Skip
          </button>
        )}
      </div>

      <div className="relative flex h-44 shrink-0 items-end justify-center">
        <div className="absolute inset-x-0 bottom-0 h-28 bg-hero" />
        {/* Hops each time the page changes. */}
        <motion.div
          key={step}
          initial={{ y: 0, rotate: 0 }}
          animate={
            step === 0
              ? { y: [160, -18, 0] }
              : { y: [0, -26, 0], rotate: [0, 6 * direction, 0] }
          }
          transition={{ duration: step === 0 ? 0.7 : 0.45, ease: "easeOut" }}
          className="relative"
        >
          <Mascot
            {...onFeet(mood)}
            className={`[&_svg]:block [&_svg]:overflow-visible mb-1 w-40`}
          />
        </motion.div>
      </div>

      <motion.div style={{ x: pulled }} className="relative flex-1 px-4">
        <AnimatePresence
          mode="wait"
          initial={false}
          custom={direction}
          onExitComplete={() => pulled.jump(0)}
        >
          <motion.div
            key={step}
            custom={direction}
            variants={{
              enter: (d: number) => ({ x: d * 70, opacity: 0 }),
              shown: { x: 0, opacity: 1 },
              leave: (d: number) => ({
                x: d * -70,
                opacity: 0,
                transition: { duration: 0.13 },
              }),
            }}
            initial="enter"
            animate="shown"
            exit="leave"
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
          >
            <div className="relative mt-5 rounded-[26px] bg-card px-5 py-4 text-center shadow-soft">
              <span
                aria-hidden
                className="absolute -top-1.5 left-1/2 size-4 -translate-x-1/2 rotate-45 rounded-[3px] bg-card"
              />
              <div aria-live="polite">
                <Dialog.Title className="text-2xl leading-tight font-bold">
                  {title}
                </Dialog.Title>
                <Dialog.Description className="mt-1.5 leading-snug text-soft">
                  {text}
                </Dialog.Description>
              </div>
            </div>
            <div
              aria-hidden
              className="mt-4 flex min-h-52 items-center justify-center"
            >
              <div className="w-full">
                <Demo />
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <div className="shrink-0 px-4 pt-3">
        <div aria-hidden className="mb-4 flex justify-center gap-1.5">
          {STEPS.map(({ title }, i) => (
            <motion.span
              key={title}
              animate={{ width: i === step ? 26 : 8 }}
              transition={{ type: "spring", stiffness: 420, damping: 28 }}
              className={`h-2 rounded-full ${i === step ? "bg-fill" : "bg-line"}`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => go(-1)}
              className="press h-14 rounded-full bg-tint px-6 font-display text-lg font-bold text-accent"
            >
              Back
            </button>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => (last ? onStart() : go(1))}
            className="h-14 flex-1 rounded-full bg-fill font-display text-lg font-bold text-on-fill"
          >
            {last ? "Add my money" : step === 0 ? "Show me" : "Next"}
          </motion.button>
        </div>
        {last && (
          <button
            type="button"
            onClick={onClose}
            className="mt-1 h-11 w-full font-bold text-accent"
          >
            I'll look around first
          </button>
        )}
      </div>
    </motion.div>
  );
}

/** Counts up as each moment (in milliseconds) passes. */
function useMoments(times: number[]): number {
  const [passed, setPassed] = useState(0);
  const schedule = useRef(times);
  useEffect(() => {
    const timers = schedule.current.map((time, i) =>
      setTimeout(() => setPassed(i + 1), time),
    );
    return () => timers.forEach(clearTimeout);
  }, []);
  return passed;
}

function Amount({ children }: { children: string }) {
  return (
    <motion.p
      key={children}
      initial={{ scale: 0.8 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 13 }}
      className="font-display text-4xl font-bold"
    >
      {children}
    </motion.p>
  );
}

/** Grey for an expense, like its category icon in the app. */
function Tile({ icon, expense }: { icon: Icon; expense?: boolean }) {
  return (
    <span
      className={`grid size-10 shrink-0 place-items-center rounded-2xl ${expense ? "bg-tile text-white" : "bg-tint text-accent"}`}
    >
      <PopIcon icon={icon} size={20} delay={0.2} />
    </span>
  );
}

function Tiles({ tiles }: { tiles: [Icon, string, string][] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {tiles.map(([icon, name, what], i) => (
        <motion.div
          key={name}
          {...pop(0.35 + i * 0.13)}
          className="rounded-[22px] bg-card p-3.5 shadow-soft"
        >
          <Tile icon={icon} />
          <p className="mt-2 font-display text-lg leading-tight font-bold">
            {name}
          </p>
          <p className="text-sm text-soft">{what}</p>
        </motion.div>
      ))}
    </div>
  );
}

function TabsDemo() {
  return (
    <Tiles
      tiles={[
        [HomeIcon, "Today", "What you can spend"],
        [DashboardIcon, "Insights", "Where it all goes"],
        [HistoryIcon, "History", "Everything you logged"],
        [WalletIcon, "Money", "Wallet, banks, goals"],
      ]}
    />
  );
}

function YoursDemo() {
  return (
    <Tiles
      tiles={[
        [BadgeIcon, "Badges", "Each has a rare outfit"],
        [CatIcon, "Your cat", "Pick a cat and outfit"],
        [TagIcon, "Categories", "Make your own"],
        [LockIcon, "PIN lock", "Keeps others out"],
      ]}
    />
  );
}

/** How far the cards stick out of the open wallet, for each one in front. */
const STRIP = 44;

/** The real wallet (see wallet.css), cut off at the bottom. It opens, and money goes into one of its cards. */
function MoneyDemo() {
  const step = useMoments([800, 2000]);
  return (
    <div className="wallet relative h-[250px] overflow-clip rounded-[26px] bg-card shadow-soft">
      <span className="wallet-parts !top-[172px]">
        <span className="wallet-behind" />
        {WALLETS.map((wallet, i) => (
          <span
            key={wallet}
            data-color
            className="wallet-card"
            style={{
              ...cardStyle(i),
              transition: `transform 500ms ${i * 45}ms cubic-bezier(0.2, 1.3, 0.4, 1)`,
              ...(step > 0 && {
                transform: `translateY(${(i - WALLETS.length) * STRIP - 10}px)`,
              }),
            }}
          >
            <span className="flex h-[25px] items-center gap-2 px-3 text-sm font-bold">
              <WalletBadge wallet={wallet} small /> {wallet}
              {wallet === "GCash" && step > 1 && (
                <motion.span {...pop(0)} className="ml-auto font-display">
                  +₱500
                </motion.span>
              )}
            </span>
          </span>
        ))}
        <span className="wallet-pocket" />
        <span
          className="wallet-strap"
          style={{
            transition: "transform 300ms",
            transform: step > 0 ? "translateX(62px)" : undefined,
          }}
        />
      </span>
    </div>
  );
}

function DailyDemo() {
  const done = useMoments([1500]) > 0;
  return (
    <div className="rounded-[26px] bg-card p-5 text-center shadow-soft">
      <p className="font-semibold text-soft">₱1,000 for 10 days</p>
      <div className="mt-3 flex h-20 items-end gap-1.5">
        {Array.from({ length: 10 }, (_, i) => (
          <motion.span
            key={i}
            initial={{ height: "0%" }}
            animate={{ height: "100%" }}
            transition={{
              type: "spring",
              stiffness: 260,
              damping: 16,
              delay: 0.3 + i * 0.09,
            }}
            className={`flex-1 rounded-t-lg ${i === 0 ? "bg-fill" : "bg-fill/35"}`}
          />
        ))}
      </div>
      <div className="mt-3 h-16">
        {done && (
          <motion.div {...pop(0)}>
            <p className="font-display text-4xl leading-none font-bold">₱100</p>
            <p className="mt-1 text-sm text-soft">safe to spend today</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}

function DaysDemo() {
  const done = useMoments([900]) > 0;
  return (
    <div className="rounded-[26px] bg-card p-5 text-center shadow-soft">
      <p className="font-semibold text-soft">₱600 for 7 days</p>
      <div className="mt-3 flex h-40 items-end gap-1.5">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, i) => {
          const less = done && i > 4;
          return (
            <span key={day} className="min-w-0 flex-1 text-xs font-semibold">
              <span className="block text-ink">
                {done ? (less ? "₱50" : "₱100") : "₱85"}
              </span>
              <motion.span
                animate={{ height: done ? (less ? 50 : 100) : 85 }}
                transition={{ type: "spring", stiffness: 260, damping: 18 }}
                className={`my-1 block rounded-t-lg ${less ? "bg-fill/35" : "bg-fill"}`}
              />
              <span className="block text-soft">{day}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

function ChatDemo() {
  const said = useMoments([500, 1100, 1900, 2400]);
  const chat = [
    "jeep 15, lunch 65",
    "Logged both. ₱20.00 left today.",
    "how much did I spend today?",
    "You spent ₱80.00 today.",
  ];
  return (
    <div className="flex min-h-[208px] flex-col justify-end gap-2 rounded-[26px] bg-card p-4 shadow-soft">
      {chat.slice(0, said).map((text, i) => (
        <motion.p
          key={text}
          {...pop(0)}
          className={`w-fit max-w-[90%] rounded-[18px] px-3.5 py-2 text-[15px] leading-snug font-semibold ${i % 2 ? "bg-well" : "self-end bg-fill text-on-fill"}`}
        >
          {text}
        </motion.p>
      ))}
    </div>
  );
}

function SpendDemo() {
  const logged = useMoments([1000, 2100]);
  const rows = [
    {
      icon: BusIcon,
      name: "Jeepney",
      amount: "₱15",
    },
    {
      icon: FoodIcon,
      name: "Merienda",
      amount: "₱25",
    },
  ];
  return (
    <div className="rounded-[26px] bg-card p-5 shadow-soft">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-soft">Safe to spend today</p>
          <Amount>{["₱100", "₱85", "₱60"][logged]!}</Amount>
        </div>
        <motion.span
          animate={{ scale: [1, 0.82, 1], rotate: [0, 90, 90] }}
          transition={{
            duration: 0.45,
            delay: 0.65,
            repeat: 1,
            repeatDelay: 0.65,
          }}
          className="grid size-14 place-items-center rounded-full bg-fill text-on-fill"
        >
          <AddIcon size={28} />
        </motion.span>
      </div>
      <div className="mt-3 h-[104px] space-y-3">
        {rows.slice(0, logged).map(({ icon, name, amount }) => (
          <motion.div
            key={name}
            {...slide(0)}
            className="flex items-center gap-3"
          >
            <Tile icon={icon} expense />
            <span className="flex-1 font-semibold">{name}</span>
            <span className="font-display text-lg font-bold">{amount}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function PlanDemo() {
  const reached = useMoments([1700]) > 0;
  return (
    <div className="space-y-3">
      <motion.div
        {...slide(0.25)}
        className="flex items-center gap-3 rounded-[22px] bg-card p-4 shadow-soft"
      >
        <Tile icon={BillIcon} />
        <span className="flex-1">
          <b className="block">Boarding</b>
          <span className="text-sm text-soft">Set aside until you pay it</span>
        </span>
        <span className="font-display text-lg font-bold">₱800</span>
      </motion.div>
      <motion.div
        {...slide(0.45)}
        className="rounded-[22px] bg-card p-4 shadow-soft"
      >
        <div className="flex items-center gap-3">
          <Tile icon={GoalIcon} />
          <span className="flex-1">
            <b className="block">New shoes</b>
            <span className="text-sm text-soft">
              {reached ? "You reached it!" : "Saving up"}
            </span>
          </span>
          {reached ? (
            <motion.span
              {...pop(0)}
              className="grid size-9 place-items-center rounded-full bg-fill text-on-fill"
            >
              <CheckIcon size={20} />
            </motion.span>
          ) : (
            <span className="font-display text-lg font-bold">₱600</span>
          )}
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-well">
          <motion.div
            initial={{ width: "0%" }}
            animate={{ width: "100%" }}
            transition={{ duration: 1, delay: 0.7, ease: "easeInOut" }}
            className="h-full rounded-full bg-fill"
          />
        </div>
      </motion.div>
      <motion.div
        {...slide(0.65)}
        className="flex items-center gap-3 rounded-[22px] bg-card p-4 shadow-soft"
      >
        <Tile icon={UtangIcon} />
        <span className="flex-1">
          <b className="block">Ana</b>
          <span className="text-sm text-soft">You borrowed this</span>
        </span>
        <span className="font-display text-lg font-bold">₱200</span>
      </motion.div>
    </div>
  );
}

function SafeDemo() {
  return (
    <div className="flex items-center justify-center gap-5 rounded-[26px] bg-card p-6 shadow-soft">
      <motion.span
        {...pop(0.25)}
        className="relative grid h-28 w-20 place-items-center rounded-[20px] bg-tint text-accent"
      >
        <PhoneIcon size={44} />
        <motion.span
          {...pop(0.65)}
          className="absolute -right-3 -bottom-2 grid size-10 place-items-center rounded-full bg-fill text-on-fill"
        >
          <ShieldIcon size={22} />
        </motion.span>
      </motion.span>
      <motion.span
        initial={{ width: 0 }}
        animate={{ width: 44 }}
        transition={{ delay: 1, duration: 0.5 }}
        className="h-1.5 rounded-full bg-fill"
      />
      <motion.span
        {...pop(1.4)}
        className="grid justify-items-center gap-1.5 text-sm font-semibold text-soft"
      >
        <span className="grid size-16 place-items-center rounded-[20px] bg-tint text-accent">
          <BackupIcon size={30} />
        </span>
        Backup file
      </motion.span>
    </div>
  );
}
