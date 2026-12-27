# Library of things: how we work

Java 21, Gradle, JUnit 5. Run `gradle --offline test`.

## Spec (docs/spec.adoc)
- Use cases: fully dressed, according to Cockburn
- Business rules: EARS syntax, one numbered list (BR-1, BR-2, …)
- Acceptance criteria: Gherkin. Each scenario names the rule it proves.

## Implementation
- TDD, London School. Each test names the rule it proves.

## Done means
1. All tests are green.
2. Every review finding is fixed or answered.
3. The spec says what the code does.
