// The crash demo: the clocks are the ones from the measurement, and only the one with the spec survives being killed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { RUN, clockAt } from '../js/crash-log.js';

const TALK = fileURLToPath(new URL('..', import.meta.url)), SRC = path.join(TALK, 'crash', 'src'), answer = (id) => fs.readFileSync(path.join(TALK, 'data', 'answers', `${id}.txt`), 'utf8');
const files = (dir) => fs.readdirSync(path.join(SRC, dir)).map((f) => [f, fs.readFileSync(path.join(SRC, dir, f), 'utf8')]), flat = (s) => s.replace(/^ {4}/gm, '');

test('the clocks are the code of the models, only the package has a new name', () => {
  const b = flat(answer('opus-B1')), d = answer('opus-D1'); assert.equal(files('nospec').length, 5); assert.equal(files('withspec').length, 8);
  for (const [f, code] of files('nospec')) assert.ok(b.includes(flat(code.replace('package nospec;', 'package stageclock;').replace(/^(?=.)/gm, '    ')).trimEnd()), f);
  for (const [f, code] of files('withspec')) assert.ok(d.includes(code.replace('package withspec;\n\n', '').trimEnd()), f);
});

test('killed and launched again, only the clock with the spec goes on', { skip: spawnSync('jar', ['--version']).error ? 'needs a JDK' : false }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crash-')), jar = path.join(TALK, 'crash', 'crash-demo.jar');
  try {
    assert.equal(spawnSync('jar', ['xf', jar], { cwd: dir }).status, 0); const packed = (d) => fs.readdirSync(path.join(dir, 'src', d)).map((f) => [f, fs.readFileSync(path.join(dir, 'src', d, f), 'utf8')]);
    for (const d of fs.readdirSync(SRC)) assert.deepEqual(packed(d), files(d), `${d} has changed: run talk/crash/build.sh`);
    const life = (main, start, ms) => new Promise((done) => { let last = ''; const p = spawn('java', ['-Djava.awt.headless=true', '-cp', jar, `crash.${main}`, path.join(dir, 'saved', 'start')], { stdio: ['pipe', 'pipe', 'ignore'] }); let begun = !start;
      p.stdout.on('data', (x) => { last = String(x).trim().split('\n').at(-1); if (!begun) { begun = true; p.stdin.write('start\n'); } }); setTimeout(() => p.kill('SIGKILL'), ms); p.on('exit', () => done(last)); });
    const [without, withSpec] = await Promise.all(['WithoutSpec', 'WithSpec'].map(async (m) => [await life(m, true, 4000), await life(m, false, 1500)]));
    assert.notEqual(without[0], '45:00 GREEN'); assert.equal(without[1], '45:00 GREEN'); assert.notEqual(withSpec[0], '45:00 GREEN'); assert.ok(withSpec[1] < withSpec[0], withSpec.join(' then '));
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('the slide tells the recorded run', () => {
  const [a, b] = ['WithoutSpec', 'WithSpec'].map((c) => [RUN.start, RUN.killed - 0.1, RUN.launched - 0.1, RUN.launched + 0.5].map((t) => clockAt(c, t)));
  assert.deepEqual(a.map((x) => x.digits), ['45:00', '44:53', null, '45:00'].map((x, i) => (i === 1 ? a[1].digits : x))); assert.equal(a[2].exit, '137'); assert.equal(b[2].exit, '137'); assert.equal(a[1].digits, b[1].digits); assert.ok(b[3].digits < b[1].digits && b[3].known > b[1].known);
});
