import { useRef, useState } from "react";
import { AddPhotoIcon } from "./icons";
import { photoFrom } from "./photo";
import { Spinner } from "./Spinner";

/** Most pictures are done sooner, and a flash of the spinner would only disturb. */
const SLOW_MS = 150;

/** The user's own picture, round. It only repeats who is talking, so a screen reader skips it. */
export const Photo = ({
  photo,
  className,
}: {
  photo: string;
  className: string;
}) => (
  <img
    src={photo}
    alt=""
    className={`shrink-0 rounded-full object-cover ${className}`}
  />
);

/** Choosing a photo. `opening` is true while a chosen file is made into one, which takes a moment for a large one, and `slow`
 *  once that is worth showing. */
export function usePhotoPicker(onPhoto: (photo: string) => void) {
  const input = useRef<HTMLInputElement>(null);
  const [opening, setOpening] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState(false);

  const choose = async (file: File | undefined) => {
    if (input.current) input.current.value = ""; // lets the same file be chosen again
    if (!file) return;
    setError(false);
    setOpening(true);
    const late = setTimeout(() => setSlow(true), SLOW_MS);
    try {
      onPhoto(await photoFrom(file));
    } catch {
      setError(true);
    } finally {
      clearTimeout(late);
      setSlow(false);
      setOpening(false);
    }
  };
  return { input, opening, slow, error, choose };
}

/** The photo, or a place for one, with what can be done about it. */
export function PhotoPicker({
  photo,
  picker: { input, opening, slow, error, choose },
  onRemove,
}: {
  photo: string | undefined;
  picker: ReturnType<typeof usePhotoPicker>;
  onRemove: () => void;
}) {
  const pick = () => input.current?.click();
  return (
    <div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          // The words beside it do the same.
          aria-hidden
          tabIndex={-1}
          disabled={opening}
          onClick={pick}
          className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-tint text-accent disabled:opacity-60"
        >
          {slow ? (
            <Spinner className="size-7" />
          ) : photo ? (
            <Photo photo={photo} className="size-full" />
          ) : (
            <AddPhotoIcon size={28} />
          )}
        </button>
        <div className="min-w-0">
          <button
            type="button"
            disabled={opening}
            onClick={pick}
            className="block min-h-11 text-left font-bold text-accent disabled:opacity-60"
          >
            {slow
              ? "Opening…"
              : photo
                ? "Change photo"
                : "Add a photo (optional)"}
          </button>
          {photo && (
            <button
              type="button"
              disabled={opening}
              onClick={onRemove}
              className="block min-h-11 text-left font-semibold text-soft disabled:opacity-60"
            >
              Remove photo
            </button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Photo file"
        className="hidden"
        onChange={(e) => void choose(e.target.files?.[0])}
      />
      {error && (
        <p role="alert" className="mt-1 text-sm font-semibold text-bad">
          This picture could not be opened. Try another one.
        </p>
      )}
    </div>
  );
}
