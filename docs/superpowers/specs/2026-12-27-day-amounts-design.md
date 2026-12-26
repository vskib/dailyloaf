# Different amounts for different days: design

**Status:** approved.

**Why:** school days cost more than days at home. An even split gives too little on one and too much on the other. (The reason is our
reading of "so that it can plan for my school days".)

**Decided by the user:** different amounts for different days, set by tapping the days. The class schedule is not out yet, so the
feature has to be useful before it and easy to set once it is.

## Goals

- Today's amount fits the kind of day it is, and the days together never add up to more than there is.
- Setting it takes under a minute, once a term.
- Someone who never sets it sees no change at all.

## Not included

- Reading a photo or PDF of a schedule. The app is offline, and only the days matter.
- Exact peso amounts for a day, single dates such as holidays, and days with no spending at all.
- Anything new on Today.

## Approaches considered

- **Mark each weekday Less, Normal or More (chosen).** The amounts follow the money, which comes unevenly and on unknown days. The user
  cannot choose an exact amount.
- Type an exact amount for some days, and split the rest: exact, but when money is short the other days take the whole cut, so the
  amounts need constant updating.
- Read an attached schedule: needs an online service, and still needs checking by hand.

## What the user sees

On the Money tab, under "Make it last until", a row "How much each day needs" says how it stands: "All days the same", or for example
"Less: Wed, Sat, Sun. More: Fri." Tapping it opens a form:

```
How much each day needs
Mon  ₱116.66    Less  [Normal]  More
Tue  ₱116.66    Less  [Normal]  More
Wed   ₱58.33   [Less]  Normal   More
Thu  ₱116.66    Less  [Normal]  More
Fri  ₱175.00    Less   Normal  [More]
Sat   ₱58.33   [Less]  Normal   More
Sun   ₱58.33   [Less]  Normal   More

[ Save ]
Make all days the same
```

(₱700.00 for 7 days, starting on a Monday.)

- The amounts change with each tap, before saving. A weekday that does not come before the last day has no amount. There are no amounts
  at all without money or a last day, or when nothing is left.
- Closing the form without Save changes nothing. "Make all days the same" sets every day to Normal; Save then stores it.
- The row is there without a last day too, so the days can be set first.

## Rules

- Less counts as 1 share, Normal as 2 and More as 3, so Less is half of Normal and More is one and a half times.
- Today's limit is the money left, with today's spending added back, times today's shares, divided by the shares of all days from today
  to the last day, rounded down to a centavo. With all days alike this is exactly the even split of today.
- Only the difference between days matters: all Less is the same as all Normal.
- It repeats every week until changed. Changing it applies from today on. Past expenses, streaks and badges are not affected.
- Overspending and leftovers spread over the coming days by their shares, as they spread evenly now.

## Wording that assumed equal days

Only when the days from today to the last day are not all alike. Otherwise every sentence stays as it is.

| Where                                   | Says                                                                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Add money and utang forms               | "About ₱100.00 a day on average until Jan 14, 2026"                                                                                     |
| "Can I buy…", over today's limit        | "You'd have ₱90.00 a day on average for the next 6 days, instead of ₱100.00."                                                           |
| The cat's tip when spending is too fast | "Let's slow down. Keep to each day's limit and you'll reach Jan 14." After overspending today, it starts with "From tomorrow, keep to…" |

The "instead of" amount is the money left minus what is still safe to spend today, over the days after today.

The warning that money may run out early follows the kinds of days too, so cheap days ahead do not cause a false alarm. It takes the
past week's average as an average over a normal week of the chosen days, and works out from it what each day ahead would cost.

## How it is kept

- An optional list in the plan: seven kinds, Sunday first. Plans without it have only Normal days, so nothing needs converting.
- Backups keep it and stay version 4. A backup without it loads as before. One with a damaged list is refused, like other damaged parts
  of a plan. Restoring a backup replaces the whole plan, this list included.
- The shares and the split live in `src/core`, without React, next to the budget math.

## Our calls

- Three kinds and their sizes (half, and one and a half).
- The week in the form starts on Monday.
- A form of its own, because seven rows would make the Money tab long.
- The names say how much, not "school day", because a day at home can cost more too.

## Checks

- Unit tests: the example above; all alike equals the even split, for each kind; a stretch that ends mid-week; the last day alone;
  overspending and leftovers; the days never add up to more than the money left; every sentence in the table, alike and not; the early
  warning before a cheap weekend; a backup with the list, without it, and with a damaged one.
- Browser checks: setting the days and seeing Today's amount follow, closing without saving, making all days the same, and the form at
  320px in light and dark.
- `src/core/news.ts` gets a new entry, and `docs/design.md` is updated.
