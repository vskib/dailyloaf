# A wallet that opens: design

**Status:** approved.

**Why:** money is added to a wallet often, and today that means finding a button and then choosing one of five small icons. Tapping a
wallet, the obvious thing to do, asks for its balance instead. (The reason is our reading of "every time I put money in, I will just tap
the wallet, and the top of the cards will pop up".)

**Decided by the user:** option A below, with the movement and look of the animated preview. Everything else here is our call.

## Goals

- Adding money takes three steps: tap the wallet, tap a card, type the amount.
- It feels like the wallet in the logo: cards spring out of it, and money goes into one.
- What a wallet really holds can still be corrected.

## Not included

- New wallets, or changing the order of the cards.
- Cards for spending, moving money or utang. Those keep the small icons.
- Any change to how records or backups are stored.

## Approaches considered

- **A. A wallet that opens (chosen).** The closest to the request and to the logo, and the fewest taps. Each balance is hidden until the
  wallet is open.
- B. The cards always showing in a stack: every balance is always visible, but it takes more room and one more tap, and nothing pops out.
- C. A small wallet inside the Add money form: the smallest change, but it is only seen after opening the form.

## What the user sees

The Money tab, closed and then open:

```
Your wallet                     ✕    Where does it go?
₱7,990.00                       ╭─ Cash ─────────── ₱640.00 ─╮
Tap the wallet to add money.    ├─ GCash ──────── ₱1,250.00 ─┤
  ╭──────────────────────╮      ├─ Maya ─────────── ₱300.00 ─┤
 ╭┴──────────────────────┴╮     ├─ GoTyme ─────── ₱5,000.00 ─┤
 ┃                    ╭───┫     ├─ MariBank ─────── ₱800.00 ─┤
 ┃     orange         │ ● ┃    ╭┴────────────────────────────┴╮
 ┃                    ╰───┫    ┃        orange wallet      ╭───┨
 ╰────────────────────────╯    ╰───────────────────────────╰───╯
[ Move money between wallets ]
```

1. **Closed.** The orange wallet from the logo, with the edges of five cards showing. It replaces the grid of wallets. The total stays above it.
2. **Open.** The page darkens, the strap slides open, the wallet moves down and the cards spring up one after another, Cash first. Each shows
   its logo, name and balance. A card can be tapped before it has stopped moving.
3. **A card is chosen.** It rises to the top, the others drop back, and the wallet leaves downwards as the amount form comes up. The title
   says "Add money to GCash".
4. **Saved.** "+₱500" flies into the card, its balance counts up, and the card goes back into the wallet. The wallet returns to its place, the
   strap closes and the total counts up. The message says "₱500.00 added to GCash".

Cards have the color of their app's logo: Cash brown, GCash blue, Maya black with green, GoTyme cyan, MariBank white. They keep the logo's
dark outline and look the same in light and dark.

## Rules

**Ways in.** Every "Add money" opens the wallet: on Today (both buttons), under "Money you got", in the chat and at the end of the tour. Away
from the closed wallet on the Money tab, it rises from the bottom of the screen and leaves the same way.

**The amount form** keeps everything Add money has now: the note, the date, the errors, the new daily amount, and what is held to pay back utang.

- Money that was expected and has arrived opens the wallet first. After a card is chosen, the form has its amount and name filled in.
- Editing money already added keeps today's form with the small icons, so its wallet can still be changed.

**Fix balance** is a button on the chosen card. It swaps the amount form for today's "How much is in GCash?" form. Saving puts the card back and
closes the wallet; going back returns to the amount form. The rows on the Dashboard still open the balance form directly.

**Going back.** ✕, Android's back and tapping the dark area go back one step: amount, cards, closed. The amount, note and date are kept while
changing cards, and dropped when the wallet closes.

**Saving.** Nothing flies until the money is saved. If saving fails, the form stays as it was, with the usual message. Tapping twice adds it once.

**Below zero.** While the wallet is closed, "Cash is below zero" shows in red under the total; with several, "Cash and Maya are below zero". On
the card, "Below zero" stands above the balance in the card's own text color, because red cannot be read on blue or brown.

**Long balances** get smaller to fit beside the name, as they do on today's cards. They are never cut off.

**Small screens.** "Add money" is always on the screen.

- Where the chosen card and the form do not both fit, the card shrinks to its top strip: logo, name, balance and Fix balance.
- If that is still too tall, the note, date and messages scroll, and the number pad and "Add money" stay.
- The open cards move closer together so that all five and the title fit, but each strip stays at least 44 pixels high.

**Reduced motion.** The same steps, without anything moving or counting.

**Screen readers and keyboards.** The wallet, each card and Fix balance are separate buttons. A card says its name and balance. Focus stays in the
open wallet and goes back to what opened it.

## How it moves

From the preview, for the builder. The whole opening takes about one second.

| Part                        | Movement                                                               |
| --------------------------- | ---------------------------------------------------------------------- |
| The wallet, down and back   | 480 ms, `cubic-bezier(.32, .72, 0, 1)`                                 |
| The strap                   | 300 ms, slides 62 px to the right                                      |
| The cards, out              | 760 ms with a small bounce, the first after 110 ms, then 45 ms apart   |
| The chosen card, to the top | 480 ms, on the same curve as the wallet, so the two move as one        |
| The amount form             | 420 ms, 90 ms after the card                                           |
| "+₱500"                     | 620 ms; the balance starts counting at 430 ms                          |
| Closing                     | 400 to 480 ms, then a small squash of the wallet and a pop of the snap |

## What this changes elsewhere

- The Money tab no longer says "Tap a wallet to enter what it really has".
- The tip about a wallet below zero says: "Your Cash is below zero. Tap your wallet, then Cash, then Fix balance."
- The tour says: "Any amount, any day. Just choose the card it went into."
- `docs/design.md` and the note at the top of `src/index.css` say that wallet cards are white or black and that only logos have other colors. The
  cards in the open wallet become a stated exception.
- `src/core/news.ts` gets a new entry in the same push: "Tap your wallet to add money", "Your cards pop up, so just pick one" and
  "Wrong balance? Pick a card, then Fix balance".

## How we know it works

- The browser checks for wallet cards and for adding money are rewritten for the new steps, covering every way in.
- New checks: Fix balance, going back step by step, a kept amount, a failed save, a double tap, below zero, very long balances and reduced motion.
- The real layout is checked at 320 × 568, 375 × 667 and 390 × 844, in light and dark, with the utang line and an error showing. The preview was only
  scaled down for small phones, so it does not prove this.
- `npm run check:news` passes.
