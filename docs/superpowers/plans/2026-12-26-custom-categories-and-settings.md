# Custom Categories and Grouped Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Categories the user makes, everywhere a category is used, and Settings as grouped rows that open their own pages.

**Architecture:** Expenses keep storing a category name. The user's own ones are a list in a `categories` settings record and an optional `AppData.categories`. The rules are plain functions in `src/core/categories.ts`; screens get icons through a React context. Settings is one dialog that shows either the rows or one page.

**Tech Stack:** React 19, Dexie, Radix, Tailwind 4, Vitest, Playwright with Edge.

**Spec:** `docs/superpowers/specs/2026-12-26-custom-categories-and-settings-design.md`

## Global Constraints

- `src/core` has no React and no database. The backup `VERSION` stays 4, and Dexie stays at version 4.
- Names: at most 16 characters. At most 9 of your own at a time.
- Works at 320px without scrolling sideways, in light and dark. Nothing is pushed.
- Run Vitest from `C:\`, with a capital C.

## Review Focus

- An unchanged version 4 backup keeps its wallets and transfers (Task 1).
- "laundry 60" after an earlier "laundry" under Boarding goes to Laundry; one last logged to a removed category does not go back to it (Task 2).
- Saving a new category from the expense form does not also save the expense, and keeps the typed amount (Task 3).
- An expense in a removed category can be edited and saved unchanged (Tasks 1 and 3).
- The ring has no hole when a category of your own has spending (Task 3).

---

### Task 1: Rules, storage and backup

**Files:** Create `src/core/categories.ts` and its test. Modify `src/core/{types,forms,backup}.ts`, `src/db.ts` and their tests.

**Interfaces, produced:**

- `types.ts`: `BuiltInCategory`, `Category = string`, `CATEGORY_ICONS` (const names), `CategoryIcon`, `CustomCategory { id; name; icon; removed?: true }`, `AppData.categories?: CustomCategory[]`, `isBuiltIn(v)`, `isCategoryIcon(v)`
- `categories.ts`: `MAX_CATEGORY = 16`, `MAX_OWN = 9`, `MAX_KEPT = 200`, `activeCategories(own?)`, `removedNames(own?): Set<string>`, `validateCategory(text, own, id?): Result<string>`
- `validateExpense(draft, own?: readonly string[])`
- `db.ts`: `addCategory(name, icon)`, `updateCategory(id, name, icon)`, `removeCategory(id)`

- [ ] Failing tests: names blank, too long, built-in, taken in other capitals, taken by a removed one when renaming; the tenth refused; adding, renaming with old expenses, removing used and unused, bringing back; backup round trip, unknown category refused, damaged and repeated entries refused, a version 4 file without the list keeps wallets and transfers; importing without a list keeps yours, except removed ones.
- [ ] Implement, run the tests and the type check, commit.

### Task 2: Yuki and quick picks

**Files:** Modify `src/core/{chat,insights}.ts` and their tests.

**Interfaces:** `quickPicks(expenses, today, removed?: ReadonlySet<string>, limit?)`

- [ ] Failing tests: "laundry 60" with and without an earlier Boarding one; "laundry soap 30"; "gift 50" for Gifts; names with ñ and with "+"; two spoken at once; "how much did I spend on laundry"; removed ones not logged to; picks skip removed ones.
- [ ] Implement, run, commit.

### Task 3: Making and using them on screen

**Files:** Create `src/ui/CategoryDialog.tsx`. Modify `src/ui/{categories.ts,icons,ExpenseSheet,ExpenseList,ChatSheet,Dashboard,Today,SpendingCards,History}.tsx` and `src/App.tsx`.

**Interfaces:** `CategoriesContext`, `useCategoryIcon(): (name: string) => Icon`; `CategoryDialog({ own, editing, onClose, onSaved })`

- [ ] Implement. The dialog is outside the expense form's `<form>`, because submits travel through portals. Ring: `#008300`, between Personal and Other. Type check, commit.

### Task 4: Settings in groups

**Files:** Create `src/ui/CategoriesSection.tsx`. Modify `src/ui/{Settings,ThemeSection,LockSection,BackupSection,Nickname,StreakBadges,Credits}.tsx`, `scripts/browser-check.mjs`, `docs/design.md`.

- [ ] Browser checks: helpers `settings(page, row?)` and `closeSettings` that work from any page; update the scenarios that open a card; new scenario `categories` for the whole life of one, at 320px, and for Back, Escape and focus.
- [ ] Implement, build, run every browser scenario and every test, look at the pictures, commit.
