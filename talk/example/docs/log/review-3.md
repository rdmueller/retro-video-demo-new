**UC-1 isn't done yet: I found two major and five minor issues.** All tests are green, and the code follows the rules as written. Both major findings are gaps in the rules themselves, so they need your decision. I changed nothing.

I inspected the spec, ADRs, code and tests by reading. Trying edge cases on a running server was blocked by permissions, so the findings below come from the code and existing tests.

## Major

**1. The mail for a taken-back change doesn't say what it is** (BR-7, BR-8, `ChangeAbstract.java:78`)
- When Ada takes back a late change, the committee gets a mail with "Old" as both the old and the new abstract.
- It doesn't mention the earlier request, so it looks like a mistake and the committee may still act on that request.
- The test `takeBackLateChange` expects exactly this mail.

**2. After a deadline extension, a late change can be swallowed** (BR-4, `FileChangeRequests.java:34`)
1. Ada requests "A" late.
2. The deadline is extended, and Ada saves "B" on time.
3. The new deadline passes, and Ada submits "A" again.

"A" equals the latest request, so nothing is stored or mailed, yet Ada is told it was received. The committee only has a request that is older than "B".

## Minor

| # | Finding | Fix |
|---|---|---|
| 3 | **Shared token hash:** two speakers can have the same one. The server starts anyway and picks either speaker, possibly a different one after a restart (`Tokens.java:21`, `:37`). | Refuse to start; extend BR-13. |
| 4 | **Request time limit:** `Main.java:25` sets 10 seconds for sending a request. The spec doesn't mention it and no test covers it. | Add it to the HTTP section and test it. |
| 5 | **Trailing line breaks:** the mail drops them (`OutboxMailer.java:84`). If only those changed, both texts look the same. | Keep empty lines at the end when quoting. |
| 6 | **ADR 2 matrix:** JSON gets +1 for readable multi-line text, but JSON also escapes line breaks. | Score it 0. JSON's total becomes -1, which supports your decision. |
| 7 | **`bearer` in lower case:** it gets a 401, although HTTP scheme names are case-insensitive (`Tokens.java:33`). | Ignore case. |

## OWASP Top 10 (2025)
- **Authentication:** findings 3 and 7.
- **Insecure design:** finding 2. The missing request limit is accepted in ADR 4.
- **Access control, injection, logging, error handling:** no findings. Talk IDs can't escape the data directory, mail headers are protected, tokens aren't logged, and 500 answers give no details.
- **Cryptography, configuration:** plain HTTP and unsalted hashes are accepted in ADR 3 while the server is local.
- **Supply chain, integrity:** there are no runtime dependencies. I didn't scan the test dependencies for known vulnerabilities.

## Your decisions
1. **What should the mail for a taken-back change say?** I recommend that it state that the speaker withdraws the earlier request, and quote that request's text.
2. **When does a repeated late change count as new?** I recommend that it does if the abstract has been saved since the latest request. This means storing the time of the last save with the talk.

Once you've decided, I can fix all seven test-first and update the spec and ADR 2.