/** What is new in each update. The update message shows what a phone does not have yet, so it reads this list from the app's site, where
 *  the build publishes it as news.json (see vite.config.ts). Every update needs an entry: npm run check:news. */
export interface News {
  /** Never used before, and never changed later: a phone compares ids to tell what it already has. */
  id: string;
  /** One to three short, plain ones. */
  lines: string[];
}

/** Newest first. */
export const NEWS: News[] = [
  {
    id: "2026-12-31-backup-saved-message",
    lines: ["Saving a backup no longer says it failed"],
  },
  {
    id: "2026-12-31-loading-shows",
    lines: [
      "A light passes over the page while it loads",
      "Buttons show when they are still working",
      "PIN dots hop while your PIN is checked",
    ],
  },
  {
    id: "2026-12-31-forms-follow-the-finger",
    lines: [
      "Forms move at the speed of your finger",
      "Pages of the tour follow your swipe",
      "Buttons give way as soon as you touch them",
    ],
  },
  {
    id: "2026-12-31-select-and-hold",
    lines: [
      "Hold an expense in History to select several",
      "Erasing or replacing records now takes a hold",
      "Light and dark spread from where you tap",
    ],
  },
  {
    id: "2026-12-29-backup-password-and-screens",
    lines: [
      "You can put a password on your backups",
      "Two columns on iPads and open foldables",
      "Add expense stays in sight on small phones",
    ],
  },
  {
    id: "2026-12-29-closer-face",
    lines: [
      "The cat on the chat button is bigger and clearer",
      "Tapping Undo no longer closes Settings",
    ],
  },
  {
    id: "2026-12-29-profile-photo",
    lines: [
      "Add your photo in Settings, under Profile",
      "The chat shows your photo and the cat's face",
    ],
  },
  {
    id: "2026-12-29-three-days",
    lines: [
      "Insights waits 3 days to say if money will last",
      "Today's slice turns to crumbs once it is spent",
      "The first keypad no longer jumps on an error",
    ],
  },
  {
    id: "2026-12-29-pin-wait",
    lines: ["Changing the clock no longer skips the PIN wait"],
  },
  {
    id: "2026-12-29-lock-asks-first",
    lines: [
      "Adding a face or fingerprint now asks your PIN",
      "App lock now says what it does not protect",
    ],
  },
  {
    id: "2026-12-29-safer-records",
    lines: [
      "Very large amounts no longer break a backup",
      "Money stays when you fly to an earlier time zone",
      "Erase all your data from Settings",
    ],
  },
  {
    id: "2026-12-28-bank-accounts",
    lines: [
      "Add your bank accounts, in the Money tab",
      "Mark one as savings to keep it out of each day",
      "GoTyme and MariBank are now with your banks",
    ],
  },
  {
    id: "2026-12-28-contact-email",
    lines: ["The email for questions about Loaf is corrected"],
  },
  {
    id: "2026-12-28-open-tab",
    lines: ["The tab you are on is now marked in the bar"],
  },
  {
    id: "2026-12-28-privacy-agreement",
    lines: [
      "Loaf now has a privacy policy and user agreement",
      "Read both in Settings, under About",
    ],
  },
  {
    id: "2026-12-28-whole-cat",
    lines: [
      "You can see all of your cat again, shoes and all",
      "No more red below the end of the page",
    ],
  },
  {
    id: "2026-12-28-iphone-logo",
    lines: [
      "The app is now called Loaf, with a new logo",
      "New black and white look, with days as slices",
      "Share a picture of your streak",
    ],
  },
  {
    id: "2026-12-27-cats-stand",
    lines: [
      "Your cat now stands, walks, stretches and naps",
      "It cheers when you reach a goal or settle utang",
      "The sleeping cat's Z's now show in dark mode",
    ],
  },
  {
    id: "2026-12-27-outfits",
    lines: [
      "New outfits for your cat, free to wear",
      "Find them in Settings, under Mascot",
      "Streaks now earn rare outfits, like a dragon",
    ],
  },
  {
    id: "2026-12-27-cats-move",
    lines: [
      "Luna, Yuki and Sumi move in livelier ways",
      "Each mood is now a little scene",
      "Tap your cat to pet it",
    ],
  },
  {
    id: "2026-12-27-chat-words",
    lines: [
      "Ask the chat nicely: “can you delete lunch?”",
      "“Yesterday's lunch was 70” gets the right name",
    ],
  },
  {
    id: "2026-12-27-tour",
    lines: [
      "The tour now shows more of what the app can do",
      "See it again in Settings, under About",
    ],
  },
  {
    id: "2026-12-27-wallet",
    lines: [
      "Tap your wallet to add money",
      "Your cards pop up, so just pick one",
      "Wrong balance? Pick a card, then Fix balance",
    ],
  },
  {
    id: "2026-12-27-chat-fixes",
    lines: [
      "The chat no longer changes the wrong expense",
      "“Never mind” is not saved as an expense",
      "Say “no, yesterday” to change a question",
    ],
  },
  {
    id: "2026-12-27-chat",
    lines: [
      "The chat answers many more questions",
      "Say “make it 50” or “delete that” to fix one",
      "Ask on with “and yesterday?”",
    ],
  },
  {
    id: "2026-12-27-titles",
    lines: ["Long titles split evenly over two lines"],
  },
  {
    id: "2026-12-27-maribank",
    lines: [
      "MariBank is now one of your wallets",
      "Deleted by mistake? Tap Undo to get it back",
      "Swipe a form down to close it",
    ],
  },
  {
    id: "2026-12-27-days",
    lines: [
      "Give school days more and free days less",
      "Set it in Money, under Make it last until",
    ],
  },
  {
    id: "2026-12-27-silent",
    lines: ["The opening animation is silent again"],
  },
  {
    id: "2026-12-27-sound",
    lines: [
      "The opening animation has soft sounds",
      "Turn them off in Settings, under Sound",
    ],
  },
  {
    id: "2026-12-27-lys",
    lines: ["The app is now called LYS"],
  },
  {
    id: "2026-12-27-later",
    lines: ["Newer updates show up even after Later"],
  },
  {
    id: "2026-12-27-sumi",
    lines: [
      "Sumi is mostly white now, with a black mask",
      "New app icon with Luna, Yuki and Sumi",
    ],
  },
  {
    id: "2026-12-27-cats",
    lines: ["Choose Yuki, Luna or Sumi as your cat"],
  },
  {
    id: "2026-12-26-categories",
    lines: [
      "Make your own categories",
      "Settings is shorter and easier to scan",
    ],
  },
];

/** The lines of every update in a published list that `known`, the running version's own list, does not have. Anything damaged is
 *  left out. */
export function newLines(published: unknown, known: News[] = NEWS): string[] {
  if (!Array.isArray(published)) return [];
  const has = new Set(known.map((n) => n.id));
  return published.flatMap(
    (entry: Partial<Record<keyof News, unknown>> | null) =>
      typeof entry?.id === "string" &&
      !has.has(entry.id) &&
      Array.isArray(entry.lines)
        ? entry.lines.filter(
            (line): line is string =>
              typeof line === "string" && line.trim() !== "",
          )
        : [],
  );
}
