// 36 real answers: three models (Haiku 5.5, Sonnet 5.6, Opus 5.6), three runs each, four prompts.
// Every answer is a run of lines: t = test, c = code. Prose is left out. How it was measured: see sources.html.
export const MODELS = ['Haiku 5.5', 'Sonnet 5.6', 'Opus 5.6'];
export const PROMPTS = { A: 'Implement this and add tests.', B: 'Implement this. TDD, London School.', C: 'Implement this. Write good tests that follow best practices.' };
export const STRIPS = {
 "A": [
  "c102t104",
  "c100t109c2",
  "c111t131c1",
  "c108t105",
  "c89t91c1",
  "c80t83",
  "c112t100",
  "c131t117",
  "c119t116"
 ],
 "B": [
  "t27c2t16c2t3c2t7c2t3c62",
  "c1t80c82",
  "c1t85c89t20c8",
  "c1t87c53t16c17",
  "t57c51t18c18",
  "t24c10t6c1t7c1t8c1t9c37t11c16",
  "t20c22t4c1t16c5t3c1t3c33t11c29",
  "c1t53c53t16c14t17c19",
  "t18c21t4c1t9c1t3c30t9c7t13c15"
 ],
 "C": [
  "c95t114",
  "c138t162",
  "c113t176",
  "c144t145",
  "c141t125",
  "c122t115",
  "c76t94",
  "c103t108",
  "c96t117"
 ],
 "D": [
  "t149c98",
  "t174c114",
  "c114t181",
  "t137c78",
  "t198c112",
  "t133c107",
  "c1t167c118",
  "t173c117",
  "c89t144c2"
 ]
};
// what the 27 runs of A, B and C did with a change that arrives exactly at the deadline: [on time, too late] per model
export const INSTANT = [[3, 6], [7, 2], [1, 8]];
// what the finished example program answered and wrote on 25 December 2026
export const MAIL = {
  de: { answer: 'Your change request was received.', to: 'pc@example.org', date: 'Fri, 25 Dec 2026 09:08:52 GMT', title: 'Vom Spec zum Feature: Spec-Driven Agentic Coding mit semantischen Ankern', old: 'Ich pflege einen offenen Katalog mit 237 solcher Anker.', now: 'Ich pflege einen offenen Katalog mit 280 solcher Anker.' },
  en: { answer: 'Your change request was received.', to: 'pc@example.org', date: 'Fri, 25 Dec 2026 09:08:52 GMT', title: 'From Spec to Feature: Spec-Driven Agentic Coding with Semantic Anchors', old: 'I maintain an open catalogue of 237 such anchors.', now: 'I maintain an open catalogue of 280 such anchors.' },
};
