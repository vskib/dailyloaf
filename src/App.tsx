import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { outfitToWear, streakBadges, type Outfit } from "./core/badges";
import { firstDay } from "./core/budget";
import { dayFor } from "./core/today";
import { streak } from "./core/insights";
import type { PaymentStart, UtangStart } from "./core/chat";
import type {
  Expense,
  ExpenseFields,
  Goal,
  Income,
  Reserve,
  Wallet as WalletName,
} from "./core/types";
import { accountsOf, shownAccounts } from "./core/accounts";
import { walletBalances } from "./core/wallets";
import { getSnapshot } from "./db";
import { AddBankDialog, BankForm, BankMoneyForm } from "./ui/Banks";
import { ChatForm, type ChatMessage } from "./ui/ChatSheet";
import { Dashboard } from "./ui/Dashboard";
import { DaysForm } from "./ui/DaysSheet";
import { DueForm } from "./ui/DueSheet";
import { ExpenseForm } from "./ui/ExpenseSheet";
import { GoalForm, NewGoalForm } from "./ui/Goals";
import { History } from "./ui/History";
import { IncomeForm } from "./ui/IncomeSheet";
import {
  canInstall,
  hasRecords,
  installSeen,
  markInstallSeen,
} from "./ui/install";
import { InstallScreen } from "./ui/InstallGuide";
import { MoneyScreen } from "./ui/MoneyScreen";
import { markNewsSeen, newsSeen } from "./ui/news";
import { NicknameScreen } from "./ui/Nickname";
import { appReady, appStarted } from "./ui/opening";
import {
  loadOutfitChoice,
  noteWorn,
  OutfitContext,
  saveOutfitChoice,
} from "./ui/outfit";
import { CategoriesContext } from "./ui/categories";
import { AccountsContext } from "./ui/wallets";
import { forgetDays } from "./ui/dayNotes";
import { Settings } from "./ui/Settings";
import { Sheet } from "./ui/Sheet";
import { Skeleton } from "./ui/Skeleton";
import { Start } from "./ui/Start";
import { TabBar, TABS, type Tab } from "./ui/TabBar";
import { Today } from "./ui/Today";
import { ChatFace, TopButtons } from "./ui/TopBar";
import { Tour } from "./ui/Tour";
import { NewUtangForm, UtangForm } from "./ui/Utang";
import { OpenWallet } from "./ui/OpenWallet";
import { BalanceForm, TransferForm } from "./ui/WalletSheets";
import { useToday } from "./ui/useToday";
import { WhatsNew } from "./ui/WhatsNew";

type Form =
  | {
      kind: "expense";
      expense?: Expense;
      bill?: Reserve;
      start?: ExpenseFields;
      fromChat?: boolean;
    }
  | { kind: "chat"; opened?: boolean }
  | { kind: "income"; income: Income }
  | { kind: "wallet"; wallet: WalletName }
  | { kind: "transfer" }
  | { kind: "bank"; name: string }
  | { kind: "bankMoney"; name?: string; waiting?: Reserve }
  | { kind: "days" }
  | { kind: "goal"; id?: string }
  | { kind: "due"; id: string }
  /** `message` is the chat message that opened the form. */
  | {
      kind: "newUtang";
      start: Pick<UtangStart, "kind"> & Partial<UtangStart>;
      message?: string;
    }
  | { kind: "utang"; id: string; start?: PaymentStart; message?: string };

export function App() {
  const data = useLiveQuery(getSnapshot);
  const loaded = data !== undefined;
  useEffect(() => {
    if (loaded) appReady();
  }, [loaded]);
  const [selecting, setSelecting] = useState(false);
  const named = Boolean(data?.nickname);
  useEffect(() => {
    if (named) appStarted();
  }, [named]);
  const phoneDay = useToday();
  const today = useMemo(
    () => (data ? dayFor(data, phoneDay) : phoneDay),
    [data, phoneDay],
  );
  const [tab, setTab] = useState<Tab>("today");
  // Pages slide the same way as the highlight in the bar. Empty until the first switch, so opening the app stays still.
  const [slide, setSlide] = useState("");
  // The form outlives `open` so it can stay visible while the sheet slides away.
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<Form>({ kind: "expense" });
  /** Every way to add money opens the wallet. */
  const [wallet, setWallet] = useState<{ waiting?: Reserve } | null>(null);
  /** Adding a bank account. With `money`, the money that was on its way goes into it next. */
  const [newBank, setNewBank] = useState<{
    money?: { waiting?: Reserve };
  } | null>(null);
  const accounts = useMemo(() => {
    const all = data ? accountsOf(data) : [];
    return {
      all,
      shown: data ? shownAccounts(all, walletBalances(data, today)) : [],
    };
  }, [data, today]);
  const [settings, setSettings] = useState(false);
  const [atBadges, setAtBadges] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [tour, setTour] = useState(false);
  /** Whether the cat's bubble on Today, which opens the chat, is in sight. */
  const [bubble, setBubble] = useState(true);
  const [news, setNews] = useState(() => !newsSeen());
  const [guide, setGuide] = useState(() => canInstall() && !installSeen());
  const [choice, setChoice] = useState(loadOutfitChoice);
  const expenses = data?.expenses;
  const { best, badges } = useMemo(
    () => streakBadges(expenses ?? [], today),
    [expenses, today],
  );
  const days = useMemo(() => streak(expenses ?? [], today), [expenses, today]);
  const wearing = outfitToWear(badges, choice);

  useEffect(() => {
    void navigator.storage?.persist?.().catch(() => {});
  }, []);

  useEffect(() => {
    if (expenses) noteWorn(wearing);
  }, [expenses, wearing]);

  const wear = (outfit: Outfit) => {
    saveOutfitChoice(outfit);
    setChoice(outfit);
  };
  const go = (next: Tab) => {
    if (next !== tab) {
      const place = (id: Tab) => TABS.findIndex((t) => t.id === id);
      setSlide(
        place(next) > place(tab)
          ? "animate-page-in [--from:32px]"
          : "animate-page-in [--from:-32px]",
      );
    }
    setTab(next);
    window.scrollTo(0, 0);
  };
  const openSettings = (badgesFirst: boolean) => {
    setAtBadges(badgesFirst);
    setSettings(true);
  };
  const show = (next: Form) => {
    setForm(next);
    setOpen(true);
  };
  const edit = (expense: Expense) => show({ kind: "expense", expense });
  const openWallet = (waiting?: Reserve) => {
    setOpen(false);
    setWallet({ waiting });
  };
  const addMoney = () => openWallet();
  const pay = (bill: Reserve) => show({ kind: "expense", bill });
  const seeBills = () => {
    go("money");
    // The tab is hidden until the next drawing, so there is nothing to scroll to before that.
    requestAnimationFrame(() =>
      document.getElementById("bills")?.scrollIntoView(),
    );
  };
  const close = () => setOpen(false);
  const backToChat = () => show({ kind: "chat" });
  /** Back to the chat when that is where the form came from, with its buttons gone so it cannot be saved twice. */
  const utangSaved = (message?: string) => () => {
    if (!message) return close();
    setChat((list) =>
      list.map((m) =>
        m.id === message && m.from === "yuki"
          ? {
              ...m,
              utang: undefined,
              payback: undefined,
              reply: { text: "Done. You can see your utang in the Money tab." },
            }
          : m,
      ),
    );
    backToChat();
  };
  const endNews = () => {
    markNewsSeen();
    setNews(false);
  };

  if (!data) return <Skeleton />;
  // Before the nickname, so that nobody starts their records in Safari and has to move them.
  if (guide)
    return (
      <InstallScreen
        hasRecords={hasRecords(data)}
        onDone={() => {
          markInstallSeen();
          setGuide(false);
        }}
      />
    );
  if (!data.nickname)
    return hasRecords(data) ? (
      <NicknameScreen />
    ) : (
      // To someone who just started, everything is new.
      <Start data={data} today={today} onBegin={endNews} />
    );
  // Money comes first: with none added yet there is nothing to log against.
  const canChat = firstDay(data) !== null;
  const openChat = canChat
    ? () => show({ kind: "chat", opened: true })
    : undefined;
  const bank =
    form.kind === "bank" && accounts.all.find((a) => a.name === form.name);
  const goal =
    form.kind === "goal" && data.plan?.goals?.find((g) => g.id === form.id);
  const dueBill =
    form.kind === "due" && data.plan?.setAside.find((b) => b.id === form.id);
  const utang =
    form.kind === "utang" && data.plan?.utang?.find((u) => u.id === form.id);
  return (
    <CategoriesContext value={data.categories}>
      <AccountsContext value={accounts}>
        <OutfitContext value={wearing}>
          <div className="mx-auto min-h-dvh max-w-md pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+132px)] low:pb-[calc(env(safe-area-inset-bottom)+80px)] wide:max-w-none">
            {tab !== "today" && (
              <header
                className={`flex min-h-11 items-center justify-between pl-5 ${tab === "history" ? "wide:mx-auto wide:w-full wide:max-w-2xl" : "wide:mx-auto wide:w-full wide:max-w-[1016px]"} ${canChat ? "pr-[78px]" : "pr-2.5"}`}
              >
                <h1 className="text-[28px] font-bold tracking-[-0.015em]">
                  {TABS.find(({ id }) => id === tab)!.label}
                </h1>
                <TopButtons onSettings={() => openSettings(false)} />
              </header>
            )}
            {openChat && (tab !== "today" || !bubble) && (
              <ChatFace
                onChat={openChat}
                className={
                  tab === "history"
                    ? "wide:mx-auto wide:w-full wide:max-w-2xl"
                    : "wide:mx-auto wide:w-full wide:max-w-[1016px]"
                }
              />
            )}
            <main className="relative overflow-x-clip">
              {tab !== "money" && (
                <div key={tab} data-page className={slide}>
                  {tab === "today" && (
                    <Today
                      data={data}
                      today={today}
                      onEdit={edit}
                      onAddMoney={addMoney}
                      onPay={pay}
                      onBills={seeBills}
                      shown={!settings && !tour}
                      streak={days}
                      onChat={openChat}
                      onBubble={setBubble}
                      onSettings={() => openSettings(false)}
                      badges={badges}
                      onBadges={() => openSettings(true)}
                      onWear={wear}
                    />
                  )}
                  {tab === "dashboard" && (
                    <Dashboard
                      data={data}
                      today={today}
                      onWallet={(wallet) => show({ kind: "wallet", wallet })}
                    />
                  )}
                  {tab === "history" && (
                    <History
                      data={data}
                      today={today}
                      onEdit={edit}
                      onSelecting={setSelecting}
                    />
                  )}
                </div>
              )}
              {/* Stays mounted so half-typed entries survive switching tabs. */}
              <div hidden={tab !== "money"} data-page className={slide}>
                <MoneyScreen
                  shown={tab === "money"}
                  data={data}
                  today={today}
                  onAddMoney={addMoney}
                  onEditMoney={(income) => show({ kind: "income", income })}
                  onArrived={openWallet}
                  walletOut={wallet !== null}
                  onBank={(name) => show({ kind: "bank", name })}
                  onAddBank={() => setNewBank({})}
                  onTransfer={() => show({ kind: "transfer" })}
                  onGoal={(goal?: Goal) => show({ kind: "goal", id: goal?.id })}
                  onPay={pay}
                  onDue={({ id }) => show({ kind: "due", id })}
                  onDays={() => show({ kind: "days" })}
                  onNewUtang={(kind) =>
                    show({ kind: "newUtang", start: { kind } })
                  }
                  onUtang={({ id }) => show({ kind: "utang", id })}
                />
              </div>
            </main>

            {/* The bar for the chosen expenses takes its place. */}
            {!selecting && (
              <TabBar
                tab={tab}
                onTab={go}
                onAdd={() => show({ kind: "expense" })}
              />
            )}

            <Sheet
              open={open}
              onClose={close}
              aboveKeyboard={form.kind === "chat"}
            >
              {form.kind === "expense" && (
                <ExpenseForm
                  expense={form.expense}
                  bill={form.bill}
                  start={form.start}
                  data={data}
                  today={today}
                  onClose={form.fromChat ? backToChat : close}
                />
              )}
              {form.kind === "chat" && (
                <ChatForm
                  data={data}
                  today={today}
                  opened={form.opened ?? false}
                  messages={chat}
                  onMessages={setChat}
                  onEdit={(expense) =>
                    show({ kind: "expense", expense, fromChat: true })
                  }
                  onPay={(bill, start) =>
                    show({ kind: "expense", bill, start, fromChat: true })
                  }
                  onNewUtang={(start, message) =>
                    show({ kind: "newUtang", start, message })
                  }
                  onPayUtang={(id, start, message) =>
                    show({ kind: "utang", id, start, message })
                  }
                  onAddMoney={addMoney}
                  onMove={() => show({ kind: "transfer" })}
                  onChooseDay={() => {
                    go("today");
                    close();
                  }}
                  onKeypad={() => show({ kind: "expense" })}
                />
              )}
              {form.kind === "income" && (
                <IncomeForm
                  income={form.income}
                  data={data}
                  today={today}
                  onClose={close}
                />
              )}
              {form.kind === "wallet" && (
                <BalanceForm
                  wallet={form.wallet}
                  data={data}
                  today={today}
                  onClose={close}
                />
              )}
              {bank && (
                <BankForm
                  key={bank.name}
                  account={bank}
                  data={data}
                  today={today}
                  onAddMoney={() =>
                    show({ kind: "bankMoney", name: bank.name })
                  }
                  onClose={close}
                />
              )}
              {form.kind === "bankMoney" && (
                <BankMoneyForm
                  name={form.name}
                  waiting={form.waiting}
                  data={data}
                  today={today}
                  onClose={close}
                />
              )}
              {form.kind === "goal" && !form.id && (
                <NewGoalForm onClose={close} />
              )}
              {goal && (
                <GoalForm
                  goal={goal}
                  data={data}
                  today={today}
                  onClose={close}
                />
              )}
              {dueBill && <DueForm bill={dueBill} onClose={close} />}
              {form.kind === "newUtang" && (
                <NewUtangForm
                  start={form.start}
                  data={data}
                  today={today}
                  onSaved={utangSaved(form.message)}
                />
              )}
              {form.kind === "utang" && utang && (
                <UtangForm
                  utang={utang}
                  start={form.start}
                  today={today}
                  onSaved={utangSaved(form.message)}
                />
              )}
              {form.kind === "days" && (
                <DaysForm data={data} today={today} onClose={close} />
              )}
              {form.kind === "transfer" && (
                <TransferForm data={data} today={today} onClose={close} />
              )}
            </Sheet>
            {wallet && (
              <OpenWallet
                waiting={wallet.waiting}
                data={data}
                today={today}
                onClosed={() => setWallet(null)}
                onBank={() => {
                  const { waiting } = wallet;
                  setWallet(null);
                  if (accounts.shown.length === 0)
                    setNewBank({ money: { waiting } });
                  else show({ kind: "bankMoney", waiting });
                }}
              />
            )}
            <AddBankDialog
              open={newBank !== null}
              onClose={() => setNewBank(null)}
              onAdded={(name) => {
                setNewBank(null);
                show(
                  newBank?.money
                    ? { kind: "bankMoney", name, ...newBank.money }
                    : { kind: "bank", name },
                );
              }}
            />
            <Settings
              open={settings}
              atBadges={atBadges}
              data={data}
              today={today}
              badges={badges}
              bestStreak={best}
              onWear={wear}
              onClose={() => setSettings(false)}
              // The chat is about the old records, and its Undo must not put any of them into the new ones.
              onImported={() => {
                setChat([]);
                forgetDays();
              }}
              onTour={() => {
                setSettings(false);
                setTour(true);
              }}
            />
            <Tour
              open={tour}
              onClose={() => setTour(false)}
              onStart={() => {
                setTour(false);
                addMoney();
              }}
            />
            <WhatsNew open={news && !tour} onClose={endNews} />
          </div>
        </OutfitContext>
      </AccountsContext>
    </CategoriesContext>
  );
}
