// ============================================================
//  Container → Kitting : 3D Audit Floor
//  Source of truth: "Container to kitting AUDIT by (AIAD)"
//  Stages + 20 steps + MES checks + Hinglish speaker notes
// ============================================================

export const STAGES = {
  A: {
    id: 'A',
    name: 'STORE',
    sub: 'Receiving',
    range: [1, 6],
    color: 0xff7a2f,
    css: '#ff7a2f',
    blurb: 'Container arrives, is unloaded, checked and held for IQC.',
  },
  B: {
    id: 'B',
    name: 'IQC',
    sub: 'Inspection',
    range: [7, 14],
    color: 0x4d8dff,
    css: '#4d8dff',
    blurb: 'Samples are taken, material is inspected, lot is passed or rejected.',
  },
  C: {
    id: 'C',
    name: 'STORE',
    sub: 'After IQC',
    range: [15, 17],
    color: 0x2fb39b,
    css: '#2fb39b',
    blurb: 'Material is stored, GRN is generated and material is issued to kitting.',
  },
  D: {
    id: 'D',
    name: 'KITTING',
    sub: 'Collect → store',
    range: [18, 20],
    color: 0x9d7bff,
    css: '#9d7bff',
    blurb: 'Material is collected, routed to the line and stored in the kitting area.',
  },
};

export const MES_QUESTIONS = [
  'Does the MES software support this process?',
  'Does it cause any disadvantage or delay?',
  'Are the process requirements fulfilled in MES?',
];

export const STEPS = [
  {
    n: 1,
    stage: 'A',
    title: 'Container received',
    verify: 'Verify the GRN, PO number, invoice and other documents before anything is touched.',
    mes: 'GRN exists, is linked to the right PO, and the quantities agree with the invoice.',
    note:
      'Container aate hi sabse pehle documents. GRN, PO number aur invoice teeno match hone chahiye. Ek bhi cheez missing ho to wahin rukna hai.',
  },
  {
    n: 2,
    stage: 'A',
    title: 'Unloading begins',
    verify: 'Watch the unloading process from the very start — not from the middle.',
    mes: 'Unloading activity is logged against the container, with a start time.',
    note:
      'Unloading shuru se dekhein. Beech mein pahunchna kaam nahi karega, kyunki shuruaat mein hi material count aur handling sahi hoti hai.',
  },
  {
    n: 3,
    stage: 'A',
    title: 'Physical check during unloading',
    verify:
      'For a 50-item container, physically check at least 5 items against the GRN quantity.',
    mes: 'Checked quantity is recorded in MES, not just on paper.',
    note:
      '50 items ke container mein kam se kam 5 items khud utha kar dekhein aur GRN ki quantity se match karein. Ye sabse simple test hai.',
  },
  {
    n: 4,
    stage: 'A',
    title: 'Guard records entry',
    verify:
      'Check the gate register: was the container entry recorded with correct details and time?',
    mes: 'Material movement entry in MES matches the gate register time.',
    note:
      'Security guard ka register dekhein. Entry sahi detail aur sahi time ke saath hui hai ya nahi — aur MES se milaane par same aana chahiye.',
  },
  {
    n: 5,
    stage: 'A',
    title: 'IQC offer — genuine reason?',
    verify:
      'Was the material offered early for production need? Confirm the reason is genuine — otherwise the audit team takes over.',
    mes: 'The early IQC offer is traceable to a real production requirement.',
    note:
      'Agar production ki zaroorat ke naam par material IQC ko pehle offer kiya gaya, to wajah sachi honi chahiye. Sachi nahi hai to audit team usi din process apne haath mein le legi.',
    flag: true,
    flagLabel: 'Red flag',
  },
  {
    n: 6,
    stage: 'A',
    title: 'Held pending IQC',
    verify: 'See how the store offered the material to IQC and which documents were submitted.',
    mes: 'Hold / quarantine status in MES shows the lot waiting for IQC.',
    note:
      'IQC result aane tak material store mein roka gaya. Dekhein ki store ne IQC ko kaise offer kiya aur kaun se documents diye.',
  },
  {
    n: 7,
    stage: 'B',
    title: 'Inspection begins',
    verify: 'Who is inspecting, who leads the activity, and who reports to the lead?',
    mes: 'The inspecting user and the approver are recorded against the lot in MES.',
    note:
      'IQC mein sabse pehle: kaun inspect kar raha hai, activity lead kaun hai, aur wo kis ko report karta hai. MES mein ye users mapped hone chahiye.',
  },
  {
    n: 8,
    stage: 'B',
    title: 'Samples are selected',
    verify: 'Ask for the observation and sample charts, then check the sampling against them.',
    mes: 'Sample size and sample IDs logged in MES match the chart.',
    note:
      'Observation aur sample charts maangein, phir dekhein ki sampling un charts ke hisaab se hui ya nahi. Chart aur actual sample match hone chahiye.',
  },
  {
    n: 9,
    stage: 'B',
    title: 'Material is taken out',
    verify:
      'Do IQC staff follow the charts? If not, the audit department takes action and collects evidence.',
    mes: 'Every take-out is traceable to a sample record in MES.',
    note:
      'IQC wale material nikaal kar verification karte hain. Agar wo charts follow nahi kar rahe, to audit department action legi aur evidence collect karegi.',
    flag: true,
    flagLabel: 'Red flag',
  },
  {
    n: 10,
    stage: 'B',
    title: 'Lot: pass or reject',
    verify: 'Confirm the result on the ground and the basis for the decision.',
    mes: 'Pass / reject disposition with reason codes is present in MES.',
    note:
      'Lot pass hua ya reject, auditor ground level par result verify karega aur decision ka basis confirm karega. Sirf result nahi, wajah bhi.',
  },
  {
    n: 11,
    stage: 'B',
    title: 'Observe the rejection',
    verify: 'Learn what is inspected and how, then watch the rejection process directly.',
    mes: 'Rejection is posted to MES with quantity and defect classification.',
    note:
      'Reject path par pehle samjhein ki kya inspect hota hai aur kaise, phir rejection process ko seedha dekhein. Har rejection MES mein post hona chahiye.',
  },
  {
    n: 12,
    stage: 'B',
    title: 'Who was informed?',
    verify:
      'How did IQC staff inform their lead, whom did they inform, and what details were shared?',
    mes: 'Escalation is visible in MES or mail trail, with time stamps.',
    note:
      'IQC wale ne apne lead ko kaise bataya, lead ne kisko bataya, aur kaun si details share hui. Time stamp ke saath proof chahiye.',
  },
  {
    n: 13,
    stage: 'B',
    title: 'Top management informed?',
    verify:
      'If the rejection is valid, ask whether top management was informed. If yes, collect proof such as a screenshot or email picture.',
    mes: 'Nothing needed in MES — the proof is the mail or message trail.',
    note:
      'Agar rejection valid hai, to IQC engineer se poochhein ki top management ko bataya gaya ya nahi. Haan, to proof maangein — screenshot ya email ki picture.',
  },
  {
    n: 14,
    stage: 'B',
    title: 'Re-check and verify',
    verify: 'Re-check the inspection and verify how IQC staff approved the lot.',
    mes: 'Approval is signed off by an authorised user in MES, not auto-passed.',
    note:
      'Pass path par auditor inspection dobara check karega aur dekhega ki IQC wale ne lot ko kaise approve kiya. Approval authorised user ka hona chahiye.',
  },
  {
    n: 15,
    stage: 'C',
    title: 'Material condition and storage',
    verify:
      'Take photographs of the material condition, where it is located and how it is stored.',
    mes: 'Storage bin or location in MES matches the physical location.',
    note:
      'Lot pass hone ke baad material wapas Store mein aata hai. Condition, jagah aur storage arrangement ki photographs lein — MES ka location bhi match karein.',
    mesOnly: true,
  },
  {
    n: 16,
    stage: 'C',
    title: 'GRN generated after lot passes',
    verify: 'Verify with the store that the GRN was generated within the required time.',
    mes: 'GRN date and time in MES is inside the allowed window.',
    note:
      'Store ne lot pass hone ke baad GRN required time ke andar banaya ya nahi — ye sabse common finding hai. Time bhi evidence hai.',
    flag: true,
    flagLabel: 'Red flag',
    mesOnly: true,
  },
  {
    n: 17,
    stage: 'C',
    title: 'Issued to kitting as per plan',
    verify: 'Verify that all process steps were completed correctly and on time in MES.',
    mes: 'Issue transaction exists, with quantities matching the plan.',
    note:
      'Store ne plan ke hisaab se raw material kitting ko issue kiya, aur saare steps time par MES mein complete hue ya nahi.',
    mesOnly: true,
  },
  {
    n: 18,
    stage: 'D',
    title: 'Kitting collects from store',
    verify: 'Verify the BOM, relevant documents and the corresponding data.',
    mes: 'BOM-based pick list in MES matches what was physically collected.',
    note:
      'Kitting team ne plan ke hisaab se store se material uthaya. Auditor BOM, related documents aur data verify karega.',
    mesOnly: true,
  },
  {
    n: 19,
    stage: 'D',
    title: 'Direct to line or via kitting',
    verify: 'Urgent direct-to-line, or via kitting? Verify the actual situation and the reason.',
    mes: 'The route chosen in MES matches the physical route taken.',
    note:
      'Material seedha line par urgent bheja gaya ya kitting area se hokar. Auditor actual situation aur us route ki wajah dekhega.',
    mesOnly: true,
  },
  {
    n: 20,
    stage: 'D',
    title: 'Stored in the kitting area',
    verify: 'Inspect the kitting area, including its safety and storage conditions.',
    mes: 'Kitting area location is recorded and the material is traceable in MES.',
    note:
      'Aakhri step: raw material kitting area mein rakha gaya. Auditor area inspect karega — safety aur storage conditions ke saath. Yahin se audit khatam.',
    mesOnly: true,
  },
];

export const FLAG_STEPS = STEPS.filter((s) => s.flag).map((s) => s.n);

export function stageOf(n) {
  return Object.values(STAGES).find((s) => n >= s.range[0] && n <= s.range[1]);
}

export function stageCount() {
  return Object.values(STAGES).length;
}

export const DECK_URL =
  'https://docs.google.com/presentation/d/10gOoNZjc2T-GT2QjjYVLkW58AjugoaGTOv_9UkfMtFE/edit';
export const TRACKER_URL =
  'https://docs.google.com/spreadsheets/d/1A6_79LhTQR57263-155CsBnCQoyFn5VFc7i1pSs_B6w/edit';
