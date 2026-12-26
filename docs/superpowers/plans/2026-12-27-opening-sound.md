# Sound for the opening animation: plan

**Goal:** soft sounds in step with the opening animation, and a way to turn them off.

**Spec:** [2026-12-27-opening-sound-design.md](../specs/2026-12-27-opening-sound-design.md)

## Review focus

- A phone that blocks sound freezes the audio clock, so anything scheduled then would play late. Schedule only while it runs.
- The tap that skips the animation can itself allow sound. It must not start any.
- A new audio context can say "suspended" for a moment even where sound is allowed.
- Phone speakers hardly play anything below 200 Hz, so the thud needs higher tones too.
- The content security policy allows no inline scripts, so the script is a file of its own, like `public/theme.js`.

## Task 1: the sounds

- [x] `scripts/browser-check.mjs`, `openingSound`: starts at 390, 650, 820 and 1000 ms after the wallet starts to fall, with the app's code
      held back; none when blocked, when allowed only after a tap, or with reduced motion; a tap halfway closes the audio.
- [x] `public/opening-sound.js`, loaded at the end of the body in `index.html`.

## Task 2: the setting

- [x] `src/ui/sound.test.ts`, then `src/ui/sound.ts`: `soundIsOn(): boolean`, `chooseSound(on: boolean): void`, under `yuki-sound`.
- [x] `src/ui/SoundSection.tsx` and its row in `src/ui/Settings.tsx`. `openingSound` also turns it off and reopens the app, and the check
      that every Settings page fits includes it.
- [x] `src/core/news.ts` and `docs/design.md`.
