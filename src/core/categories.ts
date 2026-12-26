import { isVisible, tidy, type Result } from "./forms";
import { CATEGORIES, type CustomCategory } from "./types";

export const MAX_CATEGORY = 16;
/** With the ones the app has, they fill four rows of the expense form. */
export const MAX_OWN = 9;
/** Together with the removed ones that old expenses still use. */
export const MAX_KEPT = 200;

export const activeCategories = (
  own: readonly CustomCategory[] = [],
): CustomCategory[] => own.filter((c) => !c.removed);
export const removedNames = (
  own: readonly CustomCategory[] = [],
): Set<string> => new Set(own.filter((c) => c.removed).map((c) => c.name));

export const sameName = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

/** Checks a new name, or with `id`, a changed one. Adding the name of a removed one brings that one back. */
export function validateCategory(
  text: string,
  own: readonly CustomCategory[] = [],
  id?: string,
): Result<string> {
  const fail = (name: string): Result<string> => ({
    ok: false,
    errors: { name },
  });
  const name = tidy(text);
  if (!isVisible(name)) return fail("Enter a name.");
  if ([...name].length > MAX_CATEGORY)
    return fail(`Keep it to ${MAX_CATEGORY} characters or fewer.`);
  const taken = own.find((c) => c.id !== id && sameName(c.name, name));
  if (CATEGORIES.some((c) => sameName(c, name)) || (taken && !taken.removed))
    return fail("You already have that one.");
  if (id !== undefined)
    return taken
      ? fail("You had one with that name before. Add it again instead.")
      : { ok: true, value: name };
  if (activeCategories(own).length >= MAX_OWN)
    return fail(`You can have ${MAX_OWN} of your own. Remove one first.`);
  if (!taken && own.length >= MAX_KEPT)
    return fail("You have made too many to add another.");
  return { ok: true, value: name };
}
