# Privacy policy and user agreement

**Why:** people should be able to see where their money records go, and what the maker of Loaf does not answer for.

**Approaches:** a line on the first setup screen (chosen: no extra step), a required checkbox (clearer, but slows the start), or only a
place in Settings (few would see it). The text is inside the app, not on separate web pages, so it opens offline and matches the version.

**What is built**

- The first question says "By continuing, you agree to the User agreement. See also the Privacy policy." Both names open the text.
  Reading it keeps the amount that was typed. People who already have records are not stopped; the update message tells them.
- Settings, About: a row for each, after the tour and before Credits.
- The text is in `src/core/legal.ts` and is shown by `src/ui/Legal.tsx`. It is bundled, so it works offline.
- The contact is an email link that says "Loaf's Developer". The maker is not named.

**Limits:** which agreement was accepted, and when, is not stored. The text is a draft, not legal advice.

**The text must stay true.** A change to what is stored, sent or shared (the site, voice typing, backups, the streak picture, the lock)
needs a change to the policy and its date.
