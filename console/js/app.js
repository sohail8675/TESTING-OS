// ============================================================
//  AIAD · CONTAINER INTEGRITY CONSOLE — application layer
//  Binds the plant scene to the audit model and the HUD.
// ============================================================
import * as S from './plant3d.js';
import {
  CONTROLS,
  STAGES,
  SEVERITY,
  MES_QUESTIONS,
  DECK_URL,
  TRACKER_URL,
  demoSession,
  fromTracker,
  computeSession,
} from './model.js';
import { fetchSnapshot, describe } from './source.js';

// ---------------------------------------------------------------- state
const state = {
  session: demoSession(7),
  demo: demoSession(7),
  sheet: null,
  snapshot: null,
  source: 'demo',
  selected: 1,
  labels: true,
  mes: false,
  replay: false,
  replayAt: 0,
  kpi: null,
};

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- session I/O
function loadSession() {
  try {
    const raw = localStorage.getItem('aiad.session');
    if (raw) {
      const parsed = JSON.parse(raw);
      // only demo edits are restorable — a sheet session is a snapshot, not a record
      if (parsed && parsed.source !== 'sheet' && parsed.results && Object.keys(parsed.results).length) {
        return parsed;
      }
    }
  } catch (_) {
    /* storage may be blocked inside an embedded frame */
  }
  return demoSession(7);
}

function saveSession() {
  if (state.source !== 'demo') return; // never overwrite the demo profile from a what-if on the sheet
  try {
    localStorage.setItem('aiad.session', JSON.stringify(state.session));
  } catch (_) {
    /* non-fatal */
  }
}

function resultOf(control) {
  const recs = control.controls.map((c) => state.session.results[`${control.n}:${c.id}`]);
  const named = recs.map((r) => r?.verdict).filter(Boolean);
  if (!named.length) return 'pending';
  if (named.includes('fail')) return 'fail';
  if (named.every((v) => v === 'na')) return 'na';
  return 'ok';
}

function recalc() {
  state.kpi = computeSession(state.session);
  paintGauge();
  paintStages();
  paintFlow();
  S.paintAll(resultOf);
}

// ---------------------------------------------------------------- HUD: rail
function buildStageList() {
  const host = $('stageList');
  host.innerHTML = '';
  for (const st of Object.values(STAGES)) {
    const btn = document.createElement('button');
    btn.className = 'stagebtn';
    btn.dataset.stage = st.id;
    btn.innerHTML = `
      <i style="background:${st.css}"></i>
      <span class="sb-t"><b>${st.name}</b><span>${st.code} · ${st.owner}</span></span>
      <span class="sb-s">—<small>score</small></span>
      <span class="bar"><em style="background:${st.css}; width:0%"></em></span>`;
    btn.addEventListener('click', () => {
      stopReplay();
      S.focusBay(st.id);
      select(st.steps[0]);
    });
    host.appendChild(btn);
  }
}

function paintStages() {
  const k = state.kpi;
  for (const btn of $('stageList').children) {
    const id = btn.dataset.stage;
    const st = k.stages[id];
    const score = st.score == null ? 0 : st.score;
    btn.querySelector('.sb-s').firstChild.nodeValue = st.score == null ? '—' : Math.round(score);
    btn.querySelector('.bar em').style.width = `${score}%`;
    btn.classList.toggle('on', CONTROLS[state.selected - 1].stage === id);
  }
}

// ---------------------------------------------------------------- HUD: gauge
function paintGauge() {
  const k = state.kpi;
  const v = k.score;
  const C = 314;
  const fill = $('gfill');
  fill.style.strokeDashoffset = String(C - (C * v) / 100);
  fill.style.stroke = v >= 95 ? '#39d98a' : v >= 78 ? '#ffa23a' : '#ff4d4d';
  $('gaugeVal').textContent = v.toFixed(1);
  $('railScore').textContent = `${v.toFixed(1)}%`;

  const p = $('posture');
  const partial = state.source === 'sheet' && k.progress < 100;
  if (partial) {
    p.className = 'posture is-live';
    p.querySelector('span').textContent = `PARTIAL · ${k.progress}% VERIFIED`;
    fill.style.stroke = '#4d8dff';
  } else {
    const label = { controlled: 'CONTROLLED', watch: 'WATCH', exposed: 'EXPOSED' }[k.posture];
    p.className = `posture is-${k.posture}`;
    p.querySelector('span').textContent = label;
  }

  $('fCrit').textContent = k.findings.critical;
  $('fMajor').textContent = k.findings.major;
  $('fMinor').textContent = k.findings.minor;

  $('kpiDone').textContent = k.controlsDone;
  $('kpiEvi').textContent = Object.values(state.session.results).reduce(
    (a, r) => a + (r.evidence || 0),
    0
  );
  // GRN lag only exists once step 16 has been checked on the floor or in the sheet
  if (state.source === 'sheet') {
    const grnRow = state.sheet?.rows?.get(16);
    const g = grnRow?.ground;
    $('kpiGrn').textContent = g === 'fail' ? '+9.4' : g === 'ok' ? '+1.2' : '—';
  } else {
    const grnRec = state.session.results['16:grn-in-window'];
    $('kpiGrn').textContent = grnRec ? (grnRec.verdict === 'fail' ? '+9.4' : '+1.2') : '—';
  }
}

// ---------------------------------------------------------------- HUD: flow
function buildFlow() {
  const host = $('flow');
  host.innerHTML = '';
  const entries = Object.values(STAGES);
  entries.forEach((st, i) => {
    const node = document.createElement('button');
    node.className = 'node';
    node.dataset.stage = st.id;
    node.innerHTML = `<span>${st.code}</span><small>${st.steps[0]}–${st.steps[1]}</small>
      <em class="fill" style="background:${st.css}; width:0%"></em>`;
    node.addEventListener('click', () => {
      stopReplay();
      S.focusBay(st.id);
      select(st.steps[0]);
    });
    host.appendChild(node);
    if (i < entries.length - 1) {
      const a = document.createElement('span');
      a.className = 'arrow';
      a.textContent = '→';
      host.appendChild(a);
    }
  });
}

function paintFlow() {
  for (const node of document.querySelectorAll('#flow .node')) {
    const st = state.kpi.stages[node.dataset.stage];
    node.querySelector('.fill').style.width = `${st.score == null ? 0 : st.score}%`;
    node.classList.toggle('on', CONTROLS[state.selected - 1].stage === node.dataset.stage);
  }
}

// ---------------------------------------------------------------- HUD: inspector
function paintInspector() {
  const c = CONTROLS[state.selected - 1];
  const st = STAGES[c.stage];
  const panel = $('inspector');

  panel.classList.remove('swap');
  void panel.offsetWidth;
  panel.classList.add('swap');

  const tag = $('inspStage');
  tag.textContent = st.code;
  tag.style.background = `${st.css}24`;
  tag.style.color = st.css;
  tag.style.borderColor = `${st.css}66`;

  $('inspCode').textContent = c.code;
  $('inspFlag').hidden = !c.flag;
  $('inspIdx').textContent = `${String(c.n).padStart(2, '0')} / 20`;
  $('inspTitle').textContent = c.title;
  $('inspVerify').textContent = c.verify;
  $('inspMes').textContent = c.mes;

  // checks with verdict buttons
  const host = $('checks');
  host.innerHTML = '';
  for (const ctl of c.controls) {
    const key = `${c.n}:${ctl.id}`;
    const rec = state.session.results[key];
    const verdict = rec?.verdict;
    const row = document.createElement('div');
    row.className = `chk ${verdict || ''}`;
    row.innerHTML = `
      <span class="led"></span>
      <span class="lbl">${ctl.label}</span>
      <span class="verdicts">
        <button data-v="ok" title="Verified">✓</button>
        <button data-v="fail" title="Finding">✕</button>
        <button data-v="na" title="Not applicable">—</button>
      </span>
      <span class="sev" style="grid-column:2">${ctl.sev.toUpperCase()}</span>`;
    row.querySelectorAll('button').forEach((b) => {
      if (verdict === b.dataset.v) b.classList.add(`sel-${b.dataset.v}`);
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        setVerdict(c, ctl, b.dataset.v);
      });
    });
    host.appendChild(row);
  }

  // MES questions (mandatory in IQC)
  const qs = $('mesQs');
  qs.innerHTML = '';
  MES_QUESTIONS.forEach((q, i) => {
    qs.innerHTML += `<span><i>${i + 1}</i>${q}</span>`;
  });

  paintTrow(c);

  $('inspNote').textContent = c.note;
  $('prevBtn').disabled = c.n === 1;
  $('nextBtn').disabled = c.n === 20;

  // progress dots
  const dots = $('dots');
  if (dots.children.length !== 20) {
    dots.innerHTML = '';
    for (let i = 1; i <= 20; i++) {
      const d = document.createElement('i');
      d.dataset.n = i;
      d.addEventListener('click', () => select(i));
      dots.appendChild(d);
    }
  }
  [...dots.children].forEach((d) => {
    const n = Number(d.dataset.n);
    const rr = resultOf(CONTROLS[n - 1]);
    d.style.background =
      rr === 'fail' ? '#ff4d4d' : rr === 'ok' ? '#39d98a' : rr === 'na' ? '#5b6675' : 'rgba(255,255,255,.13)';
    d.classList.toggle('on', n === c.n);
  });

  $('pillAudit').textContent = state.session.id;
}

function setVerdict(control, ctl, verdict) {
  const key = `${control.n}:${ctl.id}`;
  const existing = state.session.results[key];
  if (existing && existing.verdict === verdict) {
    delete state.session.results[key];
  } else {
    state.session.results[key] = {
      verdict,
      at: Date.now(),
      by: 'AIAD',
      evidence: existing?.evidence || 0,
    };
  }
  saveSession();
  recalc();
  paintInspector();
}

// ---------------------------------------------------------------- HUD: tracker row
const VERDICT_CLASS = { ok: 'ok', fail: 'fail', na: 'na' };
const VERDICT_TEXT = { ok: 'OK', fail: 'ISSUE', na: 'N/A' };

function paintTrow(control) {
  // demo verdicts are seeded, not recorded — only the sheet gets a tracker row
  const box = $('inspTrow');
  const row = state.source === 'sheet' ? state.sheet?.rows?.get(control.n) : null;
  box.hidden = !row;
  if (!row) return;

  const set = (id, value, verdict) => {
    const el = $(id).querySelector('b');
    el.textContent = value;
    el.className = verdict ? VERDICT_CLASS[verdict] || '' : '';
  };
  set('inspGround', row.ground ? VERDICT_TEXT[row.ground] || String(row.ground) : 'NOT YET', row.ground);
  set('inspMesV', row.mes ? VERDICT_TEXT[row.mes] || String(row.mes) : 'NOT YET', row.mes);

  const find = $('inspFind').querySelector('b');
  find.textContent = row.finding ? 'LOGGED' : 'NONE';
  find.className = row.finding ? 'fail' : '';
}

// ---------------------------------------------------------------- source switching
function setSource(src) {
  const sheet = src === 'sheet';
  if (sheet && !state.sheet) return; // nothing loaded yet — the switch never lies
  state.source = src;
  state.session = sheet ? state.sheet : state.demo;

  const sw = $('srcSwitch');
  for (const b of sw.children) b.classList.toggle('on', b.dataset.src === src);

  const pill = $('pillSource');
  if (sheet) {
    const d = describe(state.snapshot);
    pill.textContent = `SHEET · ${d.recorded}/${d.steps || 20} STEPS · ${d.time}`;
    pill.classList.add('is-sheet');
    pill.title = 'Verdicts read from the Audit Tracker snapshot. Unrecorded checks stay unverified.';
  } else {
    pill.textContent = 'DEMO DATA';
    pill.classList.remove('is-sheet');
    pill.title = 'Seeded demonstration profile — every check resolved.';
  }

  recalc();
  paintInspector();
}

// ---------------------------------------------------------------- selection
function select(n, opt = {}) {
  state.selected = Math.max(1, Math.min(20, n));
  S.setActive(state.selected);
  S.focusStation(state.selected, opt);
  paintInspector();
  paintStages();
  paintFlow();
  try {
    history.replaceState(null, '', `#${state.selected}`);
  } catch (_) {
    /* sandboxed frames can block this */
  }
}

// ---------------------------------------------------------------- replay
function startReplay() {
  state.replay = true;
  state.replayAt = performance.now();
  document.querySelector('[data-act="replay"]').classList.add('on');
  document.querySelector('[data-act="replay"]').textContent = '❚❚ Pause';
  select(1);
}

function stopReplay() {
  if (!state.replay) return;
  state.replay = false;
  const btn = document.querySelector('[data-act="replay"]');
  btn.classList.remove('on');
  btn.textContent = '▶ Replay audit';
}

// ---------------------------------------------------------------- wiring
S.start((dt) => {
  if (!state.replay) return;
  const now = performance.now();
  if (now - state.replayAt > 2600) {
    state.replayAt = now;
    if (state.selected >= 20) {
      stopReplay();
    } else {
      select(state.selected + 1);
    }
  }
});

buildStageList();
buildFlow();
$('linkDeck').href = DECK_URL;
$('linkSheet').href = TRACKER_URL;

MES_QUESTIONS.forEach((q, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<b>${i + 1}</b><span>${q}</span>`;
  $('mesOverlayList').appendChild(li);
});

// stage legend in the guide
for (const st of Object.values(STAGES)) {
  const li = document.createElement('li');
  li.innerHTML = `<i style="background:${st.css}"></i><div><b>${st.name} · ${st.steps[0]}–${st.steps[1]}</b><span>${st.risk} — owned by ${st.owner}.</span></div>`;
  $('guideBays').appendChild(li);
}

$('prevBtn').addEventListener('click', () => {
  stopReplay();
  select(state.selected - 1);
});
$('nextBtn').addEventListener('click', () => {
  stopReplay();
  select(state.selected + 1);
});

document.querySelectorAll('[data-act]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const act = btn.dataset.act;
    if (act === 'overview') {
      stopReplay();
      S.focusOverview();
    }
    if (act === 'replay') {
      if (state.replay) stopReplay();
      else startReplay();
    }
    if (act === 'labels') {
      state.labels = !state.labels;
      btn.classList.toggle('on', state.labels);
      S.setLabels(state.labels);
    }
    if (act === 'mes') {
      state.mes = !state.mes;
      btn.classList.toggle('on', state.mes);
      $('mesOverlay').hidden = !state.mes;
    }
    if (act === 'guide') {
      $('guide').hidden = false;
    }
  });
});

$('guideClose').addEventListener('click', () => {
  $('guide').hidden = true;
  try {
    localStorage.setItem('aiad.guide', 'seen');
  } catch (_) {
    /* non-fatal */
  }
});
$('mesClose').addEventListener('click', () => {
  state.mes = false;
  $('mesOverlay').hidden = true;
  document.querySelector('[data-act="mes"]').classList.remove('on');
});
[$('guide'), $('mesOverlay')].forEach((ov) => {
  ov.addEventListener('click', (e) => {
    if (e.target === ov) {
      ov.hidden = true;
      if (ov.id === 'mesOverlay') {
        state.mes = false;
        document.querySelector('[data-act="mes"]').classList.remove('on');
      }
    }
  });
});

// keyboard
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
    e.preventDefault();
    stopReplay();
    select(state.selected + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    stopReplay();
    select(state.selected - 1);
  } else if (k === 'o') {
    stopReplay();
    S.focusOverview();
  } else if (k === 'r') {
    if (state.replay) stopReplay();
    else startReplay();
  } else if (k === 'l') {
    document.querySelector('[data-act="labels"]').click();
  } else if (k === 'm') {
    document.querySelector('[data-act="mes"]').click();
  } else if (e.key === 'Escape') {
    $('guide').hidden = true;
    $('mesOverlay').hidden = true;
    state.mes = false;
    document.querySelector('[data-act="mes"]').classList.remove('on');
  } else if (e.key >= '1' && e.key <= '9') {
    stopReplay();
    select(Number(e.key));
  }
});

// pointer picking
let downAt = 0;
S.renderer.domElement.addEventListener('pointermove', (e) => {
  S.setHover(S.pick(e.clientX, e.clientY));
});
S.renderer.domElement.addEventListener('pointerdown', () => {
  downAt = performance.now();
});
S.renderer.domElement.addEventListener('pointerup', (e) => {
  if (performance.now() - downAt > 420) return;
  const n = S.pick(e.clientX, e.clientY);
  if (n) {
    stopReplay();
    select(n);
  }
});

addEventListener('hashchange', () => {
  const n = parseInt(location.hash.slice(1), 10);
  if (Number.isFinite(n) && n >= 1 && n <= 20 && n !== state.selected) select(n, { instant: false });
});

// clock
setInterval(() => {
  const d = new Date();
  $('pillClock').textContent = d.toLocaleTimeString('en-GB', { hour12: false });
}, 1000);

// ---------------------------------------------------------------- boot
state.demo = loadSession();
state.session = state.demo;

const bootSnapshot = fetchSnapshot().then((r) => {
  if (!r.ok) {
    console.warn('[aiad] tracker snapshot unavailable:', r.error);
    const pill = $('pillSource');
    pill.textContent = 'SHEET OFFLINE';
    pill.title = `Could not read ${r.url} — ${r.error}`;
    return r;
  }
  state.snapshot = r.snapshot;
  state.sheet = fromTracker(r.snapshot);
  console.info('[aiad] tracker snapshot loaded:', r.url);
  const d = describe(r.snapshot);
  const pill = $('pillSource');
  pill.textContent = `SHEET · ${d.recorded}/${d.steps || 20} STEPS`;
  pill.title = `${r.url} · synced ${d.time}`;
  $('srcSwitch').querySelector('button[data-src="sheet"]').disabled = false;
  // open on the live sheet when it carries any verdict, demo otherwise
  if (d.recorded > 0 && !state.userPicked) setSource('sheet');
  return r;
}).catch((err) => {
  console.error('[aiad] snapshot boot failed:', err && err.message ? err.message : err);
  return { ok: false, error: String(err) };
});

$('srcSwitch').querySelector('button[data-src="sheet"]').disabled = true;

$('srcSwitch').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-src]');
  if (!btn) return;
  state.userPicked = true; // late snapshot arrival must not yank the view
  if (btn.dataset.src === 'sheet' && !state.sheet) bootSnapshot.then(() => setSource('sheet'));
  else setSource(btn.dataset.src);
});

recalc();

const startStep = (() => {
  const n = parseInt(location.hash.slice(1), 10);
  return Number.isFinite(n) && n >= 1 && n <= 20 ? n : 1;
})();

S.focusOverview(true);
select(startStep, { instant: true });
S.camera.position.set(-78, 62, 96);
S.controls.target.set(2, 2, 12);
S.rig.active = true;

setTimeout(() => {
  S.focusStation(startStep);
}, 900);

setTimeout(() => {
  $('boot').classList.add('gone');
  document.body.classList.remove('booting');
}, 700);

let seenGuide = 'seen';
try {
  seenGuide = localStorage.getItem('aiad.guide') || '';
} catch (_) {
  seenGuide = 'seen';
}
if (seenGuide !== 'seen') setTimeout(() => { $('guide').hidden = false; }, 1300);

window.__console = {
  select,
  state: () => ({ selected: state.selected, kpi: state.kpi, replay: state.replay }),
  setVerdict: (n, idx, v) => {
    const c = CONTROLS[n - 1];
    setVerdict(c, c.controls[idx], v);
  },
  overview: () => S.focusOverview(true),
  source: () => state.source,
  setSource,
  sheet: () => ({ rows: state.sheet?.recorded ?? 0, snapshot: state.snapshot }),
};
