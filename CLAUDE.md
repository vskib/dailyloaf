# Loaf

- The app is called Loaf, for a cat that tucks its paws in and for bread, as in money. It used to be called LYS, after its cats Luna,
  Yuki and Sumi. The database, backups and `yuki-*` storage keys keep their old names, because renaming them would lose people's records.

- Every update to the app needs a new entry at the top of `NEWS` in `src/core/news.ts`, in the same push. The update message shows it.
  Use a new id and one to three short, plain lines of at most 50 characters, about what the user will notice. Never change an old entry.
  `npm run check:news` checks this, and an app update without an entry is not published.
