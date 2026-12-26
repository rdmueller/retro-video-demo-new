# <Project>: how we work

<Language, build tool, test framework in one line>. Run `<test command>`.

## Our own words, the same in every project
- "<Operations manual>" means: <who is on call, who decides on a restore, whom the customer calls>

## Requirements
Clarify with the Socratic Method: at most three questions at a time, MECE.
Ask me for decisions. Look up facts yourself.

## Spec (docs/spec.adoc)
- Use cases: fully dressed, according to Cockburn
- Business rules: EARS syntax, one numbered list (BR-1, BR-2, …)
- Acceptance criteria: Gherkin. Each scenario names the rule it proves.

## Architecture (docs/adr/)
- ADRs according to Nygard, with a three-point Pugh matrix

## Implementation
- TDD, London School. Each test names the rule it proves.
- Conventional Commits

## Review, in a fresh session
- Fagan Inspection
- OWASP Top 10

## Done means
1. All tests are green.
2. Every review finding is fixed or answered.
3. Spec and ADRs say what the code does.
