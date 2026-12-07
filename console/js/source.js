// ============================================================
//  AIAD · CONTAINER INTEGRITY CONSOLE
//  Verdict source resolution.
//
//  Verdicts can come from two places:
//    1. the seeded demo profile (full 44-check coverage, for pitching)
//    2. the live Audit Tracker sheet, snapshotted by tools/sheet-sync.mjs
//
//  A browser page cannot read a private Sheet cross-origin without OAuth,
//  so the console consumes the JSON snapshot the sync tool writes. Point
//  ?snapshot=https://… at any other JSON of the same shape to re-source it.
// ============================================================

const override = new URLSearchParams(location.search).get('snapshot');
export const SNAPSHOT_URL = override ? new URL(override, location.href).href : new URL('../data/tracker.json', import.meta.url).href;

/** fetch the snapshot; never throws — the console must open even offline */
export async function fetchSnapshot(url = SNAPSHOT_URL) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json || !Array.isArray(json.rows)) throw new Error('snapshot has no rows');
    return { ok: true, snapshot: json, url };
  } catch (err) {
    return { ok: false, error: String(err.message || err), url };
  }
}

/** human stamp for the top bar: "14:02 · 1 of 20 steps recorded" */
export function describe(snapshot) {
  const rows = snapshot?.rows || [];
  const recorded = rows.filter((r) => String(r.ground || r.mes || '').trim()).length;
  const at = snapshot?.syncedAt ? new Date(snapshot.syncedAt) : null;
  const time =
    at && !Number.isNaN(at.getTime())
      ? at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
      : '—';
  return { recorded, time, steps: rows.length || 0 };
}
