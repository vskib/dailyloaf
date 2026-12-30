import { useEffect, useState } from "react";
import { NEWS } from "../core/news";
import { Mascot } from "./Mascot";
import { NewsList } from "./NewsList";
import { opened } from "./opening";
import { Sheet, SheetHeader } from "./Sheet";

const LINES = NEWS.flatMap((n) => n.lines);

/** Shown once to someone who used the app before the update message could say what is new. */
export function WhatsNew({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  // It slides in, so not while the opening animation covers it.
  const [appShows, setAppShows] = useState(false);
  useEffect(() => {
    void opened.then(() => setAppShows(true));
  }, []);
  return (
    <Sheet open={open && appShows} onClose={onClose}>
      <SheetHeader title="What's new" />
      <Mascot
        mood="happy"
        className="mx-auto mt-3 w-32 [&_svg]:block [&_svg]:overflow-visible"
      />
      <NewsList lines={LINES} most={6} className="mt-5 text-lg" />
      <button
        type="button"
        onClick={onClose}
        className="press mt-6 h-14 w-full rounded-full bg-fill font-display text-lg font-bold text-on-fill"
      >
        Got it
      </button>
    </Sheet>
  );
}
