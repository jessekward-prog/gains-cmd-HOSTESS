// Build a program from the Wizard's answers, by rules, no AI.
// Exercises come from hand-picked pools of common gym names (so the library
// matches them for the muscle map and the animations), filtered by the
// equipment you have. A seed reshuffles the picks.

// Each slot: [name, equipment, library id]. Equipment keys match the Wizard's
// checkboxes. The id is the exact exercise-library entry, saved as an exercise
// link with the program, so the muscle map and animations are right from day one.
const POOL = {
  chestPress: [['Barbell Bench Press', 'barbell', '0025'], ['Dumbbell Bench Press', 'dumbbells', '0289'], ['Machine Chest Press', 'machines', '0577'], ['Push-up', 'bodyweight', '0662']],
  inclinePress: [['Incline Dumbbell Press', 'dumbbells', '0314'], ['Incline Barbell Bench Press', 'barbell', '0047'], ['Incline Machine Press', 'machines', '1299'], ['Decline Push-up', 'bodyweight', '0279']],
  chestFly: [['Cable Fly', 'cables', '0227'], ['Pec Deck', 'machines', '0596'], ['Dumbbell Fly', 'dumbbells', '0308']],
  vertPull: [['Lat Pulldown', 'cables', '2330'], ['Pull-up', 'bodyweight', '0652'], ['Assisted Pull-up', 'machines', '0017'], ['Straight-arm Pulldown', 'cables', '0238']],
  horizPull: [['Seated Cable Row', 'cables', '0861'], ['Barbell Row', 'barbell', '0027'], ['Dumbbell Row', 'dumbbells', '0292'], ['Machine Row', 'machines', '1350'], ['Inverted Row', 'bodyweight', '0499']],
  ohp: [['Dumbbell Shoulder Press', 'dumbbells', '0405'], ['Overhead Press', 'barbell', '0091'], ['Machine Shoulder Press', 'machines', '0603']],
  lateral: [['Dumbbell Lateral Raise', 'dumbbells', '0334'], ['Cable Lateral Raise', 'cables', '0178'], ['Machine Lateral Raise', 'machines', '0584']],
  rearDelt: [['Face Pull', 'cables', '0203'], ['Reverse Pec Deck', 'machines', '0602'], ['Dumbbell Rear Delt Fly', 'dumbbells', '0378']],
  biceps: [['Dumbbell Curl', 'dumbbells', '0294'], ['Barbell Curl', 'barbell', '0031'], ['Cable Curl', 'cables', '0868'], ['Hammer Curl', 'dumbbells', '0313'], ['Machine Preacher Curl', 'machines', '0592'], ['Chin-up', 'bodyweight', '1326']],
  triceps: [['Cable Triceps Pushdown', 'cables', '0241'], ['Overhead Cable Triceps Extension', 'cables', '0194'], ['Dumbbell Overhead Triceps Extension', 'dumbbells', '2188'], ['Skull Crusher', 'barbell', '0060'], ['Dips', 'bodyweight', '0814']],
  squat: [['Barbell Back Squat', 'barbell', '0043'], ['Leg Press', 'machines', '0739'], ['Goblet Squat', 'dumbbells', '1760'], ['Hack Squat', 'machines', '0743'], ['Jump Squat', 'bodyweight', '0514']],
  hinge: [['Romanian Deadlift', 'barbell', '0085'], ['Dumbbell Romanian Deadlift', 'dumbbells', '1459'], ['Deadlift', 'barbell', '0032'], ['Cable Pull-through', 'cables', '0196'], ['Back Extension', 'bodyweight', '0489']],
  lunge: [['Bulgarian Split Squat', 'dumbbells', '0410'], ['Walking Lunge', 'bodyweight', '1460'], ['Dumbbell Reverse Lunge', 'dumbbells', '0381'], ['Forward Lunge', 'bodyweight', '3470']],
  legCurl: [['Lying Leg Curl', 'machines', '0586'], ['Seated Leg Curl', 'machines', '0599'], ['Nordic Curl', 'bodyweight', '0496']],
  legExt: [['Leg Extension', 'machines', '0585']],
  glute: [['Hip Thrust', 'barbell', '1409'], ['Cable Hip Extension', 'cables', '0228'], ['Glute Bridge', 'bodyweight', '3013']],
  calves: [['Standing Calf Raise', 'machines', '0605'], ['Seated Calf Raise', 'machines', '0594'], ['Dumbbell Calf Raise', 'dumbbells', '0417'], ['Bodyweight Calf Raise', 'bodyweight', '1373']],
  abs: [['Cable Crunch', 'cables', '0175'], ['Hanging Leg Raise', 'bodyweight', '0472'], ['Crunch', 'bodyweight', '0274']],
};
/** The muscle each slot is for, as the library names targets (progbuild.check.mjs holds the pools to it). */
export const SLOT_TARGETS = {
  chestPress: ['pectorals'], inclinePress: ['pectorals'], chestFly: ['pectorals'], vertPull: ['lats'], horizPull: ['upper back', 'lats'],
  ohp: ['delts'], lateral: ['delts'], rearDelt: ['delts'], biceps: ['biceps', 'lats'], triceps: ['triceps'], squat: ['quads', 'glutes'],
  hinge: ['glutes', 'hamstrings', 'spine'], lunge: ['glutes', 'quads'], legCurl: ['hamstrings'], legExt: ['quads'], glute: ['glutes'], calves: ['calves'], abs: ['abs'],
};
export { POOL };
const COMPOUND = new Set(['chestPress', 'inclinePress', 'vertPull', 'horizPull', 'ohp', 'squat', 'hinge', 'lunge']);

// Day templates: slots in order, the big lifts first. A second day of the same
// kind takes the next pick in each pool, so A and B days differ.
const DAYS = {
  push: ['Push', ['chestPress', 'ohp', 'inclinePress', 'lateral', 'triceps', 'chestFly', 'triceps', 'abs']],
  pull: ['Pull', ['vertPull', 'horizPull', 'rearDelt', 'biceps', 'horizPull', 'biceps', 'abs', 'lateral']],
  legs: ['Legs', ['squat', 'hinge', 'lunge', 'legCurl', 'legExt', 'calves', 'abs', 'glute']],
  upper: ['Upper', ['chestPress', 'horizPull', 'ohp', 'vertPull', 'lateral', 'biceps', 'triceps', 'chestFly']],
  lower: ['Lower', ['squat', 'hinge', 'legCurl', 'legExt', 'glute', 'calves', 'abs', 'lunge']],
  full: ['Full Body', ['squat', 'chestPress', 'horizPull', 'hinge', 'ohp', 'vertPull', 'biceps', 'triceps']],
  chest: ['Chest', ['chestPress', 'inclinePress', 'chestFly', 'chestPress', 'triceps', 'abs', 'chestFly', 'triceps']],
  back: ['Back', ['vertPull', 'horizPull', 'horizPull', 'vertPull', 'rearDelt', 'biceps', 'hinge', 'biceps']],
  shoulders: ['Shoulders', ['ohp', 'lateral', 'rearDelt', 'lateral', 'ohp', 'abs', 'rearDelt', 'triceps']],
  arms: ['Arms', ['biceps', 'triceps', 'biceps', 'triceps', 'biceps', 'triceps', 'abs', 'abs']],
};
const SPLITS = {
  'push-pull-legs': ['push', 'pull', 'legs'],
  'upper-lower': ['upper', 'lower'],
  'full-body': ['full'],
  'bro-split': ['chest', 'back', 'legs', 'shoulders', 'arms'],
};
/** "custom" picks the usual split for the number of days. */
const splitFor = (split, days) => SPLITS[split] || (days <= 3 ? SPLITS['full-body'] : days === 4 ? SPLITS['upper-lower'] : SPLITS['push-pull-legs']);

const REPS = { // [compound, isolation]
  strength: ['3-5', '8-12'], hypertrophy: ['8-12', '10-15'], endurance: ['15-20', '15-25'], mixed: ['5-8', '10-15'],
};
const REST = { // seconds [compound, isolation]
  short: [90, 60], medium: [150, 90], long: [210, 120], variable: [180, 75],
};
const PER_SESSION = { 30: 4, 45: 5, 60: 6, 75: 7, 90: 8 };
const CARDIO = { light: ['Treadmill warm-up', 10], moderate: ['Cardio', 20], heavy: ['Cardio', 30] };

const words = (s) => String(s || '').split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);

/**
 * @param {object} a  the Wizard's answers (names match its fields)
 * @param {number} seed  0 = default picks; any other number reshuffles
 * @returns {{ name: string, workouts: Array<{ name: string, exercises: Array }>, links: Object<string,string> }}
 *   `links`: exercise name → library id, to merge into the account's exercise links
 */
export function buildProgram(a = {}, seed = 0) {
  const days = Math.max(1, Math.min(7, parseInt(a.days, 10) || 3));
  const kinds = splitFor(a.split, days);
  const have = new Set(Object.entries(a.equipment || {}).filter(([, v]) => v).map(([k]) => k));
  if (!have.size) have.add('bodyweight');
  const avoid = words(a.avoidExercises);
  const prefer = words(a.preferredExercises);
  const [repC, repI] = REPS[a.repRange] || REPS.hypertrophy;
  const [restC, restI] = REST[a.restTime] || REST.medium;
  let sets = parseInt(a.setsPerExercise, 10) || 3;
  if (a.intensity === 'low') sets = Math.max(2, sets - 1);
  if (a.experience === 'beginner') sets = Math.min(sets, 3);
  let n = PER_SESSION[a.duration] || 6;
  if (a.experience === 'beginner') n -= 1;
  if (a.trainingPref === 'isolation') n += 1;
  if (a.trainingPref === 'compound') n -= 1;
  n = Math.max(3, Math.min(8, n));
  const pref = (slot) => !(a.trainingPref === 'compound' && !COMPOUND.has(slot) && slot !== 'abs');

  const links = {};
  const usable = (slot) => POOL[slot].filter(([name, eq]) => have.has(eq) && !avoid.some((w) => name.toLowerCase().includes(w)));
  const seen = {}; // kind → how many times it has come up, so A/B days differ
  const workouts = [];
  for (let d = 0; d < days; d++) {
    const kind = kinds[d % kinds.length];
    const nth = seen[kind] = (seen[kind] || 0) + 1;
    const [label, slots] = DAYS[kind];
    const name = days > kinds.length ? `${label} ${String.fromCharCode(64 + nth)}` : label;
    const used = new Set();
    const exercises = [];
    const wanted = slots.filter(pref);
    for (let i = 0; i < wanted.length && exercises.length < n; i++) {
      const slot = wanted[i];
      const list = usable(slot).filter(([nm]) => !used.has(nm));
      if (!list.length) continue;
      const liked = list.find(([nm]) => prefer.some((w) => nm.toLowerCase().includes(w)));
      const pick = liked || list[(nth - 1 + seed + i) % list.length];
      used.add(pick[0]);
      links[pick[0]] = pick[2];
      const c = COMPOUND.has(slot);
      exercises.push({ name: pick[0], sets, repRange: c ? repC : repI, restSeconds: c ? restC : restI });
    }
    if (CARDIO[a.cardio]) {
      const [cn, min] = CARDIO[a.cardio];
      const ex = { name: cn, type: 'cardio', targetDurationSec: min * 60, sets: 1, repRange: 'cardio', restSeconds: 0 };
      if (a.cardio === 'light') exercises.unshift(ex); else exercises.push(ex);
    }
    workouts.push({ name, exercises });
  }
  // Preferred exercises that aren't in any pool still get in: onto the shortest day.
  const placed = new Set(workouts.flatMap((w) => w.exercises.map((e) => e.name.toLowerCase())));
  for (const raw of String(a.preferredExercises || '').split(',').map((x) => x.trim()).filter(Boolean)) {
    if ([...placed].some((p) => p.includes(raw.toLowerCase()))) continue;
    const w = workouts.reduce((x, y) => (y.exercises.length < x.exercises.length ? y : x));
    w.exercises.push({ name: raw, sets, repRange: repI, restSeconds: restI });
    placed.add(raw.toLowerCase());
  }
  return { name: String(a.name || 'My Program').trim() || 'My Program', workouts, links };
}
