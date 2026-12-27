# Everyday outfits and rare streak outfits: design

**Status:** approved and built.

**Why:** everyone should be able to dress their cat from the first day, while a long streak still earns something special to show off.
Today every outfit but the orange cap comes from a streak, and a 3-day beanie does not look like much of a prize.

## Goals

- A wardrobe of everyday outfits in the mascot settings, free for everyone.
- Rare outfits that only streaks give, kept apart from the wardrobe.
- The cat really wears them: sleeves follow the arms, collars sit under the chin, hems fold over the knees.

## The outfits

**Everyday,** nine with the cap:

| Outfit                     | What the cat wears                                              |
| -------------------------- | --------------------------------------------------------------- |
| Orange cap                 | as now                                                          |
| Raincoat (new)             | yellow coat, a hood that covers the ears, blue boots            |
| Chef (new)                 | tall white hat, buttoned jacket, red neckerchief and apron      |
| Barong (new)               | embroidered barong, salakot, brown shoes                        |
| Basketball (new)           | blue number 7 jersey and shorts, headband, wristbands           |
| Cozy, Street, DJ, Graduate | as now, but free. They were the prizes for 3, 7, 14 and 30 days |

**Rare,** one for each badge:

| Days | Outfit            | What the cat wears                                                    |
| ---- | ----------------- | --------------------------------------------------------------------- |
| 3    | Pirate (new)      | feathered hat with a cat skull, eye patch, red coat with a ruffle     |
| 7    | Wizard (new)      | bent starry hat, robe and cape, sparkles that twinkle                 |
| 14   | Winged hero (new) | gold helmet with a red crest, breastplate, white wings that flap      |
| 30   | Dragon (new)      | a whole suit: hood with horns and teeth, spiked tail, wings that flap |
| 60   | Astronaut         | as now                                                                |
| 100  | Royal             | as now                                                                |

## Not included

New streak lengths, outfits for one cat only, mixing parts of outfits, and buying outfits. The app icon and the opening animation stay as they are.

## Approaches considered

- **What streaks give now:** split it, with four outfits becoming free and four new rare ones (**chosen by the user**), or leave all six with the
  streaks and only draw everyday ones. Leaving them is less work, but the first prizes would look no rarer than the free outfits.
- **Where the wardrobe goes:** on the Mascot page, under the three cats (**chosen**, as the user asked), or on a page of its own. A page of its own
  is one more row in Settings, and the cat and its clothes are one choice.
- **When a badge is earned:** the card on Today offers the outfit (**chosen**), or the cat puts it on by itself, as now. Now that people pick
  clothes for themselves, changing them without asking would undo that choice.
- **How the clothes are drawn:** more places on the cat that can carry cloth (**chosen**), or only the hat, collar and sleeves there are now. The
  new places are the chest, the lap, the far knee, the ears and the tail. Without them a coat has no front and a hood leaves the ears bare.

## What the user sees

**Settings, Mascot**

```
[ Luna ]   [ Yuki ]   [ Sumi ]

Outfits
[ Orange cap ] [ Raincoat ] [ Chef     ]
[ Barong     ] [ Basketball ] [ Cozy   ]
[ Street     ] [ DJ       ] [ Graduate ]

Rare outfits come from streaks. Find them in Streak badges.
```

- Each tile is the chosen cat wearing that outfit, standing still. A tap puts it on at once, and the worn one is outlined, like the chosen cat.
- While a rare outfit is worn, no tile is outlined.

**Settings, Streak badges**

- The same six badges, with the rare outfits. Locked ones stay a grey shadow, so what is coming is a surprise.
- Tapping an earned badge puts its outfit on. The "Orange cap" button goes away, because the cap is in the wardrobe. A line says where the
  everyday outfits are.

**Today, on the day a badge is earned**

- "3 days in a row! You earned the rare Pirate outfit." with two buttons, **Wear it** and **See badges**. After Wear it, the card says
  "I'm wearing it now." and that button is gone.

**The tour** says that streaks earn rare outfits, and that the cat's clothes are in Settings.

## Rules

- An everyday outfit can always be worn. A rare one can be worn while its badge is earned.
- The cat only changes clothes when the user picks something. Earning a badge no longer does it.
- If the badge of the worn outfit is lost through an edit, the cat wears the orange cap. The choice is kept, so undoing the edit brings the
  outfit back.
- **After the update, nobody's cat changes clothes.** Whatever it wore last becomes the choice, also for people who never chose. Anyone who had
  Cozy, Street, DJ or Graduate still has it.
- Badges already earned give their new rare outfit right away, in Streak badges. The card on Today is only for a badge earned that day, as now.
- With nothing chosen, the cat wears the orange cap. That includes a new phone after a backup is restored: earned outfits are there to pick, but
  are not put on. The choice stays on the phone and out of backups, as now.
- Twinkling and flapping stop with reduced motion, on badges and on the tiles.

## Known limit

The pirate's patch always hides one eye, so that outfit shows a little less feeling when the cat is worried or surprised.

## For the builder

- The ids of today's outfits stay the same, because phones have them saved. New ones: `raincoat`, `chef`, `barong`, `basketball`, `pirate`,
  `wizard`, `hero`, `dragon`.
- `yuki-outfit` held `{ outfit, highest }`. `highest` is no longer needed. An entry that still has it, or no entry, means the phone comes from
  before this update: take `yuki-wearing`, which the app has always kept up to date, as the choice, and save it without `highest`.
- The lock screen keeps reading `yuki-wearing`, and must accept everyday outfits too.
- Colors in the drawings are plain hex, with no gradients, because locked badges are made by swapping hex colors for grey.
- Cloth on the ears and tail is drawn inside their groups, so it moves with them. Wings and sparkles are groups of their own.
- Nothing may reach further sideways than the widest outfit does now, or it runs into the speech bubble on Today.
- Splitting the drawings over more files, and how the wardrobe list is kept, are the builder's to decide.
- The update needs an entry in `NEWS`, such as "New outfits for your cat, free to wear", "Find them in Settings, under Mascot" and "Streaks now
  earn rare outfits, like a dragon".
- `docs/design.md` describes the old rules and has to follow.

## Checks

- Unit tests: every outfit in every mood on every cat is a sound drawing and differs from the others; every badge earned and locked; an everyday
  outfit with no badges; a rare one with and without its badge; earning a badge changes nothing; the choice surviving a lost and regained badge;
  and each kind of saved choice from before the update, including none and a damaged one.
- In the browser: choosing an everyday outfit, keeping it after reopening and on the lock screen; Wear it on Today; the Mascot page at 320px in
  light and dark, with a keyboard too; and all fifteen outfits staying on screen and clear of the speech bubble while the cat moves.
- By eye: the new outfits on all three cats in every mood, in light and dark, and at the small size on Today.
