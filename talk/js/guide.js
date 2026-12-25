// The speaker's guide as one page, from the same notes that the stage shows.
import { page } from './page.js';
import { NOTES, LABELS, cutOf } from './notes.js';
import { SCRIPT, LINES, parseTake } from './script.js';
import { SETS } from './sets.js';
import { SCENES } from './engine.js';
import './scenes/deep.js';
const HELP = 'https://support.claude.com/en/articles/', a = (t, u) => `<a href="${u}">${t}</a>`, title = (id, L) => (SCRIPT.find((s) => s.id === id) || SCENES[id]).title[L];
const clock = (set) => { let t = 0; return Object.fromEntries(SETS[set].map((id) => [id, [t, (t += NOTES[id].min[set])]])); }, T = { long: clock('long'), short: clock('short') };
const duo = (id, L) => { const B = LABELS[L], q = (x) => (L === 'de' ? `„${x}“` : `“${x}”`), all = LINES.filter((l) => l.scene === id).map((l) => `${B.me}: ${q(l.you[L])}<br>${B.machine}: <b>${q(parseTake(l[L]).shown)}</b>${l.then[L] ? `<br>${B.me}: ${q(l.then[L])}` : ''}`); return all.length ? `<dt>${B.duo}</dt><dd class="duo">${all.join('<br><br>')}</dd>` : ''; };
const mm = (m) => `${Math.floor(m)}:${m % 1 ? '30' : '00'}`, sum = (ids, set) => ids.reduce((x, id) => x + NOTES[id].min[set], 0);
page((de) => {
  const L = de ? 'de' : 'en', t = (d, e) => (de ? d : e), B = LABELS[L], skips = (set) => SETS[set].filter((id) => NOTES[id].skip), span = (set, id) => (T[set][id] ? `${mm(T[set][id][0])}–${mm(T[set][id][1])}` : '–');
  return `<h1>${t('Leitfaden für die Bühne', 'The speaker’s guide')}</h1>
<p>${t(`Dieselben Notizen zeigt die Bühne Szene für Szene: <b>N</b> auf der Folie, <b>P</b> in einem eigenen Fenster. Die Langversion plant ${sum(SETS.long, 'long')} Minuten, die Kurzversion ${sum(SETS.short, 'short')}. Das ist ein Plan, geprobt ist er nicht.`, `The stage shows the same notes scene by scene: <b>N</b> on the slide, <b>P</b> in a window of its own. The long version plans ${sum(SETS.long, 'long')} minutes, the short one ${sum(SETS.short, 'short')}. That is a plan, it has not been rehearsed.`)}</p>
<p>${t('Unter „Dein Erlebnis“ steht eine Geschichte aus deinem Blog oder noch eine Frage an dich. Ersetze die Frage durch drei Stichworte, im Feld <code>you</code> von <code>talk/js/notes.js</code>.', 'Under “Your story” there is a story from your blog, or still a question for you. Replace the question by three keywords, in the field <code>you</code> of <code>talk/js/notes.js</code>.')}</p>
<h2>${t('Die Maschine redet mit', 'The machine talks back')}</h2>
<p>${t(`An ${LINES.length} Stellen antwortet dir Ralf ex Machina. Du sagst deinen Satz, klickst, und die Maschine spricht. Dein Fenster zeigt beides vorher an. Klickst du, während sie redet, hört sie auf.`, `In ${LINES.length} places, Ralf ex Machina answers you. You say your sentence and click, and the machine speaks. Your own window shows both in advance. Click while it is talking, and it stops.`)}</p>
<ul><li>${t('Vorher den Ton des Laptops auf die Saalanlage legen und mit Szene 2 einpegeln: Dort spricht die Maschine zuerst.', 'Beforehand, connect the laptop to the sound system and set the level with scene 2: there, the machine speaks first.')}</li>
<li>${t('Fällt die Anlage aus, drück <b>T</b>. Dann fehlen die Stimme, die Geräusche und ihre Klicks, der Vortrag läuft weiter.', 'If the sound system fails, press <b>T</b>. The voice, the sounds and their clicks are gone, the talk goes on.')}</li>
<li>${t('Für alle, die schlecht hören: <b>C</b> blendet ein, was die Maschine sagt.', 'For everybody who is hard of hearing: <b>C</b> shows what the machine says.')}</li></ul>
<h2>${t('Die Live-Demo braucht drei Handgriffe', 'The live demo takes three steps')}</h2>
<ol><li>${t('Ins Feld klicken, den Begriff aus dem Saal eintippen, Enter drücken. Claude öffnet sich mit fertigem Prompt.', 'Click the field, type the term from the room, press Enter. Claude opens with the prompt filled in.')}</li><li>${t('Dort den Prompt absenden.', 'Send the prompt there.')}</li><li>${t('Das Wellensymbol antippen: Voice Mode. Sag: „Erzähl es dem Saal.“', 'Tap the sound wave symbol: voice mode. Say: “Tell the room.”')}</li></ol>
<p>${t('Vorher erledigen:', 'Do this beforehand:')}</p>
<ul><li>${t('Im selben Browser bei Claude anmelden, das Mikrofon erlauben und die Sprache unter Settings → Capabilities → Voice einstellen.', 'Sign in to Claude in the same browser, allow the microphone and set the language under Settings → Capabilities → Voice.')} ${a(t('Anleitung', 'Instructions'), `${HELP}11101966-use-voice-mode`)}</li>
<li>${t('Ein Konto ohne persönliche Präferenzen und ohne Memory nehmen. Beides färbt die Antwort, und ein Inkognito-Chat blendet nur das Memory aus.', 'Use an account without personal preferences and memory. Both colour the answer, and an incognito chat only hides the memory.')} ${a(t('Beleg', 'Source'), `${HELP}12260368-using-incognito-chats`)}</li>
<li>${t('Einmal mit der Tonanlage proben: Hört der Saal Claude, und hört Claude dich?', 'Rehearse once with the sound system: can the room hear Claude, and can Claude hear you?')}</li>
<li>${t('Ohne Netz öffnet Enter nichts, sondern zeigt die aufgezeichneten Läufe.', 'Without a network, Enter opens nothing and shows the recorded runs instead.')} ${a(t('Alle Antworten', 'All answers'), 'data/demo.txt')}</li></ul>
<h2>${t('Zu spät dran? Diese Szenen können weg', 'Running late? These scenes can go')}</h2>
${['long', 'short'].map((set) => `<p><b>${set === 'long' ? t('Lang', 'Long') : t('Kurz', 'Short')}, ${t('spart', 'saves')} ${String(sum(skips(set), set)).replace('.', de ? ',' : '.')} ${t('Minuten', 'minutes')}:</b> ${skips(set).map((id) => `${SETS[set].indexOf(id) + 1} ${title(id, L)}`).join(' · ')}</p>`).join('')}
<p>${t('Mit <b>O</b> öffnest du die Übersicht und springst an der Szene vorbei. Das Fenster für dich zeigt, wie weit du hinter dem Plan liegst.', 'Press <b>O</b> for the overview and jump past the scene. Your own window shows how far you are behind the plan.')}</p>
<h2>${t('Szene für Szene', 'Scene by scene')}</h2>
${SETS.long.map((id, i) => { const n = NOTES[id][L]; return `<section class="sc"><h3>${i + 1} · ${title(id, L)}</h3><p class="dim">${t('Lang', 'Long')} ${span('long', id)} · ${t('Kurz', 'Short')} ${span('short', id)}</p><ul>${n.say.map((x) => `<li>${x}</li>`).join('')}</ul><dl>${duo(id, L)}${['eg', 'ask', 'you'].filter((k) => n[k]).map((k) => `<dt>${B[k]}</dt><dd class="${k}">${n[k]}</dd>`).join('')}${Object.entries(n.next || {}).map(([to, x], _, all) => `<dt>${B.next}${all.length > 1 ? ` (${T.long[to] && SETS.long[i + 1] === to ? t('lang', 'long') : t('kurz', 'short')})` : ''}</dt><dd>${x}</dd>`).join('')}<dt>${B.cut}</dt><dd>${cutOf(NOTES[id], L, 'long')}</dd></dl></section>`; }).join('')}
<p>${a(t('Belege zu den Beispielen', 'Sources for the examples'), `sources.html?lang=${L}`)}</p>`;
});
