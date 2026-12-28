import { motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { savingsNames } from "../core/accounts";
import { budgetChange, computeBudget, sum } from "../core/budget";
import { MAX_NOTE, validateIncome, type Errors } from "../core/forms";
import { perDaySays } from "../core/message";
import { centavosToInput, formatMoney } from "../core/money";
import type { AppData, Income, Reserve, Wallet } from "../core/types";
import { heldForUtang } from "../core/utang";
import { addIncome, deleteIncome, updateIncome } from "../db";
import { AmountInput, Keypad } from "./AmountPad";
import { SheetHeader } from "./Sheet";
import { useOnce } from "./useOnce";
import { useWalletNames, WalletPicker } from "./wallets";

/** What has been typed so far. */
export interface MoneyDraft {
  amount: string;
  note: string;
  /** Null follows today. */
  date: string | null;
}

export const moneyDraft = (source?: Income | Reserve): MoneyDraft => ({
  amount: source ? centavosToInput(source.amount) : "",
  note: source ? ("note" in source ? source.note : source.name) : "",
  date: source && "date" in source ? source.date : null,
});

/** Changes money that was already added. New money goes through the wallet (see OpenWallet). */
export function IncomeForm({
  income,
  data,
  today,
  onClose,
}: {
  income: Income;
  data: AppData;
  today: string;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(() => moneyDraft(income));
  const [wallet, setWallet] = useState<Wallet>(income.wallet);
  const once = useOnce();
  return (
    <>
      <SheetHeader
        title="Edit money"
        onDelete={() =>
          void once(() => deleteIncome(income.id), "Money deleted", onClose)
        }
        deleteLabel="Delete money"
      />
      <MoneyBody
        draft={draft}
        onDraft={setDraft}
        wallet={wallet}
        onWallet={setWallet}
        income={income}
        data={data}
        today={today}
        onSaved={onClose}
      />
    </>
  );
}

/** The amount, note and date. In a place with little height, only what is between the amount and the keypad scrolls. */
export function MoneyBody({
  draft,
  onDraft,
  wallet,
  onWallet,
  income,
  waiting,
  data: latest,
  today,
  onSaved,
}: {
  draft: MoneyDraft;
  onDraft: (draft: MoneyDraft) => void;
  wallet: Wallet;
  /** Missing when the wallet was chosen before. */
  onWallet?: (wallet: Wallet) => void;
  /** The money being changed. */
  income?: Income;
  /** Expected money that has now arrived. */
  waiting?: Reserve;
  data: AppData;
  today: string;
  onSaved: (amount: number) => void;
}) {
  const [errors, setErrors] = useState<Errors>({});
  // Once saved, the money is in the records too, and the form would count it twice while it goes away.
  const [before, setBefore] = useState<AppData>();
  const data = before ?? latest;
  const once = useOnce();
  const { amount, note } = draft;
  const date = draft.date ?? today;

  const clear = (field: string) => setErrors(({ [field]: _, ...rest }) => rest);
  const changeAmount = (value: string) => {
    onDraft({ ...draft, amount: value });
    clear("amount");
  };

  const wallets = useWalletNames();
  const fields = validateIncome({ amount, note, date, wallet }, today, wallets);
  const after: AppData | null =
    !income && fields.ok
      ? {
          ...data,
          incomes: [
            ...data.incomes,
            // Newer than everything else, as it will be once it is added.
            {
              ...fields.value,
              id: "preview",
              createdAt: Number.MAX_SAFE_INTEGER,
            },
          ],
        }
      : null;
  const preview = after && computeBudget(after, today);
  const held = heldForUtang(data, today);
  const nowHeld = after && heldForUtang(after, today);
  const keptFor = (data.plan?.utang ?? [])
    .map(({ id, name }) => ({
      name,
      amount: (nowHeld?.get(id) ?? 0) - (held.get(id) ?? 0),
    }))
    .filter((u) => u.amount > 0);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!fields.ok) return setErrors(fields.errors);
    const { value } = fields;
    const done = () => onSaved(value.amount);
    if (income)
      return void once(
        () => updateIncome(income.id, value),
        "Money updated",
        done,
      );
    void once(
      async () => {
        setBefore(latest);
        try {
          await addIncome(value, waiting?.id);
        } catch (error) {
          setBefore(undefined);
          throw error;
        }
      },
      undefined,
      done,
    );
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <AmountInput
        value={amount}
        onChange={changeAmount}
        error={errors.amount}
      />

      {/* Wider by what the ring around a box needs, which scrolling would cut off. */}
      <div className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1">
        {onWallet && (
          <>
            <h3 className="mt-3 mb-1.5 text-sm font-bold">Goes into</h3>
            <WalletPicker
              label="Goes into"
              value={wallet}
              onChange={onWallet}
            />
          </>
        )}

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <input
            aria-label="Note (optional)"
            placeholder="Note, like 1st give"
            value={note}
            maxLength={MAX_NOTE}
            onChange={(e) => onDraft({ ...draft, note: e.target.value })}
            className="field min-w-0"
          />
          <input
            type="date"
            aria-label="Date it arrived"
            value={date}
            min="2000-01-01"
            max={today}
            aria-invalid={Boolean(errors.date)}
            onChange={(e) => {
              onDraft({ ...draft, date: e.target.value });
              clear("date");
            }}
            className="field w-40"
          />
        </div>
        {errors.date && (
          <p className="mt-1.5 text-sm font-semibold text-bad">{errors.date}</p>
        )}

        {!income && (
          <p
            className="mt-3 min-h-6 text-center font-semibold text-accent"
            aria-live="polite"
          >
            {after &&
            savingsNames(data).has(wallet) &&
            budgetChange(data, after, today) === 0
              ? "Held back from your daily amount"
              : preview?.status === "active" &&
                preview.dailyLimit > 0 &&
                perDaySays(preview)}
          </p>
        )}

        {keptFor.length > 0 && (
          <p className="text-center text-sm text-soft">
            {formatMoney(sum(keptFor))} of this is held to pay back{" "}
            {keptFor.map((u) => u.name).join(", ")}.
          </p>
        )}
      </div>

      <Keypad value={amount} onChange={changeAmount} />
      <motion.button
        whileTap={{ scale: 0.97 }}
        type="submit"
        className="mt-3 h-14 w-full shrink-0 rounded-full bg-fill font-display text-lg font-bold text-on-fill"
      >
        {income ? "Save changes" : "Add money"}
      </motion.button>
    </form>
  );
}
