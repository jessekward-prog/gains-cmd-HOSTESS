// node coachq.check.mjs — the Coach's buttons: every answer comes from the data, nothing crashes on empty.
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'coachq-'));
for (const f of ['coachq', 'coachkb', 'history', 'focus', 'supersets', 'catalog', 'upnext', 'quest', 'skies', 'borders', 'places'])
  copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const Q = await import(join(dir, 'coachq.js'));
const K = await import(join(dir, 'coachkb.js'));

const set = (w, r, extra = {}) => ({ weight: String(w), reps: String(r), completed: true, ...extra });
const W = (date, name, exs, duration = 50) => ({ date, workout_name: name, program_name: 'PPL', duration, exercises: JSON.stringify(exs) });
const now = new Date('2026-11-30T18:00:00'); // a Monday
const history = [
  W('2026-11-30', 'Push', [{ name: 'Bench Press', sets: [set(85, 6), set(80, 8)] }, { name: 'Assisted Dip', sets: [set(20, 8)] }], 48),
  W('2026-11-27', 'Pull', [{ name: 'Barbell Row', sets: [set(60, 10)] }], 40),
  W('2026-11-25', 'Push', [{ name: 'Bench Press', sets: [set(80, 8), set(80, 8)] }, { name: 'Assisted Dip', sets: [set(25, 8)] }], 55),
  W('2026-11-18', 'Push', [{ name: 'Bench Press', sets: [set(75, 8)] }, { name: 'Assisted Dip', sets: [set(30, 8)] }], 60),
  { date: '2026-11-26', program_name: 'LEVEL_UP_MILESTONE', notes: 'LEVEL_UP:x' },
];
const programs = [{ name: 'PPL', workouts: JSON.stringify([{ name: 'Push', exercises: [{ name: 'Bench Press', sets: 3, repRange: '6-10' }] }, { name: 'Pull', exercises: [{ name: 'Barbell Row', sets: 3, repRange: '8-12' }] }]) }];
const ctx = { history, programs, now };
const a = (id, extra = {}) => Q.answerPersonal(id, { ...ctx, ...extra });

assert.match(a('week'), /This week: \*\*1 workout\*\*, 3 sets/);
assert.match(a('week'), /Last week: 2 workouts/);
assert.match(a('streak'), /3 weeks in a row/);
assert.match(a('last'), /\*\*Push\*\* on Mon,? 30 Nov/);
assert.match(a('last'), /Bench Press: 85 kg × 6, 80 kg × 8/);
assert.match(a('last'), /Assisted Dip: 20 kg assist × 8/);
assert.match(a('next'), /Pull is up next|\*\*Pull\*\*/);
assert.match(a('progress', { exercise: 'Bench Press' }), /Up 10 kg on your top set/);
assert.match(a('progress', { exercise: 'Assisted Dip' }), /Down 10 kg of assistance/, 'assisted is inverted');
assert.match(a('best', { exercise: 'Bench Press' }), /85 kg × 6 on Mon,? 30 Nov/);
assert.match(a('best', { exercise: 'Assisted Dip' }), /20 kg assist × 8/);
assert.match(a('lastDid', { exercise: 'Barbell Row' }), /60 kg × 10/);
assert.match(a('prs'), /Bench Press\*\* 85 kg × 6/);
assert.match(a('prs'), /Assisted Dip\*\* 20 kg assist/);
assert.doesNotMatch(a('prs'), /18 Nov/, 'a first session is a baseline');
assert.match(a('often'), /Bench Press: 3 sessions/);
assert.match(a('length'), /averaged \*\*51 min\*\*/);
assert.match(a('total'), /All time: \*\*/);
assert.doesNotMatch(a('total'), /NaN/);
assert.match(a('levelUp', { recs: { recommendations: [{ exercise: 'Bench Press', currentWeight: '80', newWeight: '82.5' }] } }), /Bench Press\*\*: 80 → 82.5 kg/);
assert.match(a('levelUp', { recs: null }), /Couldn’t reach/);
assert.match(a('hero', { prof: { lvl: 4, xp: 300, quests: 7, crits: 12, vol: 5000, packs: 2 } }), /level 4/);
assert.deepEqual(Q.topExercises(history).slice(0, 2), ['Bench Press', 'Assisted Dip']);

// Timed and untyped failure sets show in "last workout"
const h2 = [W('2026-11-30', 'Core', [{ name: 'Plank', sets: [{ type: 'timed', timedSec: 60, reps: '', completed: true }] }, { name: 'Leg Press', sets: [{ weight: '100', reps: 'failure', completed: true }] }])];
const last2 = Q.answerPersonal('last', { history: h2, programs, now });
assert.match(last2, /Plank: 60s/); assert.match(last2, /Leg Press: 100 kg to failure/);

// Nothing crashes or prints junk on an empty account, for every button
for (const p of Q.PERSONAL) {
  const t = Q.answerPersonal(p.id, { history: [], programs: [], now, exercise: 'Bench Press' });
  assert.ok(t && !/undefined|NaN|\[object/.test(t), `${p.id}: ${t}`);
}
// Every card has a topic that exists, a question and an answer; follow-ups point at real questions
const topics = new Set(K.TOPICS.map((t) => t[0]));
const ids = new Set(Q.PERSONAL.map((p) => p.id));
for (const c of K.CARDS) {
  assert.ok(topics.has(c.topic) && c.q && c.a.length > 40, c.id);
  for (const s of c.see) assert.ok(ids.has(s), `${c.id} → ${s}`);
}
assert.equal(new Set(K.CARDS.map((c) => c.id)).size, K.CARDS.length, 'card ids are unique');
console.log(`coachq.check: ok (${Q.PERSONAL.length} personal questions, ${K.CARDS.length} cards)`);
