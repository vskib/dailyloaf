# A smarter chat: design

**Status:** approved.

**Why:** the chat logs well but understands little else. In 41 sample messages it understood all 8 that logged something, but it saved wrong
expenses ("make it 50" became a ₱50 expense called "Make"), answered other questions than the ones asked ("last month" gave this month), and
met most questions with "How much is it?".

**Decided by the user:** fix all of that, stay offline, no AI. Break questions into parts and remember the last one. Changes happen at once with
Undo, more than one match is asked about, not understanding is admitted, and everything works in English and Tagalog.

## Goals

- It never saves something that was not meant as an expense, and never answers a different question without saying so.
- Questions about spending, money left, bills, goals and money received get real answers, for any past period.
- "And yesterday?", "make it 50" and "delete that" work.
- Everything that logs correctly today still logs exactly the same.

## Not included

- AI, anything over the network, and general advice or conversation.
- Storing the conversation. It lasts while the app is open, as now.
- Changing or deleting money received, moves, bills, goals or utang from the chat. Only expenses.
- Renaming an expense from the chat. Tapping it opens its form, as now.

## Approaches considered

- **Break each question into parts and remember the last one (chosen).** A new part, such as "last month", works in every question, and a
  follow-up only replaces parts. More work up front, and wording it has never seen can still miss.
- Keep adding rules to the one list: quickest, but the first match wins, so each new rule can take messages from another.
- Pick the closest of many example sentences: best with loose wording, but it always picks something, so it can be wrong about money.

## How a message is read

In this order. The first that fits decides.

1. **Small talk**, only when it is the whole message.
2. **The answer to what the cat just asked.** After "How much is it?", "65" completes the message before it. Only the very next message counts.
3. **Undo, delete and change.**
4. **A follow-up** to the last question.
5. **A question**, broken into parts.
6. **Everything else as today:** logging, "can I buy…", utang, money received, moves, bills already set aside, lengths of time.

A question has three parts: **what** is asked, **about** what, and **when**.

### When

| Said                                                | Means                                               |
| --------------------------------------------------- | --------------------------------------------------- |
| today, yesterday, a weekday, "3 days ago", "Dec 20" | that day                                            |
| this week, ngayong linggo                           | Monday to today                                     |
| last week, nakaraang linggo, noong isang linggo     | the Monday to Sunday before, as in the Sunday recap |
| this month, ngayong buwan                           | the 1st to today                                    |
| last month, nakaraang buwan, noong isang buwan      | the whole month before                              |
| "in November", noong Nobyembre                      | the latest November that has begun                  |
| last 3 days, past 2 weeks                           | that many days, today included                      |
| this year, ngayong taon                             | January 1 to today                                  |

- "Linggo" is both week and Sunday. "Noong linggo" and "nung linggo" mean Sunday. Anything else means the week.
- **Nothing said** is kept apart from "today", so a follow-up knows what to leave alone. In a new question it means today for the plain total,
  and this month when it is about something, or asks for the most, the biggest, the average or money received.
- The answer always names the period, from the period itself: "last week (Dec 14 to 20)", "in November".
- A question may reach back any distance. Logging keeps its limit of 60 days.
- A day that has not come gets "That day hasn't come yet." Only "how much can I spend tomorrow?" looks ahead.

### About

- **A category** when its name is said, or a plain word for it: food, pagkain, transport, pamasahe, school, load, boarding, personal. The user's
  own categories count too, also removed ones.
- **Anything else is looked for in the names of the expenses**, as whole words in any case, forgiving one typing slip in words longer than 4
  letters. So "Jollibee" and "coffee" mean only those, not all Food.
- With no match it says so and never widens to the category: "I don't see “jollibee” in what you logged this month."
- Two things at once: "Ask me about one thing at a time."

## What it answers

Sample data: Sunday, Dec 27, 2026. Received ₱10,000.00 on Dec 1, to last until Jan 10. Set aside: Boarding ₱1,500.00, due Jan 3. Goal: Shoes, ₱500.00
of ₱2,000.00. Spent: lunch ₱65.00 (Dec 10), jeep ₱26.00 (Dec 20), Jollibee ₱120.00 (Dec 26), lunch ₱65.00 (today).

| Message                                                                | Answer                                                                           |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| how much did I spend last week? / magkano nagastos ko nakaraang linggo | You spent ₱26.00 last week (Dec 14 to 20).                                       |
| how much did I spend last month?                                       | I have nothing logged in November.                                               |
| how much did I spend on Jollibee? / magkano nagastos ko sa jollibee    | You spent ₱120.00 on “jollibee” this month.                                      |
| how much did I spend on food this month?                               | You spent ₱250.00 on Food this month.                                            |
| what did I spend the most on? / saan ako pinakagumastos                | Mostly Food this month: ₱250.00 of ₱276.00.                                      |
| what was my biggest expense? / pinakamalaking gastos                   | Jollibee, ₱120.00 on Dec 26. (this month)                                        |
| am I spending more than last week? / mas malaki ba gastos ko           | Yes. ₱185.00 this week, ₱159.00 more than by the same day last week.             |
| average per day? / magkano kada araw                                   | About ₱15.33 a day this month.                                                   |
| how much is left? / magkano pa                                         | as today                                                                         |
| how much can I spend tomorrow? / magkano pwede bukas                   | ₱551.71 tomorrow, if you spend nothing more today.                               |
| will my money last? / aabot ba pera ko                                 | Yes. At about ₱26.43 a day, like this past week, it lasts until Jan 10.          |
| when will I run out? / kailan mauubos pera ko                          | the same answer                                                                  |
| when is my boarding due? / kailan bayaran boarding                     | Boarding, ₱1,500.00: due Jan 3, 7 days left.                                     |
| what bills do I have? / anong bills ko                                 | every bill with its amount and due day, earliest first, those without a day last |
| how much more for my shoes goal? / magkano pa kulang sa shoes          | ₱1,500.00 more. You have ₱500.00 of ₱2,000.00 for Shoes.                         |
| how much did I get this month? / magkano natanggap ko                  | You got ₱10,000.00 this month. (borrowed money is not counted)                   |
| how can I save money? / paano makatipid                                | Most of your money this month went to Food, ₱250.00. Start there.                |

- **Until a day of their own** ("until January 20", "this month") there is no yes or no, because that day may be after the last one. It says until
  when the money lasts.
- **Will my money last** uses the same math as the Dashboard's warning, so the two never disagree. When it does not last: "Not at this pace. At about
  ₱900.00 a day it runs out around Jan 4. Keep to about ₱551.71 a day and you'll reach Jan 10." With uneven days, "each day's limit" replaces the
  amount. Without money, without a last day, or when overspent, it says what "how much is left?" says, with the same buttons. With nothing logged
  in the past 7 days: "You logged nothing this past week, so I can't tell yet."
- **More than last week** compares the same number of days: Monday to today with Monday to the same weekday. Months compare the 1st to today with the
  1st to the same date, or to the last day of a shorter month. When the earlier days were not all tracked: "I don't have all of last week, so I
  can't compare yet."
- **Average** counts from the first day anything was logged, as the Dashboard does.
- **Goals and bills** are found by name. With no name, all are listed. With none: "You have no bills set aside." or "You have no goals yet."

## Follow-ups

- A message with only a period, a thing, or both, that starts with "and", "what about", "how about", "eh" or "paano", or ends in "?", repeats the
  last question with only those parts replaced. After "how much on Jollibee last month?", "what about food?" is food last month, and then "and this
  month?" is food this month.
- With no question before it, a thing or period is asked about as spending: "what about food?" gives food this month.
- After "can I buy shoes 450?", "what about 300?" and "make it 300" ask again with the new price. Nothing is logged.
- "What about…" and "how about…" with a price only ask, with or without "?", because voice typing leaves the mark out. With no item to go by:
  "What is the ₱300.00 for?"

## Changing and deleting

| Message                                               | Does                                                                      |
| ----------------------------------------------------- | ------------------------------------------------------------------------- |
| make it 50 / it was 50 / no, 50 / gawing 50           | changes the amount of the last expense                                    |
| that was yesterday / kahapon yun                      | changes its day                                                           |
| no, it was gcash / sa gcash yun                       | changes its wallet                                                        |
| that was school                                       | changes its category, when it is exactly a category's name                |
| change lunch to 70 / palitan ang lunch ng 70          | changes the lunch's amount; a day or wallet works too                     |
| delete that / burahin mo yun                          | deletes the last expense                                                  |
| delete lunch / delete lunch yesterday                 | deletes that lunch                                                        |
| delete both / delete all, right after logging several | deletes the ones just logged. At any other time: "One at a time, please." |
| undo                                                  | takes back the last thing the chat saved, changed or deleted              |
| oops / mali                                           | shows the last expense and asks what to change                            |

**Which expense.** "It" and "that" mean what the chat last logged or changed. That ends once something else is
talked about (utang, money received, a bill, "can I buy", a message it could not use), and then it asks. Questions and small talk do not end it, but
"no, yesterday" right after a question changes the question, and "make it yesterday" asks which one. If that was several, or there is none, it asks. A name is looked for:

1. on the day that was said, if one was;
2. otherwise among today's;
3. otherwise in the last 30 days, and then it always asks, even when only one fits.

One match in steps 1 and 2 is changed at once. Several are shown as buttons with name, amount and day, the newest five, and tapping one does it. Only the
newest such list can be tapped. With no match: "I can't find “lunch”. Look for it in History."

**The reply** shows the expense as a card, as after logging, and says what changed: "Changed Lunch from ₱65.00 to ₱70.00. ₱449.26 left today." or "Deleted Lunch,
₱65.00." Both have an Undo button.

**Undo** puts back exactly what was there. It works as long as the expense is still as the chat left it. If it was changed elsewhere since: "That was changed after,
so I left it." Restoring a backup starts the conversation over, so nothing old can be put back into it.

**Never logged by mistake:**

- A message that starts like a change and has no match asks. It never becomes an expense.
- "Change lunch 70", without "to", is a change only when there is a lunch today. So "change oil 350" still logs.
- After "What was the ₱50.00 for?", only a name it knows is logged. "Never mind" is not, and any other reply is offered with one tap.
- "Make it 2 weeks" stays a length of time.
- A change follows the rules of logging: above zero, no more than the limit, and no day that has not come.
- A price in a message that opens as a question ("did I", "how much", "magkano", "is my") is never logged.

## Small talk and not understanding

- "Hi", "kumusta", "good morning", with or without the cat's name: a hello with the nickname. "Thanks", "salamat": "Anytime!" "Bye", "good night": a goodbye.
  "Ok", "nice": a short nod. "Who are you?": "I'm Yuki. I help your money last." with the chosen cat's name.
- "What can you do?", "help": one line each on logging, asking and fixing, with an example of each.
- "How much is it?" is only for a bare thing ("lunch") and for "can I buy shoes?".
- Anything else: "I didn't get that. I can log what you spend and answer things like these:" with three buttons that send the question: "How much is left?", "Will my
  money last?" and "What did I spend the most on?".

## Our calls

- **"This week" now starts on Monday.** Until now it was the last 7 days. Otherwise "this week" and "last week" would overlap.
- "How much on Jollibee?" means this month, because today is usually nothing.
- Today's expenses come before older ones, because lunch is logged almost daily and asking every time would be tiresome.
- Undo in the chat has no time limit, unlike the 6 seconds elsewhere, because the message stays on the screen.

## For the builder

- `src/core/chat.ts` is long, so question reading, answers and corrections get files of their own in `src/core`, without React or the database.
- `readMessage` gets the context as an input: the last question, the last expenses by id, and what the cat just asked. Ids are looked up in the fresh
  snapshot, because copies in old messages go stale.
- Answers reuse `spendingReport`, `daysShort`, `comingUp`, `dueSays`, `walletBalances` and `computeBudget`. Tomorrow is `computeBudget` for the next day.
- `updateExpense` gives back nothing to undo with, so changing, and undoing with its check, need their own transactions in `src/db.ts`.
- `ChatForm` assumes entries are only deleted from the form (`earlier`). That is no longer true, and a card must not say "Deleted" in the moment before a new
  expense arrives.
- One message at a time, as now, so a double tap on Undo or a choice acts once.

## Checks

- Unit tests: every row of the tables in both languages; each period on a Monday, a Sunday, the 1st and in January; "linggo" both ways; follow-up chains; every
  "never logged" rule; no money, no last day, overspent, uneven days and nothing logged; one, several and no matches; undo after a change elsewhere.
- Existing tests: all logging tests pass untouched. Changed on purpose: the range of "this week", and how a period is passed to `spentReply`.
- Browser checks: change, delete, undo, choosing between two, a follow-up and the suggestion buttons, also at 320px in dark.
- `src/core/news.ts` gets a new entry, and `docs/design.md` is updated: the chat, and the exception to the 6 seconds.
