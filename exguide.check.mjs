// node exguide.check.mjs — form cues and swaps for an exercise.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'exguide-'));
for (const f of ['exguide', 'coachkb', 'progbuild', 'catalog']) copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const { formCardFor, swapsFor } = await import(join(dir, 'exguide.js'));
const { indexCatalog } = await import(join(dir, 'catalog.js'));
const cat = indexCatalog(JSON.parse(readFileSync('src__lib__catalog.json', 'utf8')));
const x = (id) => cat.byId[id];

assert.equal(formCardFor('Romanian Deadlift')?.id, 'rdl', 'specific before general');
assert.equal(formCardFor('Deadlift')?.id, 'deadlift');
assert.equal(formCardFor('Incline DB Press', x('0314'))?.id, 'bench', 'falls back to the library name');
assert.equal(formCardFor('Lat Pulldowns')?.id, 'pullup');
assert.equal(formCardFor('Seated Cable Row')?.id, 'row');
assert.equal(formCardFor('Hammer Curl')?.id, 'curl');
assert.equal(formCardFor('Plank', x('0274')), null, 'no card rather than a wrong one');

// Swaps: same muscle as the library entry, same equipment first, never itself
const lp = x('0739'); // sled 45° leg press → glutes
const s = swapsFor('Leg Press', lp, cat.byId);
assert.ok(s.length > 0 && s.length <= 5);
for (const w of s) assert.equal(cat.byId[Object.values((await import(join(dir, 'progbuild.js'))).POOL).flat().find(([n]) => n === w.name)[2]].t, lp.t);
assert.ok(!s.some((w) => w.name === 'Leg Press'));
const bench = swapsFor('Barbell Bench Press', x('0025'), cat.byId);
assert.equal(bench[0].same, true, 'same equipment first');
assert.equal(bench[0].eq, 'barbell');
assert.deepEqual(swapsFor('X', null, cat.byId), []);
console.log('exguide.check: ok');
