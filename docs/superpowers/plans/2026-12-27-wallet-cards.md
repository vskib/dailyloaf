# A wallet that opens: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox
> (`- [ ]`) syntax for tracking.

**Goal:** Tapping the orange wallet pops its cards up; tapping a card and typing an amount adds money to it.

**Architecture:** One component, `OpenWallet`, is a full-screen Radix dialog that goes through the stages `start`, `cards`, `amount`,
`balance` and `end`. The movement is CSS transitions in `src/wallet.css`, chosen by `data-stage`, and starts from where the closed wallet on
the Money tab is measured to be. The bodies of today's Add money and balance forms are split from their headers, so the wallet and the
sheets share them.

**Tech stack:** React 19, Radix Dialog, `motion`, Tailwind 4, Vitest, playwright-core with Edge. Nothing new is installed.

**Spec:** `docs/superpowers/specs/2026-12-27-wallet-cards-design.md`

## Global constraints

- Work only in `C:\PLANNER-wallet`, on the branch `wallet-cards`. Another session is using `C:\PLANNER`. Do not push: a push to `main` publishes.
- Vitest needs the capital drive letter: run it from `C:\`, not `c:\`.
- Amounts are integer centavos. No change to stored data or backups.
- Every "Add money" opens the wallet. Editing added money keeps the sheet. Spending, moving and utang keep `WalletPicker`.
- `NEWS` gets one new entry at the top; old entries never change.
- "Add money" stays on the screen from 320 × 568 up. An open card's strip is at least 44 px high.
- Timings are in the spec's table. With reduced motion nothing moves, waits or counts.

## Review focus

- A double tap on the closed wallet: the second tap must not choose a card or close the wallet. (Task 3)
- The page scrolled so that the closed wallet is out of sight, then "Add money" under "Money you got": it rises from the bottom. (Task 3)
- ✕ while "+₱500" is still flying: the wallet closes once and the money is added once. (Task 3)
- Fix balance after typing an amount, then going back: the amount is still there. (Task 3)
- Opening from the chat, whose sheet is still sliding away: the wallet can be used, and the page can be used afterwards. (Task 4)

## Files

| File                                                       | What for                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------ |
| `src/core/wallets.ts`                                      | `belowZero`                                                  |
| `src/core/guide.ts`                                        | The new wording of the tip                                   |
| `src/ui/useCounted.ts` (new)                               | A number that holds still, then counts to its new value      |
| `src/ui/wallets.tsx`                                       | `CARD_COLORS`, beside the logos                              |
| `src/ui/ClosedWallet.tsx` (new)                            | The wallet on the Money tab                                  |
| `src/ui/OpenWallet.tsx` (new)                              | The stages, going back, saving                               |
| `src/wallet.css` (new)                                     | How both are drawn and move                                  |
| `src/ui/IncomeSheet.tsx`, `src/ui/WalletSheets.tsx`        | Form bodies without headers                                  |
| `src/App.tsx`, `src/ui/MoneyScreen.tsx`, `src/ui/Tour.tsx` | Wiring and wording                                           |
| `scripts/browser-check.mjs`                                | New steps in the old checks, and a new `openWallet` scenario |

---

### Task 1: What the app says

**Files:** modify `src/core/wallets.ts`, `src/core/guide.ts`; test `src/core/wallets.test.ts`, `src/core/guide.test.ts`.

**Produces:** `belowZero(balances: Balances): string | null`

- [ ] **Test** in `wallets.test.ts`, with every other wallet at 0:
  - none below → `null`
  - Cash → `"Cash is below zero"`
  - Cash, Maya → `"Cash and Maya are below zero"`
  - Cash, GCash, Maya → `"Cash, GCash and Maya are below zero"`
- [ ] **Test** in `guide.test.ts`: the tip becomes `"Your Cash is below zero. Tap your wallet, then Cash, then Fix balance."`
- [ ] Run `npx vitest run src/core/wallets.test.ts src/core/guide.test.ts`: both fail. Implement. Run again: pass. Commit.

### Task 2: Forms without headers

**Files:** modify `src/ui/IncomeSheet.tsx`, `src/ui/WalletSheets.tsx`.

**Produces:**

```ts
export interface MoneyDraft {
  amount: string;
  note: string;
  /** Null follows today. */ date: string | null;
}
export const moneyDraft: (source?: Income | Reserve) => MoneyDraft;
/** `wallet` is chosen by the caller. `onSaved` gets the amount added. */
export function MoneyBody(props: {
  draft: MoneyDraft;
  onDraft: (draft: MoneyDraft) => void;
  wallet: Wallet;
  onWallet?: (wallet: Wallet) => void;
  income?: Income;
  waiting?: Reserve;
  data: AppData;
  today: string;
  onSaved: (amount: number) => void;
}): ReactNode;
export function IncomeForm(props: {
  income: Income;
  data;
  today;
  onClose;
}): ReactNode; // edits only
export function BalanceBody(props: { wallet; data; today; onClose }): ReactNode; // BalanceForm adds the header
```

- `MoneyBody` shows the picker only with `onWallet`. When adding, it gives no message of its own.
- Both bodies are a flex column in which only the middle (note, date and messages) may shrink and scroll.
- [ ] Refactor. `npm run typecheck` passes once Task 3 has replaced the other use of `IncomeForm`, so commit together with Task 3.

### Task 3: The wallet

**Files:** create `src/ui/useCounted.ts`, `src/ui/ClosedWallet.tsx`, `src/ui/OpenWallet.tsx`, `src/wallet.css`; modify `src/ui/wallets.tsx`,
`src/App.tsx`, `src/ui/MoneyScreen.tsx`, `scripts/browser-check.mjs`.

**Consumes:** Tasks 1 and 2.

**Produces:**

```ts
export function useCounted(value: number, hold: boolean): number;
export const CARD_COLORS: Record<
  Wallet,
  { back: string; text: string; pill: string }
>;
export function ClosedWallet(props: {
  out: boolean;
  onOpen: () => void;
}): ReactNode; // its pocket has data-wallet-home
export function OpenWallet(props: {
  waiting?: Reserve;
  data: AppData;
  today: string;
  onClosed: () => void;
}): ReactNode;
```

- The closed wallet's button is named "Open your wallet", because "add money" in it would be mistaken for the other buttons.
- `App` holds `wallet: { waiting?: Reserve } | null`. `MoneyScreen` gets `walletOut: boolean` instead of `onWallet`, hides the closed wallet
  while it is out, and holds the total until it is back.
- Escape, ✕, Android's back, the dark area and swiping the form down all call the same `back()`, which goes one step.
- Taps on cards and on the dark area do not count in the first 250 ms of a stage.
- Under 780 px of height a card has its balance under its name and Fix balance at the right of its top strip, and the form may cover the rest.
- [ ] **Test** first, a scenario `openWallet` in `browser-check.mjs`, at 390 × 844:
  - Tapping the wallet shows five buttons, in the order of `WALLETS`, each named with its balance.
  - GCash, 500, "Add money": the total goes from ₱1,000.00 to ₱1,500.00, "₱500.00 added to GCash" shows, and the dialog is gone.
  - Type 25, go back, choose Maya: the amount is still 25. Fix balance, go back: still 25. Close and open again: empty.
  - Fix balance on GCash to 850: "GCash updated", and the card says ₱850.00.
  - Android's back and Escape each go one step.
  - A double tap on the wallet leaves five cards open. A double tap on "Add money" adds it once. ✕ during the flight adds it once.
  - With storage refusing the save, the form and its amount stay, and the usual message shows.
  - Scrolled down, the "Add money" under "Money you got" opens it too.
- [ ] Run `npm run build` and `npm run check:browser -- openWallet`: it fails, because there is no wallet to tap.
- [ ] Implement, then run both again: pass. Commit.

### Task 4: Every screen, and every way in

**Files:** modify `scripts/browser-check.mjs`, `src/wallet.css` where a check fails.

- [ ] Change the old checks to the new steps: `addMoney`, `finishMoney` and `addMoneyPreview` choose Cash first; `records`, `walletCards` and `utang` follow.
- [ ] Extend `walletCards` to measure, at 320 × 568, 375 × 667 and 390 × 844, in light and dark, with an error and the utang line showing:
  - No text leaves its card, with a balance of ₱9,999,999.99 and one below zero.
  - Every strip is at least 44 px high, and all five cards and the title are inside the screen.
  - With a card chosen, its name, balance and Fix balance, all twelve keys and "Add money" are inside the screen and not covered.
- [ ] Check the ways in from the chat, from the tour and from expected money, whose amount and name must be filled in.
- [ ] With reduced motion, choosing and adding work, and the wallet is gone at once.
- [ ] Look at the pictures in `.browser-check`. Run the whole `npm run check:browser`: all pass. Commit.

### Task 5: Words and documents

**Files:** modify `src/ui/Tour.tsx`, `src/core/news.ts`, `src/index.css` (the note at the top), `docs/design.md`, and the spec's status.

- [ ] The tour says "Any amount, any day. Just choose the card it went into."
- [ ] `NEWS` gets, at the top, id `2026-12-27-wallet` with "Tap your wallet to add money", "Your cards pop up, so just pick one" and "Wrong
      balance? Pick a card, then Fix balance".
- [ ] Run at the same time: `npm test`, `npm run typecheck`, `npm run check:news`, `npx prettier --check` on the changed files. Then build and run
      every browser check. All pass. Commit.
