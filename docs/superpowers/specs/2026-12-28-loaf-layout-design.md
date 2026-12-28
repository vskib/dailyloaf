# Loaf's own layout

**Why:** Loaf looks too much like Tarsi. The user wants placements that make it its own app: the + in the middle, tabs that hide in it while
scrolling, a floating bar, a better place for the chat, and a modern look. `2026-12-28-loaf-layout.png` in this folder is the mockup.

**Not doing:** no new money features and no change to how anything is counted or stored. No promise that this is legally safe: only a lawyer
can judge that.
**Must not happen:** a feature that can no longer be found, or a daily amount that is harder to see than today.

## Approaches

| Way                                                      | Trade-off                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------- |
| **A whole new home screen and bar (picked by the user)** | The most work, but the app gets a look of its own          |
| Only the new bar and chat                                | Quicker, but the home screen would still look like Tarsi's |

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

| Now on Today                             | Goes to                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------- |
| Round shortcuts                          | Money, which has all of them. "Move money" and "Add money" are at its top |
| Spending ring, money in and out          | Insights, the new name of Dashboard                                       |
| Chat button above the bar                | The bubble, and the cat's face at the top                                 |
| Settings and the streak in glass circles | The orange top, without circles. On other tabs, beside the title          |

## What makes people want it (approved together with the layout)

1. **A 10-second start** instead of the nickname and the 9-page tour. The cat asks how much there is and how long it should last, shows the loaf
   being sliced with the amount for each day, then asks for a nickname. "Not yet" skips to the nickname. The tour stays in Settings. The money
   counts as cash and can be moved later. All of it is saved together or not at all.
2. **A daily moment.** Logging an expense takes a bite out of today's slice. The day after a day with something logged and money left, the cat
   cheers and Today shows how much was left. That is the amount Today last showed, kept on the phone, never worked out again from a plan that
   may have changed.
3. **A picture to share,** from Streak badges and from a new badge: the chosen cat in its outfit, the days in a row and the app's address. It says
   "days in a row", because that is what a streak counts. It never has an amount.

Left out on purpose: countdowns, guilt and nagging.

## Look

- Orange, near-black, white and bread colors. Flat, with large rounded shapes, more space and fewer boxes. Figtree and Gabarito stay.
- The other tabs, forms and the tour get the same bar, headings and lists. Their contents stay where they are, apart from what the table moves.
- Light and dark. Text is at least 4.5:1 and icons 3:1. Everything to tap is at least 44px.

## Checks

- Unit tests: the first answers saved together, the leftover slice and when there is none, how many slices, how much of today's is left, overspent, the last day, no end date.
- Browser checks: folding and coming back, the + in both states, the chat from the bubble and from the face, every moved feature in its new
  place, 320px to 440px, light and dark, reduced motion and a keyboard. The checks that name the old places are rewritten, not removed.

## Publishing

It goes out together with the logo, the name and the install guide, in one update, after the user's yes. The tour shows the new places.
