// Coach questions answered from your own data. No model: every number here is
// counted from history, programs and the quest profile, so it can't be made up.
// Each answer is markdown (CoachPage renders it with marked).
import { isMarker, localDate } from './history.js';
import { num, isAssisted, isCardio, e1rm, daysAgo } from './focus.js';
import { muscleSets, REGION_LABEL } from './catalog.js';
import { upNextOf } from './upnext.js';

const parse = (v) => { if (typeof v !== 'string') return v || []; try { return JSON.parse(v); } catch { return []; } };
const day = (d) => String(d || '').split('T')[0];
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString('en-AU');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const nice = (d) => new Date(`${day(d)}T12:00:00`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

/** Real sessions, newest first. */
export const sessionsOf = (history) => (history || []).filter((w) => !isMarker(w) && w.date)
  .sort((a, b) => day(b.date).localeCompare(day(a.date)));
const doneSets = (e) => (e?.sets || []).filter((s) => s && s.completed && s.type !== 'drop' && s.reps !== 'failure' && num(s.reps) > 0);
const volOf = (exs) => exs.reduce((a, e) => a + (isAssisted(e.name) ? 0 : doneSets(e).reduce((b, s) => b + num(s.weight) * num(s.reps), 0)), 0);
const setsOf = (exs) => exs.reduce((a, e) => a + (e?.sets || []).filter((s) => s?.completed).length, 0);
function weekStart(d) {
  const x = new Date(`${day(d)}T12:00:00`);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Monday
  return localDate(x);
}
/** Top set by weight then reps; lowest weight wins on an assisted lift. */
function topSet(name, sets) {
  const a = isAssisted(name);
  return sets.reduce((t, s) => (!t || (a ? num(s.weight) < num(t.weight) : num(s.weight) > num(t.weight))
    || (num(s.weight) === num(t.weight) && num(s.reps) > num(t.reps)) ? s : t), null);
}
const setText = (name, s) => (num(s.weight) > 0 ? `${fmt(num(s.weight))} kg${isAssisted(name) ? ' assist' : ''} × ${num(s.reps)}` : `${num(s.reps)} reps`);

/** Every session that has this exact exercise, newest first: { date, sets }. */
function sessionsWith(sessions, name) {
  return sessions.map((w) => {
    const e = parse(w.exercises).find((x) => x?.name === name);
    const sets = e ? doneSets(e) : [];
    return sets.length ? { date: w.date, sets, workout: w.workout_name } : null;
  }).filter(Boolean);
}

/** The exercises to offer as follow-up buttons: most-logged first, cardio left out. */
export function topExercises(history, n = 16) {
  const count = {};
  for (const w of sessionsOf(history)) {
    for (const e of parse(w.exercises)) {
      if (!e?.name || isCardio(e) || !doneSets(e).length) continue;
      count[e.name] = (count[e.name] || 0) + 1;
    }
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k);
}

const NONE = "There's nothing logged yet. Finish a workout and ask again.";

const ANSWERS = {
  // The Coach opens the exercise page for this one; the text is only a fallback.
  howto({ exercise }) {
    return exercise ? `Open **${exercise}** from Coach → Form, or ⋯ → How to on its card in a workout.` : 'Pick one of your exercises to see how to do it.';
  },
  week({ sessions, now }) {
    const ws = weekStart(localDate(now));
    const lastWs = weekStart(localDate(new Date(now.getTime() - 7 * 86400000)));
    const thisW = sessions.filter((w) => day(w.date) >= ws);
    const lastW = sessions.filter((w) => day(w.date) >= lastWs && day(w.date) < ws);
    const sum = (list) => list.reduce((a, w) => { const exs = parse(w.exercises); return { sets: a.sets + setsOf(exs), vol: a.vol + volOf(exs), min: a.min + (num(w.duration) || 0) }; }, { sets: 0, vol: 0, min: 0 });
    const a = sum(thisW), b = sum(lastW);
    if (!thisW.length) return `No workouts yet this week (it starts Monday). Last week you did **${plural(lastW.length, 'workout')}**, ${plural(b.sets, 'set')}.`;
    const lines = [`This week: **${plural(thisW.length, 'workout')}**, ${plural(a.sets, 'set')}, ${fmt(a.vol)} kg moved, ${a.min} min.`];
    lines.push(`Last week: ${plural(lastW.length, 'workout')}, ${plural(b.sets, 'set')}, ${fmt(b.vol)} kg.`);
    lines.push('', ...thisW.map((w) => `- ${nice(w.date)}: ${w.workout_name}`));
    return lines.join('\n');
  },

  streak({ sessions, now }) {
    if (!sessions.length) return NONE;
    const weeks = new Set(sessions.map((w) => weekStart(w.date)));
    let streak = 0;
    const d = new Date(now);
    if (!weeks.has(weekStart(localDate(d)))) d.setDate(d.getDate() - 7); // nothing yet this week: count from last week
    while (weeks.has(weekStart(localDate(d)))) { streak++; d.setDate(d.getDate() - 7); }
    const since = localDate(new Date(now.getTime() - 28 * 86400000));
    const recent = sessions.filter((w) => day(w.date) >= since);
    const dates = [...new Set(sessions.slice(0, 30).map((w) => day(w.date)))].sort();
    const gaps = dates.slice(1).map((d, i) => (Date.parse(d) - Date.parse(dates[i])) / 86400000);
    const avg = gaps.length ? Math.round((gaps.reduce((x, y) => x + y, 0) / gaps.length) * 10) / 10 : null;
    return [
      `Last 4 weeks: **${plural(recent.length, 'workout')}**, about ${fmt(recent.length / 4)} a week.`,
      streak ? `You've trained **${plural(streak, 'week')} in a row**.` : 'No workout in the last week, so the weekly streak is at zero.',
      avg != null ? `On average there are ${avg} days between sessions.` : '',
    ].filter(Boolean).join('\n\n');
  },

  last({ sessions, now }) {
    const w = sessions[0];
    if (!w) return NONE;
    // Every ticked set, including timed/BFR/interval ones (no reps) and untyped failure sets.
    const shown = (e, s) => (s.timedSec && !num(s.reps) ? `${s.timedSec}s` : s.reps === 'failure' ? `${num(s.weight) > 0 ? `${fmt(num(s.weight))} kg ` : ''}to failure` : num(s.reps) > 0 ? setText(e.name, s) : 'done');
    const exs = parse(w.exercises).filter((e) => isCardio(e) || (e?.sets || []).some((s) => s?.completed));
    return [`Your last workout was **${w.workout_name}** on ${nice(w.date)} (${daysAgo(day(w.date), now)}).`, '',
      ...exs.map((e) => `- ${e.name}: ${isCardio(e) ? 'cardio' : e.sets.filter((s) => s?.completed && s.type !== 'drop').map((s) => shown(e, s)).join(', ')}`)].join('\n');
  },

  next({ sessions, programs }) {
    const u = upNextOf(programs || [], sessions);
    if (!u.workout) return u.line;
    return [`${u.line}`, '', `**${u.workout.name}** (${u.program.name}):`,
      ...(u.workout.exercises || []).map((e) => `- ${e.name}: ${e.sets || '?'} × ${e.repRange || '?'}`)].join('\n');
  },

  muscles({ history, cat, links, now }) {
    if (!cat) return 'The exercise library is still loading. Try again in a second.';
    const m = muscleSets(history, links, cat, 14, now.getTime());
    const main = ['chest', 'upperBack', 'deltoids', 'quadriceps', 'hamstring', 'gluteal', 'biceps', 'triceps', 'abs', 'calves'];
    const rows = main.map((r) => [r, Math.round((m[r] || 0) * 10) / 10]).sort((a, b) => a[1] - b[1]);
    const none = rows.filter(([, v]) => v === 0).map(([r]) => REGION_LABEL[r]);
    const low = rows.filter(([, v]) => v > 0).slice(0, 3);
    return [none.length ? `Not trained at all in the last 14 days: **${none.join(', ')}**.` : 'Every major muscle group got some work in the last 14 days.',
      low.length ? `Least trained of the rest: ${low.map(([r, v]) => `${REGION_LABEL[r]} (${v} sets)`).join(', ')}.` : '',
      '', 'Sets count 1 for the main muscle of an exercise and ½ for helpers. Exercises not matched to the library are left out (Settings → Exercise library).',
    ].filter((x) => x !== '').join('\n\n');
  },

  mostMuscles({ history, cat, links, now }) {
    if (!cat) return 'The exercise library is still loading. Try again in a second.';
    const rows = Object.entries(muscleSets(history, links, cat, 14, now.getTime())).sort((a, b) => b[1] - a[1]).slice(0, 5);
    if (!rows.length) return 'Nothing matched to the library in the last 14 days.';
    return ['Most trained in the last 14 days:', '', ...rows.map(([r, v]) => `- ${REGION_LABEL[r] || r}: ${Math.round(v * 10) / 10} sets`)].join('\n');
  },

  levelUp({ recs }) {
    if (!recs) return 'Couldn’t reach the progression engine. Check your connection, or open **Progress**.';
    const r = recs.recommendations || [];
    if (!r.length) return 'Nothing is ready to level up yet. Keep hitting the top of your rep range at your current weights.';
    return ['Ready to level up (accept them on **Progress**):', '',
      ...r.map((x) => `- **${x.exercise}**: ${x.currentWeight} → ${x.newWeight} kg${x.assisted ? ' assistance (less help)' : ''}`)].join('\n');
  },

  close({ recs }) {
    if (!recs) return 'Couldn’t reach the progression engine. Check your connection, or open **Progress**.';
    const r = recs.nearProgression || [];
    if (!r.length) return 'Nothing is close to levelling up yet.';
    return ['Getting close:', '', ...r.map((x) => `- **${x.exercise}**: ${x.currentPoints} of ${x.pointsNeeded} good sessions at ${x.currentWeight} kg`)].join('\n');
  },

  progress({ sessions, exercise }) {
    const list = sessionsWith(sessions, exercise);
    if (!list.length) return `No completed sets of ${exercise} yet.`;
    if (list.length === 1) return `Only one session of ${exercise} so far (${nice(list[0].date)}: ${setText(exercise, topSet(exercise, list[0].sets))}). Do it again and I can compare.`;
    const recent = list.slice(0, 6).reverse();
    const first = list[list.length - 1], last = list[0];
    const a = topSet(exercise, first.sets), b = topSet(exercise, last.sets);
    const assisted = isAssisted(exercise);
    const dw = num(b.weight) - num(a.weight);
    const better = assisted ? dw < 0 : dw > 0;
    const e0 = e1rm(exercise, first.sets), e1 = e1rm(exercise, last.sets);
    const verdict = dw === 0 ? (num(b.reps) > num(a.reps) ? 'Same weight as your first session, with more reps.' : 'About where you started.')
      : better ? (assisted ? `Down ${fmt(-dw)} kg of assistance since your first session. That's progress.` : `Up ${fmt(dw)} kg on your top set since your first session.`)
        : (assisted ? `${fmt(dw)} kg more assistance than your first session.` : `${fmt(-dw)} kg lighter than your first session.`);
    const out = [`**${exercise}** over ${plural(list.length, 'session')}: ${verdict}`];
    if (e0 && e1) out.push(`Estimated 1-rep max: ${fmt(e0)} → ${fmt(e1)} kg.`);
    out.push('', 'Recent top sets:', ...recent.map((s) => `- ${nice(s.date)}: ${setText(exercise, topSet(exercise, s.sets))}`));
    return out.join('\n');
  },

  best({ sessions, exercise }) {
    const list = sessionsWith(sessions, exercise);
    if (!list.length) return `No completed sets of ${exercise} yet.`;
    let best = null;
    for (const s of [...list].reverse()) { // oldest first, so the first time a best was set is the date shown
      const t = topSet(exercise, s.sets);
      if (!best || topSet(exercise, [best.set, t]) === t) best = { set: t, date: s.date }; // strictly better only
    }
    const e = Math.max(...list.map((s) => e1rm(exercise, s.sets) || 0));
    return [`Your best **${exercise}**: ${setText(exercise, best.set)} on ${nice(best.date)}.`,
      e > 0 ? `Best estimated 1-rep max: ${fmt(e)} kg.` : ''].filter(Boolean).join('\n\n');
  },

  lastDid({ sessions, exercise, now }) {
    const s = sessionsWith(sessions, exercise)[0];
    if (!s) return `No completed sets of ${exercise} yet.`;
    return `Last **${exercise}** was ${daysAgo(day(s.date), now)} (${nice(s.date)}, ${s.workout}): ${s.sets.map((x) => setText(exercise, x)).join(', ')}.`;
  },

  often({ history }) {
    const sessions = sessionsOf(history);
    if (!sessions.length) return NONE;
    const count = {};
    for (const w of sessions) for (const e of parse(w.exercises)) if (e?.name && doneSets(e).length) count[e.name] = (count[e.name] || 0) + 1;
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return ['Your most-logged exercises:', '', ...top.map(([n, c]) => `- ${n}: ${plural(c, 'session')}`)].join('\n');
  },

  length({ sessions }) {
    const d = sessions.slice(0, 20).map((w) => num(w.duration)).filter((x) => x > 0);
    if (!d.length) return NONE;
    const avg = Math.round(d.reduce((a, b) => a + b, 0) / d.length);
    return `Your last ${plural(d.length, 'workout')} averaged **${avg} min**. Shortest ${Math.min(...d)} min, longest ${Math.max(...d)} min.`;
  },

  total({ sessions, now }) {
    if (!sessions.length) return NONE;
    const month = localDate(now).slice(0, 7);
    const all = sessions.reduce((a, w) => a + volOf(parse(w.exercises)), 0);
    const m = sessions.filter((w) => day(w.date).startsWith(month));
    const mv = m.reduce((a, w) => a + volOf(parse(w.exercises)), 0);
    return [`All time: **${fmt(all)} kg** moved over ${plural(sessions.length, 'workout')}.`,
      `This month: ${fmt(mv)} kg over ${plural(m.length, 'workout')}.`,
      'Volume is weight × reps on completed sets. Bodyweight and assisted lifts add nothing to it.'].join('\n\n');
  },

  prs({ sessions, now }) {
    const since = localDate(new Date(now.getTime() - 30 * 86400000));
    const best = {}, hits = [];
    for (const w of [...sessions].reverse()) {
      for (const e of parse(w.exercises)) {
        const sets = e?.name ? doneSets(e).filter((s) => num(s.weight) > 0) : [];
        if (!sets.length) continue;
        const t = topSet(e.name, sets), b = best[e.name];
        const a = isAssisted(e.name);
        const beat = b && ((a ? num(t.weight) < num(b.weight) : num(t.weight) > num(b.weight)) || (num(t.weight) === num(b.weight) && num(t.reps) > num(b.reps)));
        if (beat && day(w.date) >= since) hits.push(`- ${nice(w.date)}: **${e.name}** ${setText(e.name, t)}`);
        if (!b || beat) best[e.name] = t;
      }
    }
    return hits.length ? ['Personal bests in the last 30 days:', '', ...hits.reverse()].join('\n') : 'No new personal bests in the last 30 days. A first session on an exercise sets the baseline; beating it counts.';
  },

  hero({ prof }) {
    if (!prof) return 'Start a quest from the Quest screen to create your hero.';
    return [`Your hero is **level ${prof.lvl}** with ${prof.xp} / 1000 XP towards the next.`,
      `${plural(prof.quests || 0, 'quest')} cleared, ${plural(prof.crits || 0, 'critical hit')}, ${fmt(prof.vol || 0)} kg moved in quests.`,
      prof.packs ? `You have **${plural(prof.packs, 'card pack')}** to open in the Card Vault.` : ''].filter(Boolean).join('\n\n');
  },
};

/** The personal questions, in the order the buttons show them. `ex`: needs an exercise picked. */
export const PERSONAL = [
  ['week', 'How did this week go?'],
  ['streak', 'How consistent am I?'],
  ['last', 'What did I do last workout?'],
  ['next', "What's up next?"],
  ['levelUp', "What's ready to level up?"],
  ['close', "What's close to levelling up?"],
  ['prs', 'Any new personal bests?'],
  ['muscles', 'Which muscles am I neglecting?'],
  ['mostMuscles', 'What have I trained most lately?'],
  ['howto', 'How do I do…', true],
  ['progress', 'Am I progressing on…', true],
  ['best', "What's my best on…", true],
  ['lastDid', 'What did I do last time on…', true],
  ['often', 'What do I train most?'],
  ['length', 'How long are my workouts?'],
  ['total', 'How much have I lifted?'],
  ['hero', "How's my quest hero doing?"],
].map(([id, q, ex]) => ({ id, q, ex: !!ex }));

/** The markdown answer to a personal question. */
export function answerPersonal(id, { history = [], programs = [], cat = null, links = {}, prof = null, recs = null, exercise = null, now = new Date() } = {}) {
  const fn = ANSWERS[id];
  if (!fn) return "I don't know that one.";
  return fn({ history, sessions: sessionsOf(history), programs, cat, links, prof, recs, exercise, now });
}
