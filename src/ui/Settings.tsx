import { Dialog } from "radix-ui";
import { useLayoutEffect, useRef, useState } from "react";
import type { Badge, Outfit } from "../core/badges";
import { activeCategories } from "../core/categories";
import { formatDay } from "../core/dates";
import { streak } from "../core/insights";
import type { AppData } from "../core/types";
import { lastBackupDay } from "./backupFile";
import { BackupSection } from "./BackupSection";
import { useCat } from "./cat";
import { CategoriesSection } from "./CategoriesSection";
import { Credits } from "./Credits";
import { EraseSection } from "./EraseSection";
import {
  AddToHomeIcon,
  BackIcon,
  BackupIcon,
  BadgeIcon,
  CatIcon,
  CloseIcon,
  DeleteIcon,
  LockIcon,
  NicknameIcon,
  PawIcon,
  TagIcon,
  ThemeIcon,
} from "./icons";
import { canInstall, hasRecords } from "./install";
import { InstallSteps } from "./InstallGuide";
import { LegalRows } from "./Legal";
import { lockIsOn } from "./lock";
import { LockSection } from "./LockSection";
import { MascotSection } from "./MascotSection";
import { ProfileSection } from "./Nickname";
import { SettingsGroup, SettingsRow } from "./SettingsRow";
import { StreakBadges } from "./StreakBadges";
import { themeChoice } from "./theme";
import { THEME_NAMES, ThemeSection } from "./ThemeSection";

interface Props {
  open: boolean;
  /** Opens at the badges instead of the list. */
  atBadges: boolean;
  data: AppData;
  today: string;
  badges: Badge[];
  bestStreak: number;
  onWear: (outfit: Outfit) => void;
  onClose: () => void;
  /** The records were replaced by a backup. */
  onImported: () => void;
  onTour: () => void;
}

const TITLES = {
  profile: "Profile",
  mascot: "Mascot",
  badges: "Streak badges",
  theme: "Appearance",
  categories: "Categories",
  lock: "App lock",
  backup: "Backup",
  erase: "Erase all data",
  install: "Add to Home Screen",
};
type Page = keyof typeof TITLES;

const rowId = (page: Page) => `settings-${page}`;
const round =
  "grid size-11 shrink-0 place-items-center rounded-full bg-card shadow-soft";

/** Everything about the user and this phone, away from the money itself: a list, and a page for each thing in it. */
export function Settings({
  open,
  atBadges,
  data,
  today,
  badges,
  bestStreak,
  onWear,
  onClose,
  onImported,
  onTour,
}: Props) {
  const { name } = useCat();
  const [page, setPage] = useState<Page | null>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setPage(atBadges ? "badges" : null);
  }

  const screen = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const from = useRef<Page | null>(undefined);
  // What was tapped is gone once the page changes, so the focus moves along: to Back, and then to the row again.
  useLayoutEffect(() => {
    const left = from.current;
    from.current = open ? page : undefined;
    if (!open || left === undefined || left === page) return; // just opened
    screen.current?.scrollTo(0, 0);
    if (page) back.current?.focus();
    else if (left) document.getElementById(rowId(left))?.focus();
  }, [open, page]);

  const row = (to: Page) => ({
    id: rowId(to),
    title: TITLES[to],
    onClick: () => setPage(to),
  });
  const backup = lastBackupDay();
  const own = activeCategories(data.categories).length;
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          ref={screen}
          aria-describedby={undefined}
          // Undo in a message is outside it, and must not close it.
          onInteractOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => {
            if (!page) return;
            e.preventDefault();
            setPage(null);
          }}
          className="fixed inset-0 z-40 overflow-y-auto bg-page outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <div className="wide:mx-auto wide:w-full wide:max-w-2xl mx-auto max-w-md space-y-4 px-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <div className="flex items-center gap-3">
              {page && (
                <button
                  ref={back}
                  type="button"
                  aria-label="Back"
                  onClick={() => setPage(null)}
                  className={round}
                >
                  <BackIcon size={20} />
                </button>
              )}
              <Dialog.Title
                className={`min-w-0 flex-1 font-bold ${page ? "text-2xl" : "px-1 text-[28px]"}`}
              >
                {page ? TITLES[page] : "Settings"}
              </Dialog.Title>
              <Dialog.Close aria-label="Close" className={round}>
                <CloseIcon size={20} />
              </Dialog.Close>
            </div>
            {page === null && (
              <>
                <SettingsGroup title="You">
                  <SettingsRow
                    {...row("profile")}
                    icon={NicknameIcon}
                    value={data.nickname}
                  />
                  <SettingsRow {...row("mascot")} icon={CatIcon} value={name} />
                  <SettingsRow
                    {...row("badges")}
                    icon={BadgeIcon}
                    value={`${badges.filter((b) => b.earnedOn).length} of ${badges.length}`}
                  />
                </SettingsGroup>
                <SettingsGroup title="App">
                  <SettingsRow
                    {...row("theme")}
                    icon={ThemeIcon}
                    value={THEME_NAMES[themeChoice()]}
                  />
                  <SettingsRow
                    {...row("categories")}
                    icon={TagIcon}
                    value={own ? `${own} added` : undefined}
                  />
                  {canInstall() && (
                    <SettingsRow {...row("install")} icon={AddToHomeIcon} />
                  )}
                </SettingsGroup>
                <SettingsGroup title="Privacy & data">
                  <SettingsRow
                    {...row("lock")}
                    icon={LockIcon}
                    value={lockIsOn() ? "On" : "Off"}
                  />
                  <SettingsRow
                    {...row("backup")}
                    icon={BackupIcon}
                    value={backup ? formatDay(backup, "short") : "None yet"}
                  />
                  <SettingsRow {...row("erase")} icon={DeleteIcon} />
                </SettingsGroup>
                <SettingsGroup title="About">
                  <SettingsRow
                    icon={PawIcon}
                    title={`${name}'s tour`}
                    onClick={onTour}
                  />
                  <LegalRows />
                  <Credits />
                </SettingsGroup>
              </>
            )}
            {page === "profile" && (
              <ProfileSection
                nickname={data.nickname ?? ""}
                photo={data.photo}
              />
            )}
            {page === "mascot" && <MascotSection onWear={onWear} />}
            {page === "badges" && (
              <StreakBadges
                badges={badges}
                best={bestStreak}
                current={streak(data.expenses, today)}
                onWear={onWear}
              />
            )}
            {page === "theme" && <ThemeSection />}
            {page === "categories" && (
              <CategoriesSection own={data.categories} />
            )}
            {page === "lock" && <LockSection />}
            {page === "install" && (
              <InstallSteps hasRecords={hasRecords(data)} />
            )}
            {page === "erase" && <EraseSection />}
            {page === "backup" && (
              <BackupSection data={data} onImported={onImported} />
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
