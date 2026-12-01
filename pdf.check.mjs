// node pdf.check.mjs — the export PDF is valid and its text comes back out (needs poppler's pdftotext).
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, copyFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'pdf-'));
for (const f of ['pdf', 'export', 'focus', 'supersets', 'history']) copyFileSync(resolve(`src__lib__${f}.js`), join(dir, `${f}.js`));
const { textPdf, exportBlocks } = await import(join(dir, 'pdf.js'));
const { buildExport } = await import(join(dir, 'export.js'));
const ex = (name, sets) => ({ name, sets: sets.map(([w, r]) => ({ weight: String(w), reps: String(r), completed: true })) });
const history = Array.from({ length: 60 }, (_, i) => ({ date: `2026-${String(1 + (i % 11)).padStart(2, '0')}-${String(1 + (i % 27)).padStart(2, '0')}`,
  workout_name: 'Push (Day) \\ A', program_name: 'PPL', duration: 50, notes: 'Café notes — with “quotes” and ünïcödé 🏋️',
  exercises: JSON.stringify([ex('Bench Press', [[80, 8], [80, 7]]), ex('Assisted Dip', [[25, 10]])]) }));
const md = buildExport({ history, programs: [], now: new Date('2026-12-01') });
const bytes = textPdf(exportBlocks(md), { title: 'Gains training log' });
const f = join(dir, 'log.pdf');
writeFileSync(f, bytes);
const info = execFileSync('pdfinfo', [f], { encoding: 'utf8' });
assert.match(info, /Pages:\s+([3-9]|\d\d)/, 'long log spans several pages');
const text = execFileSync('pdftotext', ['-layout', f, '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
assert.match(text, /My Gains_CMD training log/);
assert.match(text, /LOWER number is HARDER/);
assert.match(text, /Bench Press: 8 reps @ 80 kg/);
assert.match(text, /Push \(Day\) \\ A/, 'brackets and backslash survive escaping');
assert.match(text, /Café notes — with “quotes”/, 'Windows-1252 accents, dashes and curly quotes survive');
assert.match(text, /page 1 of \d+/);
assert.doesNotMatch(execFileSync('pdfinfo', [f], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), /Syntax Error/);
console.log('pdf.check: ok (' + info.match(/Pages:\s+(\d+)/)[1] + ' pages, ' + bytes.length + ' bytes)');
