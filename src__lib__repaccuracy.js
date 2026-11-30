// How the rep counter is doing, from sets logged in check mode (beta): the
// reps you typed with the count hidden, against the counter's guess. Only
// checked rows count; any other row's reps were prefilled by the counter itself.

const n = (v) => { const x = parseInt(v, 10); return Number.isFinite(x) ? x : null; };

/** rows: GET /api/rep-traces. Returns null with no checked sets yet. */
export function repAccuracy(rows = []) {
  const sets = rows
    .filter((r) => r && r.checked && n(r.reps) != null && n(r.predicted) != null)
    .map((r) => ({ id: r.id, at: r.created_at, exercise: r.exercise || '?', you: n(r.reps), counter: n(r.predicted) }))
    .map((r) => ({ ...r, off: r.counter - r.you }));
  if (!sets.length) return null;
  const pct = (k) => Math.round((k / sets.length) * 100);
  const by = {};
  for (const s of sets) (by[s.exercise] ||= []).push(s);
  const exercises = Object.entries(by).map(([name, l]) => ({
    name, sets: l.length,
    exact: Math.round((l.filter((s) => s.off === 0).length / l.length) * 100),
    meanOff: Math.round((l.reduce((a, s) => a + Math.abs(s.off), 0) / l.length) * 10) / 10,
    bias: Math.round((l.reduce((a, s) => a + s.off, 0) / l.length) * 10) / 10,
  })).sort((a, b) => b.meanOff - a.meanOff || b.sets - a.sets);
  return {
    sets: sets.length,
    exact: pct(sets.filter((s) => s.off === 0).length),
    within1: pct(sets.filter((s) => Math.abs(s.off) <= 1).length),
    meanOff: Math.round((sets.reduce((a, s) => a + Math.abs(s.off), 0) / sets.length) * 10) / 10,
    bias: Math.round((sets.reduce((a, s) => a + s.off, 0) / sets.length) * 10) / 10, // + = counts too many
    exercises,
    misses: sets.filter((s) => s.off !== 0).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 10),
    // The same bar the app set before the count may prefill anything.
    gate: { need: 100, exact: 95 },
  };
}
