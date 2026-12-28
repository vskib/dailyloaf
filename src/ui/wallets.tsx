import { RadioGroup } from "radix-ui";
import { createContext, useContext, type CSSProperties } from "react";
import bdo from "../assets/wallets/bdo.png";
import bpi from "../assets/wallets/bpi.png";
import chinabank from "../assets/wallets/chinabank.png";
import eastwest from "../assets/wallets/eastwest.png";
import gcash from "../assets/wallets/gcash.png";
import gotyme from "../assets/wallets/gotyme.png";
import landbank from "../assets/wallets/landbank.png";
import maribank from "../assets/wallets/maribank.png";
import maya from "../assets/wallets/maya.png";
import metrobank from "../assets/wallets/metrobank.png";
import pnb from "../assets/wallets/pnb.png";
import rcbc from "../assets/wallets/rcbc.png";
import securitybank from "../assets/wallets/securitybank.png";
import unionbank from "../assets/wallets/unionbank.png";
import {
  WALLETS,
  type Account,
  type AccountColor,
  type Wallet,
} from "../core/types";
import { CashIcon } from "./icons";
import { PopIcon } from "./PopIcon";

/** The apps' own store icons, bundled so they show offline. */
const LOGOS: Record<Wallet, string> = {
  GCash: gcash,
  Maya: maya,
  GoTyme: gotyme,
  MariBank: maribank,
  BDO: bdo,
  BPI: bpi,
  Metrobank: metrobank,
  Landbank: landbank,
  UnionBank: unionbank,
  "Security Bank": securitybank,
  RCBC: rcbc,
  PNB: pnb,
  "China Bank": chinabank,
  EastWest: eastwest,
};

/** Behind the first letter of a bank without a logo. Dark enough for white, and the same in light and dark. */
export const ACCOUNT_BACKS: Record<AccountColor, string> = {
  blue: "#1d5fc4",
  teal: "#0b7285",
  green: "#2b7a35",
  orange: "#b34a00",
  red: "#c22b32",
  pink: "#b8296f",
  purple: "#7a3fb5",
  gray: "#5c5c66",
};

/** The bank accounts, for the many places that show or pick one. `shown` leaves out removed ones that hold nothing. */
export const AccountsContext = createContext<{
  all: readonly Account[];
  shown: readonly Account[];
}>({ all: [], shown: [] });
export const useAccounts = () => useContext(AccountsContext);

/** The name of every place money can be, for checking forms. */
export function useWalletNames(): Wallet[] {
  const { all } = useAccounts();
  return [...WALLETS, ...all.map((a) => a.name)];
}

/** Cash has no logo, so it gets an icon on this. Dark enough for white, and the same in light and dark. */
const CASH_COLOR = "#8a5a08";

/** Each card of the wallet, in the color behind its app's logo. GCash's is a little darker, so that small white text can be read on it. */
const CARDS: Record<
  (typeof WALLETS)[number],
  { back: string; text: string; pill: string }
> = {
  Cash: { back: CASH_COLOR, text: "#ffffff", pill: "rgb(0 0 0 / 0.28)" },
  GCash: { back: "#1a6bf0", text: "#ffffff", pill: "rgb(0 0 0 / 0.28)" },
  Maya: { back: "#000000", text: "#2ff29e", pill: "rgb(255 255 255 / 0.18)" },
};

/** For the card at this place in the wallet, counted from the back (see wallet.css). */
export function cardStyle(index: number): CSSProperties {
  const { back, text, pill } = CARDS[WALLETS[index]!];
  return {
    "--i": index,
    "--back": back,
    "--text": text,
    "--pill": pill,
  } as CSSProperties;
}

export function WalletBadge({
  wallet,
  small,
}: {
  wallet: Wallet;
  small?: boolean;
}) {
  const shape = small ? "size-6 rounded-[7px]" : "size-10 rounded-xl";
  const { all } = useAccounts();
  const logo = LOGOS[wallet];
  if (logo)
    return (
      <img src={logo} alt="" className={`shrink-0 object-cover ${shape}`} />
    );
  if (wallet !== "Cash")
    return (
      <span
        aria-hidden
        data-color
        style={{
          background:
            ACCOUNT_BACKS[all.find((a) => a.name === wallet)?.color ?? "gray"],
        }}
        className={`grid shrink-0 place-items-center font-display leading-none font-bold text-white ${shape} ${small ? "text-sm" : "text-xl"}`}
      >
        {[...wallet][0]!.toUpperCase()}
      </span>
    );
  return (
    <span
      aria-hidden
      data-color
      style={{ background: CASH_COLOR }}
      className={`grid shrink-0 place-items-center text-white ${shape}`}
    >
      <PopIcon icon={CashIcon} size={small ? 15 : 22} />
    </span>
  );
}

const place =
  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-transparent bg-well px-1 py-1 text-xs leading-tight font-semibold data-[state=checked]:border-accent data-[state=checked]:bg-tint";

export function WalletPicker({
  value,
  onChange,
  label,
}: {
  value: Wallet;
  onChange: (wallet: Wallet) => void;
  label: string;
}) {
  const { all, shown } = useAccounts();
  // An old record keeps an account that was removed since.
  const accounts = all.filter((a) => shown.includes(a) || a.name === value);
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={onChange}
      aria-label={label}
      className="grid grid-cols-3 gap-1.5"
    >
      {WALLETS.map((wallet) => (
        <RadioGroup.Item key={wallet} value={wallet} className={place}>
          <WalletBadge wallet={wallet} small />
          {wallet}
        </RadioGroup.Item>
      ))}
      {accounts.length > 0 && (
        <span className="col-span-3 mt-1 text-xs font-semibold text-soft">
          Bank accounts
        </span>
      )}
      {accounts.map(({ name, kind }) => (
        <RadioGroup.Item key={name} value={name} className={place}>
          <WalletBadge wallet={name} small />
          <span className="line-clamp-2 max-w-full break-words">{name}</span>
          {kind === "savings" && (
            <span className="text-[11px] font-normal text-soft">Savings</span>
          )}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
