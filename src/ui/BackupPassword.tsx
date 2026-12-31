import { Dialog } from "radix-ui";
import { useState, type FormEvent, type ReactNode } from "react";
import { MIN_PASSWORD } from "../core/protect";
import { CloseIcon } from "./icons";
import { Working } from "./Spinner";

const calm = "h-12 rounded-full bg-well font-bold";
const main =
  "h-12 rounded-full bg-fill font-bold text-on-fill disabled:opacity-60";

/** Near the top of the screen, because a keyboard covers the bottom of it. */
function Box({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/55 data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in" />
        <Dialog.Content
          aria-describedby={undefined}
          onInteractOutside={(e) => e.preventDefault()}
          className="fixed inset-x-4 top-[calc(env(safe-area-inset-top)+4dvh)] z-50 mx-auto max-h-[90dvh] max-w-sm overflow-y-auto rounded-[28px] bg-card p-5 outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-pop-in"
        >
          <div className="flex items-start justify-between gap-2">
            <Dialog.Title className="pt-2 text-xl leading-tight font-bold">
              {title}
            </Dialog.Title>
            <Dialog.Close
              aria-label="Cancel"
              className="grid size-11 shrink-0 place-items-center rounded-full bg-well"
            >
              <CloseIcon size={20} />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PasswordField({
  label,
  value,
  onChange,
  isNew = false,
  wrong,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  isNew?: boolean;
  wrong: boolean;
}) {
  return (
    <label className="mt-3 block text-sm font-semibold">
      {label}
      <input
        type="password"
        value={value}
        autoComplete={isNew ? "new-password" : "current-password"}
        aria-invalid={wrong}
        onChange={(e) => onChange(e.target.value)}
        className="field mt-1 font-normal"
      />
    </label>
  );
}

const Problem = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="mt-2 min-h-5 text-sm font-semibold text-bad">
    {children}
  </p>
);

/** Asked each time a backup is made. `onChoose` gets the password, or null for a file that anyone can read. */
export function ProtectDialog({
  open,
  busy,
  onChoose,
  onClose,
}: {
  open: boolean;
  /** The file is being protected, which takes a while. */
  busy: boolean;
  onChoose: (password: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Box open={open} title="Protect this backup?" onClose={onClose}>
      <ProtectForm busy={busy} onChoose={onChoose} />
    </Box>
  );
}

/** Inside the box, so what was typed is forgotten when it closes. */
function ProtectForm({
  busy,
  onChoose,
}: {
  busy: boolean;
  onChoose: (password: string | null) => void;
}) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (password.length < MIN_PASSWORD)
      return setProblem(`Use at least ${MIN_PASSWORD} characters.`);
    if (password !== again) return setProblem("Those didn't match.");
    onChoose(password);
  };
  return (
    <form onSubmit={submit} noValidate>
      <p className="mt-1 text-soft">
        With a password, nobody else can read the file.{" "}
        <b className="text-ink">
          If you forget it, the file can't be opened, and we can't reset it.
        </b>
      </p>
      <PasswordField
        isNew
        label="Password"
        value={password}
        wrong={problem !== ""}
        onChange={(value) => {
          setPassword(value);
          setProblem("");
        }}
      />
      <PasswordField
        isNew
        label="Type it again"
        value={again}
        wrong={problem !== ""}
        onChange={(value) => {
          setAgain(value);
          setProblem("");
        }}
      />
      <Problem>{problem}</Problem>
      <div className="mt-2 grid grid-cols-2 gap-3">
        {/* While it is protected there is nothing to choose, and what it says needs the room on a small phone. */}
        {!busy && (
          <button type="button" onClick={() => onChoose(null)} className={calm}>
            No password
          </button>
        )}
        <button
          type="submit"
          disabled={busy}
          className={`${main} ${busy ? "col-span-2" : ""}`}
        >
          {busy ? <Working>Protecting…</Working> : "Protect"}
        </button>
      </div>
    </form>
  );
}

/** Phones open their share sheet only right after a tap, and protecting the file took a while. */
export function ReadyDialog({
  open,
  onShare,
  onClose,
}: {
  open: boolean;
  onShare: () => void;
  onClose: () => void;
}) {
  return (
    <Box open={open} title="Your backup is ready" onClose={onClose}>
      <p className="mt-1 text-soft">It opens only with your password.</p>
      <button type="button" onClick={onShare} className={`mt-4 w-full ${main}`}>
        Share the file
      </button>
    </Box>
  );
}

/** Asked when a protected backup is imported. `onTry` resolves false when the password does not open it. */
export function UnlockDialog({
  open,
  onTry,
  onClose,
}: {
  open: boolean;
  onTry: (password: string) => Promise<boolean>;
  onClose: () => void;
}) {
  return (
    <Box open={open} title="This backup has a password" onClose={onClose}>
      <UnlockForm onTry={onTry} />
    </Box>
  );
}

function UnlockForm({
  onTry,
}: {
  onTry: (password: string) => Promise<boolean>;
}) {
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    const opened = await onTry(password);
    setBusy(false);
    setWrong(!opened);
  };
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <PasswordField
        label="Password"
        value={password}
        wrong={wrong}
        onChange={(value) => {
          setPassword(value);
          setWrong(false);
        }}
      />
      <Problem>
        {wrong &&
          "That didn't open it. Check the password. If it's right, the file is damaged."}
      </Problem>
      <button
        type="submit"
        disabled={busy || !password}
        className={`mt-2 w-full ${main}`}
      >
        {busy ? <Working>Opening…</Working> : "Open"}
      </button>
    </form>
  );
}
