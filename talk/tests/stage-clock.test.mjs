// The clock on the slides obeys the same examples as the Java program: they are read from the specification.
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFile } from 'node:fs/promises';
import { reading } from '../js/stage-clock.js';
const spec = await readFile(new URL('../example/docs/spec.adoc', import.meta.url), 'utf8');
const rows = [...spec.matchAll(/^ *\| (\d\d):(\d\d):(\d\d) +\| (-?\d+:\d\d) +\| (\w+) +\|/gm)];
test('the specification has examples for time and color', () => assert.ok(rows.length >= 9));
for (const [, h, m, s, display, color] of rows) test(`BR-3, BR-5, BR-6, BR-7 after ${h}:${m}:${s}: ${display} on ${color}`, () => assert.deepEqual(reading(45 * 60 - (h * 3600 + m * 60 + Number(s))), { digits: display, color }));
