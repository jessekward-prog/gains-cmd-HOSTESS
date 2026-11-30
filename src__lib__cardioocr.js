// Cardio stats from a photo of a watch, phone app or machine screen, read on
// the device: Tesseract (OCR, not a language model) turns the photo into text,
// and parseCardioText picks the numbers out with rules. The photo never leaves
// the phone. Tesseract's model files download once from a CDN and are cached.

const ACTIVITIES = [
  [/treadmill|incline walk/i, 'Treadmill'], [/\brun(ning)?\b|jog/i, 'Run'], [/\bwalk(ing)?\b/i, 'Walk'],
  [/cycl|bike|spin|\bride\b/i, 'Cycling'], [/\brow(ing|er)?\b|erg\b/i, 'Rowing'], [/elliptical|cross ?trainer/i, 'Elliptical'],
  [/stair|step ?mill|climb/i, 'Stair climber'], [/swim/i, 'Swim'], [/hiit|interval/i, 'HIIT'],
];

const num = (s) => parseFloat(String(s).replace(',', '.'));
// OCR reads O for 0 and l/I for 1 inside numbers; fix only next to digits or a time's colon.
const zeros = (t) => { let p; do { p = t; t = t.replace(/(?<=[\d:])O|O(?=[\d:])/g, '0'); } while (t !== p); return t; }; // "2O:OO" needs two passes
const clean = (t) => zeros(String(t || ''))
  .replace(/(?<=\d)o(?=\d)/g, '0').replace(/(?<=\d)[lI|](?=\d)/g, '1')
  .replace(/[“”"]/g, '').replace(/\r/g, '');

function firstMatch(lines, labelRe, valueRe, pick = (m) => m[1]) {
  for (let i = 0; i < lines.length; i++) {
    if (!labelRe.test(lines[i])) continue;
    // the value is usually on the same line, or the next one (big number over a small label, or the other way)
    for (const l of [lines[i], lines[i + 1], lines[i - 1]]) {
      const m = l && l.match(valueRe);
      if (m) return pick(m);
    }
  }
  return null;
}

// With no "time" label, the workout time is the longest clock on screen that
// isn't a pace (a pace reads "5:30 /km").
function longestTime(text) {
  const secs = (t) => t.split(':').reduce((a, x) => a * 60 + Number(x), 0);
  const all = [...text.matchAll(/\b(\d{1,2}:\d{2}(?::\d{2})?)\b(?!\s*["”']?\s*(?:\/|per)\s*(?:km|mi))/gi)].map((m) => m[1]);
  return all.sort((a, b) => secs(b) - secs(a))[0] || null;
}

/** { activityType, duration, distance, avgPace, activeCalories, totalCalories, avgHeartRate, maxHeartRate, source } or null. */
export function parseCardioText(raw) {
  const text = clean(raw);
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const out = { source: 'photo' };

  out.activityType = (ACTIVITIES.find(([re]) => re.test(text)) || [])[1] || null;

  const TIME = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/;
  out.duration = firstMatch(lines, /time|duration|elapsed|workout|total/i, TIME)
    || (text.match(/\b(\d{1,3})\s*min(ute)?s?\b/i) ? `${text.match(/\b(\d{1,3})\s*min(ute)?s?\b/i)[1]} min` : null)
    || longestTime(text);

  // Not a speed: "28.5 km/h", "17 mph".
  const dist = text.match(/(\d+(?:[.,]\d+)?)\s*(km|kilomet\w*|mi\b|miles?)(?!\s*(?:\/\s*h|ph|per hour))/i);
  if (dist) out.distance = `${num(dist[1])} ${/^k/i.test(dist[2]) ? 'km' : 'mi'}`;

  const pace = text.match(/(\d{1,2}[:'’]\d{2})["”]?\s*(?:\/|per)\s*(km|mi)/i) || firstMatch(lines, /pace/i, /(\d{1,2}[:'’]\d{2})/, (m) => [m[0], m[1], null]);
  if (pace) out.avgPace = `${pace[1].replace(/['’]/, ':')}${pace[2] ? ` /${pace[2].toLowerCase()}` : ''}`;

  const N = /(\d{1,4})\s*(?:k?cal|calories)?/i;
  const active = firstMatch(lines, /active/i, N);
  const total = firstMatch(lines, /total\s*(?:kilo)?(?:k?cal|calories|energy)/i, N)
    || (!active && (text.match(/(\d{1,4})\s*(?:k?cal|calories)\b/i) || [])[1])
    || (!active && firstMatch(lines, /\b(?:k?cal|calories|energy)\b/i, /(\d{1,4})/));
  if (active) out.activeCalories = String(parseInt(active, 10));
  if (total) out.totalCalories = String(parseInt(total, 10));

  const HR = /(\d{2,3})\s*(?:bpm)?/i;
  const ok = (v) => (v != null && num(v) >= 40 && num(v) <= 220 ? String(parseInt(v, 10)) : null);
  out.avgHeartRate = ok(firstMatch(lines, /avg|average|heart rate(?!.*max)/i, /(\d{2,3})\s*bpm/i) || firstMatch(lines, /avg.*(hr|heart)|(hr|heart).*avg/i, HR));
  out.maxHeartRate = ok(firstMatch(lines, /max(imum)?/i, /(\d{2,3})\s*bpm/i) || firstMatch(lines, /max.*(hr|heart)|(hr|heart).*max/i, HR));
  if (!out.avgHeartRate && !out.maxHeartRate) {
    const bpm = text.match(/(\d{2,3})\s*bpm/i);
    if (bpm) out.avgHeartRate = ok(bpm[1]);
  }

  const found = ['duration', 'distance', 'avgPace', 'activeCalories', 'totalCalories', 'avgHeartRate', 'maxHeartRate'].filter((k) => out[k]);
  if (!found.length) return null;
  for (const k of Object.keys(out)) if (out[k] == null) delete out[k];
  return out;
}

/** Read a photo on the device. Resolves { success, stats } like the old server call did. */
export async function scanCardioPhoto(file) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  try {
    const { data } = await worker.recognize(file);
    const stats = parseCardioText(data?.text || '');
    return stats ? { success: true, stats } : { success: false };
  } finally {
    await worker.terminate();
  }
}
