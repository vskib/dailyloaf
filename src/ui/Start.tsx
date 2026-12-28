import { motion } from "motion/react";
import { useState } from "react";
import { computeBudget } from "../core/budget";
import { addDays } from "../core/dates";
import { validateIncome, validateUntil } from "../core/forms";
import { formatMoney } from "../core/money";
import { slicesOf } from "../core/slices";
import {
  EMPTY_PLAN,
  type AppData,
  type IncomeFields,
  type Plan,
} from "../core/types";
import { startUp } from "../db";
import { AmountInput, Keypad } from "./AmountPad";
import { Ask, primary, quiet } from "./Ask";
import { LegalLine } from "./Legal";
import { NicknameScreen } from "./Nickname";
import { Slices } from "./Slices";
import { UntilPicker } from "./UntilPicker";

type Step = "money" | "days" | "name";

/** What a new user sees first: how much there is, how long it must last, and what to call them. Nothing is saved until the last answer. */
export function Start({
  data,
  today,
  onBegin,
}: {
  data: AppData;
  today: string;
  /** The first question was answered. */
  onBegin: () => void;
}) {
  const [step, setStep] = useState<Step>("money");
  const [moved, setMoved] = useState(false);
  const [amount, setAmount] = useState("");
  const [until, setUntil] = useState(addDays(today, 6));
  const [error, setError] = useState<string>();
  /** Null when there is no money yet, and then only the nickname is asked. */
  const [income, setIncome] = useState<IncomeFields | null>(null);

  const to = (next: Step) => {
    setError(undefined);
    setMoved(true);
    onBegin();
    setStep(next);
    window.scrollTo(0, 0);
  };

  if (step === "name")
    return (
      <NicknameScreen
        onBack={() => to(income ? "days" : "money")}
        save={
          income
            ? (nickname) => startUp({ income, until, nickname })
            : undefined
        }
      />
    );

  if (step === "days" && income) {
    const plan: Plan = { ...EMPTY_PLAN, until };
    const ok = validateUntil(until, today);
    const budget = ok.ok
      ? computeBudget(
          { ...data, plan, incomes: [{ ...income, id: "", createdAt: 0 }] },
          today,
        )
      : null;
    return (
      <Ask
        key="days"
        question="How long should it last?"
        note="I'll cut it into a slice for each day."
        moved
      >
        <UntilPicker
          value={until}
          today={today}
          onChange={(day) => {
            setUntil(day);
            setError(undefined);
          }}
          error={error}
        />
        {budget?.status === "active" && (
          <div className="py-5">
            <p role="status" className="text-soft">
              You can spend{" "}
              <strong className="block font-display text-4xl leading-tight font-extrabold break-words text-ink">
                {formatMoney(budget.safeToday)}
              </strong>
              a day
            </p>
            <Slices {...slicesOf(budget, today)} />
          </div>
        )}
        <div className="mt-auto pt-3">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              if (ok.ok) to("name");
              else setError(ok.errors.until);
            }}
            className={primary}
          >
            Next
          </motion.button>
          <button
            type="button"
            onClick={() => to("money")}
            className={`mt-1 ${quiet}`}
          >
            Back
          </button>
        </div>
      </Ask>
    );
  }

  return (
    <Ask
      key="money"
      question="How much money do you have?"
      note="A guess is fine. It stays on this phone."
      moved={moved}
    >
      <form
        noValidate
        // Closer together on a short iPhone, so that both ways on show without scrolling.
        className="flex flex-1 flex-col [@media(max-height:700px)]:-mt-3 [@media(max-height:700px)]:[&_[role=group]_button]:h-11"
        onSubmit={(event) => {
          event.preventDefault();
          const result = validateIncome(
            { amount, date: today, note: "", wallet: "Cash" },
            today,
          );
          if (!result.ok) return setError(result.errors.amount);
          setIncome(result.value);
          to("days");
        }}
      >
        <AmountInput
          value={amount}
          onChange={(value) => {
            setAmount(value);
            setError(undefined);
          }}
          error={error}
        />
        <p className="mt-1 text-center text-sm text-soft">
          Counted as cash for now.
        </p>
        <Keypad
          value={amount}
          onChange={(value) => {
            setAmount(value);
            setError(undefined);
          }}
        />
        <div className="mt-auto pt-4 [@media(max-height:700px)]:pt-1">
          <LegalLine />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.96 }}
            className={primary}
          >
            Next
          </motion.button>
          <button
            type="button"
            onClick={() => {
              setIncome(null);
              to("name");
            }}
            className={`mt-1 ${quiet}`}
          >
            I don't have any yet
          </button>
        </div>
      </form>
    </Ask>
  );
}
