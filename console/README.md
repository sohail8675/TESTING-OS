# AIAD · Container Integrity Console

A live audit command centre for the **container → kitting** flow. Not a slide
deck: a 3D plant wired to a scoring engine.

**Live:** https://sohail8675.github.io/TESTING-OS/console/

The console reads two verdict sources and says which one is on screen:

| Source | What it shows |
| --- | --- |
| **Live sheet** | Only what the *Audit Tracker* records. Unrecorded checks stay grey, the score is reported as `PARTIAL · n% VERIFIED`, and each control shows the tracker's Ground / MES / Finding row. |
| **Demo** | The seeded full-coverage profile (91.2 · Watch · 3 critical) used to demonstrate the instrument end to end. |

A sparse tracker is expected — the audit is recorded step by step. The console
never converts a blank cell into a pass.

## What it is

The plant floor is modelled in WebGL — dock doors, a backed-in trailer, a
bridge crane, high-bay lighting, IQC inspection bench, pick racks, a working
conveyor and a kitting bay. Twenty **control points** sit on the floor, each
one instrumented with a status lamp and a valve ring.

Every control point carries **weighted checks** (44 in total). Click a verdict
on a check and the whole console reacts:

- the ring, lamp and ground bloom on that station repaint to its verdict
- the stage score, the integrity gauge and the findings counters recalculate
- the value-stream bar, posture pill and KPI strip update
- your session is saved to `localStorage`, so a reload keeps your audit

Scoring is transparent: each check carries a severity weight — **critical
1.0, major 0.62, minor 0.30**. Integrity is the weighted pass rate; `N/A`
removes a check from both sides. Posture is **Controlled** at ≥95 with no
critical findings, **Watch** at ≥78 with ≤3, otherwise **Exposed**.

## Controls

- Drag to orbit, scroll to zoom, click any station to inspect it
- `←` `→` walk the controls · `1`–`9` jump · `O` overview · `R` replay
- `L` labels · `M` MES overlay · `Esc` close · deep links `#9`
- Stage buttons in the rail fly the camera to that bay

## Run

```bash
python3 console/serve.py     # http://localhost:8090/
```

Any static server works if it serves this folder with `.js` as
`text/javascript` — ES modules will not load otherwise.

## Wiring the tracker

A static page cannot read a private Sheet cross-origin without OAuth, so the
console consumes a **snapshot** of the tracker: `console/data/tracker.json`.
`tools/sheet-sync.mjs` writes it.

```bash
# one-off: File → Share → Publish to web → "Audit Tracker" → CSV → copy the link
node tools/sheet-sync.mjs --url "https://docs.google.com/…/pub?gid=0&single=true&output=csv"
node tools/sheet-sync.mjs --file ~/Downloads/tracker.csv   # or an export
node tools/sheet-sync.mjs --check                          # validate the snapshot
```

The sync tool:

- matches rows on **Step**, never on row position, and always emits all 20 slots
- tolerates quoted cells, `N/A`, free-text findings and half-filled rows
- accepts CSV, a Sheets API `values` response, or an existing snapshot
- fails loudly rather than writing a snapshot that would blank the audit

Point the console at a different snapshot without rebuilding:
`…/console/?snapshot=https://example.com/tracker.json`.

Step verdicts are spread across the checks that belong to them — the MES
verdict lands on checks flagged `mes`, the Ground verdict carries the rest.
That is step-level truth; the console does not pretend a cell proves more
than it does. A MES `N/A` never erases a Ground verdict.

## Files

```
console/
  index.html        operator shell: top bar, rail, inspector, KPI deck
  style.css         HUD styling, responsive to 390 px
  js/model.js       20 control points, 44 checks, scoring engine, demo session,
                    fromTracker() — step verdicts → weighted checks
  js/source.js      snapshot URL resolution + fetch, honest failure handling
  data/tracker.json snapshot of the live Audit Tracker (20 slots)
  tools/sheet-sync.mjs  Sheet/CSV → snapshot, with validation
  js/plant.js       station coordinates, bays, obstacles, camera solver  (pure data)
  js/plant3d.js     three.js plant: structure, props, stations, camera, picking
  js/app.js         binds model ↔ scene ↔ HUD, verdict editing, replay
  tools/verify.mjs  headless geometry checks
  vendor/           three.js r160 + OrbitControls, vendored (no CDN)
```

`js/model.js` and `js/plant.js` have no DOM dependency, so both run in Node.

## Verification

```bash
node console/tools/verify.mjs
```

Proves, without a browser:

1. the 20 pads never overlap and stay inside their bay
2. the four bays do not overlap
3. no station lands inside a rack, bench, trailer or conveyor
4. every camera eye is **inside the plant**, every station projects into the
   area the HUD leaves free, and no tall prop blocks a sightline — at
   1600×900, 1280×800, 1440×820 and 390×844
5. no station camera approaches from across the hall, and the steepest look-down
   angle stays under 46° (measured: 30°)

```bash
node console/tools/sheet-sync.mjs --check   # tracker snapshot: 20 slots, no invented verdicts
```

The console was also driven through headless Chromium with software WebGL:
all 20 controls inspected, verdict editing exercised, zero console errors.

## Linked documents

- Deck: https://docs.google.com/presentation/d/10gOoNZjc2T-GT2QjjYVLkW58AjugoaGTOv_9UkfMtFE/edit
- Tracker: https://docs.google.com/spreadsheets/d/1A6_79LhTQR57263-155CsBnCQoyFn5VFc7i1pSs_B6w/edit
