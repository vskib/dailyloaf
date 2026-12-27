import { useEffect, useState } from "react";
import { WALLETS } from "../core/types";
import { cardStyle } from "./wallets";

/** The wallet as it lies on the page, with only the edges of its cards showing. Tapping it opens it (see OpenWallet), which takes its
 *  place while `out`. */
export function ClosedWallet({
  out,
  onOpen,
}: {
  out: boolean;
  onOpen: () => void;
}) {
  const [used, setUsed] = useState(false);
  if (out && !used) setUsed(true);
  const back = used && !out;
  useEffect(() => {
    if (!back) return;
    const timer = setTimeout(() => setUsed(false), 450);
    return () => clearTimeout(timer);
  }, [back]);

  return (
    <button
      type="button"
      // Not "add money", which other buttons are called.
      aria-label="Open your wallet"
      onClick={onOpen}
      data-out={out || undefined}
      data-back={back || undefined}
      className="wallet wallet-closed"
    >
      <span className="wallet-parts">
        <span className="wallet-behind" />
        {WALLETS.map((wallet, i) => (
          <span
            key={wallet}
            data-color
            className="wallet-card"
            style={cardStyle(i)}
          />
        ))}
        <span className="wallet-pocket" data-wallet-home />
        <span className="wallet-strap" />
      </span>
    </button>
  );
}
