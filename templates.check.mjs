// node templates.check.mjs — every template exercise is linked to the library, ranges parse.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'templates-'));
for (const f of ['templates', 'progbuild']) copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const { TEMPLATES, templateProgram } = await import(join(dir, 'templates.js'));
assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, TEMPLATES.length);
for (const t of TEMPLATES) {
  const p = templateProgram(t);
  assert.ok(p.workouts.length >= 2, t.id);
  for (const w of p.workouts) {
    assert.ok(w.exercises.length >= 3, `${t.id}/${w.name}`);
    assert.equal(new Set(w.exercises.map((e) => e.name)).size, w.exercises.length, `${t.id}/${w.name} repeats an exercise`);
    for (const e of w.exercises) {
      assert.ok(p.links[e.name], `${t.id}: ${e.name} is not in the Wizard pools, so it has no library link`);
      assert.match(e.repRange, /^\d+-\d+$/, `${e.name} ${e.repRange}`);
      const [a, b] = e.repRange.split('-').map(Number);
      assert.ok(a <= b && e.sets >= 1 && e.sets <= 6 && e.restSeconds >= 45 && e.restSeconds <= 300, `${t.id}: ${e.name}`);
    }
  }
}
console.log(`templates.check: ok (${TEMPLATES.length} templates)`);
