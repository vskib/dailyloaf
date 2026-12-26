# Luna and Sumi, two more mascots: design

**Status:** approved.

**Why:** Yuki is one of three cats at home. Luna and Sumi should be in the app too.

## Approaches considered

- **You pick which cat you see (chosen):** one cat everywhere, changed in Settings at any time. Simple, but only one shows at a time.
- Each cat has its own pages: all three are seen, but there is no choosing a favorite, and it is less clear who is talking.
- All three together: the most charming, but crowded on a phone, and every pose has to be drawn again.

## The cats

|          | Coat                                                                      | Eyes         |
| -------- | ------------------------------------------------------------------------- | ------------ |
| **Yuki** | light grey, as now                                                        | blue, as now |
| **Luna** | black all over                                                            | green        |
| **Sumi** | mostly white, with a black mask, tail and spots, and a pink nose and ears | brown        |

- They share the pose, the nine moods, the movement, the cap, the sneakers and every outfit.
- Black fur is drawn as dark charcoal. The outline stays black, but lines on the fur (closed eyes, brows, mouth, toes) are light, or they
  would not show. On Sumi's white parts they stay black. Whiskers are beside the face, not on it, so they stay as they are for Yuki.
- The brown is a warm, light one, so the pupils still stand out.
- Fur that shows around hats and under outfits has the chosen cat's color too.
- Luna and Sumi must be easy to see on the dark theme, and on Today's orange and red bands.

## What the user sees

- Settings, under You, has a Mascot row with the chosen cat's name. Its page shows the three cats side by side. A tap switches at once.
- The chosen cat is on Today, tips, the chat, the tour, the nickname page, empty screens, the lock screen and the badges.
- The opening animation and the update message show the chosen cat too (added on Dec 27). `public/theme.js` puts the choice on the page before
  anything is drawn, and styles made from the coats color the logo.
- The name follows: "Tell Luna", "Luna is keeping this locked", "Luna's tip", "Luna's tour".
- Yuki is the cat until another one is chosen, so nothing changes for people who already use the app.

## Rules

- The choice is kept on this phone, like the outfit. It is not in backups, and the lock screen can read it before any records open.
- A missing or damaged choice means Yuki.
- The three cats say the same things. Only the name differs.
- In a chat message, only the chosen cat's name means the cat. With Yuki chosen, "Luna borrowed 50" is about a person called Luna.
- The mascot buttons have names for screen readers and say which one is chosen.

## Not changing

- The app's name and icon stay Yuki. An installed icon cannot follow a choice.
- The saved passkey keeps its name, so app locks already set up keep working.
- No separate outfits, streaks or personalities for each cat.

## Checks

- Every cat is drawn in every mood and outfit, and no two cats look the same.
- In the browser: switching changes the drawing and the name everywhere, survives a reload and shows on the lock screen.
- Pictures of all three in every mood, in light and dark, looked at by eye.

## Left to the builder

- The exact charcoal, light line, green and brown, chosen by looking at them on each background.
- How the coat colors reach the drawing and the outfits.
