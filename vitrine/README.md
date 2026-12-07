# Container → Kitting · 3D Audit Floor

**Live:** https://sohail8675.github.io/TESTING-OS/vitrine/

Interactive WebGL walk-through of the audit in
**"Container to kitting AUDIT by (AIAD)"** — four zones, twenty stations,
one container's journey from the gate to the kitting area.

| Zone | Stage | Steps |
|---|---|---|
| 1 | Store — Receiving | 1–6 |
| 2 | IQC — Inspection | 7–14 |
| 3 | Store — After IQC | 15–17 |
| 4 | Kitting | 18–20 |

Each station carries the four things the deck asks for: what to verify, the
MES check, the red-flag condition where one exists, and the Hinglish note
from the speaker notes.

## Run

Static files, no build step — but it must be served (ES modules do not load
over `file://`).

```bash
python3 vitrine/serve.py        # then open http://localhost:8080/
```

`serve.py` serves this folder at the origin root, so `/` is the floor and all
relative paths (`/js`, `/vendor`) resolve. Any static server works as long as
you open the folder that contains `index.html`:

```bash
cd vitrine && python3 -m http.server 8080
```

Chrome, Edge, Firefox and Safari all run it; WebGL 2 is required (any browser
from the last few years has it). Deep link straight to a step with `#7`.

## Controls

- Drag to orbit, scroll to zoom
- `←` / `→` walk the 20 steps, `1`–`9` jump, click any glowing pad
- `▶ Tour` — auto-walk the whole audit (4.4 s per station)
- `Aa` — toggle floating labels; `MES` — reveal the MES marker at every station
- `?` — the guide panel (opens on first visit)
- Deep links: `#7` opens step 7

## Files

```
vitrine/
  index.html            HUD shell: top bar, stage rail, step card, guide + MES panels
  style.css             HUD styling, responsive down to a 390 px phone
  js/data.js            the 20 steps, 4 stages, MES questions, Hinglish notes
  js/layout.js          station coordinates, stage plates, camera offsets
  js/scene.js           three.js scene: zones, stations, props, camera, raycasting
  tools/verify.mjs      headless geometry checks (spacing, framing, occlusion)
  vendor/               three.js r160 + OrbitControls, vendored (no CDN at runtime)
```

Content lives in `js/data.js`. Both the 3D floor and the HUD read from it, so
editing a step there updates everything.

## Verified in Node (no browser needed)

```bash
node vitrine/tools/verify.mjs
```

Checks that the 20 pads never overlap, stay inside their stage plate, avoid
the container / racks / conveyor, that the camera keeps every station inside
the area the HUD leaves free (1600×900, 1280×800, 390×844, 1024×1400), and
that no tall prop blocks the sightline.

## Linked documents

- Deck: https://docs.google.com/presentation/d/10gOoNZjc2T-GT2QjjYVLkW58AjugoaGTOv_9UkfMtFE/edit
- Tracker: https://docs.google.com/spreadsheets/d/1A6_79LhTQR57263-155CsBnCQoyFn5VFc7i1pSs_B6w/edit
