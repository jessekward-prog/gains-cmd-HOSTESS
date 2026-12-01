// Extra help for one exercise, from data the app already has: the Coach's
// hand-written form cards (matched by movement) and swaps from the Wizard's
// curated pools that train the same muscle, same equipment first. No AI.
import { CARDS } from './coachkb.js';
import { POOL } from './progbuild.js';

// Movement words → the Form card that covers them. First match wins, so the
// specific ones (romanian, hip thrust, leg press) come before the general ones.
const FORM = [
  [/romanian|rdl|stiff.?leg/i, 'rdl'], [/hip thrust|glute bridge/i, 'hipthrust'], [/leg press/i, 'legpress'],
  [/deadlift/i, 'deadlift'], [/squat|lunge/i, 'squat'], [/bench|chest press|push.?up|dip\b/i, 'bench'],
  [/overhead|shoulder press|military|\bohp\b/i, 'ohp'], [/pull.?up|chin.?up|pulldown/i, 'pullup'], [/\brow\b|rows\b/i, 'row'],
  [/lateral raise|side raise/i, 'lateral'], [/pushdown|triceps|skull/i, 'triceps'], [/curl/i, 'curl'],
];
const cardById = Object.fromEntries(CARDS.map((c) => [c.id, c]));

/** The Form card for an exercise, from its own name or its library name. */
export function formCardFor(name, x) {
  for (const s of [name, x?.n]) {
    if (!s) continue;
    const hit = FORM.find(([re]) => re.test(s));
    if (hit) return cardById[hit[1]] || null;
  }
  return null;
}

const EQ_KEY = { barbell: 'barbell', 'ez barbell': 'barbell', dumbbell: 'dumbbells', cable: 'cables', 'leverage machine': 'machines',
  'smith machine': 'machines', 'sled machine': 'machines', 'body weight': 'bodyweight', assisted: 'machines' };

/**
 * Up to `n` swaps that train the same main muscle: { name, eq, same } where
 * `same` means same equipment. Same equipment first, then the rest. `byId` is
 * the library index (cat.byId).
 */
export function swapsFor(name, x, byId, n = 5) {
  if (!x) return [];
  const eq = EQ_KEY[x.eq];
  const seen = new Set([String(name).toLowerCase()]);
  const out = [];
  for (const list of Object.values(POOL)) {
    for (const [nm, kit, id] of list) {
      const y = byId[id];
      if (!y || y.t !== x.t || id === x.id || seen.has(nm.toLowerCase())) continue;
      seen.add(nm.toLowerCase());
      out.push({ name: nm, eq: kit, same: kit === eq });
    }
  }
  return out.sort((a, b) => b.same - a.same).slice(0, n);
}
