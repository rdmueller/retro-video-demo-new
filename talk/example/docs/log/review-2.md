# Review of UC-1 (Fagan inspection, OWASP Top 10)

**UC-1 is not done yet: I found 3 major and 6 minor defects.** All tests are green, and none of the defects is critical. I changed nothing in the repository.

I inspected the spec, ADRs, code, tests and README at `558d8e5`. The findings come from reading the code. I wanted to confirm them against a running server and with mutation tests, but those scripts weren't permitted here.

## Major

| # | Where | Finding |
|---|---|---|
| **M1** | `docs/spec.adoc:38` (BR-4), `ChangeAbstract.java:53` | **A speaker cannot take back a late change.** Ada requests "New" after the deadline, then submits the original text again. She gets `200 Nothing to change`, but the request for "New" stays and the committee isn't told. The code follows BR-4, so the rule itself is wrong. |
| **M2** | `Main.java:27-32`, `Tokens.java:27` | **Configuration errors only show up during operation.** If `committeeAddress` is missing or misspelled, the server still starts. Every late speaker gets a 202, but every mail fails, with only a log warning. One malformed token hash turns every invalid token's 401 into a 500, and can also lock out valid speakers. Check both at startup. |
| **M3** | `AbstractEndpointTest.java:80` | **Half of BR-5 is untested.** The clock is fixed, so the test passes even if the time is taken before the body arrives or after waiting for other changes. The atomic check-and-write (BR-2, BR-4) has no concurrency test either. The code looks right in both places. |

## Minor

| # | Where | Finding |
|---|---|---|
| **m1** | `OutboxMailer.java:80` | `lines()` doesn't split at U+2028, U+2029 or U+0085. In a mail client that breaks lines there, an abstract can fake an unquoted "New abstract:" section. `oneLine` already handles these characters, but `quote` doesn't. |
| **m2** | `SafeFiles.java:49` | If the directory sync fails after the move, the request is stored but the speaker gets a 500 and no mail goes out (BR-8, BR-10). A retry then answers "Nothing to change", so the committee never hears of it. |
| **m3** | `ChangeAbstract.java:70` | Repeating a late request answers `200 Nothing to change`. The speaker can't tell that a request is still pending. |
| **m4** | `AbstractEndpoint.java:79` | A speaker can alternate between two texts and create unlimited requests and mails. A slow mail also blocks all other speakers for up to 10 seconds each time. No ADR accepts this risk. |
| **m5** | `AbstractEndpoint.java:66` | Refused access (401, 403) is not logged, so token guessing goes unnoticed. ADR 3 accepts unlimited attempts, but not that they are invisible. |
| **m6** | `docs/spec.adoc:24-26` | The extensions are listed as 3b, 3c, 3a. Put them in order. |

## OWASP Top 10 (2025)

| Category | Result |
|---|---|
| A01 Access control | No defect: ownership is checked, unknown talks look like other speakers' talks, and path traversal is blocked |
| A02 Misconfiguration | M2 |
| A03 Supply chain | No production dependencies. Test dependencies have pinned versions but no checksum verification. I didn't scan for known vulnerabilities |
| A04 Cryptography | No defect: plain HTTP on localhost and unsalted hashes are accepted in ADR 3 |
| A05 Injection | m1; mail headers are safe |
| A06 Insecure design | m4 |
| A07 Authentication | No new defect: tokens don't expire and attempts are unlimited, both accepted in ADR 3 |
| A08 Integrity | No defect |
| A09 Logging | m5 |
| A10 Error handling | M2, m2; error answers reveal no details |

## Your decisions

1. **M1:** What should happen when a speaker submits the original text while a late request is pending?
   - **Store it as a new request and mail the committee (my recommendation).** It needs no new concept, and the latest request always shows what the speaker wants.
   - Withdraw the pending request. This needs a new state and its own mail.
2. **m3:** Should a repeated late request get `202 Your change request was received`? I recommend yes, still without a second mail.
3. **m4:** Do you want to limit requests per talk now, or accept the risk in an ADR? I recommend accepting it while the server only listens on localhost.

The other findings need no decision from you. Once you've answered, I can fix everything test-first.