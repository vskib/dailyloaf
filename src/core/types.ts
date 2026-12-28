export const CATEGORIES = [
  "Food",
  "Transport",
  "School",
  "Load/Data",
  "Boarding",
  "Personal",
  "Other",
] as const;
export type BuiltInCategory = (typeof CATEGORIES)[number];
/** The name of one the app has, or of one the user made. */
export type Category = string;

/** What the pictures for the user's own categories show. */
export const CATEGORY_ICONS = [
  "tag",
  "laundry",
  "shirt",
  "gift",
  "game",
  "movie",
  "music",
  "coffee",
  "shopping",
  "gym",
  "health",
  "beauty",
  "pet",
  "travel",
  "repair",
] as const;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

/** Expenses keep only its name, so renaming one changes them too. */
export interface CustomCategory {
  id: string;
  name: string;
  icon: CategoryIcon;
  /** No longer offered, but old expenses still use it. */
  removed?: true;
}

/** The ones everyone has. Bank accounts are apart from these (see accounts.ts). */
export const WALLETS = ["Cash", "GCash", "Maya"] as const;
/** These were wallets before there were bank accounts, so records can use them without an account in the list. */
export const FIRST_WALLETS = [...WALLETS, "GoTyme", "MariBank"] as const;
/** Where money is: the name of a wallet or of a bank account. */
export type Wallet = string;

/** For a bank whose logo the app does not have. */
export const ACCOUNT_COLORS = [
  "blue",
  "teal",
  "green",
  "orange",
  "red",
  "pink",
  "purple",
  "gray",
] as const;
export type AccountColor = (typeof ACCOUNT_COLORS)[number];

/** "spend" counts in the daily amount. "savings" is held back from it. */
export type AccountKind = "spend" | "savings";

/** A bank account. Records keep its name, so the name never changes. */
export interface Account {
  name: string;
  kind: AccountKind;
  color?: AccountColor;
  /** No longer offered, but old records still use it. */
  removed?: true;
}

/** All amounts are integer centavos. All dates are local calendar days, YYYY-MM-DD. */
export interface ReserveFields {
  name: string;
  amount: number;
  /** The day a bill is due, if there is one. It never changes the budget, because the whole bill is already held back. */
  due?: string;
}

/** A bill being held back, or money that has not arrived yet. */
export interface Reserve extends ReserveFields {
  id: string;
}

/** Something being saved for. What is saved is held back from the daily amount. */
export interface Goal {
  id: string;
  name: string;
  target: number;
  saved: number;
}

export interface UtangPayment {
  id: string;
  date: string;
  amount: number;
  wallet: Wallet;
  createdAt: number;
}

/** Money owed to someone, or by someone. It is neither spending nor money received. */
export interface Utang {
  id: string;
  kind: "borrowed" | "lent";
  /** Who it is with. */
  name: string;
  amount: number;
  date: string;
  /** Where the money went in or came out. Null when that happened before it was written down, so nothing moves. */
  wallet: Wallet | null;
  createdAt: number;
  /** Settled ones are kept, because their moves still make up what the wallets hold. */
  payments: UtangPayment[];
}

export type UtangFields = Omit<Utang, "id" | "createdAt" | "payments">;
export type PaymentFields = Omit<UtangPayment, "id" | "createdAt">;

/** How much a day needs next to the others. */
export const DAY_KINDS = ["less", "normal", "more"] as const;
export type DayKind = (typeof DAY_KINDS)[number];

export interface Plan {
  /** The last day the money must last through. Null until chosen. */
  until: string | null;
  /** How much each weekday needs, Sunday first. Missing means all alike. */
  days?: DayKind[];
  /** Bills held back until paid. */
  setAside: Reserve[];
  savings: number;
  /** Money expected on an unknown day. Never counted until it arrives. */
  waiting: Reserve[];
  /** Missing on plans saved before goals existed. */
  goals?: Goal[];
  /** Missing on plans saved before utang existed. */
  utang?: Utang[];
}

export const EMPTY_PLAN: Plan = {
  until: null,
  setAside: [],
  savings: 0,
  waiting: [],
};

export interface IncomeFields {
  date: string;
  amount: number;
  note: string;
  /** Where the money went in or came out. */
  wallet: Wallet;
}

export interface Income extends IncomeFields {
  id: string;
  createdAt: number;
}

export interface ExpenseFields extends IncomeFields {
  category: Category;
}

export interface Expense extends ExpenseFields {
  id: string;
  createdAt: number;
}

/** Moving money between wallets and bank accounts. It only changes the budget when it goes into or out of savings. */
export interface TransferFields {
  date: string;
  amount: number;
  from: Wallet;
  to: Wallet;
  /** The expense that recorded this move's fee, if there was one. */
  feeId?: string;
}

export interface Transfer extends TransferFields {
  id: string;
  createdAt: number;
}

export interface AppData {
  /** What Yuki calls the user. Missing until chosen. */
  nickname?: string;
  /** Shown beside what the user says in the chat. Missing unless they added one. */
  photo?: string;
  /** The user's own, in the order made. Missing until the first one. */
  categories?: CustomCategory[];
  /** Bank accounts, in the order added. Missing until the first one. Read them with accountsOf, which adds those that records use. */
  accounts?: Account[];
  plan: Plan | null;
  incomes: Income[];
  expenses: Expense[];
  transfers: Transfer[];
}

export const isBuiltIn = (v: unknown): v is BuiltInCategory =>
  (CATEGORIES as readonly unknown[]).includes(v);
export const isCategoryIcon = (v: unknown): v is CategoryIcon =>
  (CATEGORY_ICONS as readonly unknown[]).includes(v);
export const isDayKind = (v: unknown): v is DayKind =>
  (DAY_KINDS as readonly unknown[]).includes(v);
export const isAccountColor = (v: unknown): v is AccountColor =>
  (ACCOUNT_COLORS as readonly unknown[]).includes(v);
export const isWallet = (
  v: unknown,
  known: readonly Wallet[] = FIRST_WALLETS,
): v is Wallet => (known as readonly unknown[]).includes(v);
