// How is the speaker doing for time? Run: node --test talk/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { endOf, pace, tempo, typedTime } from '../js/pace.js';

const at = (h, m, s = 0) => new Date(2027, 2, 2, h, m, s).getTime(), min = 60;

test('the end of the slot is a time of day, today', () => assert.equal(endOf('14:45', at(14, 6)), at(14, 45)));
test('a slot that ends after midnight ends tomorrow', () => assert.equal(endOf('00:15', at(23, 30)), at(0, 15) + 864e5));
test('a slot that ended a moment ago has ended today', () => assert.equal(endOf('14:45', at(14, 50)), at(14, 45)));
test('no end, or no time of day, means no end', () => { for (const x of ['', null, undefined, 'soon', '25:00', '14:75']) assert.equal(endOf(x, at(14, 0)), null); });

const plan = { here: 2 * min, after: 30 * min };
test('six minutes late to start: the time left counts to the end of the slot', () => assert.equal(pace({ now: at(14, 6), end: at(14, 45), ...plan }).left, 39 * min));
test('spare time is what the rest of the plan does not need', () => assert.equal(pace({ now: at(14, 6), end: at(14, 45), inScene: 0, ...plan }).spare, 7 * min));
test('time spent in the scene as planned costs no spare time', () => assert.equal(pace({ now: at(14, 7), end: at(14, 45), inScene: 1 * min, ...plan }).spare, 7 * min));
test('a scene that runs over its plan costs spare time', () => assert.equal(pace({ now: at(14, 10), end: at(14, 45), inScene: 4 * min, ...plan }).spare, 5 * min));
test('too little time left: spare time is negative, that much has to go', () => assert.equal(pace({ now: at(14, 20), end: at(14, 45), inScene: 0, ...plan }).spare, -7 * min));
test('after the end the time left is negative', () => assert.equal(pace({ now: at(14, 46, 30), end: at(14, 45), inScene: 0, here: 0, after: 0 }).left, -90));

test('enough time for the plan and the questions: keep going', () => { for (const spare of [0, 5 * min, 6 * min]) assert.deepEqual(tempo({ spare, reserve: 5 * min }), { dir: 0, by: 0 }); });
test('half a minute too little is no reason to rush', () => assert.equal(tempo({ spare: -29, reserve: 5 * min }).dir, 0));
test('the plan no longer fits: faster, by what is missing', () => assert.deepEqual(tempo({ spare: -3 * min, reserve: 5 * min }), { dir: 1, by: 3 * min }));
test('more time than the plan and the questions need: slower, by what is left over', () => assert.deepEqual(tempo({ spare: 9 * min, reserve: 5 * min }), { dir: -1, by: 4 * min }));

test('digits typed on stage become a time of day', () => { assert.equal(typedTime('1445'), '14:45'); assert.equal(typedTime('945'), '09:45'); });
test('digits that are no time of day are refused', () => { for (const x of ['2500', '1475', '14', '']) assert.equal(typedTime(x), null); });
