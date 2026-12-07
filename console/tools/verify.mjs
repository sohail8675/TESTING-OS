// Geometry + framing verification for the AIAD console.  Run: node tools/verify.mjs
import * as THREE from '../vendor/three.module.js';
import { STATIONS, BAYS, OBSTACLES, INTERIOR, cameraFor, FOV_FOR, PAD_R, HIT_R, DOCK, CRANE } from '../js/plant.js';
import { CONTROLS, STAGES } from '../js/model.js';

let fails = 0;
const ok = (c, m, d = '') => {
  console.log(`${c ? '  ok  ' : ' FAIL '} ${m}${d ? '  → ' + d : ''}`);
  if (!c) fails++;
};

const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ---------------------------------------------------------------- spacing
console.log('\n[1] station spacing');
let min = 1e9;
let pair = null;
for (let i = 0; i < 20; i++)
  for (let j = i + 1; j < 20; j++) {
    const d = dist2(STATIONS[i], STATIONS[j]);
    if (d < min) {
      min = d;
      pair = [i + 1, j + 1];
    }
  }
ok(min > 2 * PAD_R + 0.3, `closest pads ${min.toFixed(2)}u`, `steps ${pair.join(' & ')}`);
ok(min > HIT_R * 1.2, `click targets unambiguous (${min.toFixed(2)} vs ${HIT_R})`);

// ---------------------------------------------------------------- bays
console.log('\n[2] bays');
let outside = 0;
CONTROLS.forEach((c, i) => {
  const [x, z] = STATIONS[i];
  const b = BAYS[c.stage];
  if (Math.abs(x - b.cx) > b.w / 2 - 0.4 || Math.abs(z - b.cz) > b.d / 2 - 0.4) {
    ok(false, `step ${c.n} outside ${c.stage}`);
    outside++;
  }
});
if (!outside) ok(true, 'all 20 stations inside their bay');

// bays must not overlap each other
const ids = Object.keys(BAYS);
let overlap = 0;
for (let i = 0; i < ids.length; i++)
  for (let j = i + 1; j < ids.length; j++) {
    const a = BAYS[ids[i]];
    const b = BAYS[ids[j]];
    if (
      Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 &&
      Math.abs(a.cz - b.cz) < (a.d + b.d) / 2
    ) {
      ok(false, `bays overlap: ${ids[i]} / ${ids[j]}`);
      overlap++;
    }
  }
if (!overlap) ok(true, 'the four bays do not overlap');

// ---------------------------------------------------------------- obstacles
console.log('\n[3] props');
function slabHit(a, b, o) {
  const c = Math.cos(-o.r);
  const s = Math.sin(-o.r);
  const L = (v) => ({
    x: (v[0] - o.x) * c - (v[1] - o.z) * s,
    y: v[2],
    z: (v[0] - o.x) * s + (v[1] - o.z) * c,
  });
  const A = L(a);
  const B = L(b);
  const mn = { x: -o.w / 2, y: o.y, z: -o.d / 2 };
  const mx = { x: o.w / 2, y: o.y + o.h, z: o.d / 2 };
  let t0 = 0;
  let t1 = 1;
  for (const ax of ['x', 'y', 'z']) {
    const d = B[ax] - A[ax];
    if (Math.abs(d) < 1e-9) {
      if (A[ax] < mn[ax] || A[ax] > mx[ax]) return false;
    } else {
      let a1 = (mn[ax] - A[ax]) / d;
      let b1 = (mx[ax] - A[ax]) / d;
      if (a1 > b1) [a1, b1] = [b1, a1];
      t0 = Math.max(t0, a1);
      t1 = Math.min(t1, b1);
      if (t0 > t1) return false;
    }
  }
  return t1 > 0.02 && t0 < 0.98;
}

let bad = 0;
CONTROLS.forEach((c, i) => {
  const [x, z] = STATIONS[i];
  for (const o of OBSTACLES) {
    const dx = x - o.x;
    const dz = z - o.z;
    const cc = Math.cos(-o.r);
    const ss = Math.sin(-o.r);
    const lx = dx * cc - dz * ss;
    const lz = dx * ss + dz * cc;
    if (
      Math.abs(lx) < o.w / 2 + PAD_R + 0.4 &&
      Math.abs(lz) < o.d / 2 + PAD_R + 0.4 &&
      o.h > 1.2
    ) {
      ok(false, `step ${c.n} overlaps ${o.name}`);
      bad++;
    }
  }
});
if (!bad) ok(true, 'no station pad intersects a rack, bench, trailer or conveyor');

// ---------------------------------------------------------------- cameras
console.log('\n[4] cameras');

const VIEWS = [
  { w: 1600, h: 900, mobile: false },
  { w: 1280, h: 800, mobile: false },
  { w: 1440, h: 820, mobile: false },
  { w: 390, h: 844, mobile: true },
];

function insets(vp) {
  return vp.mobile
    ? { left: 10, right: 10, top: 58, bottom: Math.min(vp.h * 0.46, vp.h * 0.52) + 8 }
    : { left: 236 + 20, right: 372 + 20, top: 66, bottom: 150 };
}

function anchored(eye, p, vp, fov) {
  const ins = insets(vp);
  const fw = Math.max(180, vp.w - ins.left - ins.right);
  const fh = Math.max(180, vp.h - ins.top - ins.bottom);
  const nx = ((ins.left + fw / 2) / vp.w) * 2 - 1;
  const ny = -(((ins.top + fh / 2) / vp.h) * 2 - 1);

  const tmp = new THREE.PerspectiveCamera(fov, vp.w / vp.h, 0.1, 500);
  tmp.position.copy(eye);
  tmp.lookAt(p);
  tmp.updateProjectionMatrix();
  tmp.updateMatrixWorld(true);
  const right = new THREE.Vector3().setFromMatrixColumn(tmp.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(tmp.matrixWorld, 1);
  const d = eye.distanceTo(p);
  const halfH = Math.tan(THREE.MathUtils.degToRad(fov) / 2) * d;
  const halfW = halfH * (vp.w / vp.h);
  return p.clone().addScaledVector(right, -nx * halfW).addScaledVector(up, -ny * halfH);
}

for (const vp of VIEWS) {
  const cam = new THREE.PerspectiveCamera(44, vp.w / vp.h, 0.1, 500);
  const ins = insets(vp);
  const free = { x0: ins.left, x1: vp.w - ins.right, y0: ins.top, y1: vp.h - ins.bottom };
  let inBuilding = 0;
  let framed = 0;
  let blocked = 0;

  for (let n = 1; n <= 20; n++) {
    const key = CONTROLS[n - 1].stage;
    const k = vp.mobile ? 1.22 : 1;
    const [ex, ey, ez] = cameraFor(STATIONS[n - 1], key, k);
    const eye = new THREE.Vector3(ex, ey, ez);
    const p = new THREE.Vector3(STATIONS[n - 1][0], 1.0, STATIONS[n - 1][1]);

    // eye must be inside the plant envelope
    if (ex > INTERIOR.minX && ex < INTERIOR.maxX && ez > INTERIOR.minZ - 1 && ez < DOCK.z - 1) inBuilding++;

    // line of sight must not pass through a tall prop
    for (const o of OBSTACLES) {
      if (o.h < 1.4) continue;
      if (slabHit([ex, ey, ez], [p.x, p.y, p.z], o)) {
        blocked++;
        ok(false, `${vp.w}x${vp.h} step ${n} sightline blocked by ${o.name}`);
      }
    }

    const fov = FOV_FOR[key] || 44;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    const tgt = anchored(eye, p, vp, fov);
    cam.position.copy(eye);
    cam.lookAt(tgt);
    cam.updateMatrixWorld(true);
    const s = p.clone().project(cam);
    const sx = ((s.x + 1) / 2) * vp.w;
    const sy = ((1 - s.y) / 2) * vp.h;
    if (sx > free.x0 && sx < free.x1 && sy > free.y0 && sy < free.y1) framed++;
    else
      ok(false, `${vp.w}x${vp.h} step ${n} hidden under the HUD`, `screen ${sx.toFixed(0)},${sy.toFixed(0)}`);
  }

  ok(inBuilding === 20, `${String(vp.w + 'x' + vp.h).padEnd(9)} all 20 camera eyes inside the plant`);
  ok(framed === 20, `${String(vp.w + 'x' + vp.h).padEnd(9)} all 20 stations in the free area`);
  if (blocked === 0) ok(true, `${String(vp.w + 'x' + vp.h).padEnd(9)} no prop blocks a sightline`);
}

// ---------------------------------------------------------------- camera feel
// The budget above only proves nothing is in the way. Telemetry from the live
// console also shows how long each station takes to frame: an eye that has to
// cross half the plant reads as a swoop, so the approach is capped by LOS angle.
console.log('\n[4b] camera approach');
let worstPitch = 0;
for (let n = 1; n <= 20; n++) {
  const key = CONTROLS[n - 1].stage;
  const station = STATIONS[n - 1];
  const [ex, ey, ez] = cameraFor(station, key, 1);
  const p = new THREE.Vector3(station[0], 1.0, station[1]);
  const dir = new THREE.Vector3(ex, ey, ez).sub(p);
  const pitch = Math.abs((Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 180) / Math.PI);
  // a station should be approached from its own side of the hall, not across it
  const lateral = Math.abs(station[0] - ex) < 26;
  worstPitch = Math.max(worstPitch, pitch);
  if (!lateral) ok(false, `step ${n} camera approaches from ${(station[0] - ex).toFixed(1)} m across the hall`);
  if (pitch > 46) ok(false, `step ${n} camera looks down at ${pitch.toFixed(0)}° — too top-down`);
}
ok(worstPitch <= 46, `steepest camera pitch ${worstPitch.toFixed(0)}° (limit 46°)`);


// ---------------------------------------------------------------- structure
console.log('\n[5] building');
const dockInside = DOCK.width > 60;
ok(dockInside, 'dock face spans the receiving side');
ok(CRANE.x1 > BAYS.RECEIVING.cx && CRANE.x0 < BAYS.RECEIVING.cx, 'crane gantry covers receiving');

console.log(`\n${fails ? '✗ ' + fails + ' PROBLEM(S)' : '✓ all checks passed'}\n`);
process.exit(fails ? 1 : 0);
