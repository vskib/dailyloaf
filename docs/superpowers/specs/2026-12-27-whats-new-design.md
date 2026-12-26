# What's new, before and after an update: design

**Status:** approved.

**Why:** the update message says that a new version is ready, but not what is in it, so there is no reason to tap Update.

## Approaches considered

- **The app's site publishes a list, and the message shows what this phone does not have yet (chosen):** people see it before they decide.
  The message needs a connection for it.
- The list only inside the app: the message is drawn by the old version, which cannot know what comes next.
- Only a message after updating: always right, but too late to help anyone decide.

## What the user sees

- The update message lists up to three short lines, newest first, then "and more".
- Once, after updating to the version that brings this: a "What's new" sheet with the cat, the latest news and "Got it". The update
  message on phones before that could not show any news.
- Someone new never sees that sheet, because everything is new to them.

## Rules

- `src/core/news.ts` has one entry for each update worth announcing, with an id of its own and one to three short lines. The build also
  publishes it as `news.json`. An update without an entry shows the message as it was.
- The message shows the entries whose ids the running version does not know, so skipping updates is fine.
- The message waits at most two seconds for the list. Offline, or with a damaged list, it appears without one.
- `news.json` must never be stored for offline use: the running version would then read its own old list.
- The sheet waits for the opening animation, the lock, the nickname and the tour. It comes back until it is closed.

## Checks

- Unit tests: skipped updates, nothing new, damaged lists, and that every entry has its own id and one to three lines.
- Browser checks: the message shows only what is new and still fits a small phone, works without the list, and the sheet shows once
  for someone who used the app before and never for someone new.
