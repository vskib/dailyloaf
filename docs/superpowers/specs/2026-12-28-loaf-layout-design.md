# Loaf's own layout

**Why:** Loaf looks too much like Tarsi. The user wants placements that make it its own app: the + in the middle, tabs that hide in it while
scrolling, a floating bar, a better place for the chat, and a modern look. `2026-12-28-loaf-layout.png` in this folder is the mockup.

**Not doing:** no new money features and no change to how anything is counted or stored. No promise that this is legally safe: only a lawyer
can judge that.
**Must not happen:** a feature that can no longer be found, or a daily amount that is harder to see than today.

## Approaches

| Way | Trade-off |
| --- | --- |
| **A whole new home screen and bar (picked by the user)** | The most work, but the app gets a look of its own |
| Only the new bar and chat | Quicker, but the home screen would still look like Tarsi's |

## The bar, on every tab

- It floats: dark, rounded, 16px from the sides. Today and History on the left, Insights and Money on the right.
- The + is in the middle, larger than the bar, with cat ears. It always adds an expense.
- Reading down, the tabs slide into the + and only it stays. Scrolling up a little, or reaching either end of the page, brings them back. So does
  moving to the bar with a keyboard. With reduced motion they just disappear and appear.
- It is solid, not glass.

## Today, from the top

1. **Orange top:** greeting, streak and Settings. "Safe to spend today" with the largest number in the app, and what was spent of it.
2. **The cat** looks over the edge of the page below, in its chosen coat and outfit, with its moods. It turns red when overspent, as now.
3. **The cat's bubble is the chat.** It says how things are, and tapping it opens the chat. Once it is scrolled away, and on the other tabs, the
   cat's face at the top right opens it. Until there is money to talk about, the bubble only speaks.
4. **Slices:** one slice of bread for each day the money has to last. Today's gets eaten as it is spent. Up to 7 are drawn, then "and 5 more". A
   screen reader hears "7 days left", not each slice.
5. Today's expenses, coming up, the week so far, and the notes and reminders that are there now, as plain lists instead of a card for each.

## What moves

| Now on Today | Goes to |
| --- | --- |
| Round shortcuts | Money, which has all of them. "Move money" and "Add money" are at its top |
| Spending ring, money in and out | Insights, the new name of Dashboard |
| Chat button above the bar | The bubble, and the cat's face at the top |
| Settings and the streak in glass circles | The orange top, without circles. On other tabs, beside the title |

## Look

- Orange, near-black, white and bread colors. Flat, with large rounded shapes, more space and fewer boxes. Figtree and Gabarito stay.
- The other tabs, forms and the tour get the same bar, headings and lists. Their contents stay where they are, apart from what the table moves.
- Light and dark. Text is at least 4.5:1 and icons 3:1. Everything to tap is at least 44px.

## Checks

- Unit tests: how many slices, how much of today's is left, overspent, the last day, no end date.
- Browser checks: folding and coming back, the + in both states, the chat from the bubble and from the face, every moved feature in its new
  place, 320px to 440px, light and dark, reduced motion and a keyboard. The checks that name the old places are rewritten, not removed.

## Publishing

It goes out together with the logo, the name and the install guide, in one update, after the user's yes. The tour shows the new places.
