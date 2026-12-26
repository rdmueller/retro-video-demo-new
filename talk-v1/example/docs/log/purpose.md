# What the purpose would change

25 December 2026, after the third review. One fresh session, Claude Opus 5.6. Quoted: the client. Not quoted: the model, unabridged.
The part of the client was played by Claude as well. Spec and code were left as they are, so that they match the talk.

> We never told you what the clock is for. Purpose: the next speaker can start on time.
>
> What does this change in the spec? Name the rules and scenarios that would have to change, and what you would have to ask me. Do not write any file.

---

**It changes what the clock counts to.** The spec counts 45 minutes from `Space`, but the next speaker depends on a time of day. If a 10:00 talk starts at 10:07, today's clock stays green or yellow until 10:52. It meets every rule while the next speaker loses seven minutes.

I would therefore count down to a fixed **latest end**, with 45 minutes as the maximum. A late start then shortens the talk.

## Use case UC-1
These parts change:
- **Introduction and stakeholders:** state the purpose and add the next speaker, whose interest is that the stage is free on time. They are missing today.
- **Success guarantee:** "correct time left" becomes time left until the latest end. The clock can show this, but cannot make the speaker stop.
- **Preconditions:** the latest end is known, and the computer's clock is right. Today, a clock that is constantly five minutes off does no harm; with a latest end, it does.
- **Step 2:** it no longer always counts from `45:00`.
- **Extensions:** add a late start and a missing or already past end. Change 2-4a, because a reset no longer gives back the full 45 minutes.

## Rules and scenarios

| Rule | Change | Scenarios |
|---|---|---|
| BR-1 | Ready shows the time actually available, which shrinks once the talk is late. The color follows it. | "Ready clock" fails: it expects `45:00` to stay |
| BR-3 | Time left is the smaller of 45 minutes minus elapsed and the time until the latest end. | "Time and color" and "System clock set back" need a latest end; add a late start |
| BR-5, BR-6, BR-7 | The thresholds can stay, but a late talk may start on yellow or red. | Add late-start rows to "Time and color" |
| BR-11 | Resuming needs the same latest end as before the crash. | "Restart after a crash" needs a latest end; add a late talk |
| New | Where the latest end comes from, and what happens if it is missing or past. | New scenarios |

- **Only the scenario changes:** BR-4 ("Space while running") expects `35:00`, so it needs an on-time start.
- **Depends on question 1:** if the latest end is saved with the start, BR-2, BR-8, BR-9, BR-12, BR-13, BR-17 and BR-21 need checking.
- **Unchanged:** BR-10, BR-14 to BR-16, BR-18 to BR-20 and BR-22.

Outside the spec, ADR 2 (what is saved) and ADR 3 (system clock) need revisiting, as does the README introduction.

## Questions for you
1. **Source:** who sets the latest end, and how? I recommend that the organizer passes it at launch, so the speaker has nothing to enter on stage.
2. **Content:** what must fit before the next speaker starts: only the talk, or also questions and the changeover? This decides whether `00:00` is the next start or some minutes before it. I recommend subtracting a fixed changeover time.
3. **Changes:** if the program is already running late, does the latest end stay or move, and who decides? I recommend that it stays unless the organizer relaunches with a new one.

If your answer to 1 is that there is no fixed schedule and the next speaker simply follows, counting from `Space` can stay. Then only the purpose, stakeholders and perhaps the 45 minutes change.
