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
