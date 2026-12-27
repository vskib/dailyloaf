import { RadioGroup } from "radix-ui";
import type { CSSProperties } from "react";
import gcash from "../assets/wallets/gcash.png";
import gotyme from "../assets/wallets/gotyme.png";
import maribank from "../assets/wallets/maribank.png";
import maya from "../assets/wallets/maya.png";
import { WALLETS, type Wallet } from "../core/types";
import { CashIcon } from "./icons";
import { PopIcon } from "./PopIcon";

/** The apps' own store icons, bundled so they show offline. */
const LOGOS: Partial<Record<Wallet, string>> = {
  GCash: gcash,
  Maya: maya,
  GoTyme: gotyme,
  MariBank: maribank,
};

/** Cash has no logo, so it gets an icon on this. Dark enough for white, and the same in light and dark. */
const CASH_COLOR = "#8a5a08";

/** Each card of the wallet, in the color behind its app's logo. GCash's is a little darker, so that small white text can be read on it. */
const CARDS: Record<Wallet, { back: string; text: string; pill: string }> = {
  Cash: { back: CASH_COLOR, text: "#ffffff", pill: "rgb(0 0 0 / 0.28)" },
  GCash: { back: "#1a6bf0", text: "#ffffff", pill: "rgb(0 0 0 / 0.28)" },
  Maya: { back: "#000000", text: "#2ff29e", pill: "rgb(255 255 255 / 0.18)" },
  GoTyme: { back: "#00f5ff", text: "#1c1a1e", pill: "rgb(0 0 0 / 0.1)" },
  MariBank: { back: "#ffffff", text: "#1c1a1e", pill: "rgb(0 0 0 / 0.08)" },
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
  const logo = LOGOS[wallet];
  if (logo)
    return (
      <img src={logo} alt="" className={`shrink-0 object-cover ${shape}`} />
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

export function WalletPicker({
  value,
  onChange,
  label,
}: {
  value: Wallet;
  onChange: (wallet: Wallet) => void;
  label: string;
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => onChange(next as Wallet)}
      aria-label={label}
      className="grid grid-cols-5 gap-1 min-[360px]:gap-1.5"
    >
      {WALLETS.map((wallet) => (
        <RadioGroup.Item
          key={wallet}
          value={wallet}
          className="flex h-14 min-w-0 flex-col items-center justify-center gap-0.5 rounded-2xl border-2 border-transparent bg-well text-[11px] leading-tight font-semibold min-[375px]:text-xs data-[state=checked]:border-accent data-[state=checked]:bg-tint"
        >
          <WalletBadge wallet={wallet} small />
          {wallet}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
