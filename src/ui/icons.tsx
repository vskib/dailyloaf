import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  Bus,
  CalendarClock,
  Cat,
  ChartColumn,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleFadingArrowUp,
  CircleUserRound,
  Clapperboard,
  Coffee,
  DatabaseBackup,
  Delete,
  Dog,
  Download,
  Dumbbell,
  Flame,
  Gamepad2,
  Gauge,
  Gift,
  GraduationCap,
  Grip,
  HandCoins,
  HeartPulse,
  History,
  Hourglass,
  Landmark,
  House,
  ImagePlus,
  Info,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  MessageCircle,
  Mic,
  Moon,
  Music,
  Palette,
  PawPrint,
  PiggyBank,
  Plane,
  Plus,
  ReceiptText,
  ScrollText,
  Scale,
  ScanFace,
  Scissors,
  Search,
  Settings,
  Share,
  Shapes,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Smartphone,
  Square,
  SquarePlus,
  Sun,
  Tag,
  Target,
  Trash2,
  TriangleAlert,
  Upload,
  UserRound,
  Utensils,
  Wallet,
  WashingMachine,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ComponentType } from "react";

interface IconProps {
  size?: number;
  className?: string;
}
export type Icon = ComponentType<IconProps>;

/** A little bolder than Lucide's usual 2, to stay easy to see in light mode. */
const LINE = 2.3;
const icon =
  (Drawing: LucideIcon): Icon =>
  ({ size = 24, className }) => (
    <Drawing aria-hidden size={size} strokeWidth={LINE} className={className} />
  );

/** A peso coin of our own, in the same style. */
export const CashIcon: Icon = ({ size = 24, className }) => (
  <svg
    aria-hidden
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth={LINE}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="12" cy="12" r="9.5" />
    <path
      strokeWidth={1.8}
      d="M10 17V7h2.6a2.7 2.7 0 0 1 0 5.4H10M7.8 9.7h8.6"
    />
  </svg>
);

// Named for what they mean here.
export const AddIcon = icon(Plus);
export const AddToHomeIcon = icon(SquarePlus);
export const AlertIcon = icon(TriangleAlert);
export const AverageIcon = icon(ChartColumn);
export const BackIcon = icon(ChevronLeft);
export const BackspaceIcon = icon(Delete);
export const AddPhotoIcon = icon(ImagePlus);
export const BackupIcon = icon(DatabaseBackup);
export const BadgeIcon = icon(Award);
export const BeautyIcon = icon(Scissors);
export const BillIcon = icon(ReceiptText);
export const BusIcon = icon(Bus);
export const CalendarIcon = icon(CalendarClock);
export const ChatIcon = icon(MessageCircle);
export const CatIcon = icon(Cat);
export const CheckIcon = icon(Check);
export const CloseIcon = icon(X);
export const CoffeeIcon = icon(Coffee);
export const CompareIcon = icon(Scale);
export const DarkIcon = icon(Moon);
export const DashboardIcon = icon(LayoutDashboard);
export const DeleteIcon = icon(Trash2);
export const DoneIcon = icon(CircleCheck);
export const ExportIcon = icon(Download);
export const FoodIcon = icon(Utensils);
export const GameIcon = icon(Gamepad2);
export const GiftIcon = icon(Gift);
export const GoalIcon = icon(Target);
export const GymIcon = icon(Dumbbell);
export const HealthIcon = icon(HeartPulse);
export const HistoryIcon = icon(History);
export const HomeIcon = icon(House);
export const ImportIcon = icon(Upload);
export const InfoIcon = icon(Info);
export const AgreementIcon = icon(ScrollText);
/** The iPhone's own Share symbol. */
export const IphoneShareIcon = icon(Share);
export const KeyIcon = icon(KeyRound);
export const KeypadIcon = icon(Grip);
export const LaundryIcon = icon(WashingMachine);
export const LightIcon = icon(Sun);
export const LimitIcon = icon(Gauge);
export const LockIcon = icon(LockKeyhole);
export const MicIcon = icon(Mic);
export const MoneyInIcon = icon(ArrowDownLeft);
export const MoneyOutIcon = icon(ArrowUpRight);
export const MoveIcon = icon(ArrowLeftRight);
export const MovieIcon = icon(Clapperboard);
export const MusicIcon = icon(Music);
export const NicknameIcon = icon(CircleUserRound);
export const OpenIcon = icon(ChevronRight);
export const OtherIcon = icon(Shapes);
export const PawIcon = icon(PawPrint);
export const PersonIcon = icon(UserRound);
export const PetIcon = icon(Dog);
export const PhoneIcon = icon(Smartphone);
export const RepairIcon = icon(Wrench);
export const SavingsIcon = icon(PiggyBank);
export const ScanIcon = icon(ScanFace);
export const SchoolIcon = icon(GraduationCap);
export const SearchIcon = icon(Search);
export const SendIcon = icon(ArrowUp);
export const SettingsIcon = icon(Settings);
export const ShareIcon = icon(Share2);
export const ShieldIcon = icon(ShieldCheck);
export const ShirtIcon = icon(Shirt);
export const ShoppingIcon = icon(ShoppingBag);
export const StopIcon = icon(Square);
export const StreakIcon = icon(Flame);
export const TagIcon = icon(Tag);
export const ThemeIcon = icon(Palette);
export const TravelIcon = icon(Plane);
export const UnprotectedIcon = icon(ShieldAlert);
export const UpdateIcon = icon(CircleFadingArrowUp);
export const UtangIcon = icon(HandCoins);
export const WaitingIcon = icon(Hourglass);
export const WalletIcon = icon(Wallet);
export const BankIcon = icon(Landmark);
