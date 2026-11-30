// Remix a workout by rules, no AI. Three moves:
//   trim    keep every exercise, move sets onto the focus muscle
//   swap    replace exercises that only hit the focus muscle as a helper with
//           ones that target it directly (from the Wizard's pools)
//   shorten fit the workout into a time: rest first, then sets, then exercises
// Interval, timed, BFR and superset exercises are never changed.
import { POOL } from './progbuild.js';
import { estimateMinutes } from './focus.js';

export const FOCUS = [
  ['chest', 'Chest', ['pectorals'], ['chest', 'pectorals'], ['chestPress', 'inclinePress', 'chestFly']],
  ['back', 'Back', ['lats', 'upper back'], ['lats', 'latissimus dorsi', 'upper back', 'rhomboids', 'traps', 'trapezius'], ['vertPull', 'horizPull']],
  ['shoulders', 'Shoulders', ['delts'], ['shoulders', 'delts', 'deltoids', 'rear deltoids'], ['ohp', 'lateral', 'rearDelt']],
  ['biceps', 'Biceps', ['biceps'], ['biceps', 'brachialis'], ['biceps']],
  ['triceps', 'Triceps', ['triceps'], ['triceps'], ['triceps']],
  ['quads', 'Quads', ['quads'], ['quadriceps', 'quads'], ['squat', 'legExt', 'lunge']],
  ['hamstrings', 'Hamstrings', ['hamstrings'], ['hamstrings'], ['legCurl', 'hinge']],
  ['glutes', 'Glutes', ['glutes'], ['glutes'], ['glute', 'hinge', 'lunge']],
  ['calves', 'Calves', ['calves'], ['calves'], ['calves']],
  ['abs', 'Abs', ['abs'], ['abs', 'core', 'obliques'], ['abs']],
].map(([id, label, targets, helpers, slots]) => ({ id, label, targets, helpers, slots }));
const focusById = Object.fromEntries(FOCUS.map((f) => [f.id, f]));

const EQ_KEY = { barbell: 'barbell', 'ez barbell': 'barbell', 'olympic barbell': 'barbell', dumbbell: 'dumbbells', cable: 'cables',
  'leverage machine': 'machines', 'smith machine': 'machines', 'sled machine': 'machines', 'body weight': 'bodyweight', assisted: 'machines' };
const locked = (e) => e.isInterval || e.isTimed || e.isBFR || e.supersetWith || e.type === 'cardio';
const sets = (e) => Number(e.sets) || 3;
const list = (names) => (names.length <= 2 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

/**
 * @param {object} workout   a program workout ({ name, exercises })
 * @param {object} opt       { mode: 'trim'|'swap'|'shorten', focus?: FOCUS id, minutes?: number }
 * @param {(name:string) => ({t:string, s:string[], eq:string}|null)} lib  the exercise's library entry
 * @returns {{ exercises: Array, changeDescription: string, shortLabel: string } | { error: string }}
 */
export function remix(workout, { mode, focus, minutes } = {}, lib = () => null) {
  const exs = (workout?.exercises || []).map((e) => ({ ...e }));
  if (!exs.length) return { error: 'This workout has no exercises.' };
  const f = focusById[focus];
  const hits = (e) => { const x = lib(e.name); return !!x && f.targets.includes(x.t); };
  const helps = (e) => { const x = lib(e.name); return !!x && !f.targets.includes(x.t) && (x.s || []).some((m) => f.helpers.includes(m)); };

  if (mode === 'trim') {
    if (!f) return { error: 'Pick a muscle to focus on.' };
    const on = exs.filter((e) => !locked(e) && hits(e));
    if (!on.length) return { error: `Nothing in ${workout.name} targets ${f.label.toLowerCase()} directly. Try Swap instead.` };
    const off = exs.filter((e) => !locked(e) && !hits(e) && sets(e) > 1).sort((a, b) => sets(b) - sets(a));
    let moved = 0;
    for (const e of on) {
      const give = off.find((o) => sets(o) > 2) || off.find((o) => sets(o) > 1);
      if (!give || sets(e) >= 6) continue;
      give.sets = sets(give) - 1; e.sets = sets(e) + 1; moved++;
    }
    if (!moved) return { error: 'There are no spare sets to move. Try Swap instead.' };
    const ordered = [...exs.filter((e) => on.includes(e)), ...exs.filter((e) => !on.includes(e))];
    return { exercises: ordered, shortLabel: `${f.label} focus`,
      changeDescription: `Moved ${moved} set${moved === 1 ? '' : 's'} onto ${list(on.map((e) => e.name))}, taken from the exercises with the most sets, and put ${f.label.toLowerCase()} first. Every exercise is kept and the total number of sets is the same.` };
  }

  if (mode === 'swap') {
    if (!f) return { error: 'Pick a muscle to focus on.' };
    // From the end of the workout, and never the last exercise left for its own
    // muscle: a swap adds focus, it shouldn't take a muscle out of the day.
    const left = exs.map((e) => lib(e.name)?.t);
    const keepsItsMuscle = (e) => { const t = lib(e.name)?.t; return !t || left.filter((x) => x === t).length > 1; };
    const pickOut = (pool) => {
      const out = [];
      for (const e of [...pool].reverse()) {
        if (out.length === 2 || !keepsItsMuscle(e)) continue;
        out.push(e);
        left.splice(left.indexOf(lib(e.name)?.t), 1);
      }
      return out;
    };
    let out = pickOut(exs.filter((e) => !locked(e) && helps(e)));
    if (!out.length) out = pickOut(exs.filter((e) => !locked(e) && !hits(e))).slice(0, 1); // nothing helps: swap one other exercise
    if (!out.length) return { error: `Swapping anything here would take a muscle out of ${workout.name}. Try Move sets instead.` };
    const taken = new Set(exs.map((e) => e.name));
    const changes = [];
    for (const e of out) {
      const eq = EQ_KEY[lib(e.name)?.eq];
      const pool = f.slots.flatMap((s) => POOL[s]).filter(([n]) => !taken.has(n));
      const pick = pool.find(([, q]) => q === eq) || pool[0];
      if (!pick) continue;
      taken.add(pick[0]);
      const i = exs.indexOf(e);
      exs[i] = { ...e, name: pick[0], hasDrops: false, numDrops: 0, supersetWith: null };
      changes.push(`${e.name} → ${pick[0]}`);
    }
    if (!changes.length) return { error: `No ${f.label.toLowerCase()} exercise left to swap in.` };
    return { exercises: exs, shortLabel: `${f.label} swap`,
      changeDescription: `Swapped ${changes.join(', ')}, which targets ${f.label.toLowerCase()} directly. Sets, reps and rest are unchanged.` };
  }

  if (mode === 'shorten') {
    const target = Number(minutes) || 45;
    const before = estimateMinutes(exs);
    if (before <= target) return { error: `${workout.name} already fits in about ${before} minutes.` };
    const notes = [];
    let w = exs;
    const est = () => estimateMinutes(w);
    // 1. Rest: compounds to 2 min, the rest to 75 s.
    let restCut = 0;
    for (const e of w) {
      if (locked(e)) continue;
      const cap = /squat|deadlift|press|row|pull-?up|chin-?up|lunge/i.test(e.name) ? 120 : 75;
      if ((e.restSeconds || 90) > cap) { e.restSeconds = cap; restCut++; }
    }
    if (restCut) notes.push(`shorter rest on ${restCut} exercise${restCut === 1 ? '' : 's'}`);
    // 2. Sets: one off the biggest, from the end of the workout, down to 2.
    let setCut = 0;
    while (est() > target) {
      const e = [...w].reverse().filter((x) => !locked(x) && sets(x) > 2).sort((a, b) => sets(b) - sets(a))[0];
      if (!e) break;
      e.sets = sets(e) - 1; setCut++;
    }
    if (setCut) notes.push(`${setCut} fewer set${setCut === 1 ? '' : 's'}`);
    // 3. Exercises: drop from the end (never the first two).
    const dropped = [];
    while (est() > target && w.filter((x) => !locked(x)).length > 2) {
      const i = w.map((x, k) => [x, k]).filter(([x, k]) => !locked(x) && k >= 2).map(([, k]) => k).pop();
      if (i == null) break;
      dropped.push(w[i].name);
      w = w.filter((_, k) => k !== i);
    }
    if (dropped.length) notes.push(`dropped ${list(dropped)}`);
    return { exercises: w, shortLabel: `${target} min`,
      changeDescription: `About ${before} → ${est()} minutes: ${notes.join(', ')}.${est() > target ? ' It still runs over; the locked exercises (supersets, intervals, BFR, timed) were left alone.' : ''}` };
  }
  return { error: 'Unknown remix.' };
}
