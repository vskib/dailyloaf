import { useState } from "react";
import { activeCategories, MAX_OWN } from "../core/categories";
import type { CustomCategory } from "../core/types";
import { PICTURES } from "./categories";
import { CategoryDialog } from "./CategoryDialog";
import { AddIcon, OpenIcon } from "./icons";
import { PopIcon } from "./PopIcon";
import { Card } from "./Section";

export function CategoriesSection({
  own,
}: {
  own: readonly CustomCategory[] | undefined;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CustomCategory>();
  const yours = activeCategories(own);
  const show = (category?: CustomCategory) => {
    setEditing(category);
    setOpen(true);
  };
  return (
    <Card>
      <p className="text-sm text-soft">
        Make your own for anything that keeps ending up in Other. The seven that
        came with the app always stay.
      </p>
      {yours.length > 0 && (
        <ul aria-label="Your categories" className="mt-3">
          {yours.map((c) => (
            <li key={c.id} className="border-line not-first:border-t">
              <button
                type="button"
                onClick={() => show(c)}
                className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-tile text-white">
                  <PopIcon icon={PICTURES[c.icon].icon} size={18} />
                </span>
                <span className="min-w-0 flex-1 font-semibold break-words">
                  {c.name}
                </span>
                <span className="sr-only">Edit</span>
                <OpenIcon size={18} className="shrink-0 text-soft" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {yours.length < MAX_OWN ? (
        <button
          type="button"
          onClick={() => show()}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-tint font-bold text-accent"
        >
          <AddIcon size={20} /> Add a category
        </button>
      ) : (
        <p className="mt-3 text-sm font-semibold">
          {MAX_OWN} is the most you can have. Remove one to add another.
        </p>
      )}
      <CategoryDialog
        open={open}
        own={own}
        editing={editing}
        onClose={() => setOpen(false)}
      />
    </Card>
  );
}
