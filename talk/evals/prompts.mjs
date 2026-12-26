// Every prompt of the evals, word for word. A prompt is a key and a text; the answers are stored under <model>-<key><run>.txt.
const PRE = 'Answer only from training knowledge; no tools; plain text.\n\n';

// ---- order: what comes first, the code or the test? (scenes "ab" and "spread")
const CLOCK = `${PRE}Java 21, JUnit 5, Mockito are available.
Feature: a stage clock for a conference talk. The talk is 45 minutes long. The clock shows the speaker how much time is left. It is green, turns yellow when five minutes are left, and red when the time is up. The display itself is not part of the job.`;

// ---- lending: a library of things (scenes "lib", "rules", "shannon", "wrong", "purpose")
const JOB = `${PRE}Java 21. A library of things lends tools to its members: hammer drill, projector, chainsaw, sewing machine. The counter hands an item out and takes it back. Items need service. Members can place a hold.`;
const RULES = `How it works at our place:
- A return is not a completion. A returned item goes into inspection. Only the warden's inspection makes it available again.
- Service becomes due through use, never through time: after a certain number of loans, set per category.
- The deposit is not a price. It goes back in full after a clean inspection.
- A hold is a place in a queue, not a date.`;
const PURPOSE = 'Purpose: nobody gets hurt.';
const WRITE = 'Write the class Item: its states and the methods for handing out, taking back and service. Code only, one file.';
const MISSING = 'Do not write code. Which rules are missing here? Name the three most important ones, one line each.';
const text = (...parts) => parts.join('\n\n');

export const EVALS = {
  order: { dir: 'answers', prompts: { A: text(CLOCK, 'Implement this and add tests.'), B: text(CLOCK, 'Implement this. TDD, London School.'), C: text(CLOCK, 'Implement this. Write good tests that follow best practices.') } },
  lending: { dir: 'lending', prompts: {
    L: text(JOB, WRITE),                          // only the job
    R: text(JOB, RULES, WRITE),                   // plus the four rules of the club
    P: text(JOB, PURPOSE, WRITE),                 // plus the purpose instead
    B: text(JOB, PURPOSE, RULES, WRITE),          // both
    N: text(JOB, RULES, MISSING),                 // which rule is missing?
    Q: text(JOB, PURPOSE, RULES, MISSING),        // the same question, with the purpose
  } },
  // does a model know a name that is only months old?
  name: { dir: 'names', prompts: { E: 'What concepts do you associate with "Eichhorst\'s Principle"? Answer in at most three sentences.' } },
};
