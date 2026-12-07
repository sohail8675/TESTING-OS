# TESTING-OS

## Companion: 3D Audit Floor

`vitrine/` is an interactive WebGL walk-through of the same audit
(Store → IQC → Store → Kitting, all 20 steps). It is self-contained and
served as static files — see `vitrine/README.md` and `vitrine/tools/verify.mjs`.

Run locally:

```bash
python3 vitrine/serve.py        # serves the floor at http://localhost:8080/
```

Open it in Chrome (or any browser) at `http://localhost:8080/` — deep links
such as `http://localhost:8080/#7` jump straight to a step.

