// 45 real answers: three models (Haiku 5.5, Sonnet 5.6, Opus 5.6), three runs each, five prompts.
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
// where the 27 clocks of A, B and C get the time from: [stopwatch, wall clock] per model
export const SOURCE = [[2, 7], [7, 2], [3, 6]];
// how many clocks know the end of the slot once the job names its purpose, per model, out of three
export const PURPOSE = [0, 3, 3];
