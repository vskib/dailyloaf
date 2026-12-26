# Sound for the opening animation: design

**Status:** removed again on 2026-12-27, the day it was published: it did not play on the phone or browser it was meant for.

**Why:** the opening animation should feel alive, not only look it.

## Approaches considered

- **Make the sounds in a small script beside the page (chosen).** The wallet lands 0.4 seconds in, often before the app's code is there.
  No audio file is needed, and it works offline.
- Make them in the app's own code: the first sounds would often be missed on a slower phone.
- Play a recording: a file to find, license and download, and harder to keep in step with the animation.
- Ask for a tap first, so that every phone allows it: one more step at every opening.

## What the user hears

- A soft thud when the wallet lands, a light tap for each paw, and a rising "bloop" as the cat pops up. No meow. It is the same for all cats.
- Settings has a Sound page with On and Off. It is on at first, and belongs to the phone.

## Rules

- A sound plays with its moment or not at all, never late.
- iPhones, and most browser tabs, allow no sound before a tap. The animation is then silent, as before.
- A tap that skips the animation fades the sound out, and never starts it.
- With reduced motion there is no sound, because nothing moves.
- Whatever goes wrong with the sound, the app opens as usual.

## Checks

- Unit tests: only a stored "off" is off, and the choice works where storage is blocked.
- Browser checks: each sound is on time while the app's code is held back; silent when blocked, skipped, turned off or with reduced motion.
- By ear on a real phone: browser checks cannot tell whether it sounds good, or whether a phone allows it.
