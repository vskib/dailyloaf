import { useReducedMotion } from "motion/react";
import { Dialog } from "radix-ui";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatMoney } from "../core/money";
import {
  WALLETS,
  type AppData,
  type Reserve,
  type Wallet,
} from "../core/types";
import { walletBalances } from "../core/wallets";
import { FitText } from "./FitText";
import { BankIcon, CloseIcon } from "./icons";
import { MoneyBody, moneyDraft } from "./IncomeSheet";
import { useToast } from "./Toast";
import { useCounted } from "./useCounted";
import { useSwipeDown } from "./useSwipeDown";
import { cardStyle, WalletBadge } from "./wallets";
import { BalanceBody } from "./WalletSheets";

/** `start` and `end` look like the closed wallet, where it lies on the page. How each stage looks is in wallet.css. */
type Stage = "start" | "cards" | "amount" | "balance" | "end";

/** The second tap of a double tap lands on what has just appeared. */
const DOUBLE_TAP_MS = 250;
/** When the flying money reaches its card, and when the wallet closes after it. As long as the movements in wallet.css. */
const LANDS_MS = 430;
const CLOSES_MS = 990;
const BACK_HOME_MS = 480;

/** Where the closed wallet is, or below the screen when it cannot be seen. The first is how far it is from the middle, which it is not
 *  in when the page has two columns. */
function findHome(): [across: string, down: string] {
  const box = document
    .querySelector("[data-wallet-home]")
    ?.getBoundingClientRect();
  return box && box.height > 0 && box.bottom > 0 && box.top < window.innerHeight
    ? [
        `${box.left + box.width / 2 - document.documentElement.clientWidth / 2}px`,
        `${box.top}px`,
      ]
    : ["0px", "calc(100dvh + 60px)"];
}

/** The wallet from the logo: its cards pop up, one is chosen, and money goes into it. It is taken out of the page when mounted, and
 *  `onClosed` is called once it is back. */
export function OpenWallet({
  waiting,
  data,
  today,
  onClosed,
  onBank,
}: {
  /** Expected money that has now arrived. */
  waiting?: Reserve;
  data: AppData;
  today: string;
  onClosed: () => void;
  /** Called instead when the money goes to a bank account, once it is closed. */
  onBank: () => void;
}) {
  const calm = useReducedMotion() ?? false;
  const toast = useToast();
  const [stage, setStage] = useState<Stage>("start");
  /** The stage it is closed from, whose title and form stay while they go away. */
  const [last, setLast] = useState<Stage>("cards");
  const [home, setHome] = useState(findHome);
  const [chosen, setChosen] = useState<Wallet>();
  const [draft, setDraft] = useState(() => moneyDraft(waiting));
  /** What was just saved, on its way to the card. */
  const [added, setAdded] = useState<number>();
  /** The cards show what they held before, until the money gets there. */
  const [landed, setLanded] = useState(false);
  const [opener] = useState(() => document.activeElement);
  const toBank = useRef(false);
  const since = useRef(0);
  const content = useRef<HTMLDivElement>(null);

  const forming = stage === "amount" || stage === "balance";
  const isOut = forming || stage === "cards";
  const go = (next: Stage) => {
    since.current = performance.now();
    setStage(next);
  };
  const tooSoon = () => performance.now() - since.current < DOUBLE_TAP_MS;
  const shut = () => {
    setLast(stage);
    setHome(findHome());
    go("end");
  };
  /** One step at a time, but never away from money that is already saved. */
  const back = () => {
    if (!isOut) return;
    if (stage === "cards" || added !== undefined) shut();
    else go(stage === "balance" ? "amount" : "cards");
  };
  const swipe = useSwipeDown(forming, back);

  useEffect(() => {
    if (added === undefined || stage === "end") return;
    const landing = setTimeout(() => setLanded(true), calm ? 0 : LANDS_MS);
    const closing = setTimeout(shut, calm ? 0 : CLOSES_MS);
    return () => {
      clearTimeout(landing);
      clearTimeout(closing);
    };
  }, [added, stage === "end"]);

  useEffect(() => {
    if (stage !== "end") return;
    if (added !== undefined) toast(`${formatMoney(added)} added to ${chosen}`);
    const timer = setTimeout(
      () => (toBank.current ? onBank() : onClosed()),
      calm ? 0 : BACK_HOME_MS,
    );
    return () => clearTimeout(timer);
  }, [stage]);

  // A form that was pulled down goes on from there by itself.
  useLayoutEffect(() => {
    const pad = swipe.sheet.ref.current;
    pad?.style.removeProperty("transition");
    pad?.style.removeProperty("transform");
  }, [stage]);

  useEffect(() => {
    if (!isOut) return;
    content.current
      ?.querySelector<HTMLElement>(
        forming ? "#amount" : `[data-card=${chosen ?? WALLETS[0]}] button`,
      )
      ?.focus({ preventScroll: true });
  }, [stage]);

  const balances = walletBalances(data, today);
  const says = stage === "end" ? last : stage;
  const title =
    says === "balance"
      ? `How much is in ${chosen}?`
      : says === "amount"
        ? `Add money to ${chosen}`
        : "Where does it go?";
  const { sheet } = swipe;
  return (
    <Dialog.Root open onOpenChange={(next) => !next && back()}>
      <Dialog.Portal>
        <Dialog.Overlay
          data-stage={stage}
          onClick={() => tooSoon() || back()}
          className="wallet-shade fixed inset-0 z-40"
        />
        <Dialog.Content
          ref={content}
          aria-describedby={undefined}
          data-stage={stage}
          style={
            { "--across": home[0], "--home": home[1] } as React.CSSProperties
          }
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            e.preventDefault();
            back();
          }}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            if (opener instanceof HTMLElement)
              opener.focus({ preventScroll: true });
          }}
          className="wallet wallet-open pointer-events-none! fixed inset-0 z-40 outline-none"
        >
          <div className="wallet-top">
            <button
              type="button"
              aria-label={forming ? "Back" : "Close"}
              onClick={back}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-white/20"
            >
              <CloseIcon size={20} />
            </button>
            <Dialog.Title className="min-w-0 px-2 text-center text-lg leading-tight font-bold">
              {title}
            </Dialog.Title>
            <span className="size-11 shrink-0" />
          </div>

          <button
            type="button"
            inert={stage !== "cards"}
            onClick={() => {
              if (tooSoon()) return;
              toBank.current = true;
              shut();
            }}
            className="wallet-bank"
          >
            <BankIcon size={18} /> To a bank account
          </button>

          <div className="wallet-parts">
            <span className="wallet-behind" />
            {WALLETS.map((wallet, i) => (
              <Card
                key={wallet}
                wallet={wallet}
                index={i}
                amount={balances[wallet] ?? 0}
                hold={!landed}
                chosen={wallet === chosen}
                stage={stage}
                onPick={() => {
                  if (tooSoon()) return;
                  setChosen(wallet);
                  go("amount");
                }}
                onFix={() => added === undefined && go("balance")}
              />
            ))}
            <span className="wallet-pocket" />
            <span className="wallet-strap" />
          </div>

          <div
            {...sheet}
            data-wallet-pad
            inert={!forming}
            className="wallet-pad"
          >
            <div
              data-grab
              aria-hidden
              className="flex h-6 shrink-0 touch-none justify-center pt-2"
            >
              <span className="h-1 w-9 rounded-full bg-line" />
            </div>
            {chosen &&
              (says === "balance" ? (
                <BalanceBody
                  wallet={chosen}
                  data={data}
                  today={today}
                  onClose={() => {
                    setLanded(true);
                    shut();
                  }}
                />
              ) : (
                <MoneyBody
                  draft={draft}
                  onDraft={setDraft}
                  wallet={chosen}
                  waiting={waiting}
                  lands
                  data={data}
                  today={today}
                  onSaved={setAdded}
                />
              ))}
          </div>

          {added !== undefined && !calm && (
            <div data-flying aria-hidden className="wallet-flying">
              <span>+{formatMoney(added)}</span>
            </div>
          )}
          <Begin
            onReady={() => {
              // Has it drawn on the page first, so that it moves from there.
              content.current?.getBoundingClientRect();
              go("cards");
            }}
          />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Says when everything around it is on the page, which in a dialog is later than for the component that shows it. */
function Begin({ onReady }: { onReady: () => void }) {
  useLayoutEffect(onReady, []);
  return null;
}

function Card({
  wallet,
  index,
  amount,
  hold,
  chosen,
  stage,
  onPick,
  onFix,
}: {
  wallet: Wallet;
  index: number;
  amount: number;
  hold: boolean;
  chosen: boolean;
  stage: Stage;
  onPick: () => void;
  onFix: () => void;
}) {
  const shown = useCounted(amount, hold);
  const forming = stage === "amount" || stage === "balance";
  return (
    <div
      className="wallet-card"
      style={cardStyle(index)}
      data-card={wallet}
      data-color
      data-chosen={(chosen && forming) || undefined}
      inert={stage === "end" || (forming && !chosen)}
    >
      <button
        type="button"
        disabled={stage !== "cards"}
        onClick={onPick}
        className="wallet-face"
      >
        <WalletBadge wallet={wallet} />
        <span className="wallet-says">
          <span className="font-display font-bold">{wallet}</span>
          <span className="wallet-holds">
            {shown < 0 && (
              <span className="block text-xs leading-tight font-semibold">
                Below zero
              </span>
            )}
            <FitText
              as="span"
              text={formatMoney(shown)}
              max={19}
              min={9}
              className="block leading-tight font-display font-bold tabular-nums"
            />
          </span>
        </span>
      </button>
      {chosen && stage === "amount" && (
        <button type="button" onClick={onFix} className="wallet-fix">
          Fix balance
        </button>
      )}
    </div>
  );
}
