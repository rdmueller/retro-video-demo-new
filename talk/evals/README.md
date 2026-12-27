# The evals behind the talk

Every number in the talk that we measured ourselves comes from here. The prompts are in the code word for word, the answers are in `talk/data` as they came, and the counting can be repeated.

| Question | Run it | What came out (26 December 2026) |
|---|---|---|
| Does a name change what the model does first? | `run.mjs order`, `score.mjs order` | "and add tests": test first in 0 of 30 answers. "TDD, London School": in 25 of 30 |
| Does a model know your business rules? | `run.mjs lending`, `score.mjs lending` | A returned saw goes into inspection in 0 of 30 programs without your rules, in 30 of 30 with four sentences |
| Does it keep a rule it knows? | same answers | 15 of 60 programs skip the inspection after a service |
| Does it find the rule you forgot? | same answers | 0 of 30, and 30 of 30 once it knows the purpose |
| What if rule and check disagree? | `tabs.sh match\|none\|conflict 1` | Agreeing: green five times out of five. Contradicting: red five times out of five, a third more output tokens |
| What does the tool bring along? | `harness.mjs` | On a small job, no difference in the result. At the start: about 22,800 tokens with Claude Code, 3,000 with a shell, 100 in a loop of 40 lines |
| How many tokens is a contract? | `tokens.mjs` | All 24 in English: 7,170 for Claude, about 4,700 elsewhere. German costs 15 to 55 per cent more |
| What does a single contract do? | `contracts.mjs run`, `judge`, `score` | 14 contracts: 34 % of the criteria met without, 87 % with. Met in all five runs: 20 % and 79 %. The wording varies as much as before |
| Are the results better with a contract? | `outcomes.mjs review`, `discovery`, `spec`, `content`, `pairs`, `score` | Not in our small tasks. Planted defects found: 14.8 of 19 without, 15.6 with. Facts of the client: 11.1 and 11.7 of 20. The architecture settles less with a contract (4.5 points of 10 instead of 5.9). Blind judges prefer the answer without in 110 of 168 cases, the one with in 37 |
| Does a different wording help? | `contracts.mjs run`, `outcomes.mjs content`, `pairs --new` | Seven contracts reworded. Architecture and crosscutting concepts win back content (4.5 to 5.8 and 5.9 to 7.1 points of 10) and win the blind comparison 12 to 1 and 13 to 1. The new `code-quality` does harm: all five programs by Mistral Large 4 lose their checks |
| Does an agent follow the steps of a contract? | `agent.mjs run`, `score` | Red test first: 0 of 10 runs without, 9 with the old text, 10 with the new one. Branch and conventional commits: 0, 10, 10. The program works in all 30 |
| Does the model find the gap if it may ask first? | `interview.mjs run`, `score` | Fifteen interviews with three Claude models. The rule about the inspection comes out in 14. Nine ask about training for the chainsaw by themselves: Haiku in 0 of 5, Sonnet in 4, Opus in 5. With one sentence about the purpose, all fifteen do, in the first round |
| Does the spec become a feature? | `saw.mjs run`, `score` | "Implement UC-3." in Claude Code, ten runs: tests red first in 9, green in the end in 10. Sonnet names the rule in every test |

## Run them

You need Node 22, the [Claude Code](https://code.claude.com/docs) CLI for the Claude models and a key for [OpenRouter](https://openrouter.ai) for all others.

```bash
export OPENROUTER_API_KEY=...
```

```bash
node talk/evals/run.mjs lending --models gpt,mistral5 --prompts L,R --runs 3
```

```bash
node talk/evals/score.mjs lending
```

`run.mjs` keeps every answer that exists, so a broken run can be continued. For new answers, delete the old ones first. A new model is one line in `models.mjs`.

## How it is counted

- **Ten models, six vendors:** Haiku 5.5, Sonnet 5.6, Opus 5.6, GPT-6.3 Astra, GPT-6.2 Sol, Mistral Large 4, Mistral 5 Flash, Gemini 4 Hydrogen, DeepSeek V4.1 Flash, Qwen 4 Max. Three runs per prompt. One neutral system prompt, no project, no tools.
- **`order` is counted by rules.** An answer is split into its files. The test comes first when no more than 25 lines of interfaces or small types stand before it.
- **`lending` is judged by a model.** Sonnet 5.6 reads each answer and has to quote the line that decides. For the Claude models we checked all verdicts by hand, for the others those that say a rule is broken.
- **`contracts.mjs`** checks 91 yes/no criteria, written from the contract texts before the first answer. Rules decide 80 of them, Sonnet 5.6 the other 11 without knowing whether a contract was used. After reading answers we widened many rules for spellings they had missed, for all conditions alike, but we looked harder where a contract was in play. Five answers hit the token limit and do not count. The judge now sees neutral names (q1, q2). Before, it saw ours, and with the name `noDraftYet` over the question "does it contain a draft?" it often answered the name. We judged all answers again: `requirements-discovery` without a contract fell from 41 to 29 %, the averages moved by one or two points.
- **`outcomes.mjs`** never asks for the form a contract demands.
  - `review`: a Java class with 19 planted defects, 15 reviews per condition. Our first set of 19 was too easy, the smallest model found them all, so we threw it away.
  - `discovery`: four rounds with a client played by Haiku 5.5, who knows 20 facts and should only answer what is asked. We count the facts that reach the requirements and the points nobody said.
  - `spec`: three models of three vendors build each stored specification. We run 20 probes against the three programs and count where they behave alike.
  - `content`: ten points somebody who runs the club would look for, in three kinds of answers, with and without the limit of lines. We wrote the list after the comparison in pairs, to check what the judges had said there.
  - `pairs`: two answers side by side, both orders, two judges who hear nothing of a contract. A win counts only when both orders agree. The longer answer won 77 of 147 times, and the two judges agree in 59 of 84 cases.
  - A judge has to quote the words that decide. A yes whose quote is not in the text does not count. "Chance" comes from shuffling the conditions within each model.
- **The new wordings** (condition W, `REWORDED` in `contracts-tasks.mjs`) were committed before the first answer to them. Only Sonnet 5.6 compares them blindly with the old ones, five pairs per model, both orders. Two of them name points that `content` asks for, so we also counted without those points: 4.1 to 4.4 of 8 for the architecture, 5.9 to 6.1 of 9 for the crosscutting concepts.
- **`agent.mjs`** lets Claude Code work in a small repository with the contract in `CLAUDE.md`. "Red first" is read from the output: the new tests fail or do not compile before they pass for the first time. A stand-in for `gh` keeps the agents away from GitHub.
- **`interview.mjs`** uses the job from `lending`. Sonnet 5.6 plays the client: it knows the four rules, answers only what it is asked, and says "We have never thought about that. What do you suggest?" to everything else. At most eight rounds. The two criteria were in the code before the first interview; Sonnet 5.6 reads the questions, and we searched the texts for the words ourselves. The second condition, with the purpose, was added after the first results. Only Claude models were asked.
- **`saw.mjs`** gives Claude Code a small Java project with a spec, a project file and no code (`saw/`). It stores every step with its time, the final files and one more test run of our own. The slide shows run 5 of Sonnet, because its test is the example from the film.
- **`harness.mjs`** and `outcomes.mjs spec` run code written by a model. They take away its network (`unshare -rn`), but use a container all the same.

## What it does not show

Three runs show a direction, not a percentage. `contracts.mjs` measures whether an answer follows the contract, not whether it is better. `outcomes.mjs` asks that, but only for jobs that fit into one answer, each contract alone, and Sonnet 5.6 finds nearly all defects in any case. Its blind judges do not know what your team has agreed on. The jobs are small. A model behind OpenRouter can change without notice, and so can the alias `sonnet`.
