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
| What does a single contract do? | `contracts.mjs run`, `judge`, `score` | 14 contracts: 35 % of the criteria met without, 86 % with. Met in all five runs: 21 % and 78 %. The wording varies as much as before |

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
- **`contracts.mjs`** checks 91 yes/no criteria, written from the contract texts before the first answer. Rules decide 80 of them, Sonnet 5.6 the other 11 without knowing whether a contract was used. After reading answers we widened many rules for spellings they had missed, for all conditions alike, but we looked harder where a contract was in play. Five answers hit the token limit and do not count.
- **`harness.mjs`** runs commands typed by a model. It takes away their network (`unshare -rn`), but use a container all the same.

## What it does not show

Three runs show a direction, not a percentage. `contracts.mjs` measures whether an answer follows the contract, not whether it is better. The jobs are small. A model behind OpenRouter can change without notice, and so can the alias `sonnet`.
