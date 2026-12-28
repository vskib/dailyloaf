# LYS for iPhone, with a new logo

> Renamed while building: the user picked "Loaf" as the new name, which keeps the L. LYS below means Loaf.

**Why:** LYS should feel like a real iPhone app without being one. It stays a web app, added to the Home Screen from Safari.

**Not doing:** no App Store app, no blocking of other devices, no redesign of the screens.
**Must not happen:** anyone losing records because of the new icon or the move from Safari to the installed app.

## Approaches

| Way                                       | Trade-off                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| Icon only                                 | Smallest, but the opening would show a different logo than the icon just tapped         |
| **Icon and opening (picked by the user)** | They match. The opening always shows this cat, not the chosen one                       |
| Everywhere                                | Most consistent, but the update message loses its peeking cat, and this cat has no face |

For other devices the user picked "design for iPhone, but don't block others" over a page that turns them away.

## Logo

The user picked "L for LYS": a sitting cat whose tail makes the L, beside a coin, on orange. The drawing is `2026-12-28-iphone-and-new-logo.svg`,
in this folder.

- It replaces `scripts/icon.svg`, with the body, tail and coin as separate groups and no background, which `make-icons.mjs` adds.
  That script's background, centering and scale are tuned to the old art and must be set again.
- The Home Screen icon stays square and opaque, because the iPhone rounds it. The favicon and the 192 and 512 icons stay.
- `scripts/logo.svg` and `openingArt()` stay, because the update message uses them.

## Opening animation

1. The cat drops in and settles.
2. The tail sweeps out to the right and curls up, making the L.
3. The coin drops in beside it, bounces once, and the picture is the icon.
4. If the app is still loading, an ear twitches and the tip of the tail flicks until it is ready.

- About 2.3 seconds, and never over the 3.5 second limit in `opening.ts`. A tap still skips it.
- The background becomes the icon's orange (`#f47a14`), in light and dark. The cat would be invisible on today's near-black. The same color goes
  in `opening.css`, both `theme-color` tags in `index.html` and the manifest's `background_color`.
- `opening.ts` waits for the animation named `opening-blink`. It must wait for the coin's instead, which must end. Otherwise the opening is cut short.
- The styles without animation are the finished picture, so reduced motion shows the whole logo, still.
- `openingCoats()` loses only its `#opening` rules. The `.update-peek` ones keep the chosen cat's coat in the update message.
  `public/theme.js` stops setting `data-cat` if nothing else reads it.

## Install guide

Shown only on an iPhone, and only when LYS is not opened from the Home Screen.

```
        [icon]
  Put LYS on your Home Screen
  It opens full screen and works offline.

  1  Tap Share. If you don't see it, tap ••• first.
  2  Scroll down and tap Add to Home Screen.
  3  Tap Add. If you see Open as Web App, keep it on.

  Not in Safari? Open this page there first.

  [ Not now ]
```

- **New here:** it comes before the nickname, so that nobody starts their records in the wrong place.
- **Already has records in Safari:** it shows once, after the lock if there is one. It says that records do not move by themselves and puts an
  Export backup button before the steps. After them: open LYS from the Home Screen, enter a nickname, then Settings, Backup, Import.
- "Not now" is remembered on the phone (`yuki-install-seen`). Settings, under App, keeps an "Add to Home Screen" row while it applies.
- The three dots step is for iOS 26, where Share moved into that menu. "Open as Web App" is also from iOS 26, so its step says "if you see it".

## Android extras

- Remove `useBack.ts` and its uses, the maskable icon, and the Android parts of the README, comments and `docs/design.md`.
- Escape on a computer must still close everything it closes today, `OpenWallet` and Settings included.
- "Fingerprint or face unlock" stays as the name on other devices, because "Face ID" would be wrong there.
- On Android, Back may now leave the app instead of closing what is open. The user was told.

## Checks

- Browser checks run at 390 x 844 already. Add 375 x 667 (iPhone SE) and 440 x 956 (Pro Max). The 320 wide checks stay, for zoomed screens.
- Rewrite the opening check, which expects the old parts and coats. Remove the Android Back check.
- Check the guide on an iPhone, installed, on another device, new, with records, and skipped.
- Edge stays the browser on GitHub. An optional setting lets the checks use another one on a computer without Edge.
- `check-news.mjs` also watches `scripts/icon.svg`, now that it is part of the page.
- None of this is a real iPhone. The user checks the icon, the opening and the guide on theirs.

## Publishing

- Add an entry at the top of `NEWS`: the new logo, the new opening, and the Home Screen steps.
- Work stays on the `iphone-and-new-logo` branch. Pushing to `main` publishes the app, so that waits for the user's yes.
- To get the new icon on a phone that has LYS: export a backup, add LYS again, import, check the records, and only then remove the old one.

## Left to the builder

Exact timing and easing, the guide's layout within the app's style, and how the parts are split into files.
