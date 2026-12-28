import { motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import { validateNickname } from "../core/forms";
import { setNickname, setPhoto, setProfile, type Profile } from "../db";
import { Ask, primary, quiet } from "./Ask";
import { useCat } from "./cat";
import { PhotoPicker, usePhotoPicker } from "./PhotoPicker";
import { Card } from "./Section";
import { useOnce } from "./useOnce";

/** The nickname box's text and error, and saving it. `done` is what to say after a save, if anything. */
function useNickname(
  saved: string,
  done?: (name: string) => string,
  save: (name: string) => Promise<unknown> = setNickname,
) {
  const [text, setText] = useState(saved);
  const [error, setError] = useState<string>();
  const once = useOnce();
  useEffect(() => {
    setText(saved);
    setError(undefined);
  }, [saved]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateNickname(text);
    setError(result.ok ? undefined : result.errors.nickname);
    if (!result.ok) return;
    setText(result.value);
    void once(() => save(result.value), done?.(result.value));
  };
  const box = {
    value: text,
    autoComplete: "nickname",
    enterKeyHint: "done" as const,
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? "nickname-error" : undefined,
    onChange: (e: { target: { value: string } }) => {
      setText(e.target.value);
      setError(undefined);
    },
  };
  const problem = error && (
    <p
      id="nickname-error"
      role="alert"
      className="mt-1 text-sm font-semibold text-bad"
    >
      {error}
    </p>
  );
  return { submit, box, problem };
}

/** Asks for the nickname, last of all, and until there is one. A photo can be added too. */
export function NicknameScreen({
  save = setProfile,
  onBack,
}: {
  /** Saves more than this, when there were questions before it. */
  save?: (profile: Profile) => Promise<unknown>;
  onBack?: () => void;
}) {
  const [photo, setChosen] = useState<string>();
  const picker = usePhotoPicker(setChosen);
  const { submit, box, problem } = useNickname("", undefined, (nickname) =>
    save({ nickname, photo }),
  );
  const cat = useCat();
  return (
    <Ask
      question={`I'm ${cat.name}. And you?`}
      note="This stays on this phone and in your backups."
      moved={Boolean(onBack)}
    >
      <form onSubmit={submit} noValidate className="flex flex-1 flex-col">
        <PhotoPicker
          photo={photo}
          picker={picker}
          onRemove={() => setChosen(undefined)}
        />
        <label htmlFor="nickname" className="mt-4 font-semibold">
          What should I call you?
        </label>
        <input
          id="nickname"
          placeholder="Your nickname"
          className="field mt-2 w-full !bg-card shadow-card"
          {...box}
        />
        {problem}
        <p className="mt-2 text-sm text-soft">
          You can change these in Settings.
        </p>
        <div className="mt-auto pt-6">
          <motion.button
            type="submit"
            disabled={picker.opening}
            whileTap={{ scale: 0.96 }}
            className={primary}
          >
            That's me
          </motion.button>
          {onBack && (
            <button type="button" onClick={onBack} className={`mt-1 ${quiet}`}>
              Back
            </button>
          )}
        </div>
      </form>
    </Ask>
  );
}

export function ProfileSection({
  nickname,
  photo,
}: {
  nickname: string;
  photo: string | undefined;
}) {
  const cat = useCat();
  const { submit, box, problem } = useNickname(
    nickname,
    (name) => `${cat.name} will call you ${name}`,
  );
  const once = useOnce();
  const picker = usePhotoPicker(
    (chosen) => void once(() => setPhoto(chosen), "Photo saved"),
  );
  const remove = () =>
    void once(async () => {
      await setPhoto(undefined);
      return () => setPhoto(photo);
    }, "Photo removed");
  return (
    <Card>
      <PhotoPicker photo={photo} picker={picker} onRemove={remove} />
      <p className="mt-2 mb-5 text-sm text-soft">
        It shows beside your messages in the chat.
      </p>
      <form
        onSubmit={submit}
        noValidate
        className="grid grid-cols-[1fr_auto] gap-2"
      >
        <input aria-label="Your nickname" className="field min-w-0" {...box} />
        <button
          type="submit"
          className="h-12 rounded-2xl bg-fill px-6 font-bold text-on-fill"
        >
          Change
        </button>
      </form>
      {problem}
    </Card>
  );
}
