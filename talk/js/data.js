// 45 real answers: three models (Haiku 5.5, Sonnet 5.6, Opus 5.6), three runs each; the other models of the comparison are in data/answers.
// Every answer is a run of lines: t = test, c = code. Prose is left out. How it was measured: see sources.html.
export const MODELS = ['Haiku 5.5', 'Sonnet 5.6', 'Opus 5.6'];
export const PROMPTS = { A: 'Implement this and add tests.', B: 'Implement this. TDD, London School.', C: 'Implement this. Write good tests that follow best practices.' };
export const STRIPS = {
  A: ['c67t145', 'c60t94', 'c64t109', 'c37t45', 'c44t49', 'c47t51', 'c47t53c3', 'c48t42', 'c42t50'],
  B: ['t50c57', 't81c55', 'c12t71c30', 't69c74', 't80c63', 't55c64', 't48c47t30c30', 't38c43t30c29', 't22c16t16c30t20c29'],
  C: ['c106t150', 'c108t131', 'c108t131', 'c31t51', 'c43t61', 'c41t48', 'c39t75c3', 'c52t58', 'c47t58'],
  D: ['t170c136', 't188c143', 'c23t171c117', 't181c153t102c174', 't251c200', 't262c223', 't252c171', 't189c132t26c27t55c38t17c26', 't236c182'],
  P: ['c59t114', 'c48t96', 'c65t104', 'c35t29', 'c28t37', 'c28t39', 'c28t35', 'c37t41', 'c43t47'],
};
// Ten models, three runs each, in the order of the scene spread: 1 = the test comes first (node talk/evals/score.mjs order)
export const FIRST = { C: '000000000000000000000000000000', B: '111111111111111111111011000011' };
// The same ten models in the experiments with the library of things. service: of six programs that knew the rule, how many keep it after a service, too.
// purpose, both: of three programs, how many ask for training when only the purpose is given, or the rules and the purpose. A test compares this with the stored answers.
export const TEN = [
  { id: 'haiku', name: 'Haiku 5.5', maker: 'Anthropic', service: 6, purpose: 0, both: 0 }, { id: 'sonnet', name: 'Sonnet 5.6', maker: 'Anthropic', service: 5, purpose: 2, both: 0 }, { id: 'opus', name: 'Opus 5.6', maker: 'Anthropic', service: 6, purpose: 3, both: 0 },
  { id: 'astra', name: 'GPT-6.3 Astra', maker: 'OpenAI', service: 6, purpose: 2, both: 0 }, { id: 'gpt', name: 'GPT-6.2 Sol', maker: 'OpenAI', service: 6, purpose: 0, both: 0 },
  { id: 'mistral', name: 'Mistral Large 4', maker: 'Mistral', service: 1, purpose: 0, both: 0 }, { id: 'mistral5', name: 'Mistral 5 Flash', maker: 'Mistral', service: 6, purpose: 0, both: 0 },
  { id: 'gemini', name: 'Gemini 4 Hydrogen', maker: 'Google', service: 0, purpose: 2, both: 0 }, { id: 'deepseek', name: 'DeepSeek V4.1 Flash', maker: 'DeepSeek', service: 6, purpose: 0, both: 0 }, { id: 'qwen', name: 'Qwen 4 Max', maker: 'Alibaba', service: 3, purpose: 3, both: 3 },
].map((m, i) => ({ ...m, first: [...FIRST.B].slice(i * 3, i * 3 + 3).filter((x) => x === '1').length }));

// thirty programs that knew the four rules, and how many of them ask for training before they hand out the saw
export const UNASKED = { yes: 0, of: 30 };
// the same job with the four rules and the purpose: how many of the programs demand training by themselves
export const BUILT = { yes: 3, of: 30 };

// the architecture contract with the names of its anchors only: answers with the arc42 chapters, with an ADR as Nygard has it, and with a diagram in PlantUML
export const NAMED = { arc42: 15, nygard: 15, c4: 0, of: 15 };

// fifteen interviews about the lending job: how often the rule about the inspection comes out, and of five interviews per model, in how many it asks about training by itself, without and with the purpose
export const ASKED = { of: 15, rule: 14, models: [['Haiku 5.5', 0, 5], ['Sonnet 5.6', 4, 5], ['Opus 5.6', 5, 5]] };
// the run on the slide (data/saw/sonnet-5.json): how many tests, and after how many seconds all of them are red and green
export const RUN = { tests: 17, red: 50.5, green: 63.3 };
// Claude Code in a small project (data/agent): in how many runs the test came first, without a contract and with one
export const STEPS = { of: 10, without: 0, contract: 10 };
// how many per cent more tokens the 24 contracts need in German, for Claude (data/tokens.txt)
export const TOKENS = 55;

// single contracts measured: id, words, criteria met in per cent without / with the names of the anchors only / with the contract, and met in all five runs of a model without / with it
export const CONTRACTS = [
  ['crosscutting-concepts', 86, 3, null, 100, 0, 100],
  ['architecture-documentation', 94, 4, 61, 99, 0, 95],
  ['specification', 159, 13, 49, 99, 8, 96],
  ['explaining-teaching', 365, 19, 38, 100, 17, 100],
  ['implement-next', 180, 8, 53, 80, 0, 75],
  ['documentation-style', 56, 43, null, 100, 33, 100],
  ['requirements-discovery', 191, 29, 24, 82, 17, 72],
  ['backlog-management', 42, 30, null, 83, 10, 62],
  ['vertical-slicing', 87, 34, null, 82, 11, 78],
  ['simple-explanation', 28, 29, null, 59, 13, 53],
  ['concise-response', 27, 67, 80, 91, 44, 83],
  ['layer-boundaries', 36, 77, null, 100, 67, 100],
  ['writing-style', 284, 61, null, 78, 33, 62],
  ['code-quality', 23, 65, null, 59, 33, 33],
];

// are the results better? id, without / with the names of the anchors only / with the contract, and the chance of such a difference if the contract did nothing
export const OUTCOMES = [
  ['found', 14.8, 15.2, 15.6, 0.05],
  ['facts', 11.1, 12, 11.7, 0.58],
  ['invented', 9.1, 8.7, 6.4, 0.15],
  ['same', 92, 94, 97, 0.67],
  ['architecture-documentation-limit', 5.9, null, 4.5, 0.004],
  ['crosscutting-concepts-limit', 6.6, null, 5.9, 0.11],
  ['layer-boundaries-limit', 6.9, null, 5.9, 0.01],
  ['architecture-documentation-free', 7.4, null, 6.2, 0.04],
  ['crosscutting-concepts-free', 7.7, null, 7.6, 1],
  ['layer-boundaries-free', 8.4, null, 7.3, 0.15],
];

// seven contracts reworded: id, answers that do what the new wording is after with the old and with the new text as [yes, of], and wins in the blind comparison old : new. implement-next is an agent at work
export const REWORDED = [
  ['crosscutting-concepts', [0, 15], [15, 15], [1, 13]],
  ['architecture-documentation', [6, 14], [15, 15], [1, 12]],
  ['backlog-management', [9, 15], [14, 15], [7, 7]],
  ['requirements-discovery', [3, 15], [12, 15], [11, 1]],
  ['implement-next', [9, 10], [10, 10], [7, 3]],
  ['simple-explanation', [3, 15], [12, 15], [14, 0]],
  ['code-quality', [0, 15], [14, 15], [11, 3]],
];
