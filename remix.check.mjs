// node remix.check.mjs — Remix by rules: trim keeps everything and the total, swap targets directly, shorten fits.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'remix-'));
for (const f of ['remix', 'progbuild', 'focus', 'supersets', 'history', 'catalog']) copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const { remix } = await import(join(dir, 'remix.js'));
const { estimateMinutes } = await import(join(dir, 'focus.js'));
const { indexCatalog, guess } = await import(join(dir, 'catalog.js'));
const cat = indexCatalog(JSON.parse(readFileSync('src__lib__catalog.json', 'utf8')));
const links = { 'Bench Press': '0025', 'Close-grip Bench Press': '1719', 'Overhead Press': '0091', 'Lateral Raise': '0334', 'Triceps Pushdown': '0241', 'Curl': '0294', 'Row': '0027' };
const lib = (n) => guess(n, links, cat);
const ex = (name, sets = 3, rest = 90, extra = {}) => ({ name, sets, repRange: '8-12', restSeconds: rest, ...extra });
const push = { name: 'Push', exercises: [ex('Bench Press', 4, 180), ex('Overhead Press', 3, 150), ex('Close-grip Bench Press', 3, 120), ex('Lateral Raise', 4), ex('Triceps Pushdown', 3)] };
const total = (e) => e.reduce((a, x) => a + x.sets, 0);

// Trim: same exercises, same total sets, focus gets more and goes first
let r = remix(push, { mode: 'trim', focus: 'triceps' }, lib);
assert.equal(r.exercises.length, 5);
assert.equal(total(r.exercises), total(push.exercises));
assert.equal(r.exercises[0].name, 'Close-grip Bench Press', 'catalog says close-grip bench targets triceps');
assert.ok(r.exercises.find((e) => e.name === 'Triceps Pushdown').sets > 3);
assert.ok(r.exercises.every((e) => e.sets >= 1));
assert.match(r.changeDescription, /Moved \d sets? onto/);
assert.equal(push.exercises[0].sets, 4, 'the original is not mutated');
assert.match(remix(push, { mode: 'trim', focus: 'calves' }, lib).error, /Nothing in Push targets calves/);

// Swap: an exercise that only helps chest-side triceps → a direct triceps one, same sets/reps
r = remix(push, { mode: 'swap', focus: 'shoulders' }, lib);
assert.ok(!r.error, r.error);
const swapped = r.exercises.filter((e, i) => e.name !== push.exercises[i].name);
assert.ok(swapped.length >= 1 && swapped.length <= 2);
for (const e of swapped) assert.equal(lib(e.name)?.t ?? 'delts', 'delts', `${e.name} should target delts`);

// Swap never leaves a muscle with nothing: a two-exercise chest day keeps one chest exercise
const chestDay = { name: 'Chest', exercises: [ex('Bench Press', 4, 180), { ...ex('Cable Fly', 3), name: 'Cable Fly' }] };
const lib2 = (n) => guess(n, { ...links, 'Cable Fly': '0227' }, cat);
r = remix(chestDay, { mode: 'swap', focus: 'shoulders' }, lib2);
assert.ok(!r.error, r.error);
assert.equal(r.exercises.filter((e) => lib2(e.name)?.t === 'pectorals').length, 1, r.exercises.map((e) => e.name).join());
assert.equal(r.exercises[0].name, 'Bench Press', 'swaps from the end');
r = remix({ name: 'One', exercises: [ex('Bench Press', 4, 180)] }, { mode: 'swap', focus: 'shoulders' }, lib2);
assert.match(r.error, /take a muscle out/);

// Locked exercises are never touched
const locked = { name: 'L', exercises: [ex('Bench Press', 4, 180, { supersetWith: 'Row' }), ex('Row', 4, 180, { supersetWith: 'Bench Press' }), ex('Curl', 3)] };
r = remix(locked, { mode: 'trim', focus: 'chest' }, lib);
assert.ok(r.error, 'only locked chest work → error, not a silent change');

// Shorten: rest, then sets, then exercises; first two kept; lands at or under the target
const long = { name: 'Long', exercises: [ex('Bench Press', 5, 180), ex('Row', 5, 180), ex('Overhead Press', 4, 150), ex('Curl', 4, 90), ex('Lateral Raise', 4, 90), ex('Triceps Pushdown', 4, 90)] };
assert.ok(estimateMinutes(long.exercises) > 60);
r = remix(long, { mode: 'shorten', minutes: 30 }, lib);
assert.ok(estimateMinutes(r.exercises) <= 30, `${estimateMinutes(r.exercises)} min`);
assert.deepEqual(r.exercises.slice(0, 2).map((e) => e.name), ['Bench Press', 'Row']);
assert.match(r.changeDescription, /shorter rest/);
assert.match(remix(push, { mode: 'shorten', minutes: 120 }, lib).error, /already fits/);
console.log('remix.check: ok');
