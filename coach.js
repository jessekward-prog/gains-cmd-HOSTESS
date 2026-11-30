// Coach notes after a workout, written by code instead of an AI model.
// Pure: everything it needs is passed in, so coach.check.mjs can run it directly.
//
// Rules carried over from the AI prompt:
// - never recommend changing weight (the progression engine owns that);
// - assisted / counterbalance lifts are inverted: less weight = harder;
// - exercise names are matched exactly.
// Output keeps the old shape (summary, Highlight:, Recommendation:, 💬 Notes:) so
// History and the recap read old AI notes and new ones the same way.

const isAssisted = (name) => /assisted|counterbalance/i.test(name || '');
const parse = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return null; } };
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const kg = (n) => (Math.round(n * 10) / 10).toLocaleString('en-AU');

// Small deterministic picker: the same workout always gets the same wording.
function picker(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (list) => list[(h >>> 0) % list.length];
}

const OPENERS = {
  encouraging: ['Nice work.', 'Good session.', 'Well done.'],
  tough: ['Done.', 'Logged.', 'That counts.'],
  analytical: [''],
  chill: ['Solid.', 'Nice one.', 'Good stuff.'],
};
const TIPS = [
  'Keep the lowering half of each rep slow and controlled, about two to three seconds.',
  'Use the full range on every rep; partial reps are fine only on purpose, at the end of a set.',
  'Do one or two lighter warm-up sets before the first heavy exercise.',
  'Note how each exercise felt mid-set; those notes make the next session easier to plan.',
  'Rest long enough between sets that the next one starts with good form.',
];

/** Completed working sets with a usable rep count. */
function doneSets(ex) {
  return (ex?.sets || []).filter((s) => s && s.completed && num(s.reps) != null && num(s.reps) > 0);
}
/** Every set ticked off, whatever it holds: timed, BFR and interval sets have no
 *  reps, and an untyped failure set reads 'failure'. These count as done. */
const loggedSets = (ex) => (ex?.sets || []).filter((s) => s && s.completed);
const volumeOf = (ex) => doneSets(ex).reduce((a, s) => a + (num(s.weight) || 0) * num(s.reps), 0);
// For "more/less than last time": an assisted lift's kilos are help, not load, so less is harder.
const loadOf = (exs) => exs.filter((e) => !isAssisted(e.name)).reduce((a, e) => a + volumeOf(e), 0);
// server.js labels are written for a model ("Legs (squats, deadlifts, …)"); keep the name part.
const shortLabel = (l) => String(l).split(' (')[0].replace(' - isolation', ' isolation work').replace(' - compound', ' compound work');

/** Best set ever for a name before this session: { w, r } (lowest w for assisted). */
function bestBefore(name, history) {
  const assisted = isAssisted(name);
  let best = null;
  for (const h of history) {
    for (const e of parse(h.exercises) || []) {
      if (e?.name !== name) continue;
      for (const s of doneSets(e)) {
        const w = num(s.weight), r = num(s.reps);
        if (w == null || w <= 0) continue;
        const better = !best || (assisted ? w < best.w : w > best.w) || (w === best.w && r > best.r);
        if (better) best = { w, r };
      }
    }
  }
  return best;
}

/** Top set this session: { w, r }, same ordering as bestBefore. */
function topSet(ex) {
  const assisted = isAssisted(ex.name);
  let top = null;
  for (const s of doneSets(ex)) {
    const w = num(s.weight), r = num(s.reps);
    if (w == null || w <= 0) continue;
    if (!top || (assisted ? w < top.w : w > top.w) || (w === top.w && r > top.r)) top = { w, r };
  }
  return top;
}

/**
 * @param {object} o
 * @param {string} o.workoutName
 * @param {Array}  o.exercises   this session, as sent by the app
 * @param {number} o.duration    minutes
 * @param {Array}  o.history     earlier sessions (not this one), any order, markers removed
 * @param {Array}  o.groups      buildMuscleGroupStats(history) from server.js
 * @param {string} o.tone        encouraging | tough | analytical | chill
 * @param {*}      o.seed        anything stable for this workout (its id)
 * @returns {{summary:string, highlight:string, recommendation:string, notesSummary:string|null, text:string}}
 */
function coachNotes({ workoutName = 'Workout', exercises = [], duration = 0, history = [], groups = [], tone = 'encouraging', seed = '' } = {}) {
  const pick = picker(seed);
  const exs = (exercises || []).filter((e) => e && e.name);
  const isCardioEx = (e) => e.type === 'cardio' || e.sets?.[0]?.type === 'cardio';
  const sets = exs.reduce((a, e) => a + (isCardioEx(e) ? 0 : loggedSets(e).length), 0);
  const vol = exs.reduce((a, e) => a + volumeOf(e), 0);
  const sorted = [...history].sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const prev = sorted.find((h) => h.workout_name === workoutName);
  const prevExs = prev ? (parse(prev.exercises) || []).filter((e) => e && e.name) : [];
  const load = loadOf(exs), prevLoad = loadOf(prevExs);

  // Summary: what was done, and against last time.
  const cardio = exs.filter(isCardioEx);
  const lifted = exs.filter((e) => !cardio.includes(e) && loggedSets(e).length).length;
  let what = sets && lifted
    ? `${sets} set${sets === 1 ? '' : 's'} across ${lifted} exercise${lifted === 1 ? '' : 's'}`
    : cardio.length ? `${cardio.length} cardio block${cardio.length === 1 ? '' : 's'}` : 'A short session';
  if (duration) what += ` in ${duration} min`;
  if (vol > 0) what += `, ${kg(vol)} kg moved`;
  let vs = '';
  if (prev && prevLoad > 0 && load > 0) {
    const pct = Math.round(((load - prevLoad) / prevLoad) * 100);
    vs = Math.abs(pct) < 3 ? ' About the same volume as last time.'
      : pct > 0 ? ` ${pct}% more volume than your last ${workoutName}.` : ` ${-pct}% less volume than your last ${workoutName}.`;
  } else if (!prev) vs = ` First ${workoutName} logged, so this one sets the baseline.`;
  const opener = pick(OPENERS[tone] || OPENERS.encouraging);
  const summary = `${opener ? opener + ' ' : ''}${what}.${vs}`;

  // Highlight: a PR, then the biggest rep gain, then the heaviest-volume lift.
  let highlight = null;
  const prs = [];
  for (const e of exs) {
    const top = topSet(e), best = bestBefore(e.name, sorted);
    if (!top || !best) continue; // a first time is a baseline, not a PR
    const assisted = isAssisted(e.name);
    const beat = (assisted ? top.w < best.w : top.w > best.w) || (top.w === best.w && top.r > best.r);
    if (beat) {
      prs.push(assisted
        ? `${e.name}: ${kg(top.w)} kg of assistance × ${top.r}, less help than ever`
        : top.w === best.w ? `${e.name}: ${top.r} reps at ${kg(top.w)} kg, more than ever at that weight`
          : `${e.name}: ${kg(top.w)} kg × ${top.r}`);
    }
  }
  if (prs.length === 1) highlight = `New best on ${prs[0]}.`;
  else if (prs.length) highlight = `${prs.length} new bests. ${prs.join('. ')}.`;
  if (!highlight && prevExs.length) {
    let gain = null;
    for (const e of exs) {
      const last = prevExs.find((p) => p.name === e.name);
      const a = topSet(e), b = last && topSet(last);
      if (a && b && a.w === b.w && a.r > b.r && (!gain || a.r - b.r > gain.d)) gain = { name: e.name, d: a.r - b.r, w: a.w };
    }
    if (gain) highlight = `${gain.name}: ${gain.d} more rep${gain.d === 1 ? '' : 's'} at ${kg(gain.w)} kg than last time.`;
  }
  if (!highlight) {
    const big = exs.map((e) => [e, volumeOf(e)]).sort((a, b) => b[1] - a[1])[0];
    if (big && big[1] > 0) highlight = `${big[0].name} carried the session with ${kg(big[1])} kg.`;
  }
  const planned = exs.reduce((a, e) => a + (num(e.targetSets) || (e.sets || []).length), 0);
  if (!highlight) highlight = sets >= planned && planned ? 'Every planned set done.' : 'You showed up and got it done.';

  // Recommendation: never about weight.
  let recommendation = null;
  for (const e of exs) {
    if (cardio.includes(e)) continue;
    const plan = num(e.targetSets) || (e.sets || []).filter((s) => s.type !== 'drop').length;
    const did = loggedSets(e).filter((s) => s.type !== 'drop').length;
    if (plan && did < plan) {
      const n = plan - did;
      recommendation = `${n} planned set${n === 1 ? '' : 's'} of ${e.name} went unlogged. Finish ${n === 1 ? 'it' : 'them'} next time, or trim the plan to what you actually do.`;
      break;
    }
  }
  if (!recommendation) {
    for (const e of exs) {
      const s = doneSets(e).filter((x) => x.type !== 'drop');
      if (s.length < 3) continue;
      const r1 = num(s[0].reps), rn = num(s[s.length - 1].reps);
      if (r1 >= 6 && num(s[0].weight) === num(s[s.length - 1].weight) && rn <= r1 * 0.7) {
        recommendation = `Reps on ${e.name} fell from ${r1} to ${rn} across the sets. Try a little more rest between them.`;
        break;
      }
    }
  }
  if (!recommendation) {
    const stale = (groups || []).filter((g) => g.daysSinceLast >= 8).sort((a, b) => b.daysSinceLast - a.daysSinceLast)[0];
    if (stale) recommendation = `${shortLabel(stale.label)} last trained ${stale.daysSinceLast} days ago. Worth fitting in this week.`;
  }
  if (!recommendation) recommendation = pick(TIPS);
  if (tone === 'tough' && !recommendation.endsWith('No excuses.')) recommendation += ' No excuses.';

  // Your own notes, quoted back as written.
  const mine = exs.flatMap((e) => (e.notes || []).filter((n) => n?.role === 'user' && n.content).map((n) => `${e.name}: “${String(n.content).trim().slice(0, 140)}”`));
  const notesSummary = mine.length ? mine.slice(0, 3).join(' · ') : null;

  const text = `${summary}\n\nHighlight: ${highlight}\n\nRecommendation: ${recommendation}${notesSummary ? '\n\n💬 Notes: ' + notesSummary : ''}`;
  return { summary, highlight, recommendation, notesSummary, text };
}

// ── The quest chronicle: the bard's few sentences on a quest, from its real
// sets plus the quest facts the app sends. Only numbers from the facts appear.
const OPEN = [
  'You set out on {quest}, and the road did not go easy on you.',
  '{quest} began the way all great quests do: with a warm-up and a bad idea.',
  'The gates of {quest} creaked open and you walked straight in.',
  'Word spread through the hall that you had taken on {quest}.',
];
const FIGHT = [
  '{name} stood in your way; {rounds} later it lay flat, your best blow {top}.',
  'You met {name} head on for {rounds}, the heaviest blow {top}.',
  '{name} fell after {rounds}, with {top} as the blow it will remember.',
];
const FIGHT_BW = [
  '{name} tried its luck; you answered with {rounds} and {reps} reps at your best.',
  'You wore {name} down over {rounds}, {reps} reps on the hardest one.',
];
const CRITS = ['{crits} critical hits rang out across the field.', 'The bards will mention your {crits} critical hits.', '{crits} times the blow landed true.'];
const NO_CRITS = ['Not a single critical hit, but every rep still counted.', 'No lucky strikes today, just honest work.'];
const CLOSE = [
  'You walked home {minutes} minutes later with {xp} XP{loot}.',
  'It took {minutes} minutes. You left with {xp} XP{loot}, and sore arms to prove it.',
  'The quest was done in {minutes} minutes: {xp} XP{loot}, and a story worth telling.',
];

function questChronicle({ quest = 'the quest', duration = 0, exercises = [], facts = {}, seed = '' } = {}) {
  const pick = picker(seed);
  const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : ''));
  const fights = (exercises || []).filter((e) => e && e.name).map((e) => {
    const sets = (e.sets || []).filter((s) => s && s.completed);
    if (!sets.length) return null;
    const top = sets.reduce((a, s) => ((num(s.weight) || 0) > (num(a.weight) || 0) ? s : a), sets[0]);
    return { name: e.name, sets: sets.length, w: num(top.weight) || 0, r: num(top.reps), vol: volumeOf(e) || sets.length };
  }).filter(Boolean).sort((a, b) => b.vol - a.vol).slice(0, 3);
  const out = [fill(pick(OPEN), { quest })];
  fights.forEach((f, i) => {
    const p = picker(`${seed}|${i}`);
    const rounds = f.sets === 1 ? 'one round' : `${f.sets} rounds`;
    out.push(f.w > 0 && !isAssisted(f.name)
      ? fill(p(FIGHT), { name: f.name, rounds, top: `${kg(f.w)} kg for ${f.r ?? '?'}` })
      : fill(p(FIGHT_BW), { name: f.name, rounds, reps: f.r ?? 'many' }));
  });
  if (facts.events) out.push(`Along the way: ${String(facts.events).slice(0, 160)}.`);
  const crits = num(facts.crits);
  if (crits != null) out.push(crits > 0 ? fill(pick(CRITS), { crits }) : pick(NO_CRITS));
  if (facts.boss) out.push(`And before it was over, you ${String(facts.boss).slice(0, 120)}.`);
  const loot = facts.loot ? `, plus ${String(facts.loot).slice(0, 60)} from the chest` : '';
  if (num(facts.xp) != null) out.push(fill(pick(CLOSE), { minutes: duration || 'a few', xp: kg(num(facts.xp)), loot }));
  return out.join(' ').slice(0, 1200);
}

module.exports = { coachNotes, questChronicle };
