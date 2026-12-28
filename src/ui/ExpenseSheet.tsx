import { motion } from "motion/react";
import { RadioGroup } from "radix-ui";
import { useState, type FormEvent } from "react";
import { notForSpending, savingsNames } from "../core/accounts";
import { budgetChange, firstDay, isCounted } from "../core/budget";
import { activeCategories, MAX_OWN } from "../core/categories";
import { isValidDate } from "../core/dates";
import { MAX_NOTE, validateExpense, type Errors } from "../core/forms";
import { centavosToInput, formatMoney, parseMoney } from "../core/money";
import {
  CATEGORIES,
  isBuiltIn,
  type AppData,
  type Expense,
  type ExpenseFields,
  type Reserve,
} from "../core/types";
import { lastWallet } from "../core/wallets";
import { addExpense, deleteExpense, updateExpense } from "../db";
import { AmountInput, Keypad } from "./AmountPad";
import { useCategoryIcon } from "./categories";
import { CategoryDialog } from "./CategoryDialog";
import { AddIcon, InfoIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { SheetHeader, StickyBottom, StickyTop } from "./Sheet";
import { useOnce } from "./useOnce";
import { useWalletNames, WalletPicker } from "./wallets";

interface Props {
  expense?: Expense;
  /** A set-aside bill being paid, or a goal being bought. Saving also takes it off the list. */
  bill?: Reserve;
  /** What Yuki already understood from a chat message. */
  start?: Pick<ExpenseFields, "category" | "wallet" | "date">;
  data: AppData;
  today: string;
  onClose: () => void;
}

export function ExpenseForm({
  expense,
  bill,
  start,
  data,
  today,
  onClose,
}: Props) {
  const { expenses, plan } = data;
  const source = expense ?? bill;
  const isGoal = Boolean(bill && plan?.goals?.some((g) => g.id === bill.id));
  const [amount, setAmount] = useState(
    source ? centavosToInput(source.amount) : "",
  );
  const [category, setCategory] = useState<string>(
    (expense ?? start)?.category ?? "",
  );
  const [note, setNote] = useState(expense?.note ?? bill?.name ?? "");
  const [wallet, setWallet] = useState(
    () =>
      (expense ?? start)?.wallet ?? lastWallet(expenses, notForSpending(data)),
  );
  // Until a date is picked, a new expense follows "today", even across midnight.
  const [pickedDate, setPickedDate] = useState<string | null>(
    expense?.date ?? (start && start.date !== today ? start.date : null),
  );
  const [errors, setErrors] = useState<Errors>({});
  const [making, setMaking] = useState(false);
  const iconOf = useCategoryIcon();
  const wallets = useWalletNames();
  const once = useOnce();
  const date = pickedDate ?? today;
  const yours = activeCategories(data.categories).map((c) => c.name);
  // An old expense keeps a category that was removed since.
  const own =
    expense && !isBuiltIn(expense.category) && !yours.includes(expense.category)
      ? [...yours, expense.category]
      : yours;

  const fromSavings = savingsNames(data).has(wallet);
  /** What paying it from savings takes from the daily money: the part that goals and other savings needed. */
  const needed = () => {
    const typed = parseMoney(amount);
    if (!typed.ok || !isValidDate(date)) return 0;
    const others = {
      ...data,
      expenses: expenses.filter((e) => e.id !== expense?.id),
    };
    const change = budgetChange(
      others,
      {
        ...others,
        plan: plan && {
          ...plan,
          setAside: plan.setAside.filter((b) => b.id !== bill?.id),
          goals: plan.goals?.filter((g) => g.id !== bill?.id),
        },
        expenses: [
          ...others.expenses,
          {
            id: "preview",
            date,
            amount: typed.value,
            category: "Other",
            note: "",
            wallet,
            createdAt: 0,
          },
        ],
      },
      today,
    );
    return Math.max(0, -change);
  };
  const lost = fromSavings ? needed() : 0;

  /** Removes a field's error as soon as it is changed. */
  const clear = (field: string) => setErrors(({ [field]: _, ...rest }) => rest);
  const changeAmount = (value: string) => {
    setAmount(value);
    clear("amount");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateExpense(
      { amount, category, note, date, wallet },
      own,
      wallets,
    );
    if (!result.ok) return setErrors(result.errors);
    if (expense)
      void once(
        () => updateExpense(expense.id, result.value),
        "Expense updated",
        onClose,
      );
    else
      void once(
        () => addExpense(result.value, bill?.id),
        isGoal
          ? "Enjoy it! Goal finished"
          : bill
            ? "Bill paid"
            : "Expense added",
        onClose,
      );
  };

  return (
    <>
      <form onSubmit={submit} noValidate>
        <StickyTop>
          <SheetHeader
            title={
              expense
                ? "Edit expense"
                : isGoal
                  ? "Buy your goal"
                  : bill
                    ? "Pay a bill"
                    : "Add expense"
            }
            onDelete={
              expense &&
              (() =>
                void once(
                  () => deleteExpense(expense.id),
                  "Expense deleted",
                  onClose,
                ))
            }
            deleteLabel="Delete expense"
          />
          <AmountInput
            value={amount}
            onChange={changeAmount}
            error={errors.amount}
          />
        </StickyTop>

        <div className="mt-3 grid grid-cols-4 gap-2">
          <RadioGroup.Root
            value={category}
            onValueChange={(value) => {
              setCategory(value);
              clear("category");
            }}
            aria-label="Category"
            className="contents"
          >
            {[...CATEGORIES, ...own].map((name) => {
              const on = category === name;
              return (
                <RadioGroup.Item
                  key={name}
                  value={name}
                  className="flex h-[70px] [@media(max-height:700px)]:h-[54px] flex-col items-center justify-center gap-1 rounded-2xl bg-well text-xs font-semibold transition-colors data-[state=checked]:bg-tile data-[state=checked]:text-white"
                >
                  <PopIcon icon={iconOf(name)} pop={on} />
                  <span className="line-clamp-2 max-w-full leading-tight break-words">
                    {name}
                  </span>
                </RadioGroup.Item>
              );
            })}
          </RadioGroup.Root>
          {yours.length < MAX_OWN && (
            <button
              type="button"
              aria-label="New category"
              onClick={() => setMaking(true)}
              className="flex h-[70px] [@media(max-height:700px)]:h-[54px] flex-col items-center justify-center gap-1 rounded-2xl bg-tint text-xs font-semibold text-accent"
            >
              <AddIcon />
              New
            </button>
          )}
        </div>
        {errors.category && (
          <p className="mt-1.5 text-sm font-semibold text-bad">
            {errors.category}
          </p>
        )}

        <h3 className="mt-3 mb-1.5 text-sm font-bold">Paid from</h3>
        <WalletPicker label="Paid from" value={wallet} onChange={setWallet} />
        {fromSavings && (
          <p className="mt-1.5 text-sm text-soft">
            {lost > 0
              ? `${formatMoney(lost)} of this was set aside for savings or goals, so it comes out of your daily amount.`
              : "Paid from savings, so it doesn't use up your daily amount."}
          </p>
        )}

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <input
            aria-label="Note (optional)"
            placeholder="Note (optional)"
            value={note}
            maxLength={MAX_NOTE}
            onChange={(e) => setNote(e.target.value)}
            className="field min-w-0"
          />
          <input
            type="date"
            aria-label="Date"
            value={date}
            min="2000-01-01"
            max="2100-12-31"
            aria-invalid={Boolean(errors.date)}
            onChange={(e) => {
              setPickedDate(e.target.value);
              clear("date");
            }}
            className="field w-40"
          />
        </div>
        {errors.date && (
          <p className="mt-1.5 text-sm font-semibold text-bad">{errors.date}</p>
        )}
        {firstDay(data) !== null &&
          isValidDate(date) &&
          !isCounted(date, data) && (
            <p className="mt-2 flex gap-2 text-sm text-soft">
              <InfoIcon size={18} className="mt-0.5 shrink-0" /> This date is
              before the first money you added. The expense is kept but not
              counted in your budget.
            </p>
          )}

        <Keypad value={amount} onChange={changeAmount} />
        <StickyBottom>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="submit"
            className="mt-3 h-14 w-full rounded-full bg-fill font-display text-lg font-bold text-on-fill"
          >
            {expense
              ? "Save changes"
              : isGoal
                ? "I bought it"
                : bill
                  ? "Mark as paid"
                  : "Add expense"}
          </motion.button>
        </StickyBottom>
      </form>
      <CategoryDialog
        open={making}
        own={data.categories}
        onClose={() => setMaking(false)}
        onSaved={(name) => {
          setCategory(name);
          clear("category");
        }}
      />
    </>
  );
}
