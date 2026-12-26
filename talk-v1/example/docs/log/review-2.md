**UC-1 isn't done yet.** The main scenario is sound and all tests pass, but I found 3 major and 6 minor defects. I changed nothing.

I inspected the spec, all four ADRs, the code and the tests. The findings come from tracing the code; I couldn't run extra probes or the real window here.

## Major

**1. An old talk can come back with the wrong time** (`StageClock.java:138-150`, BR-13, BR-17)
- **Cause:** if a reset can't delete the old start, `NOT DELETED` appears. If the next `Space` can't save either, `NOT SAVED` replaces it, but the old start is still on disk. One read-only disk causes both.
- **Effect:** after a crash, the clock resumes the *previous* talk with a plausible but wrong time and no warning. The comment "Saving replaces whatever could not be deleted" is false in this case.
- **Fix:** keep showing that the old start remains, for example `NOT SAVED – OLD START ON DISK`, and add a rule for it.

**2. A second copy of the clock can delete the running talk's start** (`Main.java:23`, BR-9)
- **Cause:** nothing prevents launching twice. Both copies use `data/start.txt`, so holding `Esc` in the extra copy deletes the start for both.
- **Effect:** the first copy keeps running without a warning, and a crash then loses the talk. That breaks the minimal guarantee.
- **Fix:** hold a file lock while running and refuse a second launch.

**3. BR-20 has no test, and BR-14 is only half tested** (`ClockWindow.java:29-51`)
- **Cause:** no test names BR-20 or creates `ClockWindow`. For BR-14, only the choice of screen is tested, not that the window fills it.
- **Effect:** changing `EXIT_ON_CLOSE` would break BR-20 with all tests still green.
- **Fix:** add a window test on a virtual display, or a recorded manual check.

## Minor

| # | Where | Finding |
|---|---|---|
| 4 | `StageClock.java:100`, BR-8 | If `R` is held from before the start and the focus is briefly lost, key repeat counts as a new press. Two seconds later the talk resets. |
| 5 | `StageClock.java:182`, BR-3 | If the system clock is set back just after the start, even by milliseconds, the display shows `45:01`. Limit elapsed time to zero or more, or specify this. |
| 6 | `FileStartStore.java:49`, ADR 2 | "Access denied" is ignored on every system, but ADR 2 allows that only on Windows. On Linux or macOS, an unreadable directory skips the sync without `NOT SAVED`. |
| 7 | `FileStartStore.java:100` | If a deletion works but its sync fails, a second attempt finds no file, skips the sync and reports success. |
| 8 | `FileStartStore.java:69`, BR-12 | An unreadable start is dropped without a log entry, so a lost talk can't be explained later. |
| 9 | `spec.adoc`, UC-1 | Extensions are missing for quitting while ready (1a) and for a failed deletion on quit (5a). 2-4b omits `NOT DELETED` for a future start. The BR-12 scenario doesn't check that a future start is deleted. |

## OWASP Top 10 (2025)
- **Relevant categories:** finding 1 falls under exceptional conditions, 2 under insecure design and 8 under logging.
- **Supply chain:** only test libraries are downloaded. Their versions are pinned, but there are no checksums; Gradle dependency verification would add them.
- **No other findings:** the app has no network, login, secrets or cryptography, and it limits and strictly parses the file it reads.

## Check on the real stage setup
- The clock fills the external monitor, and `Space` works without clicking first.
- It stays visible when you click on the laptop screen.
- `Alt+F4` quits, and a relaunch resumes the talk.

## Decisions for you
1. **Second launch (2):** should it be refused? I recommend yes, because sharing one saved start can't work safely.
2. **Old start still on disk (1):** is one combined warning acceptable? I recommend yes, because the speaker needs to know a relaunch would show the wrong time.

Once you've decided, I can fix all nine test-first.