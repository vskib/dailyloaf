/** The privacy policy and the user agreement. They must stay true: when what Loaf stores, sends or shares changes, change them and their
 *  date too. */
export interface LegalText {
  title: string;
  updated: string;
  /** What matters most, for someone who reads only this. */
  short: string;
  sections: { title: string; lines: string[] }[];
}

/** Where to ask. */
export const CONTACT_EMAIL = "iamdevkib@yahoo.com";

export const PRIVACY: LegalText = {
  title: "Privacy policy",
  updated: "December 29, 2026",
  short:
    "Loaf keeps your records on your phone and doesn't send them to us. There are no accounts, ads or tracking.",
  sections: [
    {
      title: "What Loaf keeps on your phone",
      lines: [
        "What you enter: your nickname, your photo if you add one, money, expenses, notes, wallets, bank accounts, bills, savings, goals, categories and utang, including the names of the people it is with.",
        "Your choices and reminders, such as the theme, your cat, and the day of your last backup.",
        "If you turn on the app lock, a scrambled form of your PIN. The PIN itself is not kept.",
        "We can't see any of this. Your phone or browser may include it in its own backups, under its own settings.",
      ],
    },
    {
      title: "The chat and voice typing",
      lines: [
        "What you type to your cat is read on your phone, by the app itself. The conversation is not kept.",
        "Voice typing is different. It uses the speech service of your phone or browser, which may send your voice to a company such as Apple or Google. Their privacy policies apply. Loaf gets only the words, and you can always type instead.",
      ],
    },
    {
      title: "Face ID, Touch ID and fingerprint",
      lines: [
        "Your phone does the checking and only tells Loaf whether it worked. Loaf never gets your face or fingerprint.",
        "Your phone keeps a passkey for this, and its password manager may sync it.",
      ],
    },
    {
      title: "When Loaf uses the internet",
      lines: [
        "Loaf is downloaded from GitHub Pages, and goes back there to look for updates. Like any website, GitHub then sees your IP address and may keep it. GitHub's privacy policy applies.",
        "Your records are not part of this.",
      ],
    },
    {
      title: "What you share yourself",
      lines: [
        "A backup file has all your records, including names and your photo. If you put a password on it, the file is encrypted and opens only with that password, which Loaf doesn't keep. Without one, anyone who has the file can read it.",
        "A streak picture shows your cat, the number of days, and Loaf's name and address. It has no amounts, notes, nickname or photo of you.",
        "Both go only where you save or send them.",
      ],
    },
    {
      title: "If you email us",
      lines: [
        "We get your email address and what you write, and use them only to answer you. The email goes through your email service and ours, Yahoo.",
      ],
    },
    {
      title: "Keeping and deleting",
      lines: [
        "Your records stay until you delete them. You can change or delete entries in the app.",
        "To erase everything, open Settings, then Erase all data. Backups you saved elsewhere stay there until you delete them too.",
        "The app lock hides the screens, but it does not encrypt your records.",
      ],
    },
    {
      title: "Changes",
      lines: [
        "If this policy changes, the new one will be here with a new date.",
      ],
    },
  ],
};

export const AGREEMENT: LegalText = {
  title: "User agreement",
  updated: "December 28, 2026",
  short:
    "Loaf is a free tool that helps you plan. It is not a bank, and its numbers can be wrong, so check what matters.",
  sections: [
    {
      title: "Using Loaf",
      lines: [
        "By using Loaf, you agree to this. If you don't agree, please don't use it.",
        "Loaf is free for you to use for your own planning. Please don't use it to break the law or to harm others.",
      ],
    },
    {
      title: "What Loaf is not",
      lines: [
        "Loaf is not a bank, an e-wallet or a lender. It never holds or moves real money. A wallet or bank account in Loaf is only a note of what you typed.",
        "What Loaf and its cats say is not financial, tax or legal advice. What you spend, save, borrow or lend is your decision.",
        "Loaf is not made by, approved by or connected to GCash, Maya or any bank it shows: BDO, BPI, Metrobank, Landbank, UnionBank, Security Bank, RCBC, PNB, China Bank, EastWest, GoTyme and MariBank.",
      ],
    },
    {
      title: "Check the numbers",
      lines: [
        "The amounts depend on what you enter, and the app can have mistakes. Check your real balance before you count on them.",
        "Reminders show only inside the app. You are still the one who pays your bills on time.",
      ],
    },
    {
      title: "Your records are in your care",
      lines: [
        "They are on your phone, and we have no copy. If you lose the phone, delete the app or clear its data without a backup, we can't bring them back.",
        "Export backups often, and keep the files and your PIN safe.",
        "If you write down other people's names, be careful with whom you share them.",
      ],
    },
    {
      title: "No promises",
      lines: [
        "Loaf comes as it is. We don't promise that it will always work, be free of mistakes, or stay available.",
        "As far as the law allows, the maker of Loaf is not responsible for losses that come from using it, such as lost records, missed payments or money spent.",
        "Nothing here takes away rights that the law gives you.",
      ],
    },
    {
      title: "Changes and the law",
      lines: [
        "If this agreement changes, the new one will be here with a new date. If you keep using Loaf after that, the new one applies.",
        "The laws of the Philippines apply to this agreement.",
      ],
    },
  ],
};
