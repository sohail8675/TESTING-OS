#!/usr/bin/env node
// ============================================================
//  AIAD · TRACKER SYNC
//  Pulls the Audit Tracker out of Google Sheets and writes the
//  snapshot the console reads: console/data/tracker.json
//
//  The trap this tool exists to avoid: the tracker is sparse. Steps are
//  recorded as the audit progresses, so the snapshot must always carry all
//  20 step slots and let blank verdicts stay blank. Nothing is invented,
//  nothing is defaulted to "ok".
//
//  Usage
//    node tools/sheet-sync.mjs --url "<csv url>"   # published CSV / gviz
//    node tools/sheet-sync.mjs --file dump.csv     # or a downloaded export
//    node tools/sheet-sync.mjs --check             # validate the snapshot only
//
//  Getting a CSV url for the tracker (one-time, in Google Sheets):
//    File → Share → Publish to web → sheet "Audit Tracker" → CSV → copy link
//  Or with an API key on a link-readable sheet:
//    https://sheets.googleapis.com/v4/spreadsheets/<id>/values/Audit%20Tracker?key=<key>
//    (that JSON shape is accepted too — see parsePayload)
// ============================================================
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = resolve(ROOT, 'data/tracker.json');
const SPREADSHEET_ID = '1A6_79LhTQR57263-155CsBnCQoyFn5VFc7i1pSs_B6w';
const SHEET = 'Audit Tracker';
const HEADERS = [
  'Step',
  'Stage',
  'What to verify',
  'Ground check',
  'MES check',
  'Finding',
  'Evidence collected',
  'Owner',
  'Date',
  'Notes',
];

const argv = process.argv.slice(2);
const arg = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const has = (name) => argv.includes(`--${name}`);

// ---------------------------------------------------------------- csv
/** RFC4180-ish parser: quoted cells, embedded commas and newlines */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = String(text).replace(/^\uFEFF/, '');

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === ',' || ch === '\t') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
}

// ---------------------------------------------------------------- payload
/** accept CSV text, a Sheets API values response, or an existing snapshot */
export function parsePayload(text, kind = 'auto') {
  const trimmed = String(text).trim();
  const looksJson = kind === 'json' || (kind === 'auto' && /^[[{]/.test(trimmed));

  if (looksJson) {
    const json = JSON.parse(trimmed);
    if (Array.isArray(json.rows)) return json.rows.map(snapshotRowToMatrix); // already a snapshot
    const values = Array.isArray(json.values) ? json.values : null;
    if (values) return values;
    throw new Error('JSON payload has neither `rows` nor `values`');
  }
  return parseCsv(trimmed);
}

/** a snapshot row flattened back into the tracker column order */
function snapshotRowToMatrix(r) {
  return [r.step, r.stage, r.verify, r.ground, r.mes, r.finding, r.evidence, r.owner, r.date, r.notes];
}

// ---------------------------------------------------------------- build
/**
 * Turn a matrix of tracker rows into the 20-slot snapshot.
 * Matching is on Step, never on row position — rows get added and sorted.
 */
export function toSnapshot(matrix, { syncedAt = new Date().toISOString() } = {}) {
  const byHeader = matrix.length ? matrix[0].map((h) => String(h).trim().toLowerCase()) : [];
  const col = (...names) => {
    for (const name of names) {
      const i = byHeader.indexOf(name);
      if (i >= 0) return i;
    }
    return -1;
  };

  const idx = {
    step: col('step', 'step no', '#'),
    stage: col('stage'),
    verify: col('what to verify', 'verify', 'control'),
    ground: col('ground check', 'ground'),
    mes: col('mes check', 'mes'),
    finding: col('finding'),
    evidence: col('evidence collected', 'evidence'),
    owner: col('owner'),
    date: col('date'),
    notes: col('notes'),
  };
  if (idx.step < 0 && idx.verify < 0) {
    throw new Error(`no Step / "What to verify" column in header: ${byHeader.join(' | ')}`);
  }

  const seen = new Map();
  for (const raw of matrix.slice(1)) {
    const cell = (i) => (i >= 0 ? String(raw[i] ?? '').trim() : '');
    const step = Number.parseInt(cell(idx.step), 10);
    if (!Number.isFinite(step) || step < 1 || step > 20) continue; // notes rows, blank dividers
    seen.set(step, {
      step,
      stage: cell(idx.stage),
      verify: cell(idx.verify),
      ground: cell(idx.ground),
      mes: cell(idx.mes),
      finding: cell(idx.finding),
      evidence: cell(idx.evidence),
      owner: cell(idx.owner),
      date: cell(idx.date),
      notes: cell(idx.notes),
    });
  }

  const rows = [];
  for (let step = 1; step <= 20; step++) {
    rows.push(
      seen.get(step) || {
        step,
        stage: '',
        verify: '',
        ground: '',
        mes: '',
        finding: '',
        evidence: '',
        owner: '',
        date: '',
        notes: '',
      }
    );
  }

  const recorded = rows.filter((r) => r.ground || r.mes).length;
  return {
    sheet: SHEET,
    spreadsheetId: SPREADSHEET_ID,
    syncedAt,
    source: 'google-sheets',
    counts: {
      rowsInSheet: seen.size,
      stepsRecorded: recorded,
      stepsMissing: rows.filter((r) => !r.verify).length,
    },
    rows,
  };
}

// ---------------------------------------------------------------- io
async function load(options) {
  if (options.url) {
    const res = await fetch(options.url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`fetch ${options.url} → HTTP ${res.status}`);
    return parsePayload(await res.text(), options.url.includes('csv') ? 'csv' : 'auto');
  }
  if (options.file) {
    const text = await readFile(options.file, 'utf8');
    return parsePayload(text, /\.json$/i.test(options.file) ? 'json' : 'csv');
  }
  const text = await new Promise((res, rej) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (buf += c));
    process.stdin.on('end', () => res(buf));
    process.stdin.on('error', rej);
  });
  if (!text.trim()) throw new Error('nothing to sync — pass --url, --file or pipe a CSV');
  return parsePayload(text, 'auto');
}

function check(snapshot) {
  const problems = [];
  if (!Array.isArray(snapshot.rows)) problems.push('snapshot.rows is not an array');
  else if (snapshot.rows.length !== 20) problems.push(`expected 20 step slots, found ${snapshot.rows.length}`);

  const steps = (snapshot.rows || []).map((r) => r.step);
  steps.forEach((s, i) => {
    if (s !== i + 1) problems.push(`slot ${i + 1} carries step ${s}`);
  });

  const verdicts = new Set(['ok', 'fail', 'na', '']);
  for (const r of snapshot.rows || []) {
    for (const key of ['ground', 'mes']) {
      const v = String(r[key] || '')
        .trim()
        .toLowerCase();
      if (!verdicts.has(v) && !/^[a-z]/.test(v)) problems.push(`step ${r.step} ${key}: unreadable "${r[key]}"`);
    }
  }
  if (!snapshot.syncedAt) problems.push('missing syncedAt stamp');
  return problems;
}

const options = { url: arg('url') || process.env.SHEET_CSV_URL, file: arg('file') };

if (!has('check')) {
  try {
    const matrix = await load(options);
    const snapshot = toSnapshot(matrix);
    const problems = check(snapshot);
    if (problems.length) throw new Error(problems.join('\n  '));
    await mkdir(dirname(OUT), { recursive: true });
    await writeFile(OUT, `${JSON.stringify(snapshot, null, 1)}\n`);
    const { counts } = snapshot;
    console.log(
      `✓ synced ${counts.rowsInSheet} rows → ${OUT}\n  steps recorded: ${counts.stepsRecorded}/20 · slots present: 20` +
        (counts.stepsRecorded < 20 ? '\n  (sparse tracker — unrecorded checks stay unverified in the console)' : '')
    );
  } catch (err) {
    console.error(`✗ sync failed: ${err.message}`);
    process.exit(1);
  }
} else {
  try {
    const snapshot = JSON.parse(await readFile(OUT, 'utf8'));
    const problems = check(snapshot);
    if (problems.length) {
      console.error(`✗ ${OUT}\n  ${problems.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`✓ ${OUT} · ${snapshot.counts?.stepsRecorded ?? '?'}/20 steps recorded`);
  } catch (err) {
    console.error(`✗ check failed: ${err.message}`);
    process.exit(1);
  }
}
