#!/usr/bin/env node
// Turns the js/script.js of a film into narration: one MP3 per take and language, plus
// js/timing.js with the length of every take and the time of every cue.
//
//   node beam/tools/narrate.mjs                 synthesise what is missing or changed
//   node beam/tools/narrate.mjs --film lies     another film than beam
//   node beam/tools/narrate.mjs --only en       one language
//   node beam/tools/narrate.mjs --take hook1    one take, or several: --take hook1,wsync
//   node beam/tools/narrate.mjs --verify        transcribe the new takes again and compare them with the script
//   node beam/tools/narrate.mjs --verify-all    the same for every take
//   node beam/tools/narrate.mjs --preview x.mp3 mix all takes of one language (--only) into one file
// A take that came out wrong gets `seed: { de: 2 }` in the script: another seed, another reading.
// LINES in the script are single lines outside the film: `you` is what is said before them, `then` what follows.
//
// The API key is read from ELEVENLABS_API_KEY. (Without it the request goes out
// unsigned, which works behind a proxy that adds the key.)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1] ?? true; };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..', opt('--film') || 'beam');
const { SCRIPT, LINES = [], VOICE, BREATH = 0, TIGHT = false, LIFT = null, plain = (s) => s, parseTake } = await import(pathToFileURL(path.join(ROOT, 'js', 'script.js')));
const CACHE = path.join(ROOT, 'tools', '.cache');
const API = 'https://api.elevenlabs.io/v1';
const LANGS = opt('--only') ? [opt('--only')] : ['en', 'de'];
const ONLY_TAKE = opt('--take')?.split(','), VERIFY = args.includes('--verify'), VERIFY_ALL = args.includes('--verify-all'), DRY = args.includes('--dry'), PREVIEW = opt('--preview');
const headers = () => (process.env.ELEVENLABS_API_KEY ? { 'xi-api-key': process.env.ELEVENLABS_API_KEY } : {});

async function synthesise(text, prev, next, seed, voice) {
  const body = { text, model_id: voice.model, voice_settings: voice.settings, previous_text: prev || undefined, next_text: next || undefined, seed: seed || undefined };
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(`${API}/text-to-speech/${voice.id}/with-timestamps?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'content-type': 'application/json', ...headers() }, body: JSON.stringify(body) });
    if (res.ok) return res.json();
    const msg = await res.text();
    if (attempt >= 3 || (res.status < 500 && res.status !== 429)) throw new Error(`ElevenLabs ${res.status}: ${msg.slice(0, 300)}`);
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
  }
}

const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
function loudness(file) {            // integrated loudness in LUFS
  const out = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']).stderr.toString();
  const m = /I:\s*(-?[\d.]+) LUFS/g; let last = null, r; while ((r = m.exec(out))) last = Number(r[1]);
  return last;
}
// the quietest stretch between two words: where a take can be cut to lengthen a pause
function quietPoint(pcm, t0, t1) {
  const SR = 44100, hop = 441, a = Math.max(0, Math.floor((t0 - 0.03) * SR / hop)), b = Math.min(Math.floor(pcm.length / hop) - 1, Math.ceil((t1 + 0.03) * SR / hop));
  let best = null, run = null;
  for (let h = a; h <= b; h++) {
    let e = 0; for (let i = h * hop; i < (h + 1) * hop; i++) e += pcm[i] * pcm[i];
    const quiet = Math.sqrt(e / hop) < 0.012 * 32768;
    if (quiet) { run = run || { from: h, to: h }; run.to = h; if (!best || run.to - run.from > best.to - best.from) best = { ...run }; } else run = null;
  }
  if (!best || (best.to - best.from + 1) * hop / SR < 0.07) return TIGHT ? lowPoint(pcm, t0, t1) : null;
  return ((best.from + best.to + 1) / 2) * hop / SR;
}
// a voice that hardly pauses (TIGHT): the quietest 20 ms around the end of the sentence, if they are quiet enough
function lowPoint(pcm, t0, t1) {
  const SR = 44100, n = 882; let best = null;
  for (let a = Math.max(0, Math.floor((t0 - 0.06) * SR)); a + n < Math.min(pcm.length, (t1 + 0.06) * SR); a += 220) { let e = 0; for (let i = a; i < a + n; i++) e += pcm[i] * pcm[i]; if (!best || e < best.e) best = { e, a }; }
  return best && Math.sqrt(best.e / n) < 0.008 * 32768 ? (best.a + n / 2) / SR : null;
}
// a film may leave more air after its sentences (BREATH, in seconds): all of it after a long one, less after a short one
function breath(text, at) {
  const m = plain(text.slice(0, at)).match(/([^.?!]*)[.?!]["”“]?\s*$/); return m ? +(BREATH * Math.min(1, m[1].trim().length / 60)).toFixed(3) : 0;
}
// The model shouts some of the words it is told to stress. Turn those down until they are `lift` dB above the
// usual word of the take, with soft edges. Returns how many words it touched.
function calm(pcm, al, spoken, stressed, lift) {
  const SR = 44100, hop = 441, win = 1764, level = (a, b) => {
    const v = []; for (let i = Math.floor(a * SR); i + win < Math.min(pcm.length, Math.max(b, a + 0.05) * SR + win / 2); i += hop) { let e = 0; for (let k = i; k < i + win; k++) e += pcm[k] * pcm[k]; v.push(10 * Math.log10(e / win + 1)); }
    v.sort((x, y) => x - y); return v.length ? v[Math.floor((v.length - 1) * 0.9)] : 0;
  };
  const span = (from, to) => [al.character_start_times_seconds[from], al.character_end_times_seconds[to - 1]];
  const usual = [...spoken.replace(/\[[^\]]*\]/g, (t) => ' '.repeat(t.length)).matchAll(/[\p{L}\p{N}]{4,}/gu)].map((m) => level(...span(m.index, m.index + m[0].length))).sort((x, y) => x - y), mid = usual[usual.length >> 1];
  let n = 0;
  for (const w of stressed) {
    const [a, b] = span(w.from, w.to), over = level(a, b) - mid - lift; if (over < 0.5) continue; n++;
    const g = 10 ** (-over / 20), edge = 0.05 * SR, i0 = (a - 0.02) * SR, i1 = (b + 0.02) * SR;
    for (let i = Math.max(0, Math.floor(i0 - edge)); i < Math.min(pcm.length, i1 + edge); i++) { const x = Math.min(1, Math.max(0, Math.min((i - i0 + edge) / edge, (i1 + edge - i) / edge))); pcm[i] = Math.round(pcm[i] * (1 + (g - 1) * x * x * (3 - 2 * x))); }
  }
  return n;
}
async function transcribe(file, lang) {
  const form = new FormData();
  form.append('model_id', 'scribe_v1'); form.append('language_code', lang);
  form.append('file', new Blob([fs.readFileSync(file)], { type: 'audio/mpeg' }), path.basename(file));
  const res = await fetch(`${API}/speech-to-text`, { method: 'POST', headers: headers(), body: form });
  if (!res.ok) throw new Error(`speech-to-text ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json()).text;
}

const timing = {}, TAKES = [...SCRIPT, ...LINES];
let spent = 0;
for (const lang of LANGS) {
  timing[lang] = {};
  const voice = VOICE.per ? { ...VOICE, per: undefined, settings: { ...VOICE.settings, ...VOICE.per[lang] } } : VOICE;      // a language may be read faster than another
  fs.mkdirSync(path.join(ROOT, 'audio', lang), { recursive: true });
  fs.mkdirSync(path.join(CACHE, lang), { recursive: true });
  const parsed = TAKES.map((t) => parseTake(t[lang]));
  for (let i = 0; i < TAKES.length; i++) {
    const take = TAKES[i], p = parsed[i], line = i >= SCRIPT.length;
    const prev = line ? take.you?.[lang] || '' : i > 0 && SCRIPT[i - 1].ch === take.ch ? plain(parsed[i - 1].spoken) : '';
    const next = line ? take.then?.[lang] || '' : i + 1 < SCRIPT.length && SCRIPT[i + 1].ch === take.ch ? plain(parsed[i + 1].spoken) : '';
    const seed = take.seed?.[lang] || 0;
    const key = crypto.createHash('sha1').update(JSON.stringify(seed ? [voice, p.spoken, prev, next, seed] : [voice, p.spoken, prev, next])).digest('hex').slice(0, 16);
    const cacheFile = path.join(CACHE, lang, `${take.id}.${key}.json`), mp3 = path.join(ROOT, 'audio', lang, `${take.id}.mp3`);
    let data, fresh = false;
    if (fs.existsSync(cacheFile)) data = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    else if (ONLY_TAKE && !ONLY_TAKE.includes(take.id)) { continue; }
    else if (DRY) { console.log(`[dry] ${lang}/${take.id}: ${p.spoken.length} characters`); spent += p.spoken.length; continue; }
    else {
      process.stdout.write(`${lang}/${take.id} (${p.spoken.length} characters) ... `);
      data = await synthesise(p.spoken, prev, next, seed, voice);
      spent += p.spoken.length; fresh = true;
      fs.writeFileSync(cacheFile, JSON.stringify(data));
      console.log('ok');
    }
    fs.writeFileSync(mp3, Buffer.from(data.audio_base64, 'base64'));
    const al = data.alignment, starts = al.character_start_times_seconds, ends = al.character_end_times_seconds;
    if (al.characters.length !== p.spoken.length) console.warn(`  ! ${lang}/${take.id}: alignment has ${al.characters.length} characters, text has ${p.spoken.length}`);
    const scale = al.characters.length / p.spoken.length;
    const word = (k) => { while (k < starts.length - 1 && al.characters[k] === ' ') k++; if (al.characters[k] === '[') { k = al.characters.indexOf(']', k) + 1; while (k < starts.length - 1 && /[\s„]/.test(al.characters[k])) k++; } return k; };   // a stage direction in brackets is not spoken
    const at = (idx) => starts[word(Math.min(starts.length - 1, Math.round(idx * scale)))];
    // lengthen pauses: cut the take at a silent point and play the rest later
    const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', mp3, '-f', 's16le', '-ac', '1', '-ar', '44100', '-'], { maxBuffer: 1 << 28 }).stdout;
    const pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length >> 1), cuts = [];
    if (LIFT !== null && p.stressed?.length && al.characters.length === p.spoken.length && calm(pcm, al, p.spoken, p.stressed, LIFT)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', '-', '-b:a', '128k', mp3], { input: Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength) });
    for (const pz of p.pauses) {
      let k1 = Math.min(ends.length - 1, Math.round(pz.at * scale) - 1); while (k1 > 0 && /[\s.,:;?!“]/.test(al.characters[k1])) k1--;
      const k2 = word(Math.min(starts.length - 1, Math.round(pz.at * scale)));
      const c = quietPoint(pcm, ends[k1], starts[k2]);
      if (c === null) console.warn(`  ! ${lang}/${take.id}: no silence to cut at "${p.spoken.slice(Math.max(0, pz.at - 18), pz.at + 12)}"`);
      else cuts.push({ c, add: pz.add + breath(p.spoken, pz.at) });
    }
    cuts.sort((x, y) => x.c - y.c);
    const shift = (t) => { let s = 0; for (const q of cuts) if (q.c <= t + 1e-4) s += q.add; return t + s; };
    const len = duration(mp3), segs = [];
    { let from = 0, add = 0; for (const q of cuts) { segs.push([+from.toFixed(3), +q.c.toFixed(3), +(from + add).toFixed(3)]); from = q.c; add += q.add; } segs.push([+from.toFixed(3), +len.toFixed(3), +(from + add).toFixed(3)]); }
    const marks = {};
    for (const [name, idx] of Object.entries(p.marks)) marks[name] = +shift(at(idx)).toFixed(3);
    const subs = p.subs.map((s) => ({ t0: +shift(at(s.from)).toFixed(3), t1: +shift(ends[Math.min(ends.length - 1, Math.max(0, Math.round(s.to * scale) - 1))] - 0.01).toFixed(3), text: s.text }));
    const entry = { dur: +shift(len).toFixed(3), lufs: loudness(mp3), segs, marks, subs };
    if (VERIFY_ALL || (VERIFY && (fresh || ONLY_TAKE?.includes(take.id)))) {
      const heard = await transcribe(mp3, lang);
      const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
      const same = norm(heard) === norm(p.shown);
      console.log(`${same ? '  =' : '  ≠'} ${lang}/${take.id}${same ? '' : `\n      script: ${p.shown}\n      heard:  ${heard}`}`);
    }
    entry.pcm = pcm;
    timing[lang][take.id] = entry;
  }
}

if (PREVIEW) {
  const lang = LANGS[0], SR = 44100, parts = [];
  let t = 0;
  for (const take of SCRIPT) { const e = timing[lang][take.id]; if (!e) continue; t += Math.min(take.gap, 1.2); parts.push({ t, e }); t += e.dur; }
  const out = new Int16Array(Math.ceil((t + 0.5) * SR));
  for (const { t: t0, e } of parts) for (const [a, b, at] of e.segs) out.set(e.pcm.subarray(Math.floor(a * SR), Math.min(e.pcm.length, Math.floor(b * SR))), Math.floor((t0 + at) * SR));
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(SR), '-ac', '1', '-i', '-', '-b:a', '128k', PREVIEW], { input: Buffer.from(out.buffer) });
  console.log(`preview: ${PREVIEW} (${t.toFixed(1)} s)`);
}
for (const lang of Object.keys(timing)) for (const e of Object.values(timing[lang])) delete e.pcm;

// merge with what is already there, so that --only and --take keep the rest
const outFile = path.join(ROOT, 'js', 'timing.js');
let old = {};
if (fs.existsSync(outFile)) { try { old = JSON.parse(fs.readFileSync(outFile, 'utf8').replace(/^[^{]*/, '').replace(/;\s*$/, '')); } catch (e) { old = {}; } }
for (const lang of Object.keys(timing)) old[lang] = { ...(old[lang] || {}), ...timing[lang] };
if (!DRY) fs.writeFileSync(outFile, `// Generated by tools/narrate.mjs. Do not edit: times come from the synthesised audio.\nexport const TIMING = ${JSON.stringify(old, null, 1)};\n`);
for (const lang of Object.keys(old)) {
  const takes = SCRIPT.map((t) => old[lang][t.id]).filter(Boolean);
  const speech = takes.reduce((a, t) => a + t.dur, 0), gaps = SCRIPT.reduce((a, t) => a + t.gap, 0);
  console.log(`${lang}: ${takes.length}/${SCRIPT.length} takes, ${speech.toFixed(1)} s of speech, ${(speech + gaps).toFixed(1)} s with pauses`);
}
console.log(`characters sent in this run: ${spent}`);
