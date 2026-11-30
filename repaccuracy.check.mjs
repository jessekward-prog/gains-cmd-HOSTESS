// node repaccuracy.check.mjs — check-mode accuracy: only checked rows, right maths.
import assert from 'node:assert/strict';
import { repAccuracy } from './src__lib__repaccuracy.js';
const row = (exercise, reps, predicted, checked = true, at = '2026-12-01') => ({ exercise, reps: String(reps), predicted, checked, created_at: at });
assert.equal(repAccuracy([]), null);
assert.equal(repAccuracy([row('Curl', 10, 10, false)]), null, 'unchecked rows are prefilled labels: ignored');
const a = repAccuracy([
  row('Curl', 10, 10), row('Curl', 10, 12, true, '2026-12-02'), row('Curl', 12, 11, true, '2026-12-03'),
  row('Lat Pulldown', 15, 15), row('Lat Pulldown', 15, 15), row('Lat Pulldown', 10, 10, false), row('Squat', 'failure', 8),
]);
assert.equal(a.sets, 5);
assert.equal(a.exact, 60);
assert.equal(a.within1, 80);
assert.equal(a.meanOff, 0.6);
assert.equal(a.bias, 0.2);
assert.equal(a.exercises[0].name, 'Curl');
assert.equal(a.exercises[0].bias, 0.3);
assert.deepEqual(a.misses.map((m) => m.off), [-1, 2], 'newest first');
console.log('repaccuracy.check: ok');
