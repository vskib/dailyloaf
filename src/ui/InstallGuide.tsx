import type { ReactNode } from "react";
import { backupFile, download, markBackedUp } from "./backupFile";
import { AddToHomeIcon, ExportIcon, IphoneShareIcon, type Icon } from "./icons";
import { Card } from "./Section";
import { useToast } from "./Toast";

function Step({ icon: Icon, children }: { icon: Icon; children: ReactNode }) {
  return (
    <li className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-tint text-accent">
        <Icon size={20} />
      </span>
      <span className="min-w-0 leading-snug">{children}</span>
    </li>
  );
}

/** How to add Loaf to the Home Screen, and how to take the records along when there are any. */
export function InstallSteps({ hasRecords }: { hasRecords: boolean }) {
  const toast = useToast();
  const backUp = async () => {
    try {
      download(await backupFile());
      markBackedUp();
      toast("Backup exported");
    } catch {
      toast("The backup could not be created. Try again.", "bad");
    }
  };
  return (
    <div className="space-y-4">
      {hasRecords && (
        <Card>
          <h2 className="text-lg font-bold">Take your records along</h2>
          <p className="mt-1 text-soft">
            The app on your Home Screen starts empty. Your records stay here in
            the browser, so export a backup first.
          </p>
          <button
            type="button"
            onClick={() => void backUp()}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-tint font-bold text-accent"
          >
            <ExportIcon size={20} /> Export backup
          </button>
        </Card>
      )}
      <Card>
        <ol className="space-y-4" aria-label="Steps">
          <Step icon={IphoneShareIcon}>
            Tap <b>Share</b>. If you don't see it, tap <b>•••</b> first.
          </Step>
          <Step icon={AddToHomeIcon}>
            Scroll down and tap <b>Add to Home Screen</b>.
          </Step>
          <Step icon={LogoIcon}>
            Tap <b>Add</b>. If you see <b>Open as Web App</b>, keep it on.
          </Step>
        </ol>
        <p className="mt-4 text-sm text-soft">
          Not in Safari? Open this page there first.
        </p>
      </Card>
      {hasRecords && (
        <p className="px-1 text-sm text-soft">
          Then open Loaf from your Home Screen tap "I don't have any yet" and
          enter a nickname. In Settings, tap Backup, then Import. Check that
          your records are there before you clear anything here.
        </p>
      )}
    </div>
  );
}

const LogoIcon: Icon = () => (
  <img src="./apple-touch-icon.png" alt="" className="size-10 rounded-[10px]" />
);

/** Shown once, before anything else, to someone who has Loaf open in an iPhone's browser. */
export function InstallScreen({
  hasRecords,
  onDone,
}: {
  hasRecords: boolean;
  onDone: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-[calc(env(safe-area-inset-top)+24px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
      <img
        src="./apple-touch-icon.png"
        alt=""
        className="mx-auto size-20 rounded-[18px] shadow-soft"
      />
      <h1 className="mt-4 text-center text-2xl leading-tight font-bold">
        Put Loaf on your Home Screen
      </h1>
      <p className="mt-1.5 mb-5 text-center text-soft">
        It opens full screen and works offline.
      </p>
      <InstallSteps hasRecords={hasRecords} />
      <button
        type="button"
        onClick={onDone}
        className="mt-auto h-14 w-full shrink-0 font-bold text-accent"
      >
        Not now
      </button>
    </main>
  );
}
