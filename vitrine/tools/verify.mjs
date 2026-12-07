// Geometry / layout verifier — runs in Node, no browser needed.
// Checks: station spacing, zone containment, prop collisions, camera framing.
import * as THREE from '../vendor/three.module.js';
import { ZONES, WAYPOINTS, PROPS, PAD_R, HIT_R, CAM_OFFSET } from '../js/layout.js';
import { STEPS, STAGES } from '../js/data.js';

let fails = 0;
const ok = (cond, msg, detail = '') => {
  console.log(`${cond ? '  ok  ' : ' FAIL '} ${msg}${detail ? '  → ' + detail : ''}`);
  if (!cond) fails++;
};

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------------------------------------------------------------- 1. spacing
console.log('\n[1] station spacing');
let minPair = [999, null];
for (let i = 0; i < WAYPOINTS.length; i++) {
  for (let j = i + 1; j < WAYPOINTS.length; j++) {
    const d = dist(WAYPOINTS[i], WAYPOINTS[j]);
    if (d < minPair[0]) minPair = [d, [i + 1, j + 1]];
  }
}
ok(minPair[0] > 2 * PAD_R + 0.35, `closest pair ${minPair[0].toFixed(2)}u apart`,
   `steps ${minPair[1].join(' & ')} (min ${(2 * PAD_R + 0.35).toFixed(2)})`);

// click targets may touch but must not overlap ambiguously
let minHit = [999, null];
for (let i = 0; i < WAYPOINTS.length; i++) {
  for (let j = i + 1; j < WAYPOINTS.length; j++) {
    const d = dist(WAYPOINTS[i], WAYPOINTS[j]);
    if (d < minHit[0]) minHit = [d, [i + 1, j + 1]];
  }
}
ok(minHit[0] > HIT_R, `click targets clear (${minHit[0].toFixed(2)}u vs r=${HIT_R})`,
   `steps ${minHit[1].join(' & ')}`);

// ---------------------------------------------------------------- 2. zones
console.log('\n[2] every station inside its own stage plate');
const zoneOf = {};
for (const st of Object.values(STAGES)) {
  for (let n = st.range[0]; n <= st.range[1]; n++) zoneOf[n] = st.id;
}
for (let n = 1; n <= 20; n++) {
  const [x, zc] = WAYPOINTS[n - 1];
  const zid = zoneOf[n];
  const zone = ZONES[zid];
  const inside =
    Math.abs(x - zone.cx) <= zone.w / 2 - 0.4 &&
    Math.abs(zc - zone.cz) <= zone.d / 2 - 0.4;
  if (!inside) ok(false, `step ${n} sits outside zone ${zid}`, `(${x}, ${zc})`);
}
ok(true, 'zone containment checked for all 20 stations');

// ---------------------------------------------------------------- 3. props
console.log('\n[3] stations clear of props');
let propBad = 0;
for (let n = 1; n <= 20; n++) {
  const [px, pz] = WAYPOINTS[n - 1];
  for (const pr of PROPS) {
    // rotate station position into prop-local space
    const dx = px - pr.x;
    const dz = pz - pr.z;
    const c = Math.cos(-pr.r);
    const s = Math.sin(-pr.r);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;
    const margin = PAD_R + 0.55;
    const hit =
      Math.abs(lx) < pr.w / 2 + margin && Math.abs(lz) < pr.d / 2 + margin;
    if (hit) {
      ok(false, `step ${n} overlaps ${pr.name}`, `local (${lx.toFixed(1)}, ${lz.toFixed(1)})`);
      propBad++;
    }
  }
}
if (!propBad) ok(true, 'no station pad intersects a container, rack, bench or conveyor');

// ---------------------------------------------------------------- 4. camera
console.log('\n[4] camera framing (station must land in the free viewport area)');

// --- real three.js maths (same library the scene uses) ------------------
function uiInsets(w, h, mobile) {
  if (mobile) {
    const cardH = Math.min(h * 0.42, h * 0.46);
    return { left: 12, right: 12, top: 62, bottom: cardH + 74 };
  }
  return { left: 78 + 34, right: 352 + 30, top: 78, bottom: 62 };
}

/** mirror of anchoredTarget() in scene.js */
function anchoredTarget(eye, p, cam) {
  const ins = uiInsets(VIEW.w, VIEW.h, VIEW.mobile);
  const fw = Math.max(160, VIEW.w - ins.left - ins.right);
  const fh = Math.max(160, VIEW.h - ins.top - ins.bottom);
  const nx = ((ins.left + fw / 2) / VIEW.w) * 2 - 1;
  const ny = -(((ins.top + fh / 2) / VIEW.h) * 2 - 1);

  const tmp = new THREE.PerspectiveCamera(cam.fov, cam.aspect, 0.1, 400);
  tmp.position.copy(eye);
  tmp.lookAt(p);
  tmp.updateProjectionMatrix();
  tmp.updateMatrixWorld(true);

  const right = new THREE.Vector3().setFromMatrixColumn(tmp.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(tmp.matrixWorld, 1);
  const d = eye.distanceTo(p);
  const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * d;
  const halfW = halfH * cam.aspect;

  return p.clone().addScaledVector(right, -nx * halfW).addScaledVector(up, -ny * halfH);
}

const VIEW = { w: 1600, h: 900, mobile: false };

const viewports = [
  { w: 1600, h: 900, mobile: false },
  { w: 1280, h: 800, mobile: false },
  { w: 390, h: 844, mobile: true },
  { w: 1024, h: 1400, mobile: true },
];

for (const vp of viewports) {
  VIEW.w = vp.w;
  VIEW.h = vp.h;
  VIEW.mobile = vp.mobile;

  const cam = new THREE.PerspectiveCamera(42, vp.w / vp.h, 0.1, 400);
  const ins = uiInsets(vp.w, vp.h, vp.mobile);
  const free = { x0: ins.left, x1: vp.w - ins.right, y0: ins.top, y1: vp.h - ins.bottom };

  let worst = 0;
  let worstStep = 0;
  let outside = 0;

  for (let n = 1; n <= 20; n++) {
    const [wx, wz] = WAYPOINTS[n - 1];
    const p = new THREE.Vector3(wx, 1.1, wz);

    const [dx, dy, dz] = CAM_OFFSET[STEPS[n - 1].stage];
    const k = vp.mobile ? 1.2 : 1;
    const eye = new THREE.Vector3(p.x + dx * k, dy * (vp.mobile ? 1.06 : 1), p.z + dz * k);

    const tgt = anchoredTarget(eye, p, cam);
    cam.position.copy(eye);
    cam.lookAt(tgt);
    cam.updateMatrixWorld(true);

    const s = p.clone().project(cam);
    const sx = ((s.x + 1) / 2) * vp.w;
    const sy = ((1 - s.y) / 2) * vp.h;

    const cx = (free.x0 + free.x1) / 2;
    const cy = (free.y0 + free.y1) / 2;
    const err = Math.max(
      Math.abs(sx - cx) / ((free.x1 - free.x0) / 2),
      Math.abs(sy - cy) / ((free.y1 - free.y0) / 2)
    );
    if (err > worst) { worst = err; worstStep = n; }
    if (!(sx > free.x0 && sx < free.x1 && sy > free.y0 && sy < free.y1)) {
      outside++;
      ok(false, `${vp.w}x${vp.h} step ${n} lands under the HUD`,
        `screen (${sx.toFixed(0)}, ${sy.toFixed(0)}) free x[${free.x0.toFixed(0)}..${free.x1.toFixed(0)}] y[${free.y0.toFixed(0)}..${free.y1.toFixed(0)}]`);
    }
  }
  ok(outside === 0, `${String(vp.w + 'x' + vp.h).padEnd(9)} all 20 stations inside the free area`,
    `worst offset ${(worst * 100).toFixed(1)}% of half-area (step ${worstStep})`);
  ok(worst < 0.22, `${String(vp.w + 'x' + vp.h).padEnd(9)} stations centred (not hugging an edge)`,
    `${(worst * 100).toFixed(1)}%`);
}

// ---------------------------------------------------------------- 5. occlusion
console.log('\n[5] nothing tall blocks the camera → station sightline');

function slabHitsSegment(segA, segB, pr) {
  // transform the segment into the prop's local frame
  const c = Math.cos(-pr.r);
  const s = Math.sin(-pr.r);
  const toLocal = (v) => {
    const dx = v.x - pr.x;
    const dz = v.z - pr.z;
    return { x: dx * c - dz * s, y: v.y, z: dx * s + dz * c };
  };
  const a = toLocal(segA);
  const b = toLocal(segB);
  const min = { x: -pr.w / 2, y: pr.y, z: -pr.d / 2 };
  const max = { x: pr.w / 2, y: pr.y + pr.h, z: pr.d / 2 };

  let t0 = 0;
  let t1 = 1;
  const axes = ['x', 'y', 'z'];
  for (const ax of axes) {
    const d = b[ax] - a[ax];
    if (Math.abs(d) < 1e-9) {
      if (a[ax] < min[ax] || a[ax] > max[ax]) return false;
    } else {
      let tA = (min[ax] - a[ax]) / d;
      let tB = (max[ax] - a[ax]) / d;
      if (tA > tB) [tA, tB] = [tB, tA];
      t0 = Math.max(t0, tA);
      t1 = Math.min(t1, tB);
      if (t0 > t1) return false;
    }
  }
  return t1 > 0.02 && t0 < 0.98;
}

for (const vp of viewports) {
  VIEW.w = vp.w; VIEW.h = vp.h; VIEW.mobile = vp.mobile;
  const cam = new THREE.PerspectiveCamera(42, vp.w / vp.h, 0.1, 400);
  let blocked = 0;
  for (let n = 1; n <= 20; n++) {
    const [wx, wz] = WAYPOINTS[n - 1];
    const p = new THREE.Vector3(wx, 1.1, wz);
    const [dx, dy, dz] = CAM_OFFSET[STEPS[n - 1].stage];
    const kk = vp.mobile ? 1.2 : 1;
    const eye = new THREE.Vector3(p.x + dx * kk, dy * (vp.mobile ? 1.06 : 1), p.z + dz * kk);

    for (const pr of PROPS) {
      if (pr.h < 1.4) continue; // flat: dock plate, conveyor, bench top
      if (slabHitsSegment(eye, p, pr)) {
        blocked++;
        ok(false, `${vp.w}x${vp.h} step ${n} view blocked by ${pr.name}`);
      }
    }
  }
  if (!blocked) ok(true, `${String(vp.w + 'x' + vp.h).padEnd(9)} clear sightline to all 20 stations`);
}

console.log(`\n${fails ? '✗ ' + fails + ' PROBLEM(S)' : '✓ all layout checks passed'}\n`);
process.exit(fails ? 1 : 0);
