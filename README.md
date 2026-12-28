# Loaf

Shows how much you can still spend each day so your money lasts, even when it arrives in uneven amounts on unknown days.
Works offline. Your records stay on your phone.

## Run it

```
npm install
npm run dev            # development
npm test               # money, dates, budget, import and storage tests, in two timezones
npm run build          # type check and production build
npm run check:browser  # after a build: iPhone-size checks in Microsoft Edge, else in Playwright's Chromium, or in the browser named by BROWSER_PATH
npm run icons          # redraw the app icons (drawn in scripts/icon.svg)
```

## Publish on GitHub Pages

```
npm run publish:site
```

This runs the tests and the browser checks on this computer, then puts only the built app on the `gh-pages` branch, which is shown at
https://vskib.github.io/dailyloaf/. If anything fails, the published app stays as it was. Pictures from the browser checks are in
`.browser-check`. Commit your changes first. Pushing to `main` does not publish the app.
This needs one setting, once: Settings, then Pages, then set Source to "Deploy from a branch" and choose `gh-pages`.

## Install on your iPhone

Loaf is made for iPhones. It is a web app, so it is not in the App Store. It also fits iPads and
Android phones and tablets, but those sizes are checked only in a simulated browser, not on real devices.

1. Open the link in Safari and tap Share. If you don't see it, tap the three dots first.
2. Tap "Add to Home Screen", then "Add". If you see "Open as Web App", keep it on.

The app shows these steps too, and keeps them in Settings.

Open the installed app once while online, wait for "Ready to use offline", and add your money there.
The installed app and Safari keep separate records, so install first.

## Look after your records

Clearing browser data or removing the app erases everything. Export a backup from Settings often
and keep the file somewhere other than the phone. A backup can have a password, which
cannot be recovered. Without one, anyone who has the file can read it.

An iPhone may keep the old icon after an update. To get the new one, export a backup, add Loaf to the Home Screen again, import the
backup there and check your records. Only then remove the old one, because removing it erases what is in it.
