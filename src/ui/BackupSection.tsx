import { useEffect, useRef, useState } from "react";
import { MAX_BACKUP_BYTES, parseBackup } from "../core/backup";
import { formatDay } from "../core/dates";
import {
  canProtect,
  isProtected as hasPassword,
  openProtected,
} from "../core/protect";
import type { AppData } from "../core/types";
import { replaceAll } from "../db";
import { lastBackupDay, markBackedUp } from "./backupFile";
import { UnlockDialog } from "./BackupPassword";
import { Confirm } from "./Confirm";
import {
  ExportIcon,
  ImportIcon,
  ShareIcon,
  ShieldIcon,
  UnprotectedIcon,
} from "./icons";
import { Card } from "./Section";
import { useSave, useToast } from "./Toast";
import { useExport } from "./useExport";

const count = ({ expenses, incomes }: AppData) =>
  `${expenses.length} expense${expenses.length === 1 ? "" : "s"} and ${incomes.length} money ${incomes.length === 1 ? "entry" : "entries"}`;

const canShareFiles = () => {
  try {
    return (
      navigator.canShare?.({
        files: [new File(["{}"], "backup.json", { type: "application/json" })],
      }) ?? false
    );
  } catch {
    return false;
  }
};

export function BackupSection({
  data,
  onImported,
}: {
  data: AppData;
  onImported: () => void;
}) {
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, setPending] = useState<AppData | null>(null);
  /** A chosen file that waits for its password. */
  const [secret, setSecret] = useState<string | null>(null);
  const [isProtected, setProtected] = useState<boolean | null>(null);
  const [last, setLast] = useState(lastBackupDay);
  const [shareable] = useState(canShareFiles);
  const picker = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const save = useSave();

  useEffect(() => {
    void navigator.storage?.persisted?.().then(setProtected);
  }, [data]);

  const check = (text: string) => {
    const result = parseBackup(text);
    if (result.ok) setPending(result.data);
    else setErrors(result.errors);
  };
  const choose = async (file: File | undefined) => {
    if (picker.current) picker.current.value = ""; // lets the same file be chosen again
    if (!file) return;
    setErrors([]);
    // A protected file is a third larger than what is in it, which parseBackup measures.
    if (file.size > MAX_BACKUP_BYTES * 1.4)
      return setErrors([
        "This file is too large to be a backup from this app.",
      ]);
    try {
      const text = await file.text();
      if (!hasPassword(text)) check(text);
      else if (canProtect()) setSecret(text);
      else
        setErrors([
          "This backup has a password, which this browser can't open here. Open Loaf from its secure (https) address.",
        ]);
    } catch {
      setErrors(["This file could not be opened."]);
    }
  };

  const [exportFile, questions, share] = useExport(() =>
    setLast(lastBackupDay()),
  );

  const button =
    "flex h-12 items-center justify-center gap-2 rounded-2xl bg-tint font-bold text-accent";
  return (
    <Card>
      <p className="flex gap-2 text-sm text-soft">
        {isProtected ? (
          <ShieldIcon size={20} className="shrink-0 text-good" />
        ) : (
          <UnprotectedIcon size={20} className="shrink-0 text-accent" />
        )}
        <span>
          Your records exist only on this phone. Clearing browser data or
          removing the app erases them, so export a backup often.
          {isProtected === false &&
            " Your browser may also clear them if the phone runs low on space."}
        </span>
      </p>
      {isProtected === false && navigator.storage?.persist && (
        <button
          type="button"
          className={`${button} mt-3 w-full`}
          onClick={async () => {
            const granted = await navigator.storage.persist();
            setProtected(granted);
            toast(
              granted
                ? "Your records are protected from automatic clean-up"
                : "Your browser said no for now. Installing the app usually helps.",
              granted ? "good" : "bad",
            );
          }}
        >
          <ShieldIcon size={20} /> Ask the browser to keep my data
        </button>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className={button} onClick={exportFile}>
          <ExportIcon size={20} /> Export
        </button>
        <button
          type="button"
          className={button}
          onClick={() => picker.current?.click()}
        >
          <ImportIcon size={20} /> Import
        </button>
        {shareable && (
          <button
            type="button"
            className={`${button} col-span-2`}
            onClick={share}
          >
            <ShareIcon size={20} /> Share a backup
          </button>
        )}
      </div>
      <p className="mt-3 text-sm font-semibold">
        {last ? `Last backup: ${formatDay(last)}` : "No backup made yet."}
      </p>
      <p className="mt-1 text-sm text-soft">
        You can put a password on a backup. Without one, anyone who has the file
        can read your records.
      </p>
      <input
        ref={picker}
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        className="hidden"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      {errors.length > 0 && (
        <div role="alert" className="mt-3 rounded-2xl bg-bad-tint p-4 text-bad">
          <p className="font-bold">
            Nothing was imported. Your records are unchanged.
          </p>
          <ul className="mt-1 list-disc pl-5 text-sm">
            {errors.slice(0, 5).map((e) => (
              <li key={e}>{e}</li>
            ))}
            {errors.length > 5 && (
              <li>And {errors.length - 5} more problems.</li>
            )}
          </ul>
        </div>
      )}
      {questions}
      <UnlockDialog
        open={secret !== null}
        onClose={() => setSecret(null)}
        onTry={async (password) => {
          const text = await openProtected(secret!, password);
          if (text === null) return false;
          setSecret(null);
          check(text);
          return true;
        }}
      />
      <Confirm
        open={pending !== null}
        title="Replace all your records?"
        action="Replace"
        hold
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending) {
            void save(() => replaceAll(pending), "Backup imported").then(
              (saved) => {
                if (!saved) return;
                onImported();
                markBackedUp();
                setLast(lastBackupDay());
              },
            );
          }
          setPending(null);
        }}
      >
        <p>The backup has {pending && count(pending)}.</p>
        <p className="mt-2">
          It will replace the {count(data)} on this phone, along with your
          bills, savings and goals
          {pending?.categories && ", and the categories you made"}. You can't
          undo this.
        </p>
      </Confirm>
    </Card>
  );
}
