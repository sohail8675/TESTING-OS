// ============================================================
//  AIAD · CONTAINER INTEGRITY CONSOLE — scene
//  WebGL plant, stage bays, 20 instrumented stations, camera rig.
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { STAGES, CONTROLS, SEVERITY } from './model.js';
import { BAYS, STATIONS, OBSTACLES, CAM, CRANE, TRUCK, DOCK, DOORS, cameraFor, FOV_FOR } from './plant.js';

export const isMobile = window.matchMedia('(max-width: 1024px)').matches;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('stage');
export const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.85));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.26;
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06080b);
scene.fog = new THREE.FogExp2(0x0a0f15, 0.0052);

export const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 500);
camera.position.set(-64, 46, 74);

export const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.055;
controls.minDistance = 7;
controls.maxDistance = 130;
controls.maxPolarAngle = Math.PI * 0.485;
controls.target.set(-6, 2, 12);
controls.autoRotate = false;

const world = new THREE.Group();
scene.add(world);

// ---------------------------------------------------------------- palette
const C = (h) => new THREE.Color(h);
const MAT = {
  steel: new THREE.MeshStandardMaterial({ color: 0x39414c, roughness: 0.42, metalness: 0.86 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x222932, roughness: 0.52, metalness: 0.8 }),
  paint: new THREE.MeshStandardMaterial({ color: 0x2a3b52, roughness: 0.58, metalness: 0.4 }),
  safety: new THREE.MeshStandardMaterial({ color: 0xf2c53d, roughness: 0.6, metalness: 0.2 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.95, metalness: 0.05 }),
  card: new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }),
  film: new THREE.MeshStandardMaterial({
    color: 0xa8c6e8,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.28,
  }),
};

// ---------------------------------------------------------------- helpers
function canvasTex(w, h, draw, { repeat = null } = {}) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

const FONT = '"Segoe UI Variable Display","Segoe UI",Inter,Arial,sans-serif';
const MONO = 'ui-monospace,"SF Mono","Cascadia Mono",Menlo,Consolas,monospace';

/** crisp text on a plane, anchored in world space */
function sign(text, opt = {}) {
  const {
    size = 34,
    color = '#eef3f8',
    bg = 'rgba(8,11,15,.9)',
    border = null,
    mono = false,
    px = 0.0085,
    padX = 20,
    padY = 10,
    glow = null,
  } = opt;

  const font = `650 ${size}px ${mono ? MONO : FONT}`;
  const m = document.createElement('canvas').getContext('2d');
  m.font = font;
  const tw = Math.ceil(m.measureText(text).width);
  const w = tw + padX * 2;
  const h = Math.ceil(size * 1.3) + padY * 2;

  const tex = canvasTex(Math.ceil(w * 2), Math.ceil(h * 2), (ctx, cw, ch) => {
    ctx.scale(2, 2);
    if (bg) {
      const r = 8;
      ctx.beginPath();
      ctx.moveTo(r, 0);
      ctx.arcTo(w, 0, w, h, r);
      ctx.arcTo(w, h, 0, h, r);
      ctx.arcTo(0, h, 0, 0, r);
      ctx.arcTo(0, 0, w, 0, r);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      if (border) {
        ctx.strokeStyle = border;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    }
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 22;
    }
    ctx.fillText(text, w / 2, h / 2 + 1);
  });

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  sprite.scale.set(w * px, h * px, 1);
  sprite.userData.base = sprite.scale.clone();
  sprite.renderOrder = 6;
  return sprite;
}

// ---------------------------------------------------------------- floor
const floorTex = canvasTex(
  2048,
  2048,
  (ctx, w, h) => {
    ctx.fillStyle = '#222a33';
    ctx.fillRect(0, 0, w, h);

    // fine concrete grain
    for (let i = 0; i < 26000; i++) {
      const g = 20 + Math.random() * 26;
      ctx.fillStyle = `rgba(${g + 8},${g + 10},${g + 12},${Math.random() * 0.5})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // 6 m slab joints
    ctx.strokeStyle = 'rgba(6,8,10,.75)';
    ctx.lineWidth = 5;
    for (let i = 0; i <= 8; i++) {
      const p = (i / 8) * w;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }

    // fork-lift tyre scuffs
    ctx.strokeStyle = 'rgba(10,12,14,.5)';
    ctx.lineWidth = 14;
    for (let i = 0; i < 9; i++) {
      ctx.beginPath();
      const y = Math.random() * h;
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(w * 0.35, y + 60, w * 0.6, y - 80, w, y + 20);
      ctx.stroke();
    }
  },
  { repeat: [5, 5] }
);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.72,
    metalness: 0.22,
    color: 0xffffff,
  })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
world.add(floor);

// ---------------------------------------------------------------- bays
const bayGroups = {};
const bayLabels = {};

for (const st of Object.values(STAGES)) {
  const b = BAYS[st.id];
  const g = new THREE.Group();
  g.position.set(b.cx, 0, b.cz);

  // painted bay floor
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(b.w, b.d),
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(st.color),
      transparent: true,
      opacity: 0.075,
      roughness: 0.7,
      metalness: 0.1,
      depthWrite: false,
    })
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.02;
  g.add(plate);

  // hazard-striped border
  const stripeTex = canvasTex(256, 32, (ctx, w, h) => {
    ctx.fillStyle = new THREE.Color(st.color).getStyle();
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    for (let i = -h; i < w; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, h);
      ctx.lineTo(i + 16, h);
      ctx.lineTo(i + 16 + h, 0);
      ctx.lineTo(i + h, 0);
      ctx.closePath();
      ctx.fill();
    }
  }, { repeat: [10, 1] });

  const strip = (len, x, z, rot) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(len, 0.34),
      new THREE.MeshBasicMaterial({ map: stripeTex, transparent: true, opacity: 0.5 })
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = rot;
    m.position.set(x, 0.03, z);
    g.add(m);
  };
  strip(b.w, 0, -b.d / 2, 0);
  strip(b.w, 0, b.d / 2, 0);
  strip(b.d, -b.w / 2, 0, Math.PI / 2);
  strip(b.d, b.w / 2, 0, Math.PI / 2);

  // bay name painted on the floor
  const nameTex = canvasTex(1024, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = new THREE.Color(st.color).getStyle();
    ctx.globalAlpha = 0.5;
    ctx.font = `700 96px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.name.toUpperCase(), w / 2, h / 2 - 20);
    ctx.globalAlpha = 0.34;
    ctx.font = `600 40px ${MONO}`;
    ctx.fillText(`STEPS ${st.steps[0]}–${st.steps[1]}`, w / 2, h / 2 + 58);
  });
  const paint = new THREE.Mesh(
    new THREE.PlaneGeometry(b.w * 0.4, b.w * 0.1),
    new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false })
  );
  paint.rotation.x = -Math.PI / 2;
  paint.rotation.z = Math.PI; // readable from the hall-side audit cameras
  paint.position.set(0, 0.035, b.d / 2 - b.d * 0.11);
  g.add(paint);

  world.add(g);
  bayGroups[st.id] = g;
}

// ---------------------------------------------------------------- structure
// plant walls (three sides, open behind the dock)
const wallTex = canvasTex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = '#1b2027';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) {
    const x = (i / 12) * w;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,.16)';
    ctx.fillRect(x, 0, w / 12, h);
  }
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.fillRect(0, h * 0.62, w, 8);
}, { repeat: [8, 2] });

const wallMat = new THREE.MeshStandardMaterial({
  map: wallTex,
  roughness: 0.78,
  metalness: 0.35,
  side: THREE.DoubleSide,
});

const WALL_H = 15;
const walls = [
  { w: 130, d: 0.4, x: -6, z: -22, r: 0 },      // back
  { w: 0.4, d: 96, x: -52, z: 22, r: 0 },       // left
  { w: 0.4, d: 96, x: 56, z: 22, r: 0 },        // right
];
for (const wl of walls) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(wl.w, WALL_H, wl.d), wallMat);
  m.position.set(wl.x, WALL_H / 2, wl.z);
  m.receiveShadow = true;
  world.add(m);
}

// roof trusses
const trussMat = MAT.darkSteel;
for (let i = 0; i < 9; i++) {
  const z = -20 + i * 12;
  const truss = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.BoxGeometry(108, 0.34, 0.34), trussMat);
  beam.position.y = 15.2;
  truss.add(beam);
  for (let k = -5; k <= 5; k++) {
    const web = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), trussMat);
    web.position.set(k * 9.4, 14.45, 0);
    web.rotation.z = k % 2 ? 0.5 : -0.5;
    truss.add(web);
  }
  truss.position.z = z;
  world.add(truss);
}

// high-bay luminaires
const lampMat = new THREE.MeshBasicMaterial({ color: 0xdfeaff });
for (let ix = 0; ix < 5; ix++) {
  for (let iz = 0; iz < 5; iz++) {
    const x = -40 + ix * 16;
    const z = -16 + iz * 12;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.3), lampMat);
    bar.position.set(x, 14.2, z);
    world.add(bar);
    const glow = new THREE.PointLight(0xcfe0ff, 34, 30, 2);
    glow.position.set(x, 13.6, z);
    world.add(glow);
  }
}

// ---------------------------------------------------------------- lighting
scene.add(new THREE.HemisphereLight(0xb4d2ff, 0x232a33, 1.85));

const key = new THREE.DirectionalLight(0xfff4e6, 2.9);
key.position.set(-38, 62, 46);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.camera.near = 5;
key.shadow.camera.far = 220;
const S = 78;
key.shadow.camera.left = -S;
key.shadow.camera.right = S;
key.shadow.camera.top = S;
key.shadow.camera.bottom = -S;
key.shadow.bias = -0.0009;
key.shadow.normalBias = 0.04;
scene.add(key);

const fill = new THREE.DirectionalLight(0x8fb4ff, 0.85);
fill.position.set(44, 30, -34);
scene.add(fill);

const bounce = new THREE.DirectionalLight(0xffffff, 0.42);
bounce.position.set(0, -20, 0);
scene.add(bounce);

const dockGlow = new THREE.PointLight(0xffc48f, 32, 44, 2);
dockGlow.position.set(-30, 5, 24);
world.add(dockGlow);

// ---------------------------------------------------------------- truck
function buildTruck() {
  const g = new THREE.Group();
  g.position.set(TRUCK.x, 0, TRUCK.z);
  g.rotation.y = TRUCK.rot;

  const corr = canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1f4d63';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      const x = (i / 40) * w;
      const grad = ctx.createLinearGradient(x, 0, x + w / 40, 0);
      grad.addColorStop(0, 'rgba(0,0,0,.42)');
      grad.addColorStop(0.5, 'rgba(255,255,255,.14)');
      grad.addColorStop(1, 'rgba(0,0,0,.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w / 40, h);
    }
    // rust + scuffs
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 25},30,${Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.arc(Math.random() * w, Math.random() * h, Math.random() * 8, 0, 7);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,.3)';
    ctx.fillRect(0, h * 0.7, w, 5);
  }, { repeat: [1, 1] });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(13.6, 2.9, 2.95),
    new THREE.MeshStandardMaterial({ map: corr, roughness: 0.55, metalness: 0.55 })
  );
  body.position.y = 2.55;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // door end with locking bars
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 2.84, 2.9),
    new THREE.MeshStandardMaterial({ color: 0x16394a, roughness: 0.7, metalness: 0.5 })
  );
  door.position.set(-6.9, 2.55, 0);
  g.add(door);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.09), MAT.steel);
    bar.position.set(-7.02, 2.55, -1.1 + i * 0.72);
    g.add(bar);
  }

  // chassis, bogie, wheels
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.42, 3.0), MAT.rubber);
  chassis.position.y = 1.0;
  chassis.castShadow = true;
  g.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.38, 20);
  for (const x of [-4.4, -3.2, 3.2, 4.4, 5.6]) {
    for (const z of [-1.38, 1.38]) {
      const w = new THREE.Mesh(wheelGeo, MAT.rubber);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.52, z);
      w.castShadow = true;
      g.add(w);
    }
  }

  // livery
  const id = sign('MSKU 812 345 7', { size: 40, mono: true, px: 0.011, color: '#dbe9f7' });
  id.position.set(0.4, 3.35, 1.55);
  g.add(id);

  const tag = sign('45G1 · RAW MAT · 28.4 T', {
    size: 22,
    mono: true,
    px: 0.009,
    color: '#ffd7bd',
    border: '#ff7a2f',
    bg: 'rgba(20,12,8,.85)',
  });
  tag.position.set(3.4, 1.35, 1.55);
  g.add(tag);

  world.add(g);
  return g;
}
buildTruck();

// ---------------------------------------------------------------- dock
function buildDock() {
  const g = new THREE.Group();

  // dock face wall with three levellers
  // wall piers leave 4 m door openings, so the trailer is visible from inside
  const doorW = 4.2;
  const pierMat = new THREE.MeshStandardMaterial({
    color: 0x232a33,
    roughness: 0.8,
    metalness: 0.3,
  });
  const edges = [DOCK.x0, ...DOORS.flatMap((d) => [d - doorW / 2, d + doorW / 2]), DOCK.x1];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i];
    const b = edges[i + 1];
    if (b - a < 0.2) continue;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(b - a, DOCK.height, 0.7), pierMat);
    pier.position.set((a + b) / 2, DOCK.height / 2, DOCK.z);
    pier.receiveShadow = true;
    pier.castShadow = true;
    g.add(pier);
  }
  // header beams above each door
  for (const d of DOORS) {
    const header = new THREE.Mesh(
      new THREE.BoxGeometry(doorW + 0.1, DOCK.height - 5.2, 0.7),
      pierMat
    );
    header.position.set(d, 5.2 + (DOCK.height - 5.2) / 2, DOCK.z);
    header.castShadow = true;
    g.add(header);
  }

  for (let i = 0; i < 3; i++) {
    const x = DOORS[i];

    // lintel sign
    const num = sign(`DOCK 0${i + 2}`, { size: 26, mono: true, px: 0.0105, color: '#cfe3f7' });
    num.position.set(x, 6.6, DOCK.z - 0.5);
    g.add(num);

    // leveller plate
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 0.16, 3.4),
      new THREE.MeshStandardMaterial({ color: 0x4a525c, roughness: 0.4, metalness: 0.9 })
    );
    plate.position.set(x, 1.25, DOCK.z - 1.6);
    plate.receiveShadow = true;
    g.add(plate);

    // bellows shelter
    const bellowsMat = new THREE.MeshStandardMaterial({
      color: 0x14181d,
      roughness: 0.95,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    const bell = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.6, 0.9), bellowsMat);
    bell.position.set(x, 3.1, DOCK.z - 0.55);
    g.add(bell);

    // dock light
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 0.28), MAT.safety);
    housing.position.set(x + 1.9, 4.6, DOCK.z - 0.6);
    g.add(housing);
    const bulb = new THREE.PointLight(0xffc46b, 14, 16, 2);
    bulb.position.set(x + 1.9, 4.6, DOCK.z - 1.2);
    g.add(bulb);

    // approach markings
    for (let k = -2; k <= 2; k++) {
      const mark = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 3.2),
        new THREE.MeshBasicMaterial({ color: 0xf2c53d, transparent: true, opacity: 0.22 })
      );
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(x + k * 1.2, 0.04, DOCK.z + 3.4);
      g.add(mark);
    }
  }

  // canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(DOCK.width, 0.36, 5), MAT.darkSteel);
  canopy.position.set(-8, DOCK.height, DOCK.z + 2.6);
  canopy.castShadow = true;
  g.add(canopy);

  world.add(g);
}
buildDock();

// ---------------------------------------------------------------- racks
function buildRacks(x, z, w, h, levels, opts = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const posts = 5;
  for (let i = 0; i < posts; i++) {
    for (const dz of [-1.05, 1.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.14), MAT.steel);
      post.position.set(-w / 2 + (i / (posts - 1)) * w, h / 2, dz);
      post.castShadow = true;
      g.add(post);
    }
  }

  const toteCols = opts.colors || [0x8f5a34, 0x3d6f96, 0x6d7a45, 0x2f5f4a, 0x9c2f2f];

  for (let l = 0; l <= levels; l++) {
    const y = 0.7 + l * ((h - 1.2) / levels);
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.1, 2.3), MAT.steel);
    shelf.position.set(0, y, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    g.add(shelf);

    if (l === levels) continue;
    const bays = Math.floor(w / 1.55);
    for (let b = 0; b < bays; b++) {
      const tote = new THREE.Mesh(
        new THREE.BoxGeometry(1.32, 0.78, 1.05),
        new THREE.MeshStandardMaterial({
          color: toteCols[(b + l) % toteCols.length],
          roughness: 0.72,
          metalness: 0.12,
        })
      );
      tote.position.set(-w / 2 + 0.85 + b * 1.55, y + 0.44, 0);
      tote.rotation.y = ((b + l) % 3) * 0.03;
      tote.castShadow = true;
      g.add(tote);
    }
  }

  // aisle sign
  if (opts.label) {
    const tag = sign(opts.label, { size: 22, mono: true, px: 0.0095, color: opts.color || '#9fb3c8' });
    tag.position.set(0, h + 0.7, 0);
    g.add(tag);
  }

  world.add(g);
  return g;
}

buildRacks(20, 8, 10, 7.2, 4, { label: 'A-01 · FASTENERS', color: '#2fb39b' });
buildRacks(20, 12.6, 10, 7.2, 4, { label: 'A-02 · ELECTRICAL', color: '#2fb39b' });
buildRacks(20.5, 27.5, 11, 6.4, 3, { label: 'KIT STORE · LINE 2', color: '#9d7bff' });

// ---------------------------------------------------------------- IQC bench
function buildIqcStation() {
  const g = new THREE.Group();
  g.position.set(0, 0, -3.4);

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(19, 0.14, 2.6),
    new THREE.MeshStandardMaterial({ color: 0x5a6470, roughness: 0.28, metalness: 0.9 })
  );
  top.position.y = 1.02;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  for (let i = 0; i < 8; i++) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.02, 2.3), MAT.steel);
    leg.position.set(-8.6 + i * 2.45, 0.51, 0);
    g.add(leg);
  }

  // inspection lamps
  for (let i = 0; i < 4; i++) {
    const x = -6.9 + i * 4.6;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 8), MAT.steel);
    arm.position.set(x, 1.85, -0.8);
    g.add(arm);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.52, 0.36, 18), MAT.darkSteel);
    head.position.set(x, 2.6, -0.35);
    head.rotation.x = 0.5;
    g.add(head);

    const emit = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 20),
      new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.9 })
    );
    emit.position.set(x, 2.45, -0.24);
    emit.rotation.x = -1.07;
    g.add(emit);

    const lp = new THREE.PointLight(0xf2f6ff, 9, 9, 2);
    lp.position.set(x, 2.3, -0.1);
    g.add(lp);
  }

  // sample trays
  for (let i = 0; i < 12; i++) {
    const tray = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.22, 0.1, 16),
      new THREE.MeshStandardMaterial({ color: 0x8fa3b8, roughness: 0.4, metalness: 0.7 })
    );
    tray.position.set(-8 + i * 1.45, 1.14, (i % 2 ? 0.45 : -0.2));
    g.add(tray);
  }

  // two stack lights
  for (const x of [-9.4, 9.4]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), MAT.darkSteel);
    pole.position.set(x, 2.2, -1.9);
    g.add(pole);
    ['#39d98a', '#ffd24a', '#ff4d4d'].forEach((c, i) => {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.2, 14),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(c),
          emissive: new THREE.Color(c),
          emissiveIntensity: 1.4,
        })
      );
      seg.position.set(x, 3.5 - i * 0.22, -1.9);
      g.add(seg);
    });
  }

  world.add(g);
}
buildIqcStation();

// ---------------------------------------------------------------- conveyor
function buildConveyor(x, z, len) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const bed = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, 2.0), MAT.darkSteel);
  bed.position.y = 0.95;
  bed.castShadow = true;
  g.add(bed);

  const rollerGeo = new THREE.CylinderGeometry(0.17, 0.17, 1.9, 12);
  const n = Math.floor(len / 0.52);
  for (let i = 0; i < n; i++) {
    const r = new THREE.Mesh(rollerGeo, MAT.steel);
    r.rotation.x = Math.PI / 2;
    r.position.set(-len / 2 + 0.3 + i * 0.52, 1.08, 0);
    r.userData.roller = true;
    g.add(r);
  }

  for (const dz of [-1.05, 1.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, 0.1), MAT.safety);
    rail.position.set(0, 1.2, dz);
    g.add(rail);
  }
  for (let i = 0; i < 4; i++) {
    for (const dz of [-0.9, 0.9]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 0.1), MAT.steel);
      leg.position.set(-len / 2 + 0.6 + i * (len / 3.4), 0.48, dz);
      g.add(leg);
    }
  }

  world.add(g);
  return g;
}
const conveyor = buildConveyor(26, 20, 9);

// ---------------------------------------------------------------- crane
function buildCrane() {
  const g = new THREE.Group();
  const span = CRANE.x1 - CRANE.x0;

  for (const z of [CRANE.z0, CRANE.z1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(span, 0.28, 0.28), MAT.safety);
    rail.position.set((CRANE.x0 + CRANE.x1) / 2, CRANE.y, z);
    g.add(rail);
  }

  const bridge = new THREE.Group();
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span, 0.42, 0.42), MAT.safety);
  bridge.add(beam);

  const hoist = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.9), MAT.darkSteel);
  hoist.position.y = -0.5;
  bridge.add(hoist);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 5.2, 6), MAT.steel);
  cable.position.y = -3.2;
  bridge.add(cable);

  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 8, 16), MAT.steel);
  hook.position.y = -5.85;
  bridge.add(hook);

  bridge.position.set(-30, CRANE.y - 0.35, (CRANE.z0 + CRANE.z1) / 2);
  g.add(bridge);
  world.add(g);
  return { group: g, bridge };
}
const crane = buildCrane();

// ---------------------------------------------------------------- stations
const stationObjects = [];

function buildStation(control) {
  const stage = STAGES[control.stage];
  const [x, z] = STATIONS[control.n - 1];
  const col = new THREE.Color(stage.color);

  const g = new THREE.Group();
  g.position.set(x, 0, z);

  // inlaid floor plate
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.92, 0.92, 0.06, 48),
    new THREE.MeshStandardMaterial({ color: 0x22282f, roughness: 0.45, metalness: 0.75 })
  );
  plate.position.y = 0.05;
  plate.receiveShadow = true;
  g.add(plate);

  // painted ring — colour set by verdict at runtime
  const ringMat = new THREE.MeshStandardMaterial({
    color: col,
    emissive: col,
    emissiveIntensity: 1.2,
    roughness: 0.35,
    metalness: 0.6,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 10, 72), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.09;
  g.add(ring);

  // hazard halo for flag steps
  let halo = null;
  if (control.flag) {
    halo = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.06, 48),
      new THREE.MeshBasicMaterial({
        color: 0xff4d4d,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.07;
    g.add(halo);
  }

  // number baked into the ring graphics (bottom-aligned so it reads upright)
  const ringTex = canvasTex(512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    ctx.strokeStyle = stage.css;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(cx, cx, 206, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(9,12,16,.94)';
    ctx.beginPath();
    ctx.arc(cx, cx, 188, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `800 190px ${MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = stage.css;
    ctx.fillText(String(control.n).padStart(2, '0'), cx, cx + 8);
  });
  const decal = new THREE.Mesh(
    new THREE.CircleGeometry(0.86, 48),
    new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false })
  );
  decal.rotation.x = -Math.PI / 2;
  decal.rotation.z = Math.PI; // authored to read from the hall side (south → north)
  decal.position.y = 0.085;
  g.add(decal);

  // floor-standing totem: thin post, signal stack, live status lamp
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 1.55, 10),
    new THREE.MeshStandardMaterial({ color: 0x2b333d, roughness: 0.35, metalness: 0.9 })
  );
  post.position.set(1.12, 0.78, 0.62);
  post.castShadow = true;
  g.add(post);

  const stackMat = new THREE.MeshStandardMaterial({
    color: 0x39414c,
    roughness: 0.35,
    metalness: 0.85,
  });
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.3, 12), stackMat);
  stack.position.set(1.12, 1.62, 0.62);
  g.add(stack);

  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xff4d4d,
    emissiveIntensity: 2.4,
    roughness: 0.3,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 12), lampMat);
  lamp.position.set(1.12, 1.83, 0.62);
  g.add(lamp);

  const lampLight = new THREE.PointLight(0xff4d4d, 0, 4.5, 2);
  lampLight.position.set(1.12, 1.95, 0.62);
  g.add(lampLight);

  // scan beam, only on the active station
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 5.4, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  beam.position.y = 2.75;
  g.add(beam);

  // ground bloom
  const bloom = new THREE.Mesh(
    new THREE.CircleGeometry(1.3, 40),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  bloom.rotation.x = -Math.PI / 2;
  bloom.position.y = 0.06;
  g.add(bloom);

  // hover label (compact: code only)
  const tag = sign(control.code, {
    size: 26,
    mono: true,
    px: 0.0062,
    color: '#e9f0f7',
    border: stage.css,
    bg: 'rgba(9,12,16,.9)',
    padY: 7,
    padX: 12,
  });
  tag.position.set(0, 0.42, 1.5);
  g.add(tag);

  // contact target
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 1.9, 18),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 0.95;
  hit.userData.step = control.n;
  g.add(hit);

  world.add(g);

  const o = { control, group: g, ring, ringMat, halo, lamp, lampMat, lampLight, beam, bloom, tag, hit, stage };
  stationObjects.push(o);
  return o;
}

for (const c of CONTROLS) buildStation(c);

// ---------------------------------------------------------------- path
const pathPts = STATIONS.map(([x, z]) => new THREE.Vector3(x, 0.045, z));
const curve = new THREE.CatmullRomCurve3(pathPts, false, 'catmullrom', 0.15);
const pathMesh = new THREE.Mesh(
  new THREE.TubeGeometry(curve, 900, 0.045, 7, false),
  new THREE.MeshStandardMaterial({
    color: 0x2a323c,
    emissive: 0x2f9bd6,
    emissiveIntensity: 0.35,
    roughness: 0.4,
    metalness: 0.6,
  })
);
pathMesh.receiveShadow = true;
world.add(pathMesh);

const pulseDot = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 14, 12),
  new THREE.MeshBasicMaterial({ color: 0x9fd8ff })
);
const pulseHalo = new THREE.Mesh(
  new THREE.SphereGeometry(0.5, 14, 12),
  new THREE.MeshBasicMaterial({
    color: 0x4d8dff,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
world.add(pulseDot, pulseHalo);

// ---------------------------------------------------------------- dust
const DUST = reduce ? 200 : 900;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(DUST * 3);
for (let i = 0; i < DUST; i++) {
  dustPos[i * 3] = -50 + Math.random() * 104;
  dustPos[i * 3 + 1] = Math.random() * 14;
  dustPos[i * 3 + 2] = -20 + Math.random() * 62;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({
    color: 0xbfd4ee,
    size: 0.05,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
world.add(dust);

// ---------------------------------------------------------------- verdict paint
export function paintStation(n, verdict) {
  const o = stationObjects.find((s) => s.control.n === n);
  if (!o) return;
  const sev = SEVERITY[verdict] || SEVERITY.pending;
  o.ringMat.color.set(sev.css);
  o.ringMat.emissive.set(sev.css);
  o.lampMat.color.set(sev.css);
  o.lampMat.emissive.set(sev.css);
  o.lampLight.color.set(sev.css);
  o.lampLight.intensity = verdict === 'fail' ? 7 : verdict === 'ok' ? 3 : 1.2;
  o.beam.material.color.set(sev.css);
  o.bloom.material.color.set(sev.css);
  if (o.halo) o.halo.material.color.set(sev.css);
}

export function paintAll(resultsOf) {
  for (const o of stationObjects) paintStation(o.control.n, resultsOf(o.control));
}

// ---------------------------------------------------------------- camera
const tmpCam = new THREE.PerspectiveCamera(38, 1, 0.1, 500);

export function uiInsets() {
  const w = innerWidth;
  const h = innerHeight;
  if (isMobile) {
    const panel = document.getElementById('inspector');
    const ph = panel && panel.offsetHeight ? panel.offsetHeight : h * 0.46;
    return { left: 10, right: 10, top: 58, bottom: Math.min(ph, h * 0.52) + 8 };
  }
  const rail = document.getElementById('rail');
  const rw = rail && rail.offsetWidth ? rail.offsetWidth : 236;
  const insp = document.getElementById('inspector');
  const iw = insp && insp.offsetWidth ? insp.offsetWidth : 372;
  return { left: rw + 20, right: iw + 20, top: 66, bottom: 150 };
}

export const rig = {
  fov: 38,
  pos: new THREE.Vector3(),
  target: new THREE.Vector3(),
  active: false,
};

function anchoredTarget(eye, p) {
  const w = innerWidth;
  const h = innerHeight;
  const ins = uiInsets();
  const fw = Math.max(180, w - ins.left - ins.right);
  const fh = Math.max(180, h - ins.top - ins.bottom);
  const nx = ((ins.left + fw / 2) / w) * 2 - 1;
  const ny = -(((ins.top + fh / 2) / h) * 2 - 1);

  tmpCam.fov = camera.fov;
  tmpCam.aspect = camera.aspect;
  tmpCam.position.copy(eye);
  tmpCam.lookAt(p);
  tmpCam.updateProjectionMatrix();
  tmpCam.updateMatrixWorld(true);

  const right = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(tmpCam.matrixWorld, 1);
  const d = eye.distanceTo(p);
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * d;
  const halfW = halfH * camera.aspect;
  return p.clone().addScaledVector(right, -nx * halfW).addScaledVector(up, -ny * halfH);
}

export function focusStation(n, { instant = false, stage = null } = {}) {
  const [x, z] = STATIONS[n - 1];
  const p = new THREE.Vector3(x, 1.0, z);
  const key = stage || CONTROLS[n - 1].stage;
  const k = isMobile ? 1.22 : 1;
  const [ex, ey, ez] = cameraFor(STATIONS[n - 1], key, k);
  const eye = new THREE.Vector3(ex, ey, ez);
  rig.fov = FOV_FOR[key] || 44;

  rig.pos.copy(eye);
  rig.target.copy(anchoredTarget(eye, p));
  rig.active = true;

  if (instant) {
    camera.position.copy(rig.pos);
    controls.target.copy(rig.target);
    controls.update();
  }
}

export const OVERVIEW = {
  pos: new THREE.Vector3(-58, 52, 82),
  target: new THREE.Vector3(2, 2, 12),
};

export function focusOverview(instant = false) {
  rig.fov = 38;
  rig.pos.copy(OVERVIEW.pos);
  rig.target.copy(anchoredTarget(OVERVIEW.pos, OVERVIEW.target));
  rig.active = true;
  if (instant) {
    camera.position.copy(rig.pos);
    controls.target.copy(rig.target);
    controls.update();
  }
}

export function focusBay(stageId, instant = false) {
  rig.fov = (FOV_FOR[stageId] || 46) - 6;
  const b = BAYS[stageId];
  const p = new THREE.Vector3(b.cx, 1.5, b.cz);
  const eye = new THREE.Vector3(b.cx + b.w * 1.25, Math.max(b.w, b.d) * 0.95, b.cz + b.d * 1.5);
  rig.pos.copy(eye);
  rig.target.copy(anchoredTarget(eye, p));
  rig.active = true;
  if (instant) {
    camera.position.copy(rig.pos);
    controls.target.copy(rig.target);
    controls.update();
  }
}

controls.addEventListener('start', () => {
  rig.active = false;
});

// ---------------------------------------------------------------- picking
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
let hover = null;
export const hitTargets = stationObjects.map((o) => o.hit);

export function setPointer(cx, cy) {
  const r = canvas.getBoundingClientRect();
  ptr.x = ((cx - r.left) / r.width) * 2 - 1;
  ptr.y = -((cy - r.top) / r.height) * 2 + 1;
}

export function pick(cx, cy) {
  if (cx !== undefined) setPointer(cx, cy);
  ray.setFromCamera(ptr, camera);
  const hits = ray.intersectObjects(hitTargets, false);
  return hits.length ? hits[0].object.userData.step : null;
}

export function setHover(n) {
  if (hover === n) return;
  hover = n;
  for (const o of stationObjects) {
    const on = o.control.n === n;
    o.group.scale.setScalar(on ? 1.05 : 1);
    o.tag.material.opacity = on ? 1 : 0.82;
  }
  canvas.style.cursor = n ? 'pointer' : 'grab';
}

export function setActive(n) {
  for (const o of stationObjects) {
    const on = o.control.n === n;
    o.beam.material.opacity = on ? 0.16 : 0;
    o.bloom.material.opacity = on ? 0.5 : 0;
    o.ringMat.emissiveIntensity = on ? 2.6 : 1.1;
  }
}

export function setLabels(on) {
  for (const o of stationObjects) o.tag.visible = on;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const wp = new THREE.Vector3();
let tSec = 0;
let running = true;

export function start(onFrame) {
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    tSec += dt;

    if (rig.active) {
      const k = 1 - Math.pow(0.0022, dt);
      camera.position.lerp(rig.pos, k);
      controls.target.lerp(rig.target, k);
      if (camera.position.distanceTo(rig.pos) < 0.1) rig.active = false;
    }
    if (Math.abs(camera.fov - rig.fov) > 0.05) {
      camera.fov += (rig.fov - camera.fov) * Math.min(1, dt * 3.2);
      camera.updateProjectionMatrix();
    }

    // travelling data pulse
    const u = (tSec * 0.035) % 1;
    const pt = curve.getPointAt(u);
    pulseDot.position.copy(pt).setY(0.3);
    pulseHalo.position.copy(pulseDot.position);

    // rotating rollers
    for (const r of conveyor.children) if (r.userData.roller) r.rotation.y += dt * 2.2;

    // crane traverse
    crane.bridge.position.x = -30 + Math.sin(tSec * 0.16) * 7;

    // flag halos breathe
    for (const o of stationObjects) {
      if (o.halo) o.halo.material.opacity = 0.32 + Math.sin(tSec * 2.2 + o.control.n) * 0.22;
    }

    // keep aisle labels readable at any distance
    for (const o of stationObjects) {
      if (!o.tag.visible) continue;
      o.tag.getWorldPosition(wp);
      const d = camera.position.distanceTo(wp);
      const s = THREE.MathUtils.clamp(d / 17, 0.55, 1.9);
      const b = o.tag.userData.base;
      o.tag.scale.set(b.x * s, b.y * s, 1);
    }

    if (!reduce) {
      dust.rotation.y += dt * 0.004;
      const arr = dust.geometry.attributes.position;
      for (let i = 0; i < DUST; i += 5) {
        const y = arr.getY(i) + dt * 0.16;
        arr.setY(i, y > 14 ? 0 : y);
      }
      arr.needsUpdate = true;
    }

    if (onFrame) onFrame(dt, tSec);

    controls.update();
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

export function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 1.85));
  renderer.setSize(innerWidth, innerHeight);
}

addEventListener('resize', resize);

export { stationObjects, OBSTACLES, DOCK };
