import { useContext, useState } from "react";
import { useCat } from "./cat";
import { ShareIcon } from "./icons";
import { OutfitContext } from "./outfit";
import { sharePicture, streakPicture } from "./streakPicture";
import { useToast } from "./Toast";

/** Makes a picture of the streak and the cat, and passes it on. */
export function ShareStreak({ days }: { days: number }) {
  const outfit = useContext(OutfitContext);
  const { cat } = useCat();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const how = await sharePicture(await streakPicture(days, outfit, cat));
      if (how === "saved") toast("Picture saved");
    } catch (error) {
      // Closing the share sheet is not a problem.
      if ((error as Error).name !== "AbortError")
        toast("The picture could not be made. Try again.", "bad");
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={() => void share()}
      className="flex h-11 items-center gap-2 rounded-full bg-tint px-4 font-display font-bold whitespace-nowrap text-accent"
    >
      <ShareIcon size={18} /> Share my streak
    </button>
  );
}
