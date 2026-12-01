// "Export for AI": the whole training log as one plain-text file, ready to paste
// into any outside AI chat and ask questions about. Nothing here calls a model.
import { isMarker, localDate } from './history.js';
import { isAssisted } from './focus.js';

const parse = (v) => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return null; } };
const day = (d) => String(d || '').split('T')[0];

function setLine(s, assisted) {
  if (s.type === 'cardio' || s.cardioStats) {
    const c = s.cardioStats || {};
    return ['cardio', c.duration, c.distance, c.activeCalories && `${c.activeCalories} active cal`, c.avgHeartRate && `avg HR ${c.avgHeartRate}`].filter(Boolean).join(', ');
  }
  if (s.type === 'timed' || s.timedSec) return `timed ${s.timedSec || ''}s`.trim();
  const w = s.weight === '' || s.weight == null ? 'bodyweight' : `${s.weight} kg${assisted ? ' assistance' : ''}`;
  const tag = s.type && s.type !== 'normal' ? ` (${s.type})` : '';
  return `${s.reps ?? '?'} reps @ ${w}${tag}`;
}

/** The export text. `history` and `programs` are what WorkoutContext already holds. */
export function buildExport({ history = [], programs = [], now = new Date() } = {}) {
  const rows = history.filter((w) => !isMarker(w)).sort((a, b) => day(b.date).localeCompare(day(a.date)));
  const out = [];
  out.push('# My Gains_CMD training log');
  out.push('');
  out.push(`Exported ${localDate(now)}. ${rows.length} workout${rows.length === 1 ? '' : 's'}, newest first.`);
  out.push('');
  out.push('Notes for whoever reads this (human or AI):');
  out.push('- Weights are kg. "bodyweight" means no added weight.');
  out.push('- Exercises marked "assistance" (assisted / counterbalance machines) are inverted: a LOWER number is HARDER.');
  out.push('- "failure" reps mean the set was taken to failure and the count was not typed.');
  out.push('- "App notes" are notes the app or an earlier AI coach wrote after that workout; "My notes" are mine, written mid-set.');
  out.push('- Exercise names are exact; the same name means the same exercise.');
  out.push('');
  if (programs.length) out.push('## Programs');
  for (const p of programs) {
    const ws = parse(p.workouts) || [];
    out.push(`### ${p.name}`);
    for (const w of ws) {
      out.push(`- ${w.name}: ${(w.exercises || []).map((e) => `${e.name} ${e.sets || ''}×${e.repRange || ''}`.trim()).join('; ')}`);
    }
  }
  out.push('');
  out.push('## Workouts');
  for (const w of rows) {
    const exs = (parse(w.exercises) || []).filter((e) => e && e.name);
    out.push('');
    out.push(`### ${day(w.date)} · ${w.workout_name || 'Workout'}${w.program_name ? ` (${w.program_name})` : ''}${w.duration ? ` · ${w.duration} min` : ''}`);
    for (const e of exs) {
      const sets = (e.sets || []).filter((s) => s && s.completed !== false);
      if (!sets.length) continue;
      const a = isAssisted(e.name);
      out.push(`- ${e.name}: ${sets.map((s) => setLine(s, a)).join(' | ')}`);
      const mine = (e.notes || []).filter((n) => n.role === 'user').map((n) => n.content).join(' / ');
      if (mine) out.push(`  - My notes: ${mine}`);
    }
    const notes = String(w.notes || '').split('📱 Cardio Data')[0].replace(/⏳?\s*AI_ANALYSIS_PENDING/, '').trim();
    if (notes) out.push(`- App notes: ${notes.replace(/\s*\n+\s*/g, ' ')}`);
  }
  out.push('');
  return out.join('\n');
}
