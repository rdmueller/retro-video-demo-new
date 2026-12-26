// Two ways to show the same scenes: as a film that the narration drives, and as a stage that waits for the speaker.
import { SCRIPT, TITLE, parseTake } from './script.js';
import { Stage, State, SCENES, ROWS, PARSED, buildTimeline, translate, clamp } from './engine.js';
import { SETS, SLOT, EXTRA, wordsOf, version, withClock } from './sets.js';
import { NOTES, LABELS, cutOf, extras } from './notes.js';
import { LINES } from './dialog.js';
import { TIMING } from './timing.js';
import { endOf, pace, tempo, typedTime } from './pace.js';
import { Sound } from './sound.js';
import { World } from './world.js';
import './scenes.js';

const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search), host = $('talk');
const STILL = params.has('still') || params.has('t'); let lang = params.get('lang') || (params.get('stage') === 'jcon' ? 'en' : (navigator.language || 'de').startsWith('de') ? 'de' : 'en'); if (lang !== 'de') lang = 'en';
const UI = {
  de: { lead: 'Spec-Driven Agentic Coding mit semantischen Ankern, als Film und als Bühne. Der Film läuft mit der Stimme von Ralf ex Machina. Auf der Bühne wartet jede Szene auf deinen Klick, und die Stimme redet dazwischen.', film: (m) => `Film ansehen, ${m} Minuten`, long: (m) => `Bühne Langversion, ${m} Minuten`, short: (m) => `Bühne Kurzversion, ${m} Minuten`, load: 'Der Film lädt …', ex: 'Bühne mit der Uhr als durchgespieltem Beispiel', old: 'Frühere Fassung', other: 'English', take: 'Zum Mitnehmen', src: 'Quellen', home: 'Weitere Filme', turn: 'Quer halten: Der Vortrag ist für die Leinwand gemacht.', next: 'Als Nächstes', keys: '→ weiter · ← zurück · N Notizen · P Fenster für dich · O Übersicht · U Tempo zeigen · E Ende deines Slots, dann 1445 · V die Maschine spricht die Szene · T Dialog und Geräusche an und aus · C Untertitel der Maschine · B schwarz · F Vollbild · L Sprache · Esc Startseite', over: 'Ende. Zeit für Fragen.', late: 'hinter dem Plan', mute: 'ohne Dialog und Geräusche (T)', end: 'Ende', since: 'seit dem ersten Klick', left: (t, e) => `noch ${t} bis ${e}`, gone: (t, e) => `${t} über ${e}`, spare: (t) => `${t} Luft`, cut: (t) => `${t} kürzen`, slot: 'Bühne: Dein Slot endet um', slotWhy: 'Deine Ansicht (P) zeigt dann, wie viel Luft du hast.', guide: 'Leitfaden', extra: 'Vertiefung' },
  en: { lead: 'Spec-driven agentic coding with semantic anchors, as a film and as a stage. The film runs with the voice of Ralf ex Machina. On stage, every scene waits for your click, and the voice talks back.', film: (m) => `Watch the film, ${m} minutes`, long: (m) => `Stage long version, ${m} minutes`, short: (m) => `Stage short version, ${m} minutes`, load: 'Loading the film …', ex: 'Stage with the clock as a worked example', old: 'Earlier version', other: 'Deutsch', take: 'To take home', src: 'Sources', home: 'More films', turn: 'Turn your phone: this talk is made for the big screen.', next: 'Next', keys: '→ next · ← back · N notes · P window for you · O overview · U show your pace · E end of your slot, then 1445 · V the machine speaks the scene · T dialogue and sounds on and off · C captions for the machine · B black · F full screen · L language · Esc start page', over: 'The end. Time for questions.', late: 'behind the plan', mute: 'without dialogue and sounds (T)', end: 'End', since: 'since your first click', left: (t, e) => `${t} left until ${e}`, gone: (t, e) => `${t} past ${e}`, spare: (t) => `${t} to spare`, cut: (t) => `cut ${t}`, slot: 'Stage: your slot ends at', slotWhy: 'Your window (P) then shows how much time you have to spare.', guide: 'Speaker’s guide', extra: 'Deep dive' },
};
const slot = { get time() { return params.get('end') || sessionStorage.getItem('talk-end') || ''; }, set time(v) { params.delete('end'); sessionStorage.setItem('talk-end', v); } };      // the end of the slot, for this tab only
const example = { get on() { return (params.get('clock') ?? sessionStorage.getItem('talk-clock')) === '1'; }, set on(v) { params.delete('clock'); sessionStorage.setItem('talk-clock', v ? '1' : '0'); } };      // the stage with or without the clock as a worked example, for this tab only
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const TL = { de: buildTimeline('de'), en: buildTimeline('en') };
const BASE = performance.now(), wall = () => (performance.now() - BASE) / 1000;
let world = null; try { world = new World($('gl')); } catch (e) { console.warn('no WebGL: the sea stays flat', e); $('gl').classList.add('hidden'); }
const stage = new Stage(host, world), sound = new Sound(); stage.lang = lang;

const DONE = 1e5;                         // "all cues long ago": the state in which a scene is left
const cuesOf = (id) => [...Object.keys(PARSED[id]?.[lang].marks || {}), ...(EXTRA[id]?.cues || [])];
const endState = (id, T) => new State(Object.fromEntries([['0', 0], ...cuesOf(id).map((c, i) => [c, 1 + i * 0.001])]), DONE, T, lang, { user: {}, level: 0, mode: 'end', ...remains(mode === 'stage' ? null : TL[lang].spoken - T) });
const remains = (film) => (film === null ? { toEnd: clockNow().left, onStage: true } : { toEnd: Math.max(0, film) });    // seconds to the last word of the film, or to the end of the talk, for the clock on the last slides

// ------------------------------------------------------------------ the film
const film = {
  t: 0, playing: false, t0: 0,
  now() { return this.playing ? this.t + (sound.time() - this.t0) : this.t; },
  play() { if (this.playing) return; stage.user = {}; if (this.t >= TL[lang].duration - 0.05) this.t = 0; this.t0 = sound.time(); this.playing = true; sound.play(TL[lang], this.t, Infinity, true); ui(); },
  pause() { if (!this.playing) return; this.t = this.now(); this.playing = false; sound.stop(); ui(); },
  seek(t) { const p = this.playing; this.pause(); this.t = clamp(t, 0, TL[lang].duration - 0.01); stage.user = {}; if (p) this.play(); stage.dirty = true; },
};
function drawFilm(t) {
  const tl = TL[lang], i = Math.max(0, tl.scenes.findLastIndex((s) => s.start <= t)), s = tl.scenes[i], prev = tl.scenes[i - 1];
  const st = new State(s.cues, t - s.start, t, lang, { user: stage.user, level: sound.level(s.id, t - s.say, lang), mode: 'film', left: s.end - t, ...remains(tl.spoken - t) });
  stage.render(s.id, st, prev?.id, prev && endState(prev.id, t));
  const sub = subsOn && mode === 'film' ? tl.subs.find((x) => t >= x.t0 - 0.05 && t <= x.t1 + 0.35)?.text || '' : ''; if ($('subs').textContent !== sub) $('subs').textContent = sub;
}

// ------------------------------------------------------------------ the stage
const live = {
  set: [], i: 0, done: new Set(), cues: { 0: 0 }, t0: 0, started: 0, entered: 0, speak: null, line: null,
  open(name) { this.name = version(name); this.set = SETS[this.name]; this.i = 0; this.enter(0); this.started = 0; },
  get id() { return this.set[this.i]; },
  auto(c) { return !!(PARSED[this.id]?.[lang].auto.includes(c) || EXTRA[this.id]?.auto?.includes(c)); },
  lines(id = this.id) { return LINES.filter((l) => l.scene === id && sound.has(lang, l.id)); },           // what the machine says in a scene, as long as the room can hear it
  said(id, name) { return this.lines(id).find((l) => l.id === name || l.with === name); },
  clicks() {                               // the cues that wait for the speaker, and the lines of the machine that have a click of their own
    const all = cuesOf(this.id), out = all.filter((c) => !this.auto(c)); for (const l of this.lines()) if (l.before) out.splice(out.indexOf(l.before), 0, l.id); else if (l.after) out.splice(out.indexOf(all.slice(0, all.indexOf(l.after) + 1).findLast((c) => !this.auto(c))) + 1, 0, l.id);
    return out;
  },
  get k() { return this.clicks().findLastIndex((c) => this.done.has(c)) + 1; },                              // how many of them are done, even after the sound was switched on or off
  enter(i, end = false) {
    if (this.speak) sound.stop(); else this.still(); this.speak = null; stage.user = {}; this.i = clamp(i, 0, this.set.length - 1); this.t0 = this.entered = wall(); this.cues = { 0: 0 }; this.done = new Set(end ? this.clicks() : []);
    if (end) { this.t0 -= DONE; for (const c of cuesOf(this.id)) this.cues[c] = 1; }
    else { const c = this.clicks(); if (c.length && firstWord(this.id, c[0])) this.fire(); }          // the first cue often belongs to the first word
    tell();
  },
  fire() {                                 // the next line or cue, and the cues that follow on their own
    const name = this.clicks()[this.k]; if (!name) return false; this.done.add(name); const line = this.said(this.id, name), said = line && TIMING[lang][line.id].marks;
    if (line) { sound.say(lang, line.id); this.line = { id: line.id, t0: sound.time() }; } if (line?.id === name) return true;
    const now = wall() - this.t0, all = cuesOf(this.id), marks = TL[lang].scenes.find((s) => s.id === this.id)?.cues || {}; let at = now;
    for (let j = all.indexOf(name); j < all.length && (all[j] === name || this.auto(all[j])); j++) { if (all[j] !== name) at = said?.[all[j]] === undefined ? at + clamp((marks[all[j]] ?? 0) - (marks[all[j - 1]] ?? 0), 0.7, 1.8) : now + said[all[j]]; this.cues[all[j]] = at; sound.cue(TL[lang], this.id, all[j], at - now); }
    return true;
  },
  still() { if (this.line && TIMING[lang][this.line.id].dur - (sound.time() - this.line.t0) > 0.4) sound.hush(); this.line = null; sound.fade(); },          // a click cuts the machine short, but not off its last syllable
  next() { this.started ||= wall(); if (!sound.running) sound.resume().then(tell); if (this.speak) return this.quiet(); this.still(); if (!this.fire() && this.i < this.set.length - 1) this.enter(this.i + 1); tell(); },
  back() {
    if (this.speak) this.quiet(); this.still(); const c = this.clicks(), low = c.length && firstWord(this.id, c[0]) ? 1 : 0, k = this.k;
    if (k > low) { const x = c[k - 1], all = cuesOf(this.id); this.done.delete(x); if (all.includes(x)) for (const y of all.slice(all.indexOf(x))) delete this.cues[y]; const now = wall() - this.t0; for (const y of Object.keys(this.cues)) this.cues[y] = Math.min(this.cues[y], now - 60); } else if (this.i > 0) this.enter(this.i - 1, true); tell();
  },
  voice() { const s = TL[lang].scenes.find((x) => x.id === this.id); if (!s || !sound.buf[lang][s.id]) return; if (this.speak) return this.quiet(); stage.user = {}; this.line = null; sound.play(TL[lang], s.start, s.end); this.speak = { s, t0: sound.time() }; },
  quiet() { sound.stop(); this.speak = null; this.enter(this.i, true); },
  state(T) {
    if (this.speak) { const { s, t0 } = this.speak, n = sound.time() - t0; if (n > s.end - s.start - 0.05) this.quiet(); else return new State(s.cues, n, T, lang, { user: stage.user, level: sound.level(s.id, n - (s.say - s.start), lang), mode: 'film', left: 99, ...remains(null) }); }
    const n = this.line ? sound.time() - this.line.t0 : 0; if (this.line && n > TIMING[lang][this.line.id].dur) this.line = null;
    return new State(this.cues, wall() - this.t0, T, lang, { user: stage.user, level: this.line ? sound.level(this.line.id, n, lang) : 0, speaks: !!this.line, mode: 'stage', left: 99, ...remains(null) });
  },
};
const firstWord = (id, c) => (PARSED[id] ? PARSED[id][lang].marks[c] === 0 : false);
function drawLive() {
  const T = wall(), prev = live.set[live.i - 1]; stage.render(live.id, live.state(T), prev, prev && endState(prev, T)); const n = live.line && subsOn ? sound.time() - live.line.t0 : -1;
  const sub = n < 0 ? '' : TIMING[lang][live.line.id].subs.find((x) => n >= x.t0 - 0.05 && n <= x.t1 + 0.35)?.text || ''; if ($('subs').textContent !== sub) $('subs').textContent = sub;
}

// ------------------------------------------------------------------ interface
const SITE = window.__base || '';                                                  // the one-file version links to the published pages
let mode = 'boot', subsOn = params.get('cc') === '1' || window.innerWidth < 720, pop = null;
const total = () => Math.round(TL[lang].duration / 60), planned = (name) => SETS[name].reduce((a, id) => a + (NOTES[id]?.min?.[name] ?? 1.5), 0), plan = (name) => Math.round(planned(name));
function boot() {
  const u = UI[lang], b = $('boot'); document.documentElement.lang = lang; $('turn').textContent = u.turn;
  b.innerHTML = `<h1>${TITLE[lang]}</h1><p>${u.lead}</p><div class="go"><button class="first" data-go="film" ${sound.ready ? '' : 'disabled'}>${sound.ready ? u.film(total()) : u.load}</button><button data-go="long">${u.long(plan(withClock('long', example.on)))}</button><button data-go="short">${u.short(plan(withClock('short', example.on)))}</button></div><p class="slot"><label><input type="checkbox" id="example" ${example.on ? 'checked' : ''}> ${u.ex}</label></p><p class="slot"><label>${u.slot} <input type="time" id="end" value="${slot.time}"></label> <span>${u.slotWhy}</span></p><p class="small"><button data-go="lang">${u.other}</button><a href="${SITE}take-home.html?lang=${lang}">${u.take}</a><a href="${SITE}sources.html?lang=${lang}">${u.src}</a><a href="${SITE}guide.html?lang=${lang}">${u.guide}</a><a href="${SITE}../talk-v1/?lang=${lang}">${u.old}</a><a href="${SITE}../">${u.home}</a></p>`;
}
async function go(what) {
  if (what === 'lang') return switchLang();
  $('boot').classList.add('hidden'); stage.cover = false; stage.resize(); if (what === 'film') { mode = 'film'; await sound.resume(); $('bar').classList.remove('hidden'); film.t = 0; film.play(); poke(); return; }
  mode = 'stage'; sound.resume().then(tell); $('count').classList.remove('hidden'); live.open(withClock(what, example.on)); document.documentElement.requestFullscreen?.().catch(() => {});
}
function home() { film.pause(); sound.stop(); live.speak = live.line = null; mode = 'boot'; for (const x of ['bar', 'count', 'notes', 'over', 'black']) $(x).classList.add('hidden'); $('subs').textContent = ''; $('boot').classList.remove('hidden'); stage.cover = true; stage.resize(); boot(); }
async function switchLang() {
  const was = film.playing, t = film.now(); film.pause(); live.still(); const from = TL[lang]; lang = lang === 'de' ? 'en' : 'de'; film.t = translate(t, from, TL[lang]); stage.setLang(lang); if (mode === 'boot') boot(); marks(); ui(); if (mode === 'stage') tell(); await sound.load(TL[lang], lang).catch(() => {}); if (mode === 'boot') boot(); else if (mode === 'stage') tell(); if (was) film.play();
}
function ui() { $('play').textContent = film.playing ? '❚❚' : '▶'; $('play').setAttribute('aria-label', film.playing ? 'Pause' : 'Play'); $('lang').textContent = lang === 'de' ? 'EN' : 'DE'; $('cc').classList.toggle('off', !subsOn); $('mute').classList.toggle('off', sound.muted); $('band').classList.toggle('off', !sound.withBand); for (const [id, de, en] of [['mute', 'Ton (M)', 'Sound (M)'], ['band', 'Musik und Geräusche (T)', 'Music and sounds (T)']]) { $(id).title = lang === 'de' ? de : en; $(id).setAttribute('aria-label', $(id).title); } }
function marks() { const tl = TL[lang]; $('marks').innerHTML = tl.chapters.slice(1).map((c) => `<i style="left:${(c.t / tl.duration) * 100}%"></i>`).join(''); }
const titleOf = (id) => (SCENES[id]?.title || ROWS[id]?.title || {})[lang] || id;

function tell() {                          // notes for the speaker, on the page and in the second window
  const u = UI[lang], id = live.id, c = live.clicks(), n = NOTES[id]?.[lang] || { say: [] }, p = PARSED[id]?.[lang]; $('nr').textContent = `${live.i + 1}/${live.set.length}`;
  const seg = (name) => (!p || !name ? EXTRA[id]?.say?.[lang]?.[name] || name || '' : wordsOf(p, id, lang, name));
  let min = 0; for (let i = 0; i < live.i; i++) min += NOTES[live.set[i]]?.min?.[live.name] ?? 1.5; const here = NOTES[id]?.min?.[live.name] ?? 1.5;
  const after = live.set[live.i + 1], k = live.k, name = c[k], B = LABELS[lang], q = (t) => (lang === 'de' ? `„${t}“` : `“${t}”`), first = after && live.said(after, cuesOf(after)[0]), duo = name ? live.said(id, name) : first, answer = k && live.said(id, c[k - 1])?.then[lang];
  const own = p && c.length && firstWord(id, c[0]), lead = !p ? '' : own ? (k === 1 && !live.said(id, c[0]) ? seg(c[0]) : '') : k ? '' : p.shown.slice(0, p.here[Object.keys(p.here)[0]]).trim();      // the first sentence of a scene, which no click announces
  const nextLine = [lead && `${B.now}: ${lead}`, answer && `${B.me}: ${q(answer)}`, duo && `${B.me}: ${q(duo.you[lang])} ▸ ${B.machine}: ${q(parseTake(duo[lang]).shown)}`, name ? (duo ? '' : `${u.next}: ${seg(name)}`) : after ? (first ? '' : `${B.next}: ${n.next?.[after] || ''} → ${titleOf(after)}`) : u.over].filter(Boolean).join('<br>');      // the bridge appears with the last click of the scene
  const row = (k, label, t) => `<dt class="${k}">${label}</dt><dd class="${k}">${t}</dd>`, list = extras(id, lang, live.name), part = (yes) => list.filter((x) => x.planned === yes).map((x) => row(x.k, x.label, x.text)).join(''), cut = cutOf(NOTES[id], lang, live.name);
  const rows = `<dl>${part(true)}${cut ? row('cut', B.cut, cut) : ''}</dl>${part(false) ? `<div class="spare"><i>${B.spare}</i><dl>${part(false)}</dl></div>` : ''}`;
  const html = (big) => `<div class="tm top"><i>${live.i + 1}/${live.set.length} · ${lang === 'de' ? 'Plan: Minute' : 'plan: minute'} ${min.toLocaleString(lang)}–${(min + here).toLocaleString(lang)}${sound.onStage ? '' : ` · ${u.mute}`}</i><span data-clock></span></div><b>${titleOf(id)}</b><p class="nx">${nextLine}</p><ul>${n.say.map((x) => `<li>${x}</li>`).join('')}</ul>${rows}${big ? `<p class="tm">${u.keys}</p>` : ''}`;
  $('notes').innerHTML = html(false); if (!pop || pop.closed) return; const b = pop.document.body, at = () => parseFloat(pop.getComputedStyle(b).fontSize); b.style.fontSize = ''; b.innerHTML = html(true);
  for (let i = 0, least = at() * 0.78; i < 3; i++) { const has = pop.innerHeight, wants = pop.document.documentElement.scrollHeight; if (wants <= has + 1) break; b.style.fontSize = `${Math.max(least, at() * Math.min(0.97, Math.sqrt(has / wants)))}px`; }          // a full page gets a smaller type rather than a cut end
}
function clockNow() {                      // where the talk stands: against the end of the slot, or without one against the plan since the first click
  let upTo = 0; for (let i = 0; i <= live.i; i++) upTo += NOTES[live.set[i]]?.min?.[live.name] ?? 1.5; const here = NOTES[live.id]?.min?.[live.name] ?? 1.5, all = planned(live.name), now = Date.now(), t = live.started ? wall() - live.started : 0, fixed = endOf(slot.time, now);
  const end = fixed ?? now + (all * 60 - t) * 1000, reserve = fixed === null ? 0 : (SLOT[live.name] - all) * 60, p = pace({ now, end, inScene: wall() - live.entered, here: here * 60, after: (all - upTo) * 60 });
  return { ...p, t, fixed: fixed !== null, late: t - upTo * 60, ...tempo({ spare: p.spare, reserve }) };
}
// E, then four digits: the end of the slot, typed on stage. An empty line and Enter forgets it, E again leaves it as it was.
const entry = { text: null, bad: false, get shown() { return `${UI[lang].end} ${`${this.text}____`.slice(0, 4).replace(/^(..)/, '$1:')}`; } };
function typeEnd(e) {
  e.preventDefault(); const done = (t) => { if (t === null) { entry.text = ''; entry.bad = true; } else { slot.time = t; entry.text = null; } };
  if (/^\d$/.test(e.key)) { entry.bad = false; entry.text += e.key; if (entry.text.length === 4) done(typedTime(entry.text)); } else if (e.code === 'Backspace') entry.text = entry.text.slice(0, -1); else if (e.code === 'Enter' || e.code === 'NumpadEnter') done(entry.text ? typedTime(entry.text) : ''); else if (e.code === 'KeyE' || e.code === 'Escape') entry.text = null;
}
function time({ left, spare, t, fixed, late }) {           // for the speaker's window
  const u = UI[lang]; if (entry.text !== null) return [entry.shown, entry.bad ? 'late' : '']; if (!fixed) return [`${fmt(t)} ${u.since}${late > 20 ? ` · ${fmt(late)} ${u.late}` : ''}`, late > 20 ? 'late' : ''];
  if (left < 0) return [u.gone(fmt(-left), slot.time), 'late']; const cut = spare < -20; return [`${u.left(fmt(left), slot.time)} · ${cut ? u.cut(fmt(-spare)) : u.spare(fmt(Math.max(0, spare)))}`, cut ? 'late' : ''];
}
const SIGN = { 1: '<svg viewBox="0 0 22 16"><path d="M1 1l9 7-9 7zM12 1l9 7-9 7z"/></svg>', '-1': '<svg viewBox="0 0 16 16"><path d="M2 1h4v14H2zM10 1h4v14h-4z"/></svg>', 0: '<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5"/></svg>' };      // fast forward, pause, all is well
function showTempo({ dir, by }) {
  const x = $('tempo'), typing = entry.text !== null, k = typing ? `${entry.shown}${entry.bad}` : `${dir}:${Math.ceil(by / 60)}`; if (x.dataset.k === k) return;
  x.dataset.k = k; if (typing) x.classList.remove('hidden'); x.classList.toggle('fast', typing ? entry.bad : dir > 0); x.innerHTML = typing ? entry.shown : SIGN[dir] + (dir ? Math.ceil(by / 60) : '');
}
function presenter() {
  if (pop && !pop.closed) { pop.focus(); return; } pop = window.open('', 'talk-notes', 'width=980,height=860'); if (!pop) return; pop.document.title = TITLE[lang]; const s = pop.document.createElement('style'); s.textContent = 'body{background:#06181d;color:#e6f1ef;font:400 clamp(15px,min(2.75vh,2.5vw),30px)/1.36 system-ui,sans-serif;margin:0;padding:.8em 1.2em}b{font-size:1.3em;line-height:1.2;display:block;margin:.35em 0}.tm{font:400 .76em ui-monospace,monospace;color:#9abab9}.tm i{font-style:normal}.top{display:flex;justify-content:space-between;align-items:baseline;gap:1em;min-height:2.3em}.top span{font:700 2em/1.1 system-ui,sans-serif;color:#e6f1ef;font-variant-numeric:tabular-nums;text-align:right}.top .late{color:#ff9c86}.nx{color:#ff9c86;margin:.3em 0 .6em}ul{padding-left:1.1em;margin:.3em 0}li{margin:.25em 0}dl{display:grid;grid-template-columns:max-content 1fr;gap:.35em 1em;margin:.7em 0}dt{color:#9abab9}dd{margin:0}dd.you{color:#ffd9a0}a{color:inherit}dd.cut{color:#9abab9}.spare{border-top:1px solid #35525a;padding-top:.5em;font-size:.86em;color:#9abab9}.spare i{font-style:normal;font-weight:700}.spare dl{margin:.3em 0}.spare dd.you{color:inherit}'; pop.document.head.appendChild(s); pop.addEventListener('keydown', keys); tell();
}
function overview() {
  const o = $('over'); if (!o.classList.toggle('hidden')) { const u = UI[lang]; o.innerHTML = live.set.map((id, i) => { const ch = SCRIPT.find((s) => s.id === id)?.ch; return `<button type="button" data-i="${i}" class="${i === live.i ? 'on' : ''}"><span>${String(i + 1).padStart(2, '0')}</span>${titleOf(id)}${ch ? '' : ` <span>· ${u.extra}</span>`}</button>`; }).join('') + `<p>${u.keys}</p>`; o.querySelector('.on')?.focus(); }
}
$('over').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('over').classList.add('hidden'); live.enter(Number(b.dataset.i)); } });

function keys(e) {
  if (e.ctrlKey || e.metaKey || e.altKey || mode === 'boot') return; const c = e.code, full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
  if (c === 'KeyF') return full(); if (c === 'KeyL') return switchLang();
  if (mode === 'film') {
    if (c === 'Space' || c === 'KeyK') { e.preventDefault(); film.playing ? film.pause() : film.play(); } else if (c === 'ArrowRight') film.seek(film.now() + 5); else if (c === 'ArrowLeft') film.seek(film.now() - 5); else if (c === 'KeyC') cc(); else if (c === 'KeyM') mute(); else if (c === 'KeyT') band(); else if (c === 'Escape' && !document.fullscreenElement) home();
    else if (c === 'PageDown' || c === 'KeyN') { const s = TL[lang].scenes.find((x) => x.start > film.now() + 0.3); if (s) film.seek(s.start); } else if (c === 'PageUp' || c === 'KeyP') { const s = TL[lang].scenes.findLast((x) => x.start < film.now() - 1.5); if (s) film.seek(s.start); } poke(); return;
  }
  if (entry.text !== null && !['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp'].includes(c)) return typeEnd(e);
  if (['ArrowRight', 'PageDown', 'Space', 'Enter', 'ArrowDown'].includes(c)) { if (!$('over').classList.contains('hidden') && (c === 'Enter' || c === 'Space')) return; e.preventDefault(); live.next(); } else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(c)) { e.preventDefault(); live.back(); }
  else if (c === 'KeyN') $('notes').classList.toggle('hidden'); else if (c === 'KeyP') presenter(); else if (c === 'KeyO') overview(); else if (c === 'KeyU') $('tempo').classList.toggle('hidden'); else if (c === 'KeyE') { entry.text = ''; entry.bad = false; } else if (c === 'KeyB' || c === 'Period') $('black').classList.toggle('hidden'); else if (c === 'KeyV') live.voice(); else if (c === 'KeyT') { live.still(); sound.onStage = !sound.onStage; tell(); } else if (c === 'KeyC') cc(); else if (c === 'Home') live.enter(0); else if (c === 'End') live.enter(live.set.length - 1); else if (c === 'Escape' && !document.fullscreenElement) home();
}
window.addEventListener('keydown', keys);
const cc = () => { subsOn = !subsOn; ui(); }, mute = () => { sound.setMuted(!sound.muted); ui(); }, band = () => { sound.setBand(!sound.withBand); ui(); };
$('boot').addEventListener('change', (e) => { if (e.target.id === 'end') slot.time = e.target.value; else if (e.target.id === 'example') { example.on = e.target.checked; boot(); $('example').focus(); } });
$('boot').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); });
$('play').onclick = () => (film.playing ? film.pause() : film.play()); $('lang').onclick = switchLang; $('cc').onclick = cc; $('mute').onclick = mute; $('band').onclick = band; $('full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());
$('box').addEventListener('click', () => { if (mode === 'film') film.playing ? film.pause() : film.play(); else if (mode === 'stage') live.next(); });
stage.onGrab = () => { if (mode === 'film') film.pause(); if (live.speak) live.quiet(); };
{ const s = $('scrub'), f = (e) => { const r = s.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width); }; let down = false;
  s.addEventListener('pointerdown', (e) => { down = true; s.setPointerCapture(e.pointerId); film.seek(f(e) * TL[lang].duration); }); s.addEventListener('pointerup', () => { down = false; });
  s.addEventListener('pointermove', (e) => { const t = f(e) * TL[lang].duration, x = TL[lang].scenes.findLast((q) => q.start <= t); $('tip').textContent = `${fmt(t)} · ${titleOf(x.id)}`; $('tip').style.left = `${clamp(f(e), 0.12, 0.88) * 100}%`; if (down) film.seek(t); }); }
let idle; const poke = () => { $('bar').classList.remove('idle'); document.body.style.cursor = ''; clearTimeout(idle); idle = setTimeout(() => { if (film.playing || mode === 'stage') { $('bar').classList.add('idle'); document.body.style.cursor = 'none'; } }, 2600); };
window.addEventListener('pointermove', poke); window.addEventListener('pointerdown', poke);

function tick() {
  if (mode === 'film') { let t = film.now(); const d = TL[lang].duration; if (t >= d - 0.05) { film.pause(); film.t = t = d - 0.05; $('bar').classList.remove('idle'); } drawFilm(t); $('fill').style.width = `${(t / d) * 100}%`; $('clock').textContent = `${fmt(t)} / ${fmt(d)}`; }
  else if (mode === 'stage') { drawLive(); const c = clockNow(); showTempo(c); const el = [$('notes').querySelector('[data-clock]'), pop && !pop.closed ? pop.document.querySelector('[data-clock]') : null]; for (const x of el) if (x) [x.textContent, x.className] = time(c); }
  else if (mode === 'boot') stage.render('boot', new State({ 0: 0 }, wall() + 5, wall(), lang, { user: {}, level: 0 }));
  requestAnimationFrame(tick);
}

await Promise.all(['400 20px Next', '600 20px Next', '800 20px Next', '400 20px Mono', '700 20px Mono'].map((f) => document.fonts.load(f)));
marks(); ui(); if (mode === 'boot') { stage.cover = true; stage.resize(); } boot();
window.__talk = { film, live, stage, sound, TL, drawFilm, get lang() { return lang; }, go, switchLang, scene: (id, cue, plus = 0) => { const s = TL[lang].scenes.find((x) => x.id === id); return cue === 'end' ? s.end - 0.05 : s.start + (s.cues[cue || 0] ?? 0) + plus; }, still(t) { mode = 'still'; if (stage.cover) { stage.cover = false; stage.resize(); } $('boot').classList.add('hidden'); drawFilm(t); }, stillStage(id, k, plus = 6) { mode = 'still'; if (stage.cover) { stage.cover = false; stage.resize(); } $('boot').classList.add('hidden'); live.set = [id]; live.name = 'long'; live.i = 0; live.enter(0); for (let i = live.k; i < k; i++) live.fire(); live.t0 -= plus; for (const c of Object.keys(live.cues)) live.cues[c] = Math.min(live.cues[c], 0.001); drawLive(); } };
if (params.has('stage')) { mode = 'stage'; stage.cover = false; stage.resize(); $('boot').classList.add('hidden'); $('count').classList.remove('hidden'); live.open(params.get('stage')); const i = live.set.indexOf(params.get('scene')); if (i > 0) live.enter(i); }
if (!STILL) requestAnimationFrame(tick); if (params.has('t')) window.__talk.still(Number(params.get('t'))); window.__ready = true;
if (!STILL) sound.load(TL[lang], lang).then(() => { if (mode === 'boot') boot(); else if (mode === 'stage') tell(); }).catch((e) => { console.warn('no narration', e); sound.ready = true; if (mode === 'boot') boot(); });
