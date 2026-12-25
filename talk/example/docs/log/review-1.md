## Review of UC-1: not done yet

I found no defect in the main paths, but there are 2 major and 7 minor findings. All 21 tests pass on a forced rerun, and each of BR-1 to BR-11 has code and at least one test naming it.

I inspected the spec, ADR 1, code and tests by reading. My probe and mutation scripts were blocked by the permission checks, so **none of the findings has been reproduced by running code**. I changed nothing in the repo.

### Major

| # | Where | Finding | Suggested fix |
|---|---|---|---|
| M1 | `ChangeAbstract.java:30-47`, `Talks.java:9` | **BR-2 can be bypassed by a race.** The state is checked on a copy of the talk, then `saveAbstract` writes unconditionally. If the talk is withdrawn or rejected in between, its abstract still changes. | Make the save conditional on the state, and refuse if it no longer matches. |
| M2 | `ChangeAbstract.java:58`, `CommitteeMailer.java` | **BR-10 fails if the mail server hangs.** The speaker's answer waits for the mail, and the `CommitteeMailer` contract covers only an exception, not a timeout. The speaker may resubmit, creating another request. | Require a time limit in the contract, or send the mail after answering. |

### Minor

| # | Where | Finding | Suggested fix |
|---|---|---|---|
| m1 | `ChangeAbstract.java:39` | `isBlank()` doesn't count non-breaking or zero-width spaces, so an abstract that looks empty passes BR-3. | Define "blank" in BR-3, then test these characters. |
| m2 | Spec BR-3 | The code counts Unicode code points, but the spec only says "characters". | Say "Unicode code points" in BR-3. |
| m3 | Spec 3a, ADR 1 | The code handles a failure to clear the mark and cites ADR 1. The ADR covers only a crash there, and the spec doesn't mention it. | Add extension 3a2, and extend BR-10 and the ADR. |
| m4 | ADR 1, last consequence | "The mark can be wrong only in this direction" is too strong. A mail can be accepted and then bounce, which clears the mark although the committee knows nothing. | Say that "sent" means accepted by the mail server. |
| m5 | `ChangeAbstract.java:31` | An unknown talk throws an exception, which has no test. A caller can also tell unknown talks from other people's. | Add a test, and have the future web layer answer both cases alike. |
| m6 | `ChangeAbstractTest.java:104` | "2,000 characters are saved" checks only the outcome, so a truncated save would pass. | Verify `saveAbstract` with the full text. |
| m7 | `ChangeAbstractTest.java:131` | The comment claims a different server time zone, but converting to an `Instant` removes the zone, so that line tests nothing extra. | Remove the conversion and comment. |

### OWASP Top 10
- **Access control:** the ownership check comes first, but `speakerId` is trusted as passed in. The spec should state that the caller is authenticated.
- **Injection:** title, name and abstracts reach the mailer unescaped. The mail adapter must block line breaks in headers and escape any HTML.
- **Insecure design:** a speaker can trigger unlimited committee mails after the deadline (question 1).
- **Other categories:** I found nothing else in this code. There are no runtime dependencies, but I didn't scan the test dependencies for known vulnerabilities.

**Not reviewable yet:** storage, mail and web adapters don't exist. That the mark is stored together with the request, and that a request survives a crash, is so far only an interface promise tested with mocks.

### Your decisions
1. **Should an identical late resubmission create another request and mail?** BR-7 currently says yes, even for a double-click. I recommend treating text equal to the latest request as unchanged.
2. **For M2, time limit or sending after the answer?** I recommend a time limit: it is smaller and keeps ADR 1 intact.
3. **Should abstracts made only of invisible characters be refused?** I recommend yes.

Once you've decided, I can fix the findings test-first, starting with M1.