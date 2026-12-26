# Your own categories, and grouped settings: design

**Status:** approved.

**Why:** the seven categories are fixed, so anything else ends up in Other. Settings is one long scroll of full cards.

## Approaches considered

Settings:

- **Short rows in groups, each opening its own page (chosen):** fits on about one screen, but most things take one more tap.
- The same cards under group titles: everything stays visible, but it is still a long scroll.

Categories:

- **Expenses keep the category's name, and a small list says which names are yours (chosen):** every screen that shows a name keeps
  working. Renaming has to update the old expenses.
- Expenses keep an id: renaming is free, but every record, backup and screen changes.

## Categories: what the user sees

- The expense form has a New tile after the last category. It asks for a name and an icon, then picks the new category for that expense.
  The amount already typed stays.
- Settings, Categories lists your own ones. You can add, rename, change the icon or remove. The original seven stay as they are.
- Renaming also renames it in old expenses.
- Removing takes it off the list for new expenses. Old ones keep its name and icon. Adding the same name again brings it back.
- Yuki knows them: "laundry 60" goes to Laundry.
- In Today's ring they share one green, told apart by icon and name.
- Backups include them. Older backups still import, and leave your own categories alone.

## Categories: rules

- A name has 1 to 16 characters and is not already used, whatever its capitals. At most 9 at a time, so with the seven they fill four rows.
- One no old expense uses is deleted for real when removed. "Add again" and Yuki never log to a removed one.
- An old expense in a removed category still shows it in the form, so it can be edited without changing it.
- Yuki's order: a message that is exactly your category's name; what the same words were logged as before; your category's name
  inside the message; the built-in words.
- The backup version stays 4. The list is optional, like the nickname.

## Settings: what the user sees

- **You:** Nickname, Streak badges. **App:** Appearance, Categories. **Privacy & data:** App lock, Backup. **About:** Yuki's tour, Credits.
- A row says how things stand: the nickname, "2 of 6", "System", "On", the last backup's day.
- A page has Back and Close. Escape goes back too. The streak on Today opens the badges page directly.
