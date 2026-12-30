import { Dialog, RadioGroup } from "radix-ui";
import { useState, type FormEvent } from "react";
import {
  activeAccounts,
  BANKS,
  MAX_ACCOUNT,
  MAX_ACCOUNTS,
  validateAccount,
} from "../core/accounts";
import { formatMoney } from "../core/money";
import {
  ACCOUNT_COLORS,
  type Account,
  type AccountColor,
  type AccountKind,
  type AppData,
  type Reserve,
} from "../core/types";
import { belowZero, walletBalances } from "../core/wallets";
import { addAccount, removeAccount, setAccountKind } from "../db";
import { Confirm } from "./Confirm";
import { AddIcon, BankIcon, CloseIcon, OpenIcon } from "./icons";
import { MoneyBody, moneyDraft } from "./IncomeSheet";
import { PopIcon } from "./PopIcon";
import { Section } from "./Section";
import { SheetHeader } from "./Sheet";
import { useToast } from "./Toast";
import { useOnce } from "./useOnce";
import { ACCOUNT_BACKS, useAccounts, WalletBadge } from "./wallets";
import { BalanceBody } from "./WalletSheets";

const mainButton =
  "press h-14 w-full rounded-full bg-fill font-display text-lg font-bold text-on-fill";
const softButton = "h-12 rounded-2xl bg-tint font-bold text-accent";

const KINDS: { kind: AccountKind; title: string; says: string }[] = [
  {
    kind: "spend",
    title: "I spend from this",
    says: "Counted in your daily amount",
  },
  {
    kind: "savings",
    title: "This is savings",
    says: "Held back from your daily amount",
  },
];

/** The bank accounts on the Money tab, apart from the wallet. */
export function BankSection({
  data,
  today,
  onOpen,
  onAdd,
}: {
  data: AppData;
  today: string;
  onOpen: (name: string) => void;
  onAdd: () => void;
}) {
  const { shown } = useAccounts();
  const balances = walletBalances(data, today);
  const names = shown.map((a) => a.name);
  const below = belowZero(balances, names);
  const groups = [
    { kind: "spend", title: "Spending" },
    { kind: "savings", title: "Savings, held back" },
  ] as const;
  return (
    <Section icon={BankIcon} title="Bank accounts">
      {shown.length === 0 ? (
        <p className="text-soft">
          Add the banks you keep money in, for spending or for savings.
        </p>
      ) : (
        <p
          data-testid="bank-total"
          className="font-display text-3xl font-bold break-words"
        >
          {formatMoney(names.reduce((t, n) => t + (balances[n] ?? 0), 0))}
        </p>
      )}
      {below && <p className="text-sm font-semibold text-bad">{below}</p>}
      {groups.map(({ kind, title }) => {
        const inside = shown.filter((a) => a.kind === kind);
        return (
          inside.length > 0 && (
            <div key={kind} className="mt-3">
              <h3 className="text-sm font-semibold text-soft">{title}</h3>
              <ul>
                {inside.map(({ name }) => (
                  <li key={name} className="border-line not-first:border-t">
                    <button
                      type="button"
                      onClick={() => onOpen(name)}
                      className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                    >
                      <WalletBadge wallet={name} />
                      <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
                        <span className="min-w-0 font-semibold break-words">
                          {name}
                        </span>
                        <span
                          className={`font-display text-lg font-bold break-all tabular-nums ${(balances[name] ?? 0) < 0 ? "text-bad" : ""}`}
                        >
                          {formatMoney(balances[name] ?? 0)}
                        </span>
                      </span>
                      <OpenIcon size={18} className="shrink-0 text-soft" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )
        );
      })}
      {activeAccounts(shown).length < MAX_ACCOUNTS && (
        <button
          type="button"
          onClick={onAdd}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-tint font-bold text-accent"
        >
          <PopIcon icon={AddIcon} size={20} pop={shown.length} /> Add bank
          account
        </button>
      )}
    </Section>
  );
}

function KindPicker({
  value,
  onChange,
}: {
  value: AccountKind;
  onChange: (kind: AccountKind) => void;
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => onChange(next as AccountKind)}
      aria-label="What it is for"
      className="grid gap-2"
    >
      {KINDS.map(({ kind, title, says }) => (
        <RadioGroup.Item
          key={kind}
          value={kind}
          className="min-h-16 rounded-2xl border-2 border-transparent bg-well px-4 py-2 text-left data-[state=checked]:border-accent data-[state=checked]:bg-tint"
        >
          <span className="block font-semibold">{title}</span>
          <span className="block text-sm text-soft">{says}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}

/** One account: what it holds, what it is for, and what can be done with it. */
export function BankForm({
  account,
  data,
  today,
  onAddMoney,
  onClose,
}: {
  account: Account;
  data: AppData;
  today: string;
  onAddMoney: () => void;
  onClose: () => void;
}) {
  const { name, kind, removed } = account;
  const [fixing, setFixing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const once = useOnce();
  const holds = walletBalances(data, today)[name] ?? 0;
  if (fixing)
    return (
      <>
        <SheetHeader title={`How much is in ${name}?`} />
        <BalanceBody
          wallet={name}
          data={data}
          today={today}
          onClose={onClose}
        />
      </>
    );
  return (
    <>
      <SheetHeader title={name} />
      <div className="mt-3 flex items-center justify-center gap-3">
        <WalletBadge wallet={name} />
        <p className="min-w-0 font-display text-3xl font-bold break-all">
          {formatMoney(holds)}
        </p>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button type="button" onClick={onAddMoney} className={softButton}>
          Add money
        </button>
        <button
          type="button"
          onClick={() => setFixing(true)}
          className={softButton}
        >
          Fix balance
        </button>
      </div>
      <h3 className="mt-4 mb-1.5 text-sm font-bold">What it is for</h3>
      <KindPicker
        value={kind}
        onChange={(next) =>
          void once(
            () => setAccountKind(name, next),
            next === "savings"
              ? `${name} is now held back`
              : `${name} now counts in your daily amount`,
          )
        }
      />
      {!removed &&
        (holds === 0 ? (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-3 h-11 w-full font-bold text-bad"
          >
            Remove account
          </button>
        ) : (
          <p className="mt-4 text-center text-sm text-soft">
            You can remove this account once it holds ₱0.
          </p>
        ))}
      <Confirm
        open={confirming}
        title={`Remove ${name}?`}
        action="Remove"
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          void once(
            () => removeAccount(name, today),
            "Account removed",
            onClose,
          )
        }
      >
        You can't pick it anymore. Old records keep it.
      </Confirm>
    </>
  );
}

/** Money that goes into a bank account. For the wallet, see OpenWallet. */
export function BankMoneyForm({
  name,
  waiting,
  data,
  today,
  onClose,
}: {
  name?: string;
  /** Expected money that has now arrived. */
  waiting?: Reserve;
  data: AppData;
  today: string;
  onClose: () => void;
}) {
  const { shown } = useAccounts();
  const [draft, setDraft] = useState(() => moneyDraft(waiting));
  const [picked, setPicked] = useState(name);
  const wallet =
    picked ??
    (shown.find((a) => a.kind === "spend") ?? shown[0])?.name ??
    "Cash";
  const toast = useToast();
  return (
    <>
      <SheetHeader title={`Add money to ${wallet}`} />
      <MoneyBody
        draft={draft}
        onDraft={setDraft}
        wallet={wallet}
        onWallet={setPicked}
        waiting={waiting}
        data={data}
        today={today}
        onSaved={(amount) => {
          toast(`${formatMoney(amount)} added to ${wallet}`);
          onClose();
        }}
      />
    </>
  );
}

/** Adds an account. It fills the screen, so a phone's keyboard never covers it. */
export function AddBankDialog({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (name: string) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 overflow-y-auto bg-page outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <div className="mx-auto max-w-md px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <div className="flex items-center justify-between">
              <Dialog.Close
                aria-label="Close"
                className="grid size-11 place-items-center rounded-full bg-card shadow-soft"
              >
                <CloseIcon size={20} />
              </Dialog.Close>
              <Dialog.Title className="text-lg font-bold">
                Add bank account
              </Dialog.Title>
              <span className="size-11" />
            </div>
            <AddBankForm onAdded={onAdded} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const OTHER = "other";

function AddBankForm({ onAdded }: { onAdded: (name: string) => void }) {
  const { all } = useAccounts();
  const have = new Set(activeAccounts(all).map((a) => a.name));
  const [bank, setBank] = useState("");
  const [name, setName] = useState("");
  const [color, setColor] = useState<AccountColor>("blue");
  const [kind, setKind] = useState<AccountKind>("spend");
  const [error, setError] = useState<string>();
  const once = useOnce();
  const other = bank === OTHER;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!bank) return setError("Choose a bank.");
    const result = validateAccount(other ? name : bank, all);
    if (!result.ok) return setError(result.errors.name);
    const added = result.value;
    const known = BANKS.some((b) => b.name === added);
    void once(
      () => addAccount({ name: added, kind, ...(!known && { color }) }),
      `${added} added`,
      () => onAdded(added),
    );
  };

  return (
    <form onSubmit={submit} noValidate className="mt-5">
      <h3 className="mb-1.5 font-bold">Bank</h3>
      <RadioGroup.Root
        value={bank}
        onValueChange={(value) => {
          setBank(value);
          setError(undefined);
        }}
        aria-label="Bank"
        className="grid grid-cols-3 gap-2"
      >
        {[
          ...BANKS.map((b) => b.name as string).filter((b) => !have.has(b)),
          OTHER,
        ].map((value) => (
          <RadioGroup.Item
            key={value}
            value={value}
            className="flex h-[84px] min-w-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-transparent bg-card px-1 text-xs font-semibold shadow-soft data-[state=checked]:border-accent data-[state=checked]:bg-tint"
          >
            {value === OTHER ? (
              <span className="grid size-10 place-items-center rounded-xl bg-well">
                <BankIcon size={22} />
              </span>
            ) : (
              <WalletBadge wallet={value} />
            )}
            {value === OTHER ? "Other bank" : value}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {other && (
        <>
          <label htmlFor="bank-name" className="mt-5 mb-1.5 block font-bold">
            Name
          </label>
          <input
            id="bank-name"
            autoFocus
            autoComplete="off"
            enterKeyHint="done"
            placeholder={`Up to ${MAX_ACCOUNT} characters`}
            value={name}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? "bank-error" : undefined}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
            className="field w-full !bg-card shadow-soft"
          />
          <h3 className="mt-5 mb-1.5 font-bold">Color</h3>
          <RadioGroup.Root
            value={color}
            onValueChange={(value) => setColor(value as AccountColor)}
            aria-label="Color"
            className="grid grid-cols-8 gap-1"
          >
            {ACCOUNT_COLORS.map((id) => (
              <RadioGroup.Item
                key={id}
                value={id}
                aria-label={id[0]!.toUpperCase() + id.slice(1)}
                className="grid h-11 place-items-center rounded-xl border-2 border-transparent data-[state=checked]:border-accent"
              >
                <span
                  data-color
                  style={{ background: ACCOUNT_BACKS[id] }}
                  className="size-7 rounded-full"
                />
              </RadioGroup.Item>
            ))}
          </RadioGroup.Root>
        </>
      )}
      {error && (
        <p
          id="bank-error"
          role="alert"
          className="mt-1.5 text-sm font-semibold text-bad"
        >
          {error}
        </p>
      )}
      <h3 className="mt-5 mb-1.5 font-bold">What is it for?</h3>
      <KindPicker value={kind} onChange={setKind} />
      <button type="submit" className={`mt-6 ${mainButton}`}>
        Add account
      </button>
    </form>
  );
}
