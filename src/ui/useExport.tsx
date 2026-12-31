import { useRef, useState, type ReactNode } from "react";
import { canProtect } from "../core/protect";
import { backupFile, download, markBackedUp } from "./backupFile";
import { ProtectDialog, ReadyDialog } from "./BackupPassword";
import { Confirm } from "./Confirm";
import { useToast } from "./Toast";

type Way = "save" | "share";

/** Makes a backup, with a password if the user wants one. A browser never says whether a file was really saved, so this asks, and only
 *  then counts it as a backup. Gives what saves it as a file, the questions to put on the page, and what shares it. */
export function useExport(
  onSaved?: () => void,
): [save: () => void, questions: ReactNode, share: () => void] {
  const [way, setWay] = useState<Way | null>(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<File | null>(null);
  const [name, setName] = useState("");
  const [asking, setAsking] = useState(false);
  /** Changes when the question is closed, so a file that was still being made goes nowhere. */
  const turn = useRef(0);
  const toast = useToast();

  const done = () => {
    markBackedUp();
    onSaved?.();
  };
  const failed = () =>
    toast("The backup could not be created. Try again.", "bad");
  const send = async (file: File) => {
    try {
      await navigator.share({ files: [file] });
      done();
    } catch (error) {
      if ((error as Error).name !== "AbortError") failed();
    }
  };
  const make = async (to: Way, password: string | null) => {
    const mine = ++turn.current;
    setBusy(password !== null); // without one it is done at once
    try {
      const file = await backupFile(password);
      if (mine !== turn.current) return;
      setWay(null);
      if (to === "save") {
        download(file);
        setName(file.name);
        setAsking(true);
      } else if (password) setReady(file);
      else await send(file);
    } catch {
      if (mine === turn.current) failed();
    } finally {
      setBusy(false);
    }
  };
  const start = (to: Way) => {
    if (canProtect()) setWay(to);
    else void make(to, null);
  };

  return [
    () => start("save"),
    <>
      <ProtectDialog
        open={way !== null}
        busy={busy}
        onChoose={(password) => way && void make(way, password)}
        onClose={() => {
          turn.current++;
          setWay(null);
        }}
      />
      <ReadyDialog
        open={ready !== null}
        onShare={() => {
          if (ready) void send(ready);
          setReady(null);
        }}
        onClose={() => setReady(null)}
      />
      <Confirm
        open={asking}
        title="Did the file save?"
        action="Yes"
        cancel="No"
        calm
        onCancel={() => {
          setAsking(false);
          toast("Then you have no new backup yet. Try again.", "bad");
        }}
        onConfirm={() => {
          setAsking(false);
          toast("Backup saved");
          done();
        }}
      >
        Look for <b className="break-words text-ink">{name}</b> in your files or
        downloads. Without it, your records can't be brought back.
      </Confirm>
    </>,
    () => start("share"),
  ];
}
