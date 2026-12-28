# Loaf: design

**Why:** know each day how much can still be spent so the money lasts.
**For:** one student, on one phone. No backend, login, sync or analytics.

## Approaches considered

- **Pure core + Dexie + tabbed screens (chosen).** The money rules are testable without a UI.
- Math inside components: less code, but hard to test.
- Router and state library: unnecessary for a few tabs, and path routes break on a relative base.

## Structure

- `src/core`: money, dates, budget, insights, forms, backup. No React, no database.
- `src/db.ts`: Dexie. `expenses` and `incomes` tables plus one plan record. Import replaces all of them in one transaction.
- `src/ui`: screens, using Radix (dialogs), Motion (icon pops) and Lucide (icons, named in `src/ui/icons.tsx`).

## Decisions beyond the spec

- Changed from the original spec on request: no semester and no fixed allowance, because money arrives in
  uneven gives on unknown days. Money is logged when it arrives and spread until a day the user picks:
  floor((received - bills set aside - savings - spending not dated today) / days left, including today), when all days are alike.
- Each weekday can be marked Less, Normal or More, in a form opened from "Make it last until" on the Money tab. They count as 1, 2 and 3
  shares, and today gets its shares out of those of all the days left (`src/core/days.ts`). They follow the money instead of being exact
  amounts, because it comes unevenly, and fixed amounts would leave the whole cut to the other days. Sentences about "a day" say "on
  average" when the days left differ. The warning that money runs out early takes the past week's average as that of a whole such week.
- Leftovers and overspending carry over when more money arrives.
- Money still being waited for is shown but never counted.
- Paying a bill logs the expense and removes the bill in one transaction, so it cannot be counted twice.
- A bill can have a due day, kept with the bill. It never changes the daily amount, because the whole bill is already held back. Today lists
  the bills that have one under "Coming up", before today's expenses: the three earliest, with late ones in red. Tapping one pays it. The app
  cannot send notifications without a server, so due days show only while it is open.
- Adding money never asks for or changes the last day, because money comes often and the answer rarely changes. The day is chosen in
  the Money tab. Today asks for it only when there is money but no day to use: after the first money, or once the day has passed.
- Expenses from before the first money are kept but not counted.
- Overspending has three cases: more than was received, into bills and savings, and today.
- Insights compare with the earlier stretch only when all of it was tracked.
- Version 2 plans and backups keep their bills and savings; the old schedule is dropped.
- Backups are rebuilt field by field, so unknown fields are dropped.
- Loaf is designed for iPhones and stays a web app. Other devices are not blocked, only not designed for. In an iPhone's browser it first
  shows how to add it to the Home Screen (`InstallGuide.tsx`), before the first questions, because Safari and the installed app keep separate
  records. Someone who already has records there is asked to export a backup first.
- App updates ask before reloading. The app looks for one each time it is returned to, and every hour while open, because one on the
  home screen is rarely started again. The message sits on top of everything, the lock screen included. "Later" puts it away until the next day or an even newer version, and a button beside
  Settings brings it back on any tab.
  Yuki peeks over the wallet, and the wallet's strap is the Update button, which says "Updating…" until the app reloads.
  It waits for the opening animation.
- The update message says what is new. It is drawn by the old version, which cannot know that, so it reads `news.json` from the app's site
  and shows what its own list does not have. Without a connection it shows no list. **Every update needs an entry in
  `src/core/news.ts`**; `npm run check:news` checks it, and an update without one is not published. `news.json` must not be stored for offline use, or nothing would ever look new.
- Whoever used the app before that sees a "What's new" sheet once. Someone new does not.
- Money sits in wallets (Cash, GCash, Maya, GoTyme, MariBank). Moving it never changes the budget; a move's fee is
  logged as an expense and is removed if the move is undone.
- On the Money tab is one wallet, the one from the update message. Tapping it pops up a card for each wallet, and money goes into the card
  that is tapped. Every "Add money" opens it. It is a full-screen dialog (`OpenWallet.tsx`) that starts where the closed one lies
  (`ClosedWallet.tsx`); how it looks and moves is in `wallet.css`. Money already added is changed in a form with small icons, and
  spending, moving money and utang use those too. Insights keeps plain rows, because it is for reading.
- ✕, back, Escape, the dark area and pulling the form down all go back one step. "Fix balance" on a chosen card says what it really holds.
- Besides the seven categories, there can be nine of your own, each with a name and an icon, made from the expense form or Settings. An expense
  keeps only the category's name, so renaming one changes the old expenses in the same transaction. A removed one is no longer offered, but
  its name and icon stay for the old expenses, and adding it again brings it back. The list is stored apart from the plan, is part of
  backups (still version 4), and is kept when an imported backup has none.
- Yuki picks a category in this order: a message that is exactly the name of one of your own, what the same words were logged as before,
  the name of one of your own inside the message, then the built-in words.
- The privacy policy and the user agreement (`src/core/legal.ts`) are in Settings, and the first question links to both. They must stay
  true: a change to what is stored, sent or shared needs a change there, with a new date.
- Settings ends with Credits: what the app is made with, whose the GCash, Maya, GoTyme and MariBank logos are, that it has no connection to those companies, and the license text of
  every package inside it. `scripts/licenses.ts` collects the texts while building, and the build stops if one is missing.
- Deleting an expense, money, a move, a bill or money being waited for happens at once, and the message offers Undo for 6 seconds. Each
  delete in `src/db.ts` gives back a function that puts back the same record: a move with its fee, a bill in its old place, and an expense
  under Other if its category is gone since. Goals, utang and imports still ask first, because they have no Undo.
  Undo in the chat has no time limit, because the message stays on the screen. So it first checks that the expense is still as the chat
  left it (`takeBack`), and otherwise leaves it alone. An import clears the chat, so nothing old can be put back into the new records.
- A form closes when it is pulled down by its top (`useSwipeDown.ts`), and can be caught while it moves. Only the top pulls, so scrolling
  and the keypad are left alone.
- Titles that need two lines are split evenly (`text-wrap: balance` on every heading).
- Amounts under one another use digits of one width, so they line up. Large single amounts keep the normal digits, which look better.
- Money put in a savings goal is held back like bills. Buying the goal logs the expense and removes the
  goal in one transaction. Deleting it returns the money.
- Utang, borrowed or lent, is neither spending nor money you got. It lives in the plan, and `src/core/utang.ts` turns it into
  dated moves that the wallets and the budget both read. Borrowed money can be spent now and is held from the next money added,
  oldest utang first. Settled ones are kept, because their moves still make up what the wallets hold.
- Money that is not coming back becomes an expense on the day it was lent, so it never counts against today.
- Asking Yuki "can I buy…" only calculates. It saves nothing unless the user then says they bought it. This replaced a
  separate "Can I afford this?" button.
- "Tell Yuki" logs and answers from typed text ("jeep 26, lunch 65 gcash", "can I buy shoes 450?"). The rules are plain
  code in `src/core/chat.ts`, with no AI or network. Anything uncertain is asked about, never saved: two prices in one
  expense, money coming in, moves between wallets, utang, and bills or goals already set aside. The conversation is not stored.
  A message is read in this order: small talk, the answer to what the cat just asked, a change or a deletion, a follow-up, a question,
  and then something to log. Each has a file of its own beside `chat.ts`.
- A question is broken into what is asked, about what, and for which days (`questions.ts`), and `answers.ts` answers it with the same math as
  the other pages. A follow-up like "and yesterday?" replaces only the parts it names. A question with a part that is not understood is not
  answered without it, because an answer to another question is worse than none. In the chat "this week" is Monday to today, so that it does
  not overlap "last week". Insights shows the last 7 days.
- The chat can change or delete expenses, and nothing else ("make it 50", "change lunch to 70", "delete that", in `corrections.ts`). "It" is
  what the chat last logged or changed, until something else is talked about, such as utang or "can I buy". Questions and small talk do not
  count, but "no, yesterday" right after a question is about the question. A name means today's, and older ones or several are always asked about. What the next message can
  refer to is kept with the messages (`ChatContext`), and a question from before midnight is not followed up.
  `src/core/phrases.ts` first turns number words, spoken wallet names and dates (English and Tagalog) into plain text.
- Voice typing uses the phone's own speech service, which may send audio to Apple or Google; the app itself never
  does. The words wait in the box to be checked before sending. Where the service is missing or blocked, as it can be in
  installed iPhone apps, Yuki points to the keyboard's microphone instead.
- On Sundays, Today shows a recap of Monday to Sunday: the total, the biggest category, and the change from last week when
  all of that week was tracked. It uses the same rules as Insights, stores nothing, and is gone on Monday.
- While a phone's keyboard is open, the chat fills exactly the part of the screen above it, following the view if the
  browser slides it, and shrinks the summary to one line. Sending keeps the keyboard open.
- The bar at the bottom floats: dark glass in both themes, like the paw and the cat's face for the chat, with Today and Insights on the left, History and Money on the right, and
  a round white add button in its middle. Reading down a page folds the tabs into the button, so more of the
  page shows, and the button becomes a cat's paw. Tapping the paw brings the tabs and the plus back, and so does scrolling up a little or
  reaching either end of the page. The new page makes a short slide from the side its tab is on, without fading.
- On Today the cat's speech bubble opens the chat. Once the bubble is out of sight, and on every other tab, the cat's face in the top right
  corner does. Neither is there before any money is added.
- The top of Today is almost black up to the phone's status bar (`colorTop` in `theme.ts`), and red when overspent. On it are the greeting, the streak,
  Settings, what is safe to spend in the largest type, the bubble and the cat. The page lies over the lower edge, and the cat is on that edge, with all of it in sight.
- Under it the days that are left are slices of a loaf (`src/core/slices.ts`), at most seven, with the rest in words. Today's slice is
  eaten from the top as it is spent. Then come today's expenses, "Add again", "Coming up" and the week, as plain lists without cards.
  Adding and moving money, bills, utang and goals are on the Money tab, and the ring of where the money went is on Insights.
  Before any money is added there is a large Add money button on Today.
- The day after some of the daily amount was left, Today says so once a day and the cat cheers. What Today last showed is kept in
  localStorage (`src/ui/dayNotes.ts`), because the plan may have changed since. What is logged for yesterday later is taken off.
  Nothing is said when nothing was logged, because then nobody knows, and nothing when the day went over.
- A streak can be shared as a picture, drawn on the phone (`src/ui/streakPicture.ts`): the cat, the number of days, the app's name and its
  address. It never has an amount, a note or the nickname in it.
- The app lock needs a PIN; Face ID, Touch ID or fingerprint is an optional extra through a local passkey. It is
  checked on the phone with no server. It hides the screens but does not encrypt the records or backups.
- Settings opens from a button at the top of every tab, so the Money tab is only about money. It is a short list in groups (you, app,
  privacy & data, about) that says how each thing stands. A row opens its own page, with Back and Close. Changing the PIN asks for the current one and keeps Face ID, Touch ID or fingerprint set up.
- The app is light, dark or, unless chosen otherwise, whatever the phone uses. The choice is kept in localStorage because it
  belongs to the phone. A tiny script, `public/theme.js`, sets it before the first paint so opening never flashes.
- Streaks of 3, 7, 14, 30, 60 and 100 days each earn a badge and a rare outfit for Yuki, kept after the streak breaks. They are worked
  out from the expenses in `src/core/badges.ts`, so nothing extra is stored or backed up; editing the past can earn or remove one.
  They are a page in Settings, which Today's streak count opens directly, so Insights is only about money.
  On its day, Today offers to put the outfit on; tapping an earned badge does it too.
- Nine everyday outfits are free, on the Mascot page. The cat only changes clothes when the user picks something. The choice is kept in
  localStorage (`src/ui/outfit.ts`), so it is not in backups. While the badge of a rare outfit is gone, the cat wears the orange cap. Phones
  from before the wardrobe keep what their cat wore last.
- The mascot is Yuki, Luna or Sumi, chosen in Settings. The chosen cat and its name are used everywhere, also on the lock screen and
  the first questions. The choice is kept in localStorage (`src/ui/cat.ts`), so it is not in backups. All three say the same things and wear the same
  outfits. In the chat only the chosen cat's name means the cat; the other two could be people. What this document says about Yuki goes
  for the chosen cat, except the app's name and saved passkey, which are always Loaf, and its icon.
- Someone new gets three questions (`src/ui/Start.tsx`): how much money there is, how long it should last, and a nickname. The slices and
  the amount for each day show while answering. The money counts as cash. All of it is saved together after the last one (`startUp` in
  `db.ts`), so leaving halfway saves nothing. Without money yet, only the nickname is asked. People who have records but no nickname are asked only for that.
  The nickname is only a name to be greeted by: no login, and nothing leaves
  the phone. It is stored apart from the plan, is part of backups, and is kept when an imported backup has none.
- The greeting and large amounts get smaller when they are a little too wide for one line (`src/ui/FitText.tsx`). They wrap only when they
  would become too small to read.
- The manifest's `theme_color` is the light page color, because some phones paint their own bars in it. It is one
  fixed color, so it cannot follow the dark theme.
- A nine-step tour led by Yuki opens from Settings. It never opens on its own.
- A backup reminder shows on Today when there are new records and the last backup is a week old. The
  backup date is kept in localStorage because it belongs to the phone, not the records.

## Look

An earlier version took its layout from tarsi.cloud: its bar with a round add button beside it, glass and date line. The bar's
glass is back, in dark; the rest is gone. The layout now comes
from the app's own two ideas, a cat and a loaf. A cat that talks and a large amount over a keypad stay, which many apps have. The
mascot, Yuki, is a cool light grey cat with sleepy blue eyes, an orange cap and big sneakers, drawn with
bold black lines. Luna is black with green eyes. Sumi is mostly white, with a black mask, tail and spots, a pink nose and ears, and brown eyes.
They are the same drawing in other coats (`src/ui/coats.ts`). Black fur is charcoal with light lines on it, so the outline and the face
still show in light and dark.
The app is black, white and grey, in light and dark, with black main buttons that are white in the dark theme. Orange is only for today's slice of bread, Food in the ring on Insights, the logo with the opening, and what the cats wear. Other colors are only for what matters: each wallet's
logo, green for money coming in, blue, green and purple for the bills, savings and utang in all your money, and red for warnings, being
overspent, overdue bills and deleting. The cards in the open wallet are the exception: each has the color of its app's logo. Categories are grey and told apart by icon and name, except
in the ring on Insights, where each has a color because the parts touch. Each color and the next in the app's order were checked for color
blindness. The user's own share one green between Personal and Other. Others touch when a category is missing, so there is a gap
between parts, and the list under the ring has the same colors with every name and share. The page is almost white, so cards have a hairline and a faint shadow. Yuki,
the outfits and the badges keep their colors.
Sitting, Yuki has nine moods: the face, the front arm, the props and the motion change. Yuki also has seven other positions: stand, wave,
cheer, walk, stretch, lie and sleep (`src/ui/poses.ts`, moved by `poses.css`). On Today `src/core/scene.ts` decides which one comes first.
A goal that is reached and an utang that is settled bring a cheering cat along with their message.
Today uses happy (flips a peso), alert (startles and looks around) and worried (an empty wallet with a moth).
Empty screens use the sleep position. On Insights, History and Money, Yuki appears with a tip only when there is something to say (`core/guide.ts`). The tour also uses wave, love, think and cool.
In the chat, Yuki listens (`listen`), reads along while typing, talks when a reply arrives and reacts to what was said (`useReaction.ts`).
Open eyes follow a finger, and a tap is a pet.
The parts are drawn as separate groups in `catArt.ts` and animated in `index.css`. Each mood is one short scene on one clock: wind up,
act, settle, rest. What a paw holds uses the same keyframes and elbow as the arm, so it cannot come loose.
The artwork is SVG in `src/ui/catArt.ts`, the clothes in `everydayOutfits.ts` and `rareOutfits.ts` and the badges in `badgeArt.ts`. An outfit works in every mood and position. What it needs to fit a cat that is not sitting is in `poseWear.ts`.
The app icon is a sitting cat whose tail makes the L of Loaf, beside a coin, on orange. It is drawn in `scripts/icon.svg`, and `npm run icons` redraws every size of it.
The update message has Yuki alone peeking over the wallet, drawn in `scripts/logo.svg`, in the coat of the chosen cat (`peekCoats` in `openingArt.ts`).
While the app opens, the icon puts itself together on the same orange: the cat sits down, its tail sweeps out and the coin drops in. It takes about 2.3 seconds, plays only when
the app is opened afresh, and a tap skips it. It is part of the page, so it shows before the app's code has loaded, and the cat idles until there is a
screen to show. The phone's Face ID or fingerprint prompt waits for it, and reduced motion gets the still logo.
