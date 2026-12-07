// ============================================================
//  AIAD · CONTAINER INTEGRITY CONSOLE
//  Domain model, scoring engine and derived signals.
//  Framework-free so it can be tested in Node.
// ============================================================

export const STAGES = {
  RECEIVING: {
    id: 'RECEIVING',
    code: 'RCV',
    name: 'Receiving',
    sub: 'Gate → Store',
    steps: [1, 6],
    color: 0xff7a2f,
    css: '#ff7a2f',
    weight: 26,
    owner: 'Stores / Security',
    risk: 'Documentation and count drift',
  },
  IQC: {
    id: 'IQC',
    code: 'IQC',
    name: 'Incoming Quality',
    sub: 'Inspection',
    steps: [7, 14],
    color: 0x4d8dff,
    css: '#4d8dff',
    weight: 34,
    owner: 'Incoming Quality',
    risk: 'Sampling integrity, escalation',
  },
  PUTAWAY: {
    id: 'PUTAWAY',
    code: 'PUT',
    name: 'Post-IQC Store',
    sub: 'Pass → GRN → issue',
    steps: [15, 17],
    color: 0x2fb39b,
    css: '#2fb39b',
    weight: 24,
    owner: 'Stores',
    risk: 'GRN lag, location mismatch',
  },
  KITTING: {
    id: 'KITTING',
    code: 'KIT',
    name: 'Kitting',
    sub: 'Collect → line',
    steps: [18, 20],
    color: 0x9d7bff,
    css: '#9d7bff',
    weight: 16,
    owner: 'Kitting / Production',
    risk: 'Route deviation, unsafe storage',
  },
};

export const SEVERITY = {
  critical: { id: 'critical', label: 'Critical', css: '#ff4d4d', weight: 1.0, tone: 'is-critical' },
  major: { id: 'major', label: 'Major', css: '#ffa23a', weight: 0.62, tone: 'is-major' },
  minor: { id: 'minor', label: 'Minor', css: '#ffd24a', weight: 0.3, tone: 'is-minor' },
  clear: { id: 'clear', label: 'Clear', css: '#39d98a', weight: 0, tone: 'is-clear' },
  pending: { id: 'pending', label: 'Not verified', css: '#5b6675', weight: 0.5, tone: 'is-pending' },
};

/**
 * The 20 control points. `controls` are the observable facts an auditor
 * actually tests — each one is scored, not the step as a whole.
 */
export const CONTROLS = [
  {
    n: 1,
    stage: 'RECEIVING',
    title: 'Container received',
    code: 'RCV-01',
    verify: 'GRN, PO number and invoice are pulled before the seal is touched.',
    mes: 'GRN exists, links to the correct PO, quantities agree with the invoice.',
    note:
      'Container aate hi sabse pehle documents. GRN, PO number aur invoice teeno match hone chahiye. Ek bhi cheez missing ho to wahin rukna hai.',
    controls: [
      { id: 'grn-present', label: 'GRN raised for this container', sev: 'critical', mes: true },
      { id: 'po-match', label: 'PO on GRN matches the invoice', sev: 'critical', mes: true },
      { id: 'qty-agree', label: 'Invoice quantity = GRN quantity', sev: 'major', mes: true },
    ],
    evidence: ['GRN', 'PO', 'Invoice'],
  },
  {
    n: 2,
    stage: 'RECEIVING',
    title: 'Unloading observed',
    code: 'RCV-02',
    verify: 'The auditor is present from the first pallet, not halfway through.',
    mes: 'Unloading start and end times are logged against the container.',
    note:
      'Unloading shuru se dekhein. Beech mein pahunchna kaam nahi karega, kyunki shuruaat mein hi material count aur handling sahi hoti hai.',
    controls: [
      { id: 'start-witnessed', label: 'Auditor present at first pallet', sev: 'major', mes: false },
      { id: 'time-logged', label: 'Unload window logged in MES', sev: 'minor', mes: true },
    ],
    evidence: ['Photo', 'Time log'],
  },
  {
    n: 3,
    stage: 'RECEIVING',
    title: 'Physical count',
    code: 'RCV-03',
    verify: 'For a 50-item container, at least 5 items are counted by hand against the GRN.',
    mes: 'Counted quantity is recorded in MES, not only on paper.',
    note:
      '50 items ke container mein kam se kam 5 items khud utha kar dekhein aur GRN ki quantity se match karein. Ye sabse simple test hai.',
    controls: [
      { id: 'sample-counted', label: '5 of 50 items hand-counted', sev: 'major', mes: true },
      { id: 'variance-explained', label: 'Any variance explained in writing', sev: 'critical', mes: true },
    ],
    evidence: ['Count sheet', 'Photo'],
  },
  {
    n: 4,
    stage: 'RECEIVING',
    title: 'Gate register',
    code: 'RCV-04',
    verify: 'Security recorded the container with correct details and time.',
    mes: 'MES movement entry matches the gate register timestamp.',
    note:
      'Security guard ka register dekhein. Entry sahi detail aur sahi time ke saath hui hai ya nahi — aur MES se milaane par same aana chahiye.',
    controls: [
      { id: 'register-filled', label: 'Register entry complete', sev: 'minor', mes: false },
      { id: 'time-match', label: 'Register time = MES time', sev: 'major', mes: true },
    ],
    evidence: ['Gate register', 'MES entry'],
  },
  {
    n: 5,
    stage: 'RECEIVING',
    title: 'Early IQC offer justified',
    code: 'RCV-05',
    verify: 'Material offered before normal flow only for a real production need.',
    mes: 'The early offer traces back to a live production requirement.',
    note:
      'Agar production ki zaroorat ke naam par material IQC ko pehle offer kiya gaya, to wajah sachi honi chahiye. Sachi nahi hai to audit team usi din process apne haath mein le legi.',
    controls: [
      { id: 'reason-documented', label: 'Production reason documented', sev: 'critical', mes: true },
      { id: 'reason-verified', label: 'Reason verified independently', sev: 'critical', mes: false },
    ],
    evidence: ['Mail', 'Production plan'],
    flag: true,
  },
  {
    n: 6,
    stage: 'RECEIVING',
    title: 'Held pending IQC',
    code: 'RCV-06',
    verify: 'Material is physically quarantined and offered with the right documents.',
    mes: 'Hold / quarantine status visible against the lot in MES.',
    note:
      'IQC result aane tak material store mein roka gaya. Dekhein ki store ne IQC ko kaise offer kiya aur kaun se documents diye.',
    controls: [
      { id: 'quarantined', label: 'Physically segregated from released stock', sev: 'critical', mes: false },
      { id: 'offer-docs', label: 'Offer note + documents attached', sev: 'major', mes: true },
    ],
    evidence: ['Offer note', 'Photo'],
  },
  {
    n: 7,
    stage: 'IQC',
    title: 'Inspection begins',
    code: 'IQC-07',
    verify: 'Inspector, lead and reporting line are known and correct.',
    mes: 'Inspecting user and approver are mapped to the lot.',
    note:
      'IQC mein sabse pehle: kaun inspect kar raha hai, activity lead kaun hai, aur wo kis ko report karta hai. MES mein ye users mapped hone chahiye.',
    controls: [
      { id: 'inspector-mapped', label: 'Inspector mapped in MES', sev: 'critical', mes: true },
      { id: 'approver-separate', label: 'Approver differs from inspector', sev: 'critical', mes: true },
      { id: 'lead-known', label: 'Lead answers for the activity', sev: 'minor', mes: false },
    ],
    evidence: ['MES users'],
  },
  {
    n: 8,
    stage: 'IQC',
    title: 'Sampling integrity',
    code: 'IQC-08',
    verify: 'Observation and sample charts are produced, and sampling follows them.',
    mes: 'Sample size and sample IDs in MES match the chart.',
    note:
      'Observation aur sample charts maangein, phir dekhein ki sampling un charts ke hisaab se hui ya nahi. Chart aur actual sample match hone chahiye.',
    controls: [
      { id: 'chart-present', label: 'Observation / sample chart exists', sev: 'major', mes: true },
      { id: 'sampling-follows', label: 'Sampling follows the chart', sev: 'critical', mes: true },
      { id: 'sample-ids', label: 'Sample IDs traceable to lot', sev: 'major', mes: true },
    ],
    evidence: ['Sampling chart', 'Sample IDs'],
  },
  {
    n: 9,
    stage: 'IQC',
    title: 'Line-side verification',
    code: 'IQC-09',
    verify: 'Material taken out of the lot is handled per chart, in front of the auditor.',
    mes: 'Every take-out traces to a sample record.',
    note:
      'IQC wale material nikaal kar verification karte hain. Agar wo charts follow nahi kar rahe, to audit department action legi aur evidence collect karegi.',
    controls: [
      { id: 'chart-followed', label: 'Charts followed at the bench', sev: 'critical', mes: false },
      { id: 'takeout-traced', label: 'Take-out traced in MES', sev: 'major', mes: true },
    ],
    evidence: ['Photo', 'Sample record'],
    flag: true,
  },
  {
    n: 10,
    stage: 'IQC',
    title: 'Pass / reject decision',
    code: 'IQC-10',
    verify: 'The disposition on the ground matches the system, and the basis is stated.',
    mes: 'Pass / reject with reason codes present.',
    note:
      'Lot pass hua ya reject, auditor ground level par result verify karega aur decision ka basis confirm karega. Sirf result nahi, wajah bhi.',
    controls: [
      { id: 'disposition-match', label: 'Ground result = MES result', sev: 'critical', mes: true },
      { id: 'reason-code', label: 'Reason code recorded', sev: 'major', mes: true },
    ],
    evidence: ['Disposition', 'Reason code'],
  },
  {
    n: 11,
    stage: 'IQC',
    title: 'Rejection process',
    code: 'IQC-11',
    verify: 'The auditor understands what is inspected, then watches a rejection end to end.',
    mes: 'Rejection posted with quantity and defect class.',
    note:
      'Reject path par pehle samjhein ki kya inspect hota hai aur kaise, phir rejection process ko seedha dekhein. Har rejection MES mein post hona chahiye.',
    controls: [
      { id: 'process-observed', label: 'Rejection observed live', sev: 'major', mes: false },
      { id: 'defect-class', label: 'Defect classification posted', sev: 'major', mes: true },
    ],
    evidence: ['Photo', 'Rejection note'],
  },
  {
    n: 12,
    stage: 'IQC',
    title: 'Escalation trail',
    code: 'IQC-12',
    verify: 'IQC informed its lead, the lead informed upward, details were shared.',
    mes: 'Escalation visible in MES or mail trail with timestamps.',
    note:
      'IQC wale ne apne lead ko kaise bataya, lead ne kisko bataya, aur kaun si details share hui. Time stamp ke saath proof chahiye.',
    controls: [
      { id: 'lead-informed', label: 'Lead informed with details', sev: 'major', mes: true },
      { id: 'timestamped', label: 'Timestamp present on the trail', sev: 'major', mes: true },
    ],
    evidence: ['Mail trail', 'Screenshot'],
  },
  {
    n: 13,
    stage: 'IQC',
    title: 'Top management informed',
    code: 'IQC-13',
    verify: 'For a valid rejection, top management holds proof of the communication.',
    mes: 'No MES requirement — the proof is the mail or message trail.',
    note:
      'Agar rejection valid hai, to IQC engineer se poochhein ki top management ko bataya gaya ya nahi. Haan, to proof maangein — screenshot ya email ki picture.',
    controls: [
      { id: 'mgmt-informed', label: 'Management informed', sev: 'critical', mes: false },
      { id: 'proof-held', label: 'Screenshot / mail proof held', sev: 'major', mes: false },
    ],
    evidence: ['Screenshot', 'Mail'],
  },
  {
    n: 14,
    stage: 'IQC',
    title: 'Approval authority',
    code: 'IQC-14',
    verify: 'Inspection re-checked, and the lot approved by someone authorised.',
    mes: 'Approval signed off by an authorised user, never auto-passed.',
    note:
      'Pass path par auditor inspection dobara check karega aur dekhega ki IQC wale ne lot ko kaise approve kiya. Approval authorised user ka hona chahiye.',
    controls: [
      { id: 'authorised-sign', label: 'Approval by authorised user', sev: 'critical', mes: true },
      { id: 'no-auto-pass', label: 'No automatic pass on the lot', sev: 'critical', mes: true },
      { id: 'recheck-done', label: 'Inspection independently re-checked', sev: 'major', mes: false },
    ],
    evidence: ['MES approval', 'Signature'],
  },
  {
    n: 15,
    stage: 'PUTAWAY',
    title: 'Condition & location',
    code: 'PUT-15',
    verify: 'Material photographed in place; bin matches the system location.',
    mes: 'Storage location in MES matches the physical bin.',
    note:
      'Lot pass hone ke baad material wapas Store mein aata hai. Condition, jagah aur storage arrangement ki photographs lein — MES ka location bhi match karein.',
    controls: [
      { id: 'photos', label: 'Condition photos taken', sev: 'major', mes: false },
      { id: 'bin-match', label: 'Bin matches MES location', sev: 'major', mes: true },
    ],
    evidence: ['Photo set', 'Bin ID'],
  },
  {
    n: 16,
    stage: 'PUTAWAY',
    title: 'GRN timing',
    code: 'PUT-16',
    verify: 'GRN was generated inside the allowed window after the lot passed.',
    mes: 'GRN date and time fall inside the window.',
    note:
      'Store ne lot pass hone ke baad GRN required time ke andar banaya ya nahi — ye sabse common finding hai. Time bhi evidence hai.',
    controls: [
      { id: 'grn-in-window', label: 'GRN inside the time window', sev: 'critical', mes: true },
      { id: 'no-backdating', label: 'No back-dated GRN', sev: 'critical', mes: true },
    ],
    evidence: ['GRN timestamp', 'MES log'],
    flag: true,
  },
  {
    n: 17,
    stage: 'PUTAWAY',
    title: 'Issue to kitting',
    code: 'PUT-17',
    verify: 'Issue happened per plan, all MES steps completed on time.',
    mes: 'Issue transaction exists with quantities matching the plan.',
    note:
      'Store ne plan ke hisaab se raw material kitting ko issue kiya, aur saare steps time par MES mein complete hue ya nahi.',
    controls: [
      { id: 'issue-txn', label: 'Issue transaction present', sev: 'critical', mes: true },
      { id: 'qty-plan', label: 'Issued quantity = plan quantity', sev: 'major', mes: true },
    ],
    evidence: ['Issue slip', 'MES transaction'],
  },
  {
    n: 18,
    stage: 'KITTING',
    title: 'Collection against BOM',
    code: 'KIT-18',
    verify: 'BOM, documents and data verified against what was physically collected.',
    mes: 'BOM pick list matches the physical pick.',
    note:
      'Kitting team ne plan ke hisaab se store se material uthaya. Auditor BOM, related documents aur data verify karega.',
    controls: [
      { id: 'bom-present', label: 'BOM available at collection', sev: 'major', mes: true },
      { id: 'pick-match', label: 'Pick matches BOM lines', sev: 'critical', mes: true },
    ],
    evidence: ['BOM', 'Pick list'],
  },
  {
    n: 19,
    stage: 'KITTING',
    title: 'Route to the line',
    code: 'KIT-19',
    verify: 'Direct-to-line or via kitting — the real situation and the reason are known.',
    mes: 'Route recorded in MES matches the physical route.',
    note:
      'Material seedha line par urgent bheja gaya ya kitting area se hokar. Auditor actual situation aur us route ki wajah dekhega.',
    controls: [
      { id: 'route-verified', label: 'Physical route observed', sev: 'major', mes: false },
      { id: 'route-reason', label: 'Reason for direct-to-line recorded', sev: 'critical', mes: true },
    ],
    evidence: ['Photo', 'Route note'],
  },
  {
    n: 20,
    stage: 'KITTING',
    title: 'Kitting area safety',
    code: 'KIT-20',
    verify: 'The kitting area itself is inspected, including storage and safety.',
    mes: 'Kitting area location recorded; material traceable.',
    note:
      'Aakhri step: raw material kitting area mein rakha gaya. Auditor area inspect karega — safety aur storage conditions ke saath. Yahin se audit khatam.',
    controls: [
      { id: 'area-safe', label: 'Area safe to store material', sev: 'critical', mes: false },
      { id: 'traceable', label: 'Material traceable in MES', sev: 'major', mes: true },
    ],
    evidence: ['Photo set'],
  },
];

/** everything derived from a session's per-control results */
export function computeSession(session) {
  const results = session?.results || {};
  const perStage = {};
  const findings = { critical: 0, major: 0, minor: 0 };
  let scored = 0;
  let total = 0;
  let controlsDone = 0;
  let controlsAll = 0;

  for (const st of Object.values(STAGES)) {
    perStage[st.id] = { points: 0, max: 0, fail: 0, done: 0, total: 0 };
  }

  for (const c of CONTROLS) {
    const bucket = perStage[c.stage];
    for (const ctl of c.controls) {
      controlsAll++;
      const rec = results[`${c.n}:${ctl.id}`];
      const sev = SEVERITY[ctl.sev];
      const earned = sev.weight;
      total += earned;
      bucket.max += earned;

      if (!rec) continue;
      controlsDone++;
      bucket.done++;
      bucket.total++;

      if (rec.verdict === 'ok') {
        scored += earned;
        bucket.points += earned;
      } else if (rec.verdict === 'na') {
        // N/A removes the weight from both sides
        total -= earned;
        bucket.max -= earned;
        scored += earned;
        bucket.points += earned;
      } else {
        bucket.fail++;
        if (ctl.sev === 'critical') findings.critical++;
        else if (ctl.sev === 'major') findings.major++;
        else findings.minor++;
      }
    }
  }

  const score = total > 0 ? (scored / total) * 100 : 0;
  const stages = {};

  for (const st of Object.values(STAGES)) {
    const b = perStage[st.id];
    stages[st.id] = {
      ...st,
      score: b.max > 0 ? (b.points / b.max) * 100 : null,
      fail: b.fail,
      done: b.done,
      total: b.total,
      verified: b.done === b.total,
    };
  }

  const posture =
    score >= 95 && findings.critical === 0
      ? 'controlled'
      : score >= 78 && findings.critical <= 3
        ? 'watch'
        : 'exposed';

  return {
    score: Math.round(score * 10) / 10,
    findings,
    stages,
    posture,
    progress: controlsAll ? Math.round((controlsDone / controlsAll) * 100) : 0,
    controlsDone,
    controlsAll,
    openSteps: CONTROLS.filter((c) =>
      c.controls.some((ctl) => {
        const rec = results[`${c.n}:${ctl.id}`];
        return !rec || rec.verdict === 'fail';
      })
    ).length,
  };
}

/** ------------------------------------------------------------
 *  Tracker ingestion.
 *  The Audit Tracker records one row per step, with a Ground verdict
 *  and an MES verdict. That is step-level truth, not check-level truth,
 *  so the adapter deliberately spreads a step verdict across the checks
 *  that belong to it instead of pretending it knows more than it does.
 *  ------------------------------------------------------------ */

const OK_WORDS = ['ok', 'okay', 'verified', 'yes', 'done', 'pass', 'passed', 'clear', 'true', '1', 'y'];
const BAD_WORDS = [
  'fail', 'failed', 'not ok', 'notok', 'no', 'missing', 'deviation', 'nc',
  'rejected', 'reject', 'not done', 'pending', 'open', 'hold', 'held', '0', 'n',
];
const NA_WORDS = ['na', 'n/a', 'not applicable', '-', '—', 'nil', 'none'];

/** normalise the free-text verdict cells the sheet actually contains */
export function readVerdict(raw) {
  const v = String(raw == null ? '' : raw).trim().toLowerCase().replace(/\s+/g, ' ');
  if (!v) return null;
  if (NA_WORDS.includes(v)) return 'na';
  if (OK_WORDS.includes(v)) return 'ok';
  if (BAD_WORDS.includes(v)) return 'fail';
  if (/^(ok|pass|verif|done|yes)/.test(v)) return 'ok';
  if (/^(fail|not ok|missing|deviation|reject)/.test(v)) return 'fail';
  return null; // free text we do not understand is left unverified, never guessed
}

/**
 * Map a tracker snapshot onto the 44 checks.
 * - a MES verdict wins on checks flagged `mes`
 * - the Ground verdict carries the rest of the step
 * - MES "N/A" does not erase a ground verdict; it is shown, not scored
 * Anything absent stays absent, so the console shows a real, partial audit.
 */
export function fromTracker(snapshot) {
  const results = {};
  const rows = new Map();
  let recorded = 0;

  for (const row of snapshot?.rows || []) {
    const n = Number(row.step);
    if (!Number.isFinite(n) || n < 1 || n > CONTROLS.length) continue;
    const ground = readVerdict(row.ground);
    const mes = readVerdict(row.mes);
    rows.set(n, { ...row, ground, mes });
    if (ground || mes) recorded++;
  }

  for (const control of CONTROLS) {
    const row = rows.get(control.n);
    if (!row || (!row.ground && !row.mes)) continue;

    for (const ctl of control.controls) {
      let verdict = null;
      if (ctl.mes) verdict = row.mes === 'na' ? row.ground : row.mes || row.ground;
      else verdict = row.ground;
      if (!verdict || verdict === 'na' && !ctl.mes) continue;

      results[`${control.n}:${ctl.id}`] = {
        verdict,
        at: Date.now(),
        by: 'Tracker',
        evidence: row.evidence ? 1 : 0,
      };
    }
  }

  return {
    id: 'AUD-2041',
    container: 'MSKU 812 345 7',
    supplier: 'Nordveld Components AB',
    po: 'PO-88421',
    grn: 'GRN-77301',
    lot: 'LOT-2291-A',
    site: 'Plant 02 · Narsaraopet',
    auditor: 'AIAD audit cell',
    started: Date.now(),
    source: 'sheet',
    rows,
    recorded,
    results,
  };
}

/** deterministic demo data — same every load, so screenshots are comparable */
export function demoSession(seed = 7) {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const results = {};
  // targeted misses: the three red-flag steps plus one GRN-timing slip
  const misses = new Set(['5:reason-verified', '9:chart-followed', '16:grn-in-window']);

  for (const c of CONTROLS) {
    const pressure = c.stage === 'RECEIVING' ? 0.14 : c.stage === 'IQC' ? 0.24 : c.stage === 'PUTAWAY' ? 0.3 : 0.16;
    for (const ctl of c.controls) {
      let verdict = 'ok';
      const roll = rnd();

      if (misses.has(`${c.n}:${ctl.id}`)) {
        verdict = 'fail';
      } else if (ctl.sev === 'critical') {
        verdict = roll < pressure * 0.08 ? 'fail' : 'ok';
      } else if (ctl.sev === 'major') {
        verdict = roll < pressure * 0.22 ? 'fail' : roll < pressure * 0.09 ? 'na' : 'ok';
      } else {
        verdict = roll < pressure * 0.1 ? 'fail' : 'ok';
      }

      results[`${c.n}:${ctl.id}`] = {
        verdict,
        at: Date.now() - Math.floor(rnd() * 36) * 3600000,
        by: ['AIAD', 'SQE', 'QA Lead'][Math.floor(rnd() * 3)],
        evidence: rnd() > 0.55 ? Math.ceil(rnd() * 4) : 0,
      };
    }
  }

  return {
    id: 'AUD-2041',
    container: 'MSKU 812 345 7',
    supplier: 'Nordveld Components AB',
    po: 'PO-88421',
    grn: 'GRN-77301',
    lot: 'LOT-2291-A',
    site: 'Plant 02 · Narsaraopet',
    auditor: 'AIAD audit cell',
    started: Date.now() - 86400000 * 1.4,
    results,
  };
}

export const MES_QUESTIONS = [
  'Does the MES software support this process?',
  'Does it cause any disadvantage or delay?',
  'Are the process requirements fulfilled in MES?',
];

export const DECK_URL =
  'https://docs.google.com/presentation/d/10gOoNZjc2T-GT2QjjYVLkW58AjugoaGTOv_9UkfMtFE/edit';
export const TRACKER_URL =
  'https://docs.google.com/spreadsheets/d/1A6_79LhTQR57263-155CsBnCQoyFn5VFc7i1pSs_B6w/edit';

export function stageOf(n) {
  return Object.values(STAGES).find((s) => n >= s.steps[0] && n <= s.steps[1]);
}
