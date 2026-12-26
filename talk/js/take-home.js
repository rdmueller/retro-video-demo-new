import { page } from './page.js';
const C = 'https://llm-coding.github.io/Semantic-Anchors/#/anchor/', FILE = await (await fetch('take-home/AGENTS.md')).text(), esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const A = [
  [['Anforderungen klären', 'Clarify requirements'], [['Socratic Method', 'socratic-method', 'Das Modell fragt, statt zu raten.', 'The model asks instead of guessing.'], ['MECE', 'mece', 'Fragen ohne Lücken und Überschneidungen.', 'Questions without gaps or overlaps.'], ['Impact Mapping', 'impact-mapping', 'Vom Ziel zu dem, was gebaut wird.', 'From the goal to what gets built.'], ['Working Backwards', 'working-backwards', 'Pressemitteilung und FAQ vor dem Produkt.', 'Press release and FAQ before the product.']]],
  [['Spezifizieren', 'Specify'], [['Use Cases according to Cockburn, fully dressed', 'cockburn-use-cases', 'Akteur, Auslöser, gerader Weg, Abzweigungen, Garantien.', 'Actor, trigger, main path, extensions, guarantees.'], ['EARS', 'ears-requirements', 'Ein Satzmuster je Regel.', 'One sentence pattern per rule.'], ['Gherkin', 'gherkin', 'Beispiele, die sich prüfen lassen.', 'Examples that can be checked.']]],
  [['Entwerfen', 'Design'], [['arc42', 'arc42', 'Zwölf Kapitel Architekturdokumentation.', 'Twelve chapters of architecture documentation.'], ['C4', 'c4-diagrams', 'Diagramme auf vier Ebenen.', 'Diagrams on four levels.'], ['ADR according to Nygard', 'adr-according-to-nygard', 'Kontext, Entscheidung, Folgen.', 'Context, decision, consequences.'], ['Pugh Matrix', 'pugh-matrix', 'Alternativen im Vergleich, auch mit Minus.', 'Alternatives compared, minuses included.'], ['STRIDE', 'stride', 'Sechs Arten von Bedrohungen.', 'Six kinds of threats.'], ['ATAM', 'atam', 'Architektur gegen Qualitätsziele prüfen.', 'Check the architecture against quality goals.']]],
  [['Umsetzen', 'Implement'], [['INVEST', 'invest', 'Kleine, unabhängige Stories.', 'Small, independent stories.'], ['TDD, London School', 'tdd-london-school', 'Test zuerst, von außen nach innen, mit Mocks.', 'Test first, from the outside in, with mocks.'], ['TDD, Chicago School', 'tdd-chicago-school', 'Test zuerst, von innen nach außen, geprüft wird der Zustand.', 'Test first, from the inside out, checking state.'], ['Mikado Method', 'mikado-method', 'Große Umbauten in kleinen, grünen Schritten.', 'Large refactorings in small, green steps.'], ['Conventional Commits', 'conventional-commits', 'Commits, die man filtern kann.', 'Commits you can filter.']]],
  [['Prüfen', 'Check'], [['Fagan Inspection', 'fagan-inspection', 'Review in festen Phasen, Befunde nach Schwere.', 'Review in fixed phases, findings by severity.'], ['OWASP Top 10', 'owasp-top-10', 'Die zehn wichtigsten Risiken für Webanwendungen.', 'The ten most critical risks for web applications.'], ['Five Whys', 'five-whys', 'Von der Korrektur zur Ursache.', 'From the correction to the cause.'], ['Poka-Yoke', 'poka-yoke', 'Den Fehler beim nächsten Mal unmöglich machen.', 'Make the error impossible next time.']]],
];
page((de) => `<h1>${de ? 'Zum Mitnehmen' : 'To take home'}</h1>
<p>${de ? 'Eine Liste von Ankern, eine Projektdatei und drei kurze Prompts. Mehr braucht der Einstieg nicht.' : 'A list of anchors, a project file and three short prompts. You need no more to get started.'}</p>
<h2>${de ? 'Die Projektdatei sagt, wie ihr arbeitet' : 'The project file says how you work'}</h2>
<p>${de ? 'Leg sie als <code>AGENTS.md</code> oder <code>CLAUDE.md</code> ins Repository. Streich, was ihr nicht braucht, und ergänze, was das Modell nicht wissen kann: eure Begriffe und Entscheidungen. Was nur für ein Projekt gilt, steht in dessen Spec.' : 'Put it into your repository as <code>AGENTS.md</code> or <code>CLAUDE.md</code>. Delete what you don’t need, and add what the model cannot know: your terms and decisions. What holds for one project only belongs in its spec.'}</p>
<pre id="file">${esc(FILE)}</pre><p><button type="button" class="copy" data-for="file">${de ? 'kopieren' : 'copy'}</button> · <a href="take-home/AGENTS.md" download>${de ? 'herunterladen' : 'download'}</a></p>
<h2>${de ? 'Danach reichen drei kurze Prompts' : 'After that, three short prompts are enough'}</h2>
<pre>${esc(de ? `<Feature in zwei Sätzen>
Purpose: <wozu, in einem Satz>

Interview me until you can write the spec. Do not write any file yet.` : `<the feature in two sentences>
Purpose: <what for, in one sentence>

Interview me until you can write the spec. Do not write any file yet.`)}</pre><pre>Implement UC-1.</pre><pre>Review UC-1.</pre>
<p>${de ? 'Die Zeile mit dem Zweck kann dir niemand abnehmen. Im Vortrag fand das Modell erst mit ihr die Regel, die gefehlt hat.' : 'Nobody can write the line with the purpose for you. In the talk, the model found the missing rule only once it had that line.'} ${de ? 'Der dritte Prompt gehört in eine frische Session, am besten mit einem anderen Modell.' : 'The third prompt belongs in a fresh session, ideally with a different model.'}</p>
<h2>${de ? 'Die Anker, sortiert nach Arbeitsschritt' : 'The anchors, sorted by step'}</h2>
${A.map(([h, l]) => `<h3>${h[de ? 0 : 1]}</h3><div class="wrap plain"><table>${l.map(([n, s, d, e]) => `<tr><td style="width:44%"><a href="${C}${s}">${n}</a></td><td>${de ? d : e}</td></tr>`).join('')}</table></div>`).join('')}
<p>${de ? 'Der ganze Katalog' : 'The whole catalogue'}: <a href="https://llm-coding.github.io/Semantic-Anchors/">llm-coding.github.io/Semantic-Anchors</a></p>
<h2>${de ? 'Der Vortrag passt in eine Datei' : 'The talk fits into one file'}</h2>
<p>${de ? 'Film und Bühne in beiden Sprachen, mit Ton, 42 MB. Einmal speichern, danach läuft sie ohne Netz.' : 'Film and stage in both languages, with sound, 42 MB. Save it once and it runs without a network.'}</p>
<p><button type="button" class="copy" data-pack>${de ? 'Datei speichern' : 'Save the file'}</button></p>
<h2>${de ? 'Die Absturz-Demo läuft auch bei dir' : 'The crash demo runs on your computer, too'}</h2>
<p>${de ? 'Zwei Uhren vom selben Modell, eine ohne und eine mit Spec. Die Leertaste startet beide, schießt sie ab und startet sie neu. Du brauchst Java 21 oder neuer.' : 'Two clocks by the same model, one without a spec and one with it. The space bar starts both, kills them and launches them again. You need Java 21 or later.'}</p>
<p><a href="crash/crash-demo.jar" download>crash-demo.jar</a> · <a href="https://github.com/rdmueller/retro-video-demo-new/tree/main/talk/crash/src">${de ? 'Quelltext' : 'source code'}</a></p><pre>java -jar crash-demo.jar</pre>
<h2>${de ? 'Einen eigenen Anker prüfst du in drei Schritten' : 'Test an anchor of your own in three steps'}</h2>
<ul><li>${de ? 'Frag in einer leeren Session: „What concepts do you associate with ‚…‘?“ Mindestens zweimal, auch das kleinste Modell.' : 'Ask in an empty session: “What concepts do you associate with ‘…’?” At least twice, and ask the smallest model too.'}</li><li>${de ? 'Lass eine kleine Aufgabe lösen, einmal mit dem Namen und einmal ohne.' : 'Have it do a small task, once with the name and once without.'}</li><li>${de ? 'Vergleiche. Was nur mit dem Namen auftaucht, hat der Name gebracht.' : 'Compare. What appears only with the name is what the name brought.'}</li></ul>
<p><a href="https://llm-coding.github.io/Semantic-Anchors/anchor-prior-test">${de ? 'Die ausführliche Anleitung' : 'The detailed guide'}</a> · <a href="https://github.com/rdmueller/retro-video-demo-new/blob/main/talk/evals/README.md">${de ? 'Unsere Messungen als Code' : 'Our measurements as code'}</a> · <a href="sources.html?lang=${de ? 'de' : 'en'}">${de ? 'Quellen und Rohdaten zum Vortrag' : 'Sources and raw data for the talk'}</a></p>`);
// the file is put together here, in the browser, from what the page is made of
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pack]'); if (!b || b.disabled) return; const de = document.documentElement.lang === 'de'; b.disabled = true;
  try {
    const { bundle } = await import('./bundle.js'), read = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return new Uint8Array(await r.arrayBuffer()); };
    const { html } = await bundle(read, undefined, (n, of) => { b.textContent = de ? `Aufnahme ${n} von ${of}` : `Take ${n} of ${of}`; });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = 'from-spec-to-feature.html'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    b.textContent = de ? 'gespeichert' : 'saved';
  } catch (err) { console.error(err); b.textContent = de ? 'Das hat nicht geklappt. Noch einmal versuchen' : 'That did not work. Try again'; }
  b.disabled = false;
});
