# New positions for the cats: design

**Status:** approved, from a working preview.

**Why:** the cat always lounged the same way. It should stand, walk, stretch and lie down like someone who lives in the app.

## Approaches considered

- **Drawn from joints, with the same head and clothes (chosen):** a limb is a thick line with a thinner one on top, so a position is mostly
  where the joints are. The head, faces, hats, collars and sneakers are the ones the sitting cat has. Every cat and outfit works.
- A full drawing for each position and outfit: the most freedom, but over a hundred drawings, and again for every new outfit.
- Turning and moving the parts of the sitting cat: no new art, but its raised knee can't become a leg to stand on.

## What the user sees

| Position | The scene                                                    | Where                                                           |
| -------- | ------------------------------------------------------------ | --------------------------------------------------------------- |
| Stand    | looks to both sides, shifts its weight, taps a foot          | the tour, and the tips on Dashboard, History and Money          |
| Wave     | winds up and swings the whole arm                            | opening the chat, the nickname page, waving tips and tour pages |
| Cheer    | crouches, leaps with both paws up, hops once more            | a new badge, a goal that is reached, an utang that is settled   |
| Walk     | bouncy steps with swinging arms, then sits                   | into Today when the app opens                                   |
| Stretch  | leans back, reaches forward with a yawn, trembles, then sits | the first look at Today each morning, from 5 to 12              |
| Lie      | watches, with a lazy tail and a tapping foot                 | Today from 9 in the evening to 5, and the lock screen           |
| Sleep    | long breaths, an ear and a foot that dream                   | the empty Dashboard and History                                 |

## Rules

- One scene at a time on Today (`src/core/scene.ts`): a badge, then the stretch, then the walk. The stretch takes the place of the walk.
- An installed app is often left open overnight, so coming back to it also counts for the stretch. Changing tabs is not opening the app.
- While the budget is in trouble the cat sits, because its worried face matters more. It still walks in, with that face.
- Money has no cat of its own, so the message there brings one that leaps on top of it.
- Every position fits the space of the sitting cat; only a leap goes above. The speech bubble never moves.
- The cat only walks to the right, because turned around, the letters on its clothes would be mirrored.
- With reduced motion there is no walk and no stretch, and the other positions stand still.
- Each outfit says in `src/ui/poseWear.ts` what it needs besides the sitting cat's clothes. A new outfit can't be added without it.

Along with this, the sleeping cat's Z's are light on the dark theme's pages.

## Not changing

- The nine moods of the sitting cat, the outfits, the badges, the opening animation and the update message.
