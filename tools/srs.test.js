// node tools/srs.test.js
const assert = require('assert');
const { grade, buildQueue, strength } = require('../docs/srs.js');

let r = grade(undefined, 'good', 100);
assert.deepEqual([r.gap, r.card.due], [7, 100]);
r = grade(r.card, 'good', 100);
assert.deepEqual([r.gap, r.card.due], [0, 101]);
const gaps = [];
for (let day = 101, i = 0; i < 5; i++) { r = grade(r.card, 'good', day); gaps.push(r.card.int); day = r.card.due; }
assert(gaps.every((g, i) => !i || g > gaps[i - 1]), 'intervals grow');
const before = r.card;
r = grade(before, 'again', 500);
assert.equal(r.gap, 3);
assert(r.card.int < before.int && r.card.ease < before.ease && r.card.due === 500);
assert.equal(strength(r.card), 1);
assert.equal(grade(undefined, 'easy', 1).card.due, 5);

const done = { step: 2, int: 1, due: 1, ease: 2.3, reps: 1 };
assert.deepEqual(buildQueue(['a', 'b', 'c', 'd', 'e'], { a: done, b: done, c: { ...done, due: 9 } }, 1, 1), ['a', 'b', 'd']);
assert.deepEqual(buildQueue(['a', 'b'], {}, 1, 0), []);
console.log('ok');
