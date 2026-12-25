## Review of UC-1 (Fagan inspection and OWASP Top 10)

**Verdict: accept after rework.** I found no defect in the normal flow of the talk, but there is one major contradiction in the spec and four minor findings. I haven't changed anything.

### Major

**1. The minimal guarantee promises more than the clock delivers** (`docs/spec.adoc`, UC-1 header)

It says a crash never loses the start unless the clock showed `NOT SAVED`. ADR 2 accepts two exceptions, and neither shows a warning:
- **System clock behind after a reboot:** the saved start then seems to lie in the future. `StageClock.java:64-66` deletes it, and the clock shows a normal green `45:00`. Correcting the system clock later doesn't bring the talk back.
- **Power failure on Windows:** the directory can't be forced to disk there, so the rename may be lost (`FileStartStore.java:60-62`).

### Minor

**2. BR-19 and the code disagree about `Esc`.** BR-19 and ADR 4 say a "key" held at the start can't begin a new hold until it is released. `StageClock.begin()` (lines 148-152) applies this only to `R`. If `Esc` is held at the start and focus is lost and regained, key repeat can begin a new hold and quit. I'd fix the wording to say `R`, because BR-9 wants `Esc` to work at any time.

**3. A freeze can turn a tap into a hold.** `press()` and `release()` use the time an event is handled, not when it happened. If the program stalls for two seconds during a tap, `release()` resets or quits, contrary to BR-10. This is unlikely, so a note in ADR 4 is enough.

**4. Three specified behaviors have no Gherkin scenario.** Unit tests cover all three:
- BR-9: quitting although the deletion fails
- BR-17: `NOT DELETED` at launch
- BR-22: running although the lock can't be taken

**5. The Gradle version isn't pinned.** There is no wrapper, and the README only says "Gradle". An older version on the stage computer may not run on Java 21, which needs Gradle 8.5 or later. Add the wrapper.

### OWASP Top 10
There are no significant findings. The clock has no network access, accounts or secrets, and it limits and validates what it reads from the start file. Only the tests use third-party libraries; their versions are pinned, but their checksums aren't verified.

### What I checked
- **Read:** the spec, all five ADRs, and all code and tests. The Pugh totals are correct.
- **Tests:** all pass in a forced full run.
- **Not run:** findings 2 and 3 come from reading the code, because compiling a small probe needed an approval I didn't have. The real window is also untested, so the README's manual check on the stage computer is still needed.

### Your decision
For finding 1, should the guarantee or the behavior change?
- **Change the guarantee (my recommendation):** name both exceptions in the spec. This matches what you accepted in ADR 2 and needs no code.
- **Change the behavior:** keep a future start on disk and show a warning. This protects the talk if the system clock is wrong, but BR-12, BR-17 and ADR 2 would have to change. The Windows exception would still need naming.

Once you've decided, I can fix all five.