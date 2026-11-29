// node coach.check.mjs — coach notes written by code: right facts, never weight advice.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const { coachNotes } = createRequire(import.meta.url)('./coach.js');

const set = (weight, reps, extra = {}) => ({ weight: String(weight), reps: String(reps), completed: true, ...extra });
const ex = (name, sets, extra = {}) => ({ name, sets, targetSets: sets.length, ...extra });
const past = (date, workout_name, exercises) => ({ date, workout_name, exercises: JSON.stringify(exercises) });

const history = [
  past('2026-11-20', 'Push', [ex('Bench Press', [set(80, 8), set(80, 8)]), ex('Assisted Dip', [set(30, 8)]), ex('Cable Fly', [set(20, 10)])]),
  past('2026-11-10', 'Push', [ex('Bench Press', [set(75, 8)])]),
];

// A weight PR
let n = coachNotes({ workoutName: 'Push', duration: 50, history, seed: 1,
  exercises: [ex('Bench Press', [set(85, 6), set(80, 8)]), ex('Cable Fly', [set(20, 10)])] });
assert.match(n.highlight, /New best on Bench Press: 85 kg × 6/);
assert.match(n.summary, /3 sets across 2 exercises in 50 min/);
assert.match(n.summary, /more volume than your last Push|less volume|same volume/);

// Assisted lifts are inverted: less assistance is the PR, more is not
n = coachNotes({ workoutName: 'Push', history, seed: 2, exercises: [ex('Assisted Dip', [set(25, 8)])] });
assert.match(n.highlight, /Assisted Dip: 25 kg of assistance × 8, less help than ever/);
n = coachNotes({ workoutName: 'Push', history, seed: 2, exercises: [ex('Assisted Dip', [set(35, 8)])] });
assert.doesNotMatch(n.highlight, /New best/);

// Same weight, more reps than last time (not a PR: the 20 Nov best was 8 at 80)
n = coachNotes({ workoutName: 'Push', history, seed: 3, exercises: [ex('Cable Fly', [set(20, 12)])] });
assert.match(n.highlight, /New best on Cable Fly: 12 reps at 20 kg/);

// First time on a workout = baseline, no PR claimed
n = coachNotes({ workoutName: 'Legs', history, seed: 4, exercises: [ex('Squat', [set(100, 5)])] });
assert.match(n.summary, /First Legs logged/);
assert.doesNotMatch(n.highlight, /New best/);

// Unlogged sets come first in the recommendation
n = coachNotes({ workoutName: 'Push', history, seed: 5,
  exercises: [{ name: 'Bench Press', targetSets: 3, sets: [set(80, 8), { weight: '80', reps: '8', completed: false }, { weight: '80', reps: '8', completed: false }] }] });
assert.match(n.recommendation, /2 planned sets of Bench Press went unlogged/);

// Rep drop-off across sets → more rest
n = coachNotes({ workoutName: 'Push', history, seed: 6, exercises: [ex('Bench Press', [set(80, 10), set(80, 8), set(80, 6)])] });
assert.match(n.recommendation, /fell from 10 to 6/);

// Stale muscle group
n = coachNotes({ workoutName: 'Push', history, seed: 7, groups: [{ label: 'Legs', daysSinceLast: 12 }, { label: 'Back', daysSinceLast: 9 }],
  exercises: [ex('Bench Press', [set(80, 8), set(80, 8)])] });
assert.match(n.recommendation, /Legs last trained 12 days ago/);

// Never weight advice, whatever the input
for (let s = 0; s < 40; s++) {
  const r = coachNotes({ workoutName: 'Push', history, seed: s, tone: ['encouraging', 'tough', 'analytical', 'chill'][s % 4],
    exercises: [ex('Bench Press', [set(80, 8), set(80, 8)])] });
  assert.doesNotMatch(r.text, /(increase|decrease|add|drop|lower|raise)\s+(the\s+)?weight|go heavier|go lighter/i, r.text);
}

// Own notes quoted, old text shape kept
n = coachNotes({ workoutName: 'Push', history, seed: 8, exercises: [ex('Bench Press', [set(80, 8)], { notes: [{ role: 'user', content: 'left shoulder tight' }, { role: 'assistant', content: 'x' }] })] });
assert.match(n.text, /💬 Notes: Bench Press: “left shoulder tight”/);
assert.match(n.text, /\n\nHighlight: .+\n\nRecommendation: /);

// Same seed → same words; nothing crashes on empty input
assert.equal(coachNotes({ workoutName: 'Push', history, seed: 9, exercises: [] }).text, coachNotes({ workoutName: 'Push', history, seed: 9, exercises: [] }).text);
assert.ok(coachNotes().text.length > 0);
// Two PRs named together; assisted kilos don't make a harder session read as "less volume"
n = coachNotes({ workoutName: 'Push', history, seed: 10, exercises: [ex('Bench Press', [set(85, 6)]), ex('Assisted Dip', [set(25, 8)])] });
assert.match(n.highlight, /^2 new bests\. Bench Press: 85 kg × 6\. Assisted Dip: 25 kg of assistance × 8/);
// Server labels are shortened
n = coachNotes({ workoutName: 'Push', history, seed: 11, groups: [{ label: 'Legs (squats, deadlifts, lunges, leg press, hip thrust, etc.)', daysSinceLast: 9 }], exercises: [ex('Bench Press', [set(80, 8), set(80, 8)])] });
assert.match(n.recommendation, /^Legs last trained 9 days ago/);
// Singular wording
n = coachNotes({ workoutName: 'Push', history, seed: 12, exercises: [{ name: 'Bench Press', targetSets: 2, sets: [set(80, 8), { weight: '80', reps: '8', completed: false }] }] });
assert.match(n.recommendation, /Finish it next time/);
console.log('coach.check: ok');
