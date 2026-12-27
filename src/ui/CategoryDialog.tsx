import { Dialog, RadioGroup } from "radix-ui";
import { useState, type FormEvent } from "react";
import { validateCategory } from "../core/categories";
import {
  CATEGORY_ICONS,
  type CategoryIcon,
  type CustomCategory,
} from "../core/types";
import { addCategory, removeCategory, updateCategory } from "../db";
import { PICTURES } from "./categories";
import { Confirm } from "./Confirm";
import { CloseIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { useBack } from "./useBack";
import { useOnce } from "./useOnce";

interface FormProps {
  own: readonly CustomCategory[] | undefined;
  /** The one to change. A new one is made without it. */
  editing?: CustomCategory;
  onClose: () => void;
  onSaved?: (name: string) => void;
}

/** Makes or changes a category of your own. It fills the screen, so a phone's keyboard never covers it.
 *  Never put it inside a form: React sends its submit to every form around it, even through a portal. */
export function CategoryDialog({
  open,
  ...form
}: FormProps & { open: boolean }) {
  useBack(open, form.onClose);
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && form.onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 overflow-y-auto bg-page outline-none data-[state=closed]:animate-fade-out data-[state=open]:animate-fade-in"
        >
          <div className="mx-auto max-w-md px-5 pt-[calc(env(safe-area-inset-top)+16px)] pb-[calc(env(safe-area-inset-bottom)+16px)]">
            <div className="flex items-center justify-between">
              <Dialog.Close
                aria-label="Close"
                className="grid size-11 place-items-center rounded-full bg-card shadow-soft"
              >
                <CloseIcon size={20} />
              </Dialog.Close>
              <Dialog.Title className="text-lg font-bold">
                {form.editing ? "Edit category" : "New category"}
              </Dialog.Title>
              <span className="size-11" />
            </div>
            <CategoryForm {...form} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function CategoryForm({ own, editing, onClose, onSaved }: FormProps) {
  const [name, setName] = useState(editing?.name ?? "");
  const [icon, setIcon] = useState<CategoryIcon>(editing?.icon ?? "tag");
  const [error, setError] = useState<string>();
  const [confirming, setConfirming] = useState(false);
  const once = useOnce();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateCategory(name, own, editing?.id);
    if (!result.ok) return setError(result.errors.name);
    void once(
      () =>
        editing
          ? updateCategory(editing.id, result.value, icon)
          : addCategory(result.value, icon),
      editing ? "Category updated" : `${result.value} added`,
      () => {
        onSaved?.(result.value);
        onClose();
      },
    );
  };

  return (
    <form onSubmit={submit} noValidate className="mt-5">
      <label htmlFor="category-name" className="mb-1.5 block font-bold">
        Name
      </label>
      <input
        id="category-name"
        autoFocus={!editing}
        autoComplete="off"
        enterKeyHint="done"
        placeholder="Like Laundry"
        value={name}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? "category-error" : undefined}
        onChange={(e) => {
          setName(e.target.value);
          setError(undefined);
        }}
        className="field w-full !bg-card shadow-soft"
      />
      {error && (
        <p
          id="category-error"
          role="alert"
          className="mt-1.5 text-sm font-semibold text-bad"
        >
          {error}
        </p>
      )}
      <h3 className="mt-5 mb-1.5 font-bold">Icon</h3>
      <RadioGroup.Root
        value={icon}
        onValueChange={(value) => setIcon(value as CategoryIcon)}
        aria-label="Icon"
        className="grid grid-cols-5 gap-2"
      >
        {CATEGORY_ICONS.map((id) => (
          <RadioGroup.Item
            key={id}
            value={id}
            aria-label={PICTURES[id].label}
            className="grid h-14 place-items-center rounded-2xl bg-card shadow-soft transition-colors data-[state=checked]:bg-tile data-[state=checked]:text-white"
          >
            <PopIcon icon={PICTURES[id].icon} pop={icon === id} />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      <button
        type="submit"
        className="mt-6 h-14 w-full rounded-full bg-collar font-display text-lg font-bold text-collar-ink"
      >
        {editing ? "Save changes" : "Add category"}
      </button>
      {editing && (
        <>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="mt-2 h-11 w-full font-bold text-bad"
          >
            Remove
          </button>
          <Confirm
            open={confirming}
            title={`Remove ${editing.name}?`}
            action="Remove"
            onCancel={() => setConfirming(false)}
            onConfirm={() =>
              void once(
                () => removeCategory(editing.id),
                "Category removed",
                onClose,
              )
            }
          >
            You can't pick it for new expenses anymore. Old ones keep it.
          </Confirm>
        </>
      )}
    </form>
  );
}
