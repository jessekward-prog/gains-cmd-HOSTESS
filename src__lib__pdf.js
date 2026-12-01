// A tiny text-only PDF writer: Helvetica and Helvetica-Bold (built into every
// PDF reader, so nothing is embedded), A4 pages, word wrap. Enough for the
// training-log export; no dependency. Characters outside Windows-1252 become '?'.

const W = 595, H = 842, M = 48; // A4 in points, margin

// Windows-1252 code points above 0x7F that differ from Latin-1.
const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a,
  '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98,
  '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const enc = (s) => Array.from(String(s), (ch) => {
  const c = ch.codePointAt(0);
  if (c < 0x80 || (c >= 0xa0 && c <= 0xff)) return c;
  return CP1252[ch] ?? 0x3f;
});
// Average glyph width as a share of the font size. ponytail: an average, not
// Helvetica's per-glyph table — lines wrap a little early, never off the page.
const charW = (bold) => (bold ? 0.58 : 0.54);

function wrap(text, size, bold, width) {
  const max = Math.max(8, Math.floor(width / (size * charW(bold))));
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (!line) line = word;
      else if (line.length + 1 + word.length <= max) line += ' ' + word;
      else { out.push(line); line = word; }
      while (line.length > max) { out.push(line.slice(0, max)); line = line.slice(max); }
    }
    out.push(line);
  }
  return out;
}

/**
 * blocks: [{ text, size = 10, bold = false, indent = 0, hang = 0, gap = 0 }] top to bottom.
 * `hang`: extra indent for a block's wrapped lines (bullets).
 * Returns the PDF as a Uint8Array.
 */
export function textPdf(blocks, { title = 'Document' } = {}) {
  const pages = [[]];
  let y = H - M;
  for (const b of blocks) {
    const size = b.size || 10, lead = size * 1.35, x = M + (b.indent || 0);
    y -= b.gap || 0;
    wrap(b.text, size, b.bold, W - M - x - (b.hang || 0)).forEach((line, i) => {
      if (y - lead < M) { pages.push([]); y = H - M; }
      y -= lead;
      pages.at(-1).push({ x: x + (i ? b.hang || 0 : 0), y, size, bold: !!b.bold, line });
    });
  }

  const chunks = [], offsets = [];
  let len = 0;
  const push = (bytes) => { chunks.push(bytes); len += bytes.length; };
  const ascii = (s) => push(Uint8Array.from(s, (c) => c.charCodeAt(0)));
  const obj = (n, body) => { offsets[n] = len; ascii(`${n} 0 obj\n`); body(); ascii('\nendobj\n'); };

  ascii('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const pageIds = pages.map((_, i) => 5 + i * 2);
  obj(1, () => ascii(`<< /Type /Catalog /Pages 2 0 R >>`));
  obj(2, () => ascii(`<< /Type /Pages /Kids [${pageIds.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`));
  obj(3, () => ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'));
  obj(4, () => ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'));
  pages.forEach((lines, i) => {
    const pid = pageIds[i], cid = pid + 1;
    obj(pid, () => ascii(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`));
    // Content stream as bytes: escape ( ) \ inside each string.
    const body = [];
    const add = (s) => { for (const c of s) body.push(c.charCodeAt(0)); };
    add(`0.25 g\nBT /F1 8 Tf ${M} ${M - 22} Td (${title.replace(/[()\\]/g, '')}  -  page ${i + 1} of ${pages.length}) Tj ET\n0 g\n`);
    for (const l of lines) {
      add(`BT /${l.bold ? 'F2' : 'F1'} ${l.size} Tf ${l.x.toFixed(1)} ${l.y.toFixed(1)} Td (`);
      for (const c of enc(l.line)) { if (c === 0x28 || c === 0x29 || c === 0x5c) body.push(0x5c); body.push(c); }
      add(') Tj ET\n');
    }
    obj(cid, () => { ascii(`<< /Length ${body.length} >>\nstream\n`); push(Uint8Array.from(body)); ascii('\nendstream'); });
  });
  const xref = len, n = pageIds.length * 2 + 5;
  ascii(`xref\n0 ${n}\n0000000000 65535 f \n`);
  for (let i = 1; i < n; i++) ascii(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  ascii(`trailer\n<< /Size ${n} /Root 1 0 R /Info << /Title (${title.replace(/[()\\]/g, '')}) /Producer (Gains_CMD) >> >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(len);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}

/** The training-log markdown (lib/export.js) laid out as PDF blocks. */
export function exportBlocks(md) {
  const blocks = [];
  for (const raw of String(md).split('\n')) {
    if (!raw.trim()) continue;
    if (raw.startsWith('# ')) blocks.push({ text: raw.slice(2), size: 18, bold: true, gap: 4 });
    else if (raw.startsWith('## ')) blocks.push({ text: raw.slice(3), size: 14, bold: true, gap: 12 });
    else if (raw.startsWith('### ')) blocks.push({ text: raw.slice(4), size: 11, bold: true, gap: 8 });
    else if (raw.startsWith('  - ')) blocks.push({ text: '- ' + raw.slice(4), size: 9, indent: 26, hang: 8 });
    else if (raw.startsWith('- ')) blocks.push({ text: '• ' + raw.slice(2), size: 10, indent: 10, hang: 9 });
    else blocks.push({ text: raw, size: 10, gap: 2 });
  }
  return blocks;
}
