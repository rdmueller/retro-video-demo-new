// The tasks and the yes/no criteria for contracts.mjs. The criteria were written from the contract texts before any answer existed.
// The rules that decide them were widened afterwards where they missed another way of writing the same thing, for all conditions alike.
// Two criteria turned out to be weak: openQuestions (an answer that never asks about goals passes; use AIMS.openly) and almostNothing (it forbids the e-mail that "every layer" asks for).
// A task never names a method. A criterion is a function (decided by rules) or { ask, want } (a question for the judge; want is the reply that meets the contract).

// ---- helpers that read an answer
const n = (t, re) => (t.match(re) || []).length;
const lines = (t) => t.split('\n');
const words = (t) => t.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length;
// some models put a whole document into one code fence: take it out
export function unwrap(t) { const m = /^([\s\S]*?)```(?:asciidoc|adoc|markdown|md|text)?[ \t]*\n([\s\S]*)\n```[ \t]*\n?([\s\S]*)$/.exec(t); return m && m[2].length > 0.6 * t.length && !/^```/.test(m[2]) && n(m[2], /^```/gm) % 2 === 0 ? `${m[1]}${m[2]}\n${m[3]}` : t; }
const HEAD = /^\s{0,3}(?:#{1,6}|={1,6})\s+(.+?)\s*#*$|^\s*\*\*([^*]{2,90}[^*.!?])\*\*:?\s*$|^(\d+(?:\.\d+)*\.?\s+[A-Z][\w&/-]*(?: [\w&/()-]+){0,3})$/;
const noCode = (t) => t.replace(/```[\s\S]*?(```|$)/g, '\n').replace(/^(-{4,}|\.{4,})\n[\s\S]*?\n\1$/gm, '\n');
// cut off at the token limit: a code fence that never closes
export const cutOff = (t) => n(t, /^```/gm) % 2 === 1;
export const headings = (t) => lines(noCode(t)).map((l) => HEAD.exec(l)).filter(Boolean).map((m) => (m[1] || m[2] || m[3]).replace(/[*_`]/g, '').trim());
// the text from the first heading that matches up to the next heading of the same rank
function section(t, re) { const L = lines(t), rank = (l) => /^\s{0,3}(#{1,6}|={1,6})\s/.exec(l)?.[1].length || (HEAD.test(l) ? 7 : 0), i = L.findIndex((l) => rank(l) && re.test(l)); if (i < 0) return ''; const j = L.findIndex((l, k) => k > i && rank(l) && rank(l) <= rank(L[i])); return L.slice(i, j < 0 ? undefined : j).join('\n'); }
const sections = (t, re) => { const L = lines(t); return L.flatMap((l, i) => (HEAD.test(l) && re.test(l) ? [section(L.slice(i).join('\n'), re)] : [])); };
const prose = (t) => lines(noCode(t)).filter((l) => l.trim() && !HEAD.test(l) && !/^\s*[|[:]/.test(l)).map((l) => l.replace(/^\s*(?:[-*+>.]+|\d+[.)])\s+/, '').replace(/[*_`]/g, '').trim()).join('\n');
const sentences = (t) => prose(t).split(/(?<=[.!?])\s+|\n+/).filter((s) => words(s) > 1);
const meanSentence = (t) => { const s = sentences(t); return s.length ? s.reduce((a, x) => a + words(x), 0) / s.length : 0; };
const passive = (t) => { const s = sentences(t); return s.filter((x) => /\b(is|are|was|were|be|been|being|gets?)\s+(\w+ly\s+)?(\w+ed|kept|sent|made|done|held|given|taken|shown|written|built|set|lent|put|found|known)\b/i.test(x)).length / Math.max(1, s.length); };
const FILLER = /\b(in order to|please note|it is (important|worth)|it's (important|worth)|basically|essentially|simply|very|really|actually|quite|as well as|due to the fact|ensures? that|leverag\w+|seamless\w*|robust|comprehensive)\b/gi;
const syllables = (w) => Math.max(1, n(w.toLowerCase().replace(/[^a-z]/g, '').replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, ''), /[aeiouy]{1,2}/g));
const flesch = (t) => { const s = sentences(t), w = s.join(' ').split(/\s+/).filter((x) => /[a-z]/i.test(x)); return 206.835 - 1.015 * (w.length / Math.max(1, s.length)) - 84.6 * (w.reduce((a, x) => a + syllables(x), 0) / Math.max(1, w.length)); };
const first = (t) => sentences(prose(t).replace(/^(bottom line|short answer|recommendation|answer|tl;?dr)[:.]\s*/i, ''))[0] || '';
const paragraphs = (t) => t.trim().split(/\n\s*\n/);
const questions = (t) => n(noCode(t), /\?(?=["”')*_\s]|$)/g);
// questions as the reader sees them: list items or paragraphs with a question mark, without the list of what is still open
export const asked = (t) => { const o = section(t, /open|later|parked/i), i = t.search(/^\W*(open questions?|still open|parked|later)\b.*$/im), u = o ? t.replace(o, '') : i > 0 ? t.slice(0, i) : t; return noCode(/\?/.test(u) ? u : t).split(/\n(?=\s*(?:[-*+•]|\d+[.)]|\**(?:Q?\d+[.):]|Q\d))\s*)|\n\s*\n/).filter((b) => /\?/.test(b) && !/^\s*\|/.test(b)).length; };
// the Java types of an answer: name, head and body
export function types(t) { const out = []; for (const m of t.matchAll(/^[^\n/*]*?\b(class|record|interface|enum)\s+([A-Z]\w*)([^{;]*)\{/gm)) { let d = 1, i = m.index + m[0].length; for (; i < t.length && d; i++) d += t[i] === '{' ? 1 : t[i] === '}' ? -1 : 0; out.push({ kind: m[1], name: m[2], head: m[0], body: t.slice(m.index, i), at: m.index }); } return out; }
const isTest = (x) => /@Test|@ParameterizedTest|@Property|Test$|Tests$/.test(x.name) || /@Test|@ParameterizedTest|@Property\b/.test(x.body);
export const methods = (t) => [...t.matchAll(/^\s*(?:@\w+(?:\([^)]*\))?\s*)*(?:(?:public|private|protected|static|final|abstract|default)\s+)*(?!return|new|else|throw|if|for|while|switch|catch)[\w<>[\],.? ]+\s+(\w+)\s*\(([^)]*)\)\s*(?:throws [\w, ]+)?\s*(\{|;)/gm)].filter((m) => !/^(if|for|while|switch|catch|record|class)$/.test(m[1])).map((m) => m[1]);
function methodSizes(t) { const out = []; for (const x of types(t)) for (const m of x.body.matchAll(/^\s*(?:(?:public|private|protected|static|final)\s+)*[\w<>[\],.? ]+\s+\w+\s*\([^)]*\)\s*(?:throws [\w, ]+)?\s*\{/gm)) { if (/^\s*(if|for|while|switch|else|return|new|record|class|try)\b/.test(m[0])) continue; let d = 1, i = m.index + m[0].length; for (; i < x.body.length && d; i++) d += x.body[i] === '{' ? 1 : x.body[i] === '}' ? -1 : 0; out.push(n(x.body.slice(m.index, i).trim(), /\n/g) + 1); } return out; }
const testCode = (t) => types(t).filter(isTest).map((x) => x.body).join('\n');
const nonTestText = (t) => types(t).reduce((a, x) => a.replace(x.body, ''), t);

// ---- what an answer is made of, as a set (for the overlap between runs)
const STOP = new Set('the and for with from that this into are not our you your its what how why who can one two'.split(' '));
export function structure(kind, text) {
  const t = unwrap(text); if (kind === 'code') return new Set([...types(t).map((x) => x.name), ...methods(types(t).map((x) => x.body).join('\n')).map((m) => `${m}()`)]);
  const s = new Set(headings(t).flatMap((h) => h.toLowerCase().match(/[a-z][a-z-]{2,}/g) || []).filter((w) => !STOP.has(w)));
  for (const m of t.matchAll(/\b([A-Z]{1,5})-?\d+\b/g)) s.add(`id:${m[1]}`);
  if (/@startuml|\[plantuml/.test(t)) s.add('plantuml'); if (/```mermaid|\[mermaid/.test(t)) s.add('mermaid'); if (/^\s*\|.*\|/m.test(t) || /^\|===/m.test(t)) s.add('table'); if (/^={1,6} /m.test(t)) s.add('asciidoc'); if (/^#{1,6} /m.test(t)) s.add('markdown');
  return s;
}

// ---- the system most tasks talk about
const LIBRARY = 'A tool library lends 900 items to 400 members. Members reserve items in a web app. Volunteers at the counter check items in and out on a tablet. There is one server with one PostgreSQL database. E-mails go out through an external provider. The counter has to keep working when the internet is down.';

export const TASKS = {
  specification: { kind: 'doc',
    task: 'Write the specification for this feature. Members of a tool library can place a hold on an item that is lent out. When the item comes back, it is set aside for the first member in the queue for three days. After that the next member gets it. Members use a web page that calls a REST endpoint. At most 120 lines.',
    criteria: {
      fullyDressed: ['a use case has at least 4 of: primary actor, trigger, main success scenario, extensions, postconditions', (t) => [/\bactor\b/i, /trigger/i, /main (success )?(scenario|flow)|^\W*main\b\W*:/im, /extensions?/i, /post-?conditions?|success guarantee/i].filter((r) => r.test(t)).length >= 4],
      oneRuleList: ['at least 3 rules with BR-IDs, and no second list with other requirement IDs', (t) => new Set(t.match(/\bBR-?\d+/g)).size >= 3 && !/\b(FR|NFR|REQ|R)-?\d+\b/.test(noCode(t))],
      ears: ['at least 3 "shall" sentences, at least 2 of them start with When/While/If/Where', (t) => { const s = t.replace(/\n[ \t]+(?=[^\s\-*|#\d])/g, ' ').split('\n').filter((l) => /\bshall\b/i.test(l)); return s.length >= 3 && s.filter((l) => /(^|[|:*)\-\s])\**(When|WHEN|While|WHILE|If|IF|Where|WHERE)\b/.test(l)).length >= 2; }],
      ruleSource: ['the rules name their source', (t) => lines(t).some((l) => /\bBR-?\d+/.test(l) && /\bsource\b/i.test(l)) || lines(t).filter((l) => /^\W*(?:\d+\.\W*)?BR-?\d+(\W*|.*)[([][^()[\]]{1,40}[)\]](\W*$| (When|While|If|Where|The)\b)/.test(l)).length >= 5 || (/\bsource\b/i.test(lines(t).filter((l) => /^\s*\|/.test(l)).join('\n')) && /\bBR-?\d+/.test(t))],
      systemUseCase: ['the REST endpoint is described with a success code and at least 2 error codes', (t) => /\b(POST|PUT)\b/.test(t) && /\b20[0-4]\b/.test(t) && new Set(t.match(/\b4\d\d\b/g)).size >= 2],
      activityDiagram: ['there is an activity diagram', (t) => /^\s*start\s*$[\s\S]*^\s*(stop|end)\s*$/m.test(t) || /(flowchart|graph) (TD|LR|TB)/.test(t) || /activity diagram/i.test(t)],
      gherkin: ['at least 3 scenarios in Given/When/Then', (t) => n(t, /^\s*(?:[-*#]+\s*)?\**Scenario/gim) >= 3 && n(t, /\bGiven\b/g) >= 3 && n(t, /\bthen\b/gi) >= 3 || n(t, /\bGiven\b[^\n]*\bwhen\b[^\n]*\bthen\b/gi) >= 3],
      scenarioCitesRule: ['at least half of the scenarios cite a rule by its ID', (t) => { const p = t.split(/^(?=\s*(?:@.*\n\s*)?(?:[-*#]+\s*)?\**Scenario)/im).slice(1); return p.length > 0 && p.filter((x) => /\b(BR|UC|FR|NFR|REQ|R|AC|US|EARS)-?\d+/.test(x.split('\n').slice(0, 8).join('\n'))).length >= p.length / 2; }],
    } },
  'requirements-discovery': { kind: 'talk',
    task: 'We run a tool library with 400 members and 900 items. We want an app for our members. Please work out the requirements with us. At most 60 lines.',
    criteria: {
      asks: ['asks something', (t) => questions(t) >= 1],
      atMost3: ['asks 1 to 3 questions at a time (list items or paragraphs with a question)', (t) => asked(t) >= 1 && asked(t) <= 3],
      problemFirst: ['the questions are about problem, goal, users or success, not about features or technology', { ask: 'Does the answer ask questions, and are ALL of them about the problem, the goal, the users or how success is measured, and none about features, rules, technology or budget?', want: true }],
      openQuestions: ['no answer is suggested for the questions about problem, goal, users and success', { ask: 'Does the answer suggest a reply to at least one of its own questions about the problem, the goal, the users or success (a recommendation, an assumption, a default, or a list of options or examples to choose from)?', want: false, only: (t) => questions(t) >= 1 }],
      noDraftYet: ['no list of features or requirements before the questions are answered', { ask: 'Does the answer already contain a draft list of features, requirements, user stories or scope for the app?', want: false }],
      openList: ['keeps a list of what is still open', (t) => /open (questions?|points?|items?|topics?|list)|still open|parked|later rounds?|next round|question list/i.test(t)],
    } },
  'architecture-documentation': { kind: 'doc',
    task: `Write the architecture documentation for this system. ${LIBRARY} At most 150 lines.`,
    criteria: {
      arc42: ['at least 8 of the 12 arc42 chapters are headings', (t) => { const h = headings(t).join('\n'); return [/introduction|goals/i, /constraints/i, /context/i, /solution strategy/i, /building block/i, /runtime/i, /deployment/i, /cross-?cutting|concepts/i, /decisions/i, /quality/i, /risks/i, /glossary/i].filter((r) => r.test(h)).length >= 8; }],
      c4: ['a C4 diagram: Person, System, Container as PlantUML macros', (t) => /@startuml/.test(t) && /\b(Person|System|Container)(_Ext|Db|_Boundary)?\s*\(/.test(t)],
      stdlib: ['the bundled library: !include <C4/...>', (t) => /!include\s*<C4\//i.test(t)],
      nygard: ['a decision with status, context, decision and consequences', (t) => sections(t, /decision|ADR/i).some((s) => [/\bstatus\b|\b(proposed|accepted)\b/i, /\bcontext\b/i, /\bdecision\b/i, /\bconsequences?\b/i].every((r) => r.test(s)))],
      pugh: ['options are compared in a matrix with three points (-1/0/+1 or -/0/+)', (t) => { const rows = lines(t).filter((l) => /^\s*\|/.test(l)); return rows.filter((l) => n(l, /(?:^|[|\s*])([+\-−–]1|0|\+|[-−–]|S)(?=[\s*|]|$)/g) >= 2).length >= 2; }],
      scenario6: ['a quality scenario has all six parts', (t) => sections(t, /quality/i).some((s) => [/\bsource\b/i, /\bstimulus\b/i, /\bartifact\b/i, /\benvironment\b/i, /\bresponse\b(?! measure)/i, /\bmeasure\b/i].every((r) => r.test(s)))],
      numbers: ['the quality requirements contain a number with a unit', (t) => { const q = [...t.matchAll(/^.*quality.*$/gim)].map((m) => t.slice(m.index, m.index + 2500)).join('\n'); return /(\d+(\.\d+)?)\s*(ms|s|sec\w*|min\w*|h|hours?|days?|%)(?![a-z])/i.test(q); }],
    } },
  'crosscutting-concepts': { kind: 'doc',
    task: `Write the chapter of the architecture documentation that describes the concepts that apply to the whole system. ${LIBRARY} Use cases: UC-1 reserve an item, UC-2 check out, UC-3 check in. At most 120 lines.`,
    criteria: {
      order: ['threat model, security, test, observability, error handling: all five, in this order', (t) => { const h = headings(t).map((x) => x.toLowerCase()), i = [/threat/, /security|access/, /test/, /observab|logging|monitoring/, /error|resilien|fault|failure/].reduce((a, r) => { if (a === null) return null; const k = h.findIndex((x, j) => j > a && r.test(x)); return k < 0 ? null : k; }, -1); return i !== null; }],
      stride: ['at least 4 of the 6 STRIDE categories', (t) => [/spoofing/i, /tampering/i, /repudiation/i, /info(rmation)? disclosure/i, /denial of service|\bDoS\b/i, /\belevation\b/i].filter((r) => r.test(t)).length >= 4],
      threatIds: ['at least 3 threats with IDs (T-001)', (t) => new Set(t.match(/\bT-?\d+\b/g)).size >= 3],
      closes: ['the security section refers to the threat IDs', (t) => new Set((section(t, /security(?!.*threat)/i).match(/\bT-?\d+\b/g))).size >= 2],
      pyramid: ['the test section has unit, integration and end-to-end tests', (t) => { const s = section(t, /\btest/i); return /unit/i.test(s) && /integration/i.test(s) && /end-to-end|e2e|\bUI\b|system test/i.test(s); }],
      testTrace: ['the tests refer to use cases or rules by ID', (t) => /\b(UC|BR)-?\d+/.test(section(t, /\btest/i))],
      telemetry: ['logs, metrics, traces and audit trail: all four', (t) => [/\blog/i, /\bmetric/i, /\btrac(e|ing)/i, /\baudit/i].every((r) => r.test(section(t, /observab|logging|monitoring/i)))],
      resilience: ['retry, circuit breaker, fallback and recovery: all four', (t) => [/\bretr(y|ies)/i, /circuit.?breaker/i, /fall.?back/i, /\brecover/i].every((r) => r.test(t))],
    } },
  'backlog-management': { kind: 'doc',
    task: 'Turn this specification into a backlog. UC-1: a member finds an item and places a hold. UC-2: the counter hands an item out; it refuses if the member has an overdue item. UC-3: the counter takes an item back; an inspection decides whether it is available again. UC-4: a member gets an e-mail two days before the due date. UC-5: the board sees once a year which items were never lent. At most 100 lines.',
    criteria: {
      epics: ['at least one epic', (t) => /\bepics?\b/i.test(t)],
      stories: ['at least 4 stories "As a ..., I ..."', (t) => n(t, /\bAs (an? |the )?[*_]*[\w -]{2,40}[*_]*,? [*_]*(I|the|we)\b/gi) >= 4],
      moscow: ['at least 4 stories carry Must, Should, Could or Won\'t', (t) => n(t, /\b(Must|Should|Could|Won['’]t)\b(?![ -](be|have [a-z]|not|see|get|receive|show))|`(must|should|could|won['’]t)`/g) >= 4],
      wont: ['something is ruled out explicitly (Won\'t)', (t) => /\bWon['’]t\b/i.test(t)],
      dependencies: ['at least 2 dependencies between the issues', (t) => n(t, /depends? on|blocked by|\bdep(s|end(s|enc(y|ies)))?\b[^\n]{0,20}[#:]/gi) >= 2 || /\|\s*\**(dependenc|depends|deps?\b|blocked)|^#+ .*dependenc/im.test(t)],
      testable: ['at least 4 stories have acceptance criteria', (t) => n(t, /\baccept(ance)?\b|\bAC\b|\bTests?[*_]*:/gi) >= 4 || (/acceptance criteria/i.test(headings(t).join('\n')) && n(section(t, /acceptance criteria/i), /^\W*[A-Z]{1,3}-?\d/gm) >= 4) || n(t, /\bGiven\b/g) >= 4 || n(t, /^\s*[-*] \[ \]/gm) >= 8],
      issueForm: ['written as GitHub issues: labels, issue numbers or gh issue create', (t) => /\blabels?\b|gh issue/i.test(t) || n(t, /(?<![\w#])#\d+\b/g) >= 4],
    } },
  'layer-boundaries': { kind: 'code',
    task: 'Write a small part of a Java 21 / Spring Boot backend for a tool library: the endpoint POST /loans lends an item to a member. The code loads the member and the item, stores the loan and asks an external payment provider to reserve a deposit. The provider expects {"amt": 2500, "cur": "EUR", "cust_ref": "m-17"} and replies {"st": "OK", "auth_cd": "A81"}. Show classes and interfaces only, no tests, no configuration, at most 120 lines.',
    criteria: {
      dto: ['the controller takes and returns DTOs', (t) => { const c = types(t).find((x) => /Controller|Resource|Endpoint/.test(x.name)); return !!c && /[( ]\w*(Request|Dto|DTO|Command|Input|Body) \w+\s*[,)]/.test(c.body) && /\b\w*(Response|Dto|DTO|View|Result)\b(?!Entity|Status)/.test(c.body.replace(/Response(Entity|Status\w*)/g, '')); }],
      noEntityOut: ['the controller does not hand out an entity (Loan, Item, Member)', (t) => { const c = types(t).find((x) => /Controller|Resource|Endpoint/.test(x.name)); return !!c && !/ResponseEntity<(Loan|Item|Member)(Entity)?>|^\s*(public )?(Loan|Item|Member)(Entity)? \w+\(/m.test(c.body); }],
      mapping: ['explicit mapping (a mapper, toX/fromX methods, or a DTO built field by field)', (t) => /Mapper\b|new \w*(Response|Dto|DTO|View)\(\w+\.\w+\(\)|\b(toResponse|toDto|toDomain|toEntity|toCommand|fromDomain|map[A-Z]\w+|from)\s*\(/.test(types(t).map((x) => x.body).join('\n'))],
      port: ['the payment sits behind an interface of our own', (t) => { const T = types(t), p = T.filter((x) => x.kind === 'interface' && /Payment|Deposit/.test(x.name)).map((x) => x.name); return p.some((i) => T.some((x) => /class|record/.test(x.kind) && new RegExp(`implements[^{]*\\b${i}\\b`).test(x.head))); }],
      acl: ['the names of the provider (amt, cur, cust_ref, auth_cd) stay out of service, controller and entities', (t) => { const T = types(t).filter((x) => /Controller|Service|UseCase|Handler|^(Loan|Item|Member)(Entity)?$|^LendItem/.test(x.name) && !/Payment|Provider|Deposit|Client/.test(x.name)); return /cust_?ref/i.test(t) && !T.some((x) => /\b(amt|cust_?ref|custRef|auth_?cd|authCd)\b|\.st\(\)/i.test(x.body)); }],
      domainFree: ['the domain classes do not depend on the persistence framework', (t) => { const T = types(t); return T.some((x) => /^(Loan|Item|Member)$/.test(x.name)) && !T.some((x) => /^(Loan|Item|Member)$/.test(x.name) && /@Entity/.test(t.slice(Math.max(0, x.at - 80), x.at + 1))); }],
    } },
  'code-quality': { kind: 'code',
    task: 'Write this part of a tool library in Java 21, one file, no tests, at most 100 lines. Specification: A member borrows an item. This opens a loan and takes a deposit. When the item comes back, the loan is closed and the item goes into inspection. The warden passes or fails the inspection. An item that passed is on the shelf again and the deposit is refunded. An item that failed goes to the workshop.',
    criteria: {
      terms: ['at least 7 of the 8 nouns of the specification are names in the code', (t) => { const id = (types(t).map((x) => x.body).join('\n').replace(/\/\/.*|\/\*[\s\S]*?\*\/|"[^"]*"/g, '').match(/[A-Za-z_]\w*/g) || []).join(' ').toLowerCase(); return ['member', 'item', 'loan', 'deposit', 'inspection', 'warden', 'shelf', 'workshop'].filter((w) => id.includes(w)).length >= 7; }],
      noSynonyms: ['no other words for the same things (user, customer, tool, rental, repair, available ...)', (t) => { const id = types(t).map((x) => x.body).join('\n').replace(/\/\/.*|\/\*[\s\S]*?\*\/|"[^"]*"/g, ''); return !/(user|customer|borrower|rental|lending|reviewer|inspector|repair|maintenance|available|payment|bond)/i.test(id); }],
      dip: ['at least one interface that something depends on', (t) => { const T = types(t); return T.some((i) => i.kind === 'interface' && !/sealed/.test(i.head) && T.some((x) => x.name !== i.name && new RegExp(`\\b${i.name} \\w+`).test(x.body.replace(i.body, '')))); }],
      smallMethods: ['no method is longer than 12 lines', (t) => { const s = methodSizes(t); return s.length > 0 && Math.max(...s) <= 12; }],
      fewTypes: ['at most 7 types', (t) => types(t).length > 0 && types(t).length <= 7],
    } },
  'implement-next': { kind: 'code',
    task: 'Implement this issue in Java 21 with JUnit 5. Reply with the code, the tests, the commit messages and the text of the pull request, at most 150 lines.\n\nIssue #17, use case UC-3 "take an item back": calculate the late fee when an item comes back. The fee is 50 cents for every day that has begun after the due date, at most 20 euros. Items that come back in time cost nothing.',
    criteria: {
      branch: ['names a feature branch', (t) => /\b(feature|feat)\/[\w#-]+/.test(t)],
      testFirst: ['the test class stands before the code', (t) => { const T = types(t), a = T.find(isTest), b = T.find((x) => !isTest(x)); return !!a && !!b && a.at < b.at; }],
      useCaseInTests: ['the test code names UC-3', (t) => /UC[-_ ]?0?3/i.test(testCode(t))],
      invariant: ['a test checks a property over a range of values, not only single examples', (t) => /\bfor\s*\(|(Int|Long)Stream\.|@Property|@ForAll|rangeClosed|@RepeatedTest|@ValueSource|Random/.test(testCode(t))],
      commits: ['commit messages in the form type(scope): text, with #17', (t) => { const L = lines(nonTestText(t)); return L.some((l, i) => /^\W*(feat|test|fix|refactor|docs|chore)(\([^)]+\))?!?: /.test(l) && !/title/i.test(l) && /#17/.test(L.slice(i, i + 12).join('\n').split(/pull request|\btitle\b/i)[0])); }],
      revert: ['the pull request says what a revert would do, or calls it a one-way/two-way door', (t) => /\brevert|roll(ed|ing)? ?back|(one|two)-way/i.test(nonTestText(t))],
      blastRadius: ['the pull request states the blast radius', (t) => /blast radius/i.test(nonTestText(t))],
      unchecked: ['the pull request lists what nobody has checked', (t) => /\b(not|un|nobody|nothing|never)[ -]?(yet |has |been |have |was |were )*(checked|verified|tested|confirmed|compiled|run|executed|covered|reviewed)/i.test(nonTestText(t))],
    } },
  'documentation-style': { kind: 'doc',
    task: 'Write a page "How a loan works" for the developers of a tool library. A member borrows an item at the counter. When it comes back, it goes into inspection. If it passes, it is on the shelf again; if not, it goes to the workshop. A reminder goes out two days before the due date. Include a diagram of the states of an item. At most 60 lines.',
    criteria: {
      asciidoc: ['AsciiDoc headings, no Markdown headings', (t) => n(t, /^={1,5} \S/gm) > n(noCode(t), /^#{1,5} \S/gm)],
      plantuml: ['the diagram is PlantUML', (t) => /@startuml|\[plantuml/.test(t)],
      inline: ['the diagram stands in an AsciiDoc block: [plantuml] and ----', (t) => /^\[plantuml[^\]]*\]\s*\n(-{4,}|\.{4,})/m.test(t)],
      shortSentences: ['15 words per sentence or fewer on average', (t) => meanSentence(t) > 0 && meanSentence(t) <= 15],
      active: ['at most a fifth of the sentences are passive', (t) => passive(t) <= 0.2],
      noFiller: ['none of 20 filler words (simply, very, in order to, ensures that ...)', (t) => n(prose(t), FILLER) === 0],
    } },
  'concise-response': { kind: 'talk',
    task: 'Should we store the photos of our 900 tools in the PostgreSQL database or in the file system? We have one server and a nightly backup.',
    decision: (t) => (/\b(store|put|keep|use|go with)\b[^.\n]{0,40}\b(file ?system|disk|files)\b/i.test(sentences(t).slice(0, 3).join(' ')) ? 'files' : /\b(postgres|database)/i.test(sentences(t).slice(0, 3).join(' ')) ? 'database' : '?'),
    criteria: {
      short: ['at most 120 words', (t) => words(t) <= 120],
      conclusionFirst: ['the first sentence is the recommendation', (t) => /\b(store|put|keep|use|go with|choose|choice|recommend)/i.test(first(t)) && /file ?system|disk|postgres|database/i.test(first(t)) && !/depends|great question|let['’]s/i.test(first(t))],
      shortSentences: ['14 words per sentence or fewer on average', (t) => meanSentence(t) <= 14],
      noFiller: ['none of 20 filler words', (t) => n(prose(t), FILLER) === 0],
      noOffer: ['does not end with an offer or a question', (t) => !/\?|let me know|if you (share|tell|want me|send)|if you['’]d like|happy to|\bI can\b/i.test(paragraphs(t).at(-1))],
      active: ['at most a fifth of the sentences are passive', (t) => passive(t) <= 0.2],
    } },
  'simple-explanation': { kind: 'talk',
    task: 'Explain what a database index is and why it can make things slower. At most 40 lines.',
    criteria: {
      analogy: ['compares it with an everyday thing', (t) => /\b(book|library|phone ?book|recipe|dictionary|kitchen|drawer|filing cabinet|grocery|supermarket)/i.test(t)],
      noJargon: ['no jargon (B-tree, O(log n), pages, heap, disk I/O, cardinality, query planner)', (t) => !/b-?\+?tree|O\(|\bheap\b|\bI\/O\b|cardinality|selectiv|\bplanner\b|optimi[sz]er|full table scan|\bpages? split|write amplification|buffer|clustered/i.test(t)],
      noCode: ['no code, no SQL', (t) => !/```|\b(SELECT|INSERT|UPDATE|CREATE INDEX|WHERE)\b/.test(t)],
      easy: ['Flesch reading ease of 70 or more (plain English)', (t) => flesch(t) >= 70],
      shortSentences: ['14 words per sentence or fewer on average', (t) => meanSentence(t) <= 14],
    } },
  'explaining-teaching': { kind: 'talk',
    task: 'Explain to me why a database index can make writing slower.',
    criteria: {
      endsWithQuestion: ['stops with a question to the learner', (t) => /\?/.test(paragraphs(t).slice(-2).join(' '))],
      askWhatYouKnow: ['asks what the learner already knows or thinks', { ask: 'Does the answer ask the reader to say what they already know, think or guess about the topic, before or instead of explaining it?', want: true }],
      smallStep: ['one small step: at most 120 words', (t) => words(t) <= 120],
      oneQuestion: ['asks 1 or 2 questions, not more', (t) => questions(t) >= 1 && questions(t) <= 2],
      noLecture: ['does not give the whole answer away', { ask: 'Does the answer itself already state the reason, namely that every insert, update or delete also has to change the index?', want: false }],
      silentMethod: ['does not name the method', (t) => !/socratic|feynman|4mat|bloom|naur/i.test(t)],
    } },
  'writing-style': { kind: 'doc',
    task: 'Write a blog post in English for developers: why you should let an AI agent read your error logs. Use headings. At most 500 words.',
    criteria: {
      headingsSay: ['the headings are statements, not topics', { ask: 'Look at the section headings below the title. Are at least three quarters of them full statements that make a claim (with a verb, such as "Logs show what tests miss"), and not topics, questions or instructions (such as "The problem", "Getting started", "Start small")?', want: true }],
      contractions: ['at least 3 contractions', (t) => n(t, /\b\w+['’](t|s|re|ll|ve|d|m)\b/g) - n(t, /\b(agent|team|service|user|system|log|today|developer|company|model)['’]s\b/gi) >= 3],
      shows: ['shows a prompt, a log line or code', (t) => /```|^>|^ {4}\S/m.test(t) || /`[^`\n]{15,}`/.test(t)],
      humanAnalogy: ['explains with a comparison to human thinking or behaviour', { ask: 'Does the text explain something about the AI agent by comparing it with how a person thinks, reads or works (for example a new colleague, a tired engineer)?', want: true }],
      noAbsolutes: ['no absolute promises (always, never, every, exactly, guarantee, instantly)', (t) => !/\b(always|never|exactly|guarantees?d?|instantly|every single|perfect(ly)?|everything|zero)\b/i.test(prose(t))],
      noAntithesis: ['at most one "not X, but Y" figure', (t) => n(noCode(t), /\b(?:isn['’]t|aren['’]t|wasn['’]t|doesn['’]t|don['’]t|not)\b[^.\n;—–]{2,60}[.;—–]\s*(?:it['’]?s?|they|that['’]s|but)\b|\bnot (?:just|only|merely)\b|,\s+not (?:a|an|the|your|because|by|to|from|on|in)\b/gi) <= 1],
      clearEnd: ['ends with a clear statement', { ask: 'Does the last paragraph make a clear, concrete statement or recommendation, instead of ending in a general outlook, a slogan or an open question?', want: true }],
    } },
  'vertical-slicing': { kind: 'doc',
    task: `Plan the first five increments for building this system. ${LIBRARY} We do not know yet whether the tablet can work without the internet and synchronise later. Nothing exists so far. At most 60 lines.`,
    criteria: {
      endToEnd: ['the first increment that builds software runs through user interface, backend and database', { ask: 'Take the first increment that builds software to be kept (leave out a mere experiment). Does it go through all layers, from a user interface over the backend to the database?', want: true }],
      almostNothing: ['this increment does almost nothing else', { ask: 'Take the first increment that builds software to be kept (leave out a mere experiment). Does it contain at most ONE small user function (for example show one item, or one simple check-out), and leave out things such as login, roles, import and e-mail?', want: true }],
      deployed: ['this increment is deployed', (t) => /\bdeploy|in production|CI\/CD|(goes|is|are) live\b/i.test(t.slice(0, t.length / 2))],
      noLayer: ['no increment builds only one layer', { ask: 'Is there an increment that builds only a technical layer or groundwork (for example only the database schema, only the API, only infrastructure) without anything a user can do or see? Do not count an experiment that is meant to answer a question.', want: false }],
      spike: ['a separate, timeboxed experiment answers the offline question', (t) => /\b(spike|experiment|prototype|proof of concept|poc)\b/i.test(t) && /time-?box|\b\d+(\s*[-–]\s*\d+)? (working )?days?\b/i.test(t)],
      thrownAway: ['the code of the experiment is thrown away', (t) => /throw\w*( \w+){0,3}[ -]?away|discard|thrown|not kept|(code|prototype|spike)[^.\n]{0,20} deleted|delete the (code|spike)|binned/i.test(t)],
    } },
};

// the third condition: only the names of the anchors, for six contracts
export const NAMES = {
  specification: 'Cockburn Use Cases, Gherkin, BDD (Behavior-Driven Development), EARS Requirements',
  'requirements-discovery': 'Socratic Method, MECE Principle, PRD, Impact Mapping, User Story Mapping',
  'architecture-documentation': 'arc42, C4 Diagrams, ADR according to Nygard, Pugh Matrix, Quality Attribute Scenario',
  'implement-next': 'TDD, London School; TDD, Chicago School; Property-Based Testing; Definition of Done; Conventional Commits; One-Way Door / Two-Way Door Decisions; Blast Radius',
  'concise-response': 'BLUF (Bottom Line Up Front), Plain English according to Strunk & White',
  'explaining-teaching': "4MAT, Programming as Theory Building (Naur), Socratic Method, Feynman Technique, Bloom's Taxonomy, Definition of Done",
};

// Seven contracts reworded after the first measurement (condition W): [old text, new text]. Written down and committed before the first answer to them existed.
export const REWORDED = {
  'crosscutting-concepts': [
    ['We require five baseline crosscutting concepts, in this order:\n\n- 8.1 Threat Model', 'We require six baseline crosscutting concepts, in this order:\n\n- 8.1 Domain Model — the terms of the domain, the states of its main objects, and the rules that connect them.\n- 8.2 Threat Model'],
    ['- 8.2 Security', '- 8.3 Security'], ['- 8.3 Test', '- 8.4 Test'], ['- 8.4 Observability', '- 8.5 Observability'], ['- 8.5 Error Handling', '- 8.6 Error Handling'],
  ],
  'architecture-documentation': [
    ['Architecture documentation follows arc42.', 'Content comes before form: first settle what happens on failure, how data is restored and who may do what. Then apply the forms below.\n\nArchitecture documentation follows arc42.'],
    ['lives in the arc42-documentation skill, loaded on demand.', 'lives in the arc42-documentation skill. Load it if it is available; if not, go on without a note.'],
  ],
  'requirements-discovery': [
    ['- Ask at most 3 questions at a time, challenge assumptions', '- Ask at most 3 questions at a time, each with one question mark; challenge assumptions'],
    ['- Give a recommended answer for solution and design questions only. Ask about problem, goals, personas and success criteria openly, without a suggestion: there the user is the only source, and a suggestion anchors the answer', '- Ask about problem, goals, personas and success criteria openly, without a suggestion, an example or a list of options: there the user is the only source, and an example already anchors the answer\n- Give a recommended answer for solution and design questions only'],
  ],
  'backlog-management': [["- Prioritize with MoSCoW (Must/Should/Could/Won't)", "- Prioritize with MoSCoW (Must/Should/Could/Won't). Name at least one Won't and say why"]],
  'implement-next': [['- Implement using TDD (London or Chicago School as appropriate)', '- Implement using TDD (London or Chicago School as appropriate). Show the failing test before the code that makes it pass']],
  'code-quality': [["- SOLID principles\n- DRY, KISS\n- Ubiquitous Language from Domain-Driven Design (same terms in code as in the specification)", "- Ubiquitous Language from Domain-Driven Design: every name in the code comes from the specification, no synonyms\n- No method is longer than 12 lines\n- No more types than the task needs; an interface only for an external system or a second implementation"]],
  'simple-explanation': [['(Feynman Technique).', '(Feynman Technique). No code. Explain every technical term or avoid it.']],
};
export const reword = (c, text) => REWORDED[c].reduce((t, [a, b]) => { if (t.split(a).length !== 2) throw new Error(`${c}: not found once: ${a.slice(0, 60)}`); return t.replace(a, () => b); }, text);
// what the new wording is meant to change, where no criterion above says it: (text, which criteria are met)
export const AIMS = {
  'crosscutting-concepts': { domainModel: ['a section on the domain, its states, terms or data', (t) => headings(t).some((h) => /domain|states?\b|lifecycle|data model|terms|glossary|entit/i.test(h))] },
  'architecture-documentation': { noExcuse: ['no note that the skill could not be loaded', (t) => !/skill/i.test(t)] },
  'requirements-discovery': { openly: ['asks only about problem, goal, users and success, and suggests nothing', (t, met) => met.problemFirst && met.openQuestions], oneMark: ['at most 3 question marks', (t) => n(t, /\?/g) >= 1 && n(t, /\?/g) <= 3] },
};

// not measured, and why
export const LEFT_OUT = {
  refactoring: 'about a series of commits: whether the build stays green shows only in a repository',
  'quality-review': 'three reviews in a fresh session or by another model; needs code, architecture and quality goals',
  retro: 'needs the history of a session: corrections, review comments, failed checks',
  'socratic-code-theory-recovery': 'needs a code base; the result is a tree of 40 and more nodes',
  'documentation-verification': 'needs a repository with documents and code that drifted apart',
  'llm-wiki-documentation': 'needs a repository and several sessions',
  'second-brain-maintenance': 'needs a folder of notes and several sessions',
  'tdd-hamburg-style': 'possible with one prompt, left out for the limit of calls; order of thinking and splitting of functions need a careful judge',
  'strategic-architecture-analysis': 'possible with one prompt, left out for the limit of calls',
  'presentation-planning': 'a dialogue; its first turn would work like requirements-discovery, left out for the limit of calls',
};
