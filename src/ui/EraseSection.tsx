import { useState } from "react";
import { eraseRecords } from "../db";
import { Confirm } from "./Confirm";
import { DeleteIcon } from "./icons";
import { Card } from "./Section";
import { useToast } from "./Toast";

/** Everything the app keeps in localStorage. Other sites at the same address may use it too, so the rest is left alone. */
function forgetChoices() {
  try {
    for (const key of Object.keys(localStorage))
      if (key.startsWith("yuki-")) localStorage.removeItem(key);
  } catch {
    // Storage is blocked, so nothing was kept there.
  }
}

/** Removes the records and choices from this phone, and starts over. */
export function EraseSection() {
  const [confirming, setConfirming] = useState(false);
  const toast = useToast();
  const erase = async () => {
    setConfirming(false);
    try {
      await eraseRecords();
    } catch (error) {
      console.error(error);
      return toast("Nothing was erased. Try again.", "bad");
    }
    forgetChoices();
    location.reload();
  };
  return (
    <Card>
      <p className="text-soft">
        This removes your money, expenses, bills, savings, goals, utang, bank
        accounts, categories, nickname and photo from this phone. Your choices
        and the app lock go too.
      </p>
      <p className="mt-2 text-soft">
        Backup files you saved stay where they are. If you may want your records
        again, export a backup first.
      </p>
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-bad-tint font-bold text-bad"
      >
        <DeleteIcon size={20} /> Erase everything
      </button>
      <Confirm
        open={confirming}
        title="Erase all your data?"
        action="Erase"
        hold
        onCancel={() => setConfirming(false)}
        onConfirm={() => void erase()}
      >
        Without a backup, nobody can bring your records back.
      </Confirm>
    </Card>
  );
}
