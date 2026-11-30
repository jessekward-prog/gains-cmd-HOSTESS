// Scoreboard for the rep counter — `node rep-tuner.mjs <export.json> [--sweep]`
// (the file from GET /api/rep-traces/export, or Settings → Rep sensor →
// Counter accuracy → Download).
//
// CHECKED rows (check mode, beta, 2026-12-01) are the only honest labels: the
// reps were typed with the count hidden. Every other guided row's reps were
// prefilled with the live count, so "guided" agreement is the counter grading
// itself. --sweep re-counts the checked rows across a grid of counter settings
// and prints the best, to tune against.
//
// This runs the counter the app actually ships, from src__lib__repcount.js,
// rather than a second copy of the rule. Every change to counting or capture
// gets re-run here and the summary line goes in the Obsidian note with the date
// and corpus size.
//
// 2026-11-09, 15 rows, BEFORE guided capture: unscorable, and the reason is the
// point. `commitSet` stored the trailing 120 s at the moment a set was logged,
// but sets get logged long after they finish — median 69 s later, up to 98 s —
// so 7 of 15 rows held no rep motion at all (peak gyro under 5 deg/s for the
// whole window): the set had been trimmed out of the rolling buffer before the
// tap. The remaining rows hold a set somewhere inside two minutes of rest and
// walking, at an unknown offset.
//
// An earlier version of this file recorded a baseline of "exact 3, within 1 of
// 8, MAE 2.7" over 14 sets. That number was void: it was measured over those
// same rows, and the old rule thresholded at a fraction of the signal's own
// standard deviation with no absolute floor, so on a window of pure rest it
// amplified the noise floor and reported 19-21 reps out of nothing. Do not
// compare anything to it.
//
// What IS established on real data: the absolute floors in repcount.js zero all
// six empty rows. The first honest accuracy number needs guided rows.
import { readFileSync } from 'node:fs';
import { decodeSamples } from './src__lib__witmotion.js';
import { createCounter, refPose, restLevel, heldStill, gyroMag, MIN_GYRO, MIN_SPEED, MIN_TRAVEL } from './src__lib__repcount.js';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
const SWEEP = process.argv.includes('--sweep');
if (!file) {
  console.error('usage: node rep-tuner.mjs <export.json>');
  process.exit(1);
}
const raw = JSON.parse(readFileSync(file, 'utf8'));
const traces = Array.isArray(raw) ? raw : raw.traces || [];
const mean = (v) => v.reduce((s, x) => s + x, 0) / (v.length || 1);

/**
 * Re-count a stored trace offline. A guided row carries its own calibration
 * hold at the front, which is exactly what the live counter used; an older row
 * has to make do with the quietest stretch before motion starts, which is a
 * guess and is marked as one.
 */
function recount(r, opts = {}) {
  const s = decodeSamples(r.samples);
  if (s.length < 50) return null;
  const hz = s.length / Math.max((s.at(-1).t - s[0].t) / 1000, 0.001);
  const oneSec = Math.max(10, Math.round(hz));
  let hold;
  if (r.guided && r.set_start_ms > 0) {
    // Everything before the marker is the hold.
    const end = s.findIndex((x) => x.t - s[0].t >= r.set_start_ms);
    hold = s.slice(0, end > oneSec ? end : oneSec);
  } else {
    const firstMove = s.findIndex((x) => gyroMag(x) >= MIN_GYRO);
    hold = firstMove > oneSec
      ? s.slice(Math.max(0, firstMove - oneSec * 2), firstMove - Math.round(oneSec * 0.2))
      : s.slice(0, oneSec);
  }
  const g0 = restLevel(hold);
  if (!g0) return null;
  const from = r.guided && r.set_start_ms > 0
    ? Math.max(0, s.findIndex((x) => x.t - s[0].t >= r.set_start_ms))
    : 0;
  const c = createCounter({ g0, ref: refPose(hold), ...opts });
  s.slice(from).forEach((x) => c.push(x));
  // Motion is the gyro turning OR the load accelerating: a weight stack only
  // travels, so a gyro-only test would file every stack set as empty. Measured
  // independently of the counter, so a counter firing on rest still FAILs.
  const moved = s.some((x) => gyroMag(x) >= MIN_GYRO
    || Math.abs(Math.hypot(x.ax, x.ay, x.az) - g0) >= 0.05);
  // The gyro's turning direction against the accelerometer: the counter
  // assumes the physical one. Re-run with it flipped; wherever the load came to
  // rest turned (a bar rolled and held), the wrong one leaves "up" off gravity.
  const flip = createCounter({ g0, ref: refPose(hold), upSign: 1 });
  s.slice(from).forEach((x) => flip.push(x));
  return { count: c.count, peak: c.peakSpeed, still: heldStill(hold), hz, moved, upErr: [c.upErr, flip.upErr] };
}

const pad = (s, n) => String(s).padEnd(n);
console.log(pad('id', 5) + pad('exercise', 22) + pad('mode', 7) + pad('label', 6)
  + pad('live', 6) + pad('offline', 8) + pad('m/s', 7) + 'note');

const guided = [], legacy = [], checked = [];
const upErr = [0, 0];
let empty = 0, emptyZero = 0;
for (const r of traces) {
  const g = recount(r);
  if (!g) continue;
  const label = Number(r.reps);
  const scorable = Number.isFinite(label) && label > 0;
  if (g.moved) { upErr[0] += g.upErr[0]; upErr[1] += g.upErr[1]; }
  if (!g.moved) {
    empty++;
    if (g.count === 0) emptyZero++;
  } else if (scorable) {
    (r.guided ? guided : legacy).push([r.predicted ?? g.count, label]);
    if (r.checked) checked.push([g.count, label, r]); // offline count: measures the code as it is now
  }
  console.log(pad(r.id, 5) + pad((r.exercise || '').trim().slice(0, 20), 22)
    + pad(r.checked ? 'CHECK' : r.guided ? 'guided' : 'legacy', 7) + pad(r.reps, 6)
    + pad(r.predicted ?? '—', 6) + pad(g.count, 8) + pad(g.peak.toFixed(2), 7)
    + (!g.moved ? 'no rep motion in window' : (g.still ? '' : 'resting level is a guess')));
}

const score = (name, v) => {
  if (!v.length) { console.log(`${name}: no rows yet`); return; }
  const exact = v.filter(([p, l]) => p === l).length;
  const w1 = v.filter(([p, l]) => Math.abs(p - l) <= 1).length;
  console.log(`${name}: ${v.length} sets — exact ${exact}, within 1 ${w1}, `
    + `MAE ${mean(v.map(([p, l]) => Math.abs(p - l))).toFixed(1)}`);
};
console.log('');
score('CHECKED (the real scoreboard: reps typed with the count hidden)', checked);
score('guided (labels were prefilled by the counter: flattering)', guided);
score('legacy capture (window unknown — not a fair score)', legacy);
console.log(`empty windows counted 0: ${emptyZero}/${empty}`
  + `${empty && emptyZero === empty ? '  PASS — the absolute floor holds' : empty ? '  FAIL' : ''}`);
console.log(`gyro direction: assumed ${upErr[0].toFixed(3)} vs flipped ${upErr[1].toFixed(3)} (lower agrees with gravity)`
  + (upErr[0] < upErr[1] / 3 ? '  CONFIRMED' : upErr[1] < upErr[0] / 3 ? '  WRONG — flip upSign' : '  not decided by this corpus'));
console.log('\nGate for making the counter authoritative: exact >= 95% over >= 100 CHECKED sets.');

if (checked.length) {
  // Which way it misses, per exercise: a + bias counts phantom reps (bumps,
  // re-racks), a − bias misses real ones (short or slow reps under the floors).
  const by = {};
  for (const [p, l, r] of checked) (by[(r.exercise || '?').trim()] ||= []).push(p - l);
  console.log('\nchecked, by exercise (offline count − typed):');
  for (const [k, d] of Object.entries(by).sort((a, b) => b[1].length - a[1].length)) {
    console.log(`  ${pad(k.slice(0, 28), 30)}${pad(d.length, 4)}exact ${d.filter((x) => x === 0).length}  bias ${mean(d) >= 0 ? '+' : ''}${mean(d).toFixed(1)}  [${d.join(' ')}]`);
  }
}

if (SWEEP) {
  if (checked.length < 5) { console.log('\n--sweep needs at least 5 checked sets.'); process.exit(0); }
  const grid = [];
  for (const minSpeed of [0.04, 0.05, MIN_SPEED, 0.07, 0.08, 0.1])
    for (const minTravel of [0.03, 0.04, MIN_TRAVEL, 0.06, 0.08])
      for (const minRepMs of [350, 500, 650, 800]) grid.push({ minSpeed, minTravel, minRepMs });
  const rows = checked.map(([, l, r]) => [l, r]);
  const res = grid.map((o) => {
    const d = rows.map(([l, r]) => { const g = recount(r, o); return g ? g.count - l : null; }).filter((x) => x != null);
    return { o, exact: d.filter((x) => x === 0).length, mae: mean(d.map(Math.abs)), bias: mean(d), n: d.length };
  });
  // Ties go to the setting closest to what ships: no change without a reason.
  const far = (o) => Math.abs(o.minSpeed - MIN_SPEED) / MIN_SPEED + Math.abs(o.minTravel - MIN_TRAVEL) / MIN_TRAVEL + Math.abs(o.minRepMs - 500) / 500;
  res.sort((a, b) => b.exact - a.exact || a.mae - b.mae || far(a.o) - far(b.o));
  const now = res.find((x) => x.o.minSpeed === MIN_SPEED && x.o.minTravel === MIN_TRAVEL && x.o.minRepMs === 500);
  const show = (x) => `minSpeed ${x.o.minSpeed} minTravel ${x.o.minTravel} minRepMs ${x.o.minRepMs}: exact ${x.exact}/${x.n}, MAE ${x.mae.toFixed(2)}, bias ${x.bias >= 0 ? '+' : ''}${x.bias.toFixed(2)}`;
  console.log(`\nsweep over ${grid.length} settings × ${rows.length} checked sets`);
  console.log(`  shipping   ${show(now)}`);
  res.slice(0, 5).forEach((x, i) => console.log(`  best #${i + 1}    ${show(x)}`));
  console.log('A setting only beats shipping if it wins on exact AND holds the empty-window floor above; re-run repcount.check.mjs before changing it.');
}
