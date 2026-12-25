# Interview: from one paragraph to a spec

25 December 2026. One session, Claude Opus 5.6. Quoted: the client. Not quoted: the model, unabridged.
The part of the client was played by Claude as well.

> Feature request: Build me a stage clock for my talk. The talk is 45 minutes long. The clock shows how much time I have left. It is green, turns yellow when five minutes are left, and red when the time is up.
>
> Interview me until you can write the spec. Do not write any file yet.

---

`CLAUDE.md` and the build file already settle the stack: Java 21, no framework, and a main class `clock.Main`. That leaves decisions for you, starting with three: where the clock is seen, how it is controlled, and what happens at the end.

1. **Display: who looks at the clock, and on which screen?**
   - a) Only you, full screen on a separate monitor or laptop facing the stage *(my recommendation: the digits can be large enough to read from a distance)*
   - b) Only you, in a small always-on-top window beside your speaker notes
   - c) You and the audience

2. **Control: who starts the clock, and what can they do once it is running?**
   - a) You start it with one key, and it then runs without pause. Reset needs a deliberate second action *(my recommendation: a stray key press can't stop your clock mid-talk)*
   - b) As in a), but with pause and resume
   - c) It starts by itself at a scheduled time of day

3. **End: what does the clock show once the 45 minutes are up?**
   - a) It turns red and counts the overrun, such as `-01:30` *(my recommendation: you can see how much you need to cut)*
   - b) It turns red and stays at `00:00`
   - c) It turns red and flashes to get your attention

A reply like "1a, 2a, 3a" is enough, or describe what you want if none of the options fit. Your answers decide what I ask next, for example whether the 45 minutes should be adjustable.

---

> 1a, 2a, 3a.

---

Settled: full screen facing you, one key to start, no pause, deliberate reset, and a red overrun count. Three more decisions:

1. **Duration: are 45 minutes and the 5-minute warning fixed?**
   - a) Both are fixed *(my recommendation: it's what you asked for, and nothing can be set wrong on the day)*
   - b) 45 and 5 are defaults, and you can override them at launch
   - c) You can change them on screen before starting

2. **Appearance: what carries the color?**
   - a) The whole background is green, yellow or red, with large contrasting digits *(my recommendation: you notice the change from the corner of your eye)*
   - b) Colored digits on black, which gives off less light in a dark room

3. **Protection: what counts as "deliberate" for resetting or quitting a running clock?**
   - a) Hold the key for two seconds: `R` to reset, `Esc` to quit. Short presses do nothing *(my recommendation: one hand, no dialog covering the time)*
   - b) Press the key, then confirm in a dialog
   - c) Use a key combination, such as `Ctrl+R` and `Ctrl+Q`

Unless you object, I'll also put these details in the spec:

- **Before the start:** the clock shows `45:00` on green and waits for `Space`. Pressing `Space` again while it runs does nothing.
- **Color changes:** yellow starts at exactly `05:00` left, and red at exactly `00:00`.
- **Format:** `MM:SS`, updated every second. The overrun counts up from `-00:01` with no limit until you reset or quit.
- **Accuracy:** remaining time is calculated from the elapsed time since the start, so a slow screen update can't make the clock drift.
- **Screen:** the clock opens full screen on the external monitor if there is one, otherwise on the main screen.
- **Sound:** none.
- **Restart:** if the program or computer crashes, the running time is lost, and the clock starts again at `45:00`.

Please check the last one in particular: surviving a crash would mean saving the start time to disk. If these answers raise nothing new, I can write the spec next.

---

> 1a, 2a, 3a. One change: the clock has to survive a crash. After a restart it goes on where it was.
>
> Nothing else is open. Write the spec to docs/spec.adoc, with one use case and as short as the content allows, and an ADR for every decision that has a real alternative. No code yet.

---

I've written the spec and four ADRs; there is no code, and nothing is committed yet. The spec has one use case, 16 business rules, and at least one Gherkin scenario for each rule.

| ADR | Decision | Main alternative | Status |
|---|---|---|---|
| 1 | Swing for the display | JavaFX, browser page | Proposed |
| 2 | Save the start once, in `data/start.txt` | Save the time left every second | Proposed |
| 3 | System clock as the only time source | Monotonic timer between launches | Proposed |
| 4 | Hold a key to reset or quit | Dialog, key combination | Accepted (your choice) |

**Please check how I read "goes on where it was":** time during the outage counts as talk time. If the clock crashes at `35:00` and is back a minute later, it shows `34:00`, because your talk kept running. If you want it to continue at `35:00`, BR-11 and ADR 2 have to change.

Crash recovery also raised three cases we hadn't discussed:
- **Start can't be saved (BR-13):** the clock runs anyway and shows `NOT SAVED` below the digits, so you know a crash would lose the time.
- **Saved start is unreadable or in the future (BR-12):** the clock shows `45:00` and waits for `Space`.
- **Relaunch long after a crash (ADR 2):** the clock shows a large overrun until you hold `R`.

I wrote ADRs only for decisions that shape how the clock is built. Your other choices, such as no pause, the fixed 45 minutes and the colored background, are in the spec as rules.

If you agree, I'll set ADRs 1 to 3 to Accepted and start the implementation test-first.
