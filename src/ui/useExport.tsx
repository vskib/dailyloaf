import { useState, type ReactNode } from "react";
import { backupFile, download, markBackedUp } from "./backupFile";
import { Confirm } from "./Confirm";
import { useToast } from "./Toast";

/** Exports a backup as a file. A browser never says whether a file was really saved, so this asks, and only then counts it as a backup.
 *  Gives what starts it, and the question to put on the page. */
export function useExport(onSaved?: () => void): [() => void, ReactNode] {
  const [name, setName] = useState("");
  const [asking, setAsking] = useState(false);
  const toast = useToast();
  const start = async () => {
    try {
      const file = await backupFile();
      download(file);
      setName(file.name);
      setAsking(true);
    } catch {
      toast("The backup could not be created. Try again.", "bad");
    }
  };
  return [
    () => void start(),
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
        markBackedUp();
        toast("Backup saved");
        onSaved?.();
      }}
    >
      Look for <b className="break-words text-ink">{name}</b> in your files or
      downloads. Without it, your records can't be brought back.
    </Confirm>,
  ];
}
