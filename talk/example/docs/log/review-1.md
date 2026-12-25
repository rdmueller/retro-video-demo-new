# Review of UC-1 (Fagan inspection and OWASP Top 10)

**Verdict: not done yet.** I found 3 major and 5 minor issues, and no critical ones. I changed nothing in the repo.

All 69 tests pass on a fresh run (I said 65 earlier, which was a miscount). The findings come from reading the code: the sandbox blocked my probe programs, so I haven't reproduced them. I also haven't tried the real window, focus or full-screen behaviour.

## Major

**M1. Holding `R` before the start can wipe the talk (BR-8).** `StageClock.java:128`
- **Cause:** if `R` goes down while the clock is ready, the hold keeps ageing. BR-8 only counts two seconds held *while running*.
- **Effect:** hold `R` for 3 s, then press `Space` with `R` still down. The start is saved, then deleted at the next tick (about 50 ms), and the clock sits at `45:00` during the talk.
- **Test gap:** `br8_onlyWhileRunning` never presses `Space`.
- **Fix:** drop any `R` hold when the talk begins, and ignore repeats of that key until it is released.

**M2. The clock can open on the wrong screen (BR-14).** `Screens.java:11`
- **Cause:** "external" is implemented as "not the main screen".
- **Effect:** if the external monitor is set as the main display, the clock opens on the laptop instead. `ScreensTest` has the same assumption built in.
- **Fix:** see the question at the end.

**M3. Digits can appear in another script (BR-3, BR-7).** `StageClock.java:158`
- **Cause:** `String.format` uses the computer's locale. With `ar-EG`, for example, the clock shows `٤٥:٠٠`.
- **Side effect:** the `[0-9]` size reference in `Painter` also stops matching.
- **Fix:** pass `Locale.ROOT`, and add a test with a changed default locale.

## Minor

**m1. A failed delete is invisible (BR-8, BR-9; OWASP: exceptional conditions).** `StageClock.java:141`
- After a reset or quit, the old start stays on disk and only a log line says so. The next launch then resumes the old talk.
- The spec has no rule for this. Add one, for example showing `NOT DELETED` after a reset.
- An unusable future start also stays on disk (BR-12). It can come back as a running talk once that time has passed.

**m2. Hold times depend on the system clock (BR-8 to BR-10).** `StageClock.java:109`
- If the clock is corrected forward by 2 s during a tap, the tap counts as a full hold. A backward correction delays the hold.
- ADR 3 only covers the time left. Use a monotonic timer for holds, or record the risk there.

**m3. The first start may not survive a power failure (minimal guarantee, ADR 2).** `FileStartStore.java`, `save` and `force`
- When `data/` is newly created, its parent directory is never forced to disk.
- `force` also swallows every error, including real disk errors on Linux, so `NOT SAVED` would not appear.

**m4. Digits shift sideways as they change (BR-15).** `Painter.java`, `draw`
- Text is centred on its own ink, so a narrow `1` at either end moves the whole line. Centre on the reference text instead.

**m5. The spec omits behaviour that only the ADRs describe.**
- Losing the focus ends a hold, a gap of up to 50 ms continues one, and `Alt+F4` keeps the saved start.
- BR-10 read literally contradicts the 50 ms rule.

## No findings
- **Rules:** the time and colour boundaries, resume after a crash, and contrast match the spec.
- **ADRs:** all the Pugh matrix totals add up.
- **OWASP:** there is no network, login, secrets or injection path, and reads of the saved file are limited in size. Third-party libraries are used only in tests. Their checksums aren't verified, which I consider acceptable here.

## Question for you
**What should "external monitor" mean in BR-14?** Java has no portable way to tell which screen is built in. I recommend defining it as "a screen that is not the main one" and adding a precondition that the laptop is the main display. That settles M2 without new code. The catch is that speakers must check their display settings; the alternative is a key to switch screens.

Once you've decided, I can fix the rest test-first, starting with M1.