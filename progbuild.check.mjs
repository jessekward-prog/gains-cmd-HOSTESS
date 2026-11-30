// node progbuild.check.mjs — the Wizard's program builder follows the answers.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'progbuild-'));
for (const f of ['progbuild', 'catalog']) copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const { buildProgram } = await import(join(dir, 'progbuild.js'));
const { indexCatalog, guess } = await import(join(dir, 'catalog.js'));
const cat = indexCatalog(JSON.parse(readFileSync('src__lib__catalog.json', 'utf8')));

const ALL = { barbell: true, dumbbells: true, machines: true, cables: true, bodyweight: true };
const base = { name: 'Test', split: 'push-pull-legs', days: '3', duration: '60', equipment: ALL, repRange: 'hypertrophy', experience: 'intermediate',
  trainingPref: 'mixed', intensity: 'moderate', cardio: 'none', setsPerExercise: '4', restTime: 'medium' };

let p = buildProgram(base);
assert.deepEqual(p.workouts.map((w) => w.name), ['Push', 'Pull', 'Legs']);
assert.ok(p.workouts.every((w) => w.exercises.length === 6), 'six exercises for 60 min');
assert.equal(p.workouts[0].exercises[0].name, 'Barbell Bench Press');
assert.equal(p.workouts[0].exercises[0].repRange, '8-12');
assert.equal(p.workouts[0].exercises[0].restSeconds, 150);
assert.ok(p.workouts.every((w) => new Set(w.exercises.map((e) => e.name)).size === w.exercises.length), 'no repeats in a day');

// Six days of PPL: A and B days, and they differ
p = buildProgram({ ...base, days: '6' });
assert.deepEqual(p.workouts.map((w) => w.name), ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B']);
assert.notDeepEqual(p.workouts[0].exercises.map((e) => e.name), p.workouts[3].exercises.map((e) => e.name));

// Bodyweight only: nothing that needs equipment
p = buildProgram({ ...base, equipment: { bodyweight: true }, split: 'full-body', days: '3' });
const { POOL, SLOT_TARGETS } = await import(join(dir, 'progbuild.js'));
const bw = new Set(Object.values(POOL).flat().filter(([, eq]) => eq === 'bodyweight').map(([n]) => n));
for (const w of p.workouts) for (const e of w.exercises) assert.ok(bw.has(e.name), `bodyweight program has ${e.name}`);

// Avoid and prefer
p = buildProgram({ ...base, avoidExercises: 'deadlift, squat', preferredExercises: 'Hammer Curl, Zercher Carry' });
const names = p.workouts.flatMap((w) => w.exercises.map((e) => e.name));
assert.ok(!names.some((n) => /deadlift|squat/i.test(n)), names.join());
assert.ok(names.includes('Hammer Curl'));
assert.ok(names.includes('Zercher Carry'), 'a preferred exercise outside the pools is still added');

// Strength, beginner, low intensity, cardio, custom split
p = buildProgram({ ...base, repRange: 'strength', experience: 'beginner', intensity: 'low', setsPerExercise: '5', cardio: 'light', split: 'custom', days: '4', duration: '45' });
assert.deepEqual(p.workouts.map((w) => w.name), ['Upper A', 'Lower A', 'Upper B', 'Lower B']);
assert.equal(p.workouts[0].exercises[0].type, 'cardio', 'light cardio is a warm-up first');
assert.equal(p.workouts[0].exercises[0].targetDurationSec, 600);
const lifts = p.workouts[0].exercises.filter((e) => e.type !== 'cardio');
assert.equal(lifts.length, 4, '45 min, beginner');
assert.ok(lifts.every((e) => e.sets === 3), 'beginner caps sets');
assert.equal(lifts[0].repRange, '3-5');

// Shuffle changes picks; the same seed gives the same program
assert.notDeepEqual(buildProgram(base, 1), buildProgram(base, 0));
assert.deepEqual(buildProgram(base, 2), buildProgram(base, 2));

// Every pool exercise points at a real library entry that trains the slot's muscle
const byId = Object.fromEntries(JSON.parse(readFileSync('src__lib__catalog.json', 'utf8')).map((x) => [x.id, x]));
let count = 0;
for (const [slot, list] of Object.entries(POOL)) for (const [name, , id] of list) {
  const x = byId[id];
  assert.ok(x, `${name}: no library entry ${id}`);
  assert.ok(SLOT_TARGETS[slot].includes(x.t), `${name} (${slot}) → ${x.n} trains ${x.t}`);
  count++;
}
// and a built program carries those links, so the muscle map uses them
p = buildProgram(base);
for (const w of p.workouts) for (const e of w.exercises) assert.ok(byId[p.links[e.name]], `${e.name} has no link`);
assert.equal(guess('Machine Row', p.links, cat)?.id ?? guess('Seated Cable Row', p.links, cat)?.id, p.links['Machine Row'] ?? p.links['Seated Cable Row']);
console.log(`progbuild.check: ok (${count} pool exercises, all linked to the right library muscle)`);
