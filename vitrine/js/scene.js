// ============================================================
//  Container → Kitting · 3D Audit Floor
//  WebGL scene, 20 step stations, stage zones, camera tour
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { ZONES, WAYPOINTS, CAM_OFFSET } from './layout.js';
import {
  STEPS,
  STAGES,
  MES_QUESTIONS,
  DECK_URL,
  TRACKER_URL,
  stageOf,
} from './data.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = window.matchMedia('(max-width: 880px)').matches;

// ------------------------------------------------------------
// renderer / scene / camera
// ------------------------------------------------------------
const canvas = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
} catch (err) {
  const nogl = document.getElementById('nogl');
  if (nogl) nogl.hidden = false;
  const ld = document.getElementById('loader');
  if (ld) ld.classList.add('gone');
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07090c);
scene.fog = new THREE.FogExp2(0x080b10, 0.0043);

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  400
);
camera.position.set(-40, 30, 34);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 6;
controls.maxDistance = 95;
controls.maxPolarAngle = Math.PI * 0.487;
controls.target.set(-6, 1.5, 0);

const world = new THREE.Group();
scene.add(world);

// ------------------------------------------------------------
// helpers
// ------------------------------------------------------------
const C = (hex) => new THREE.Color(hex);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** text sprite in world space */
function makeLabel(text, opt = {}) {
  const {
    size = 44,
    color = '#f5f1e8',
    bg = 'rgba(8,10,14,.86)',
    border = null,
    weight = 700,
    mono = false,
    padX = 22,
    padY = 10,
    dpr = 2,
    pxPerUnit = 0.0105,
    letterSpacing = 0,
  } = opt;

  const family = mono
    ? 'ui-monospace, "SF Mono", "Cascadia Mono", "Segoe UI Mono", Menlo, Consolas, monospace'
    : '"Segoe UI Variable Display", "Segoe UI", Inter, "Helvetica Neue", Arial, sans-serif';
  const font = `${weight} ${size}px ${family}`;

  const measure = document.createElement('canvas').getContext('2d');
  measure.font = font;
  let textW = measure.measureText(text).width;
  if (letterSpacing) textW += letterSpacing * (text.length - 1);

  const w = Math.ceil(textW) + padX * 2;
  const h = Math.ceil(size * 1.25) + padY * 2;

  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * dpr);
  cv.height = Math.ceil(h * dpr);
  const ctx = cv.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (bg) {
    roundRect(ctx, 1, 1, w - 2, h - 2, 9);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  ctx.fillStyle = color;
  if (letterSpacing) {
    // manual spacing
    const total = textW;
    let x = w / 2 - total / 2;
    ctx.textAlign = 'left';
    for (const ch of text) {
      ctx.fillText(ch, x, h / 2 + 1);
      x += ctx.measureText(ch).width + letterSpacing;
    }
  } else {
    ctx.fillText(text, w / 2, h / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  const mob = isMobile ? 0.72 : 1;
  sprite.scale.set(w * pxPerUnit * mob, h * pxPerUnit * mob, 1);
  sprite.userData.baseScale = sprite.scale.clone();
  sprite.renderOrder = 4;
  return sprite;
}

function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function shadowify(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}

// ------------------------------------------------------------
// environment : floor, grid, sky, lights
// ------------------------------------------------------------
// ground
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x151a21,
  roughness: 0.82,
  metalness: 0.2,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
world.add(ground);

// faint blueprint grid
const gridTex = canvasTexture(1024, 1024, (ctx, w, h) => {
  ctx.fillStyle = '#151a21';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(130,165,205,.15)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 16; i++) {
    const p = (i / 16) * w;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(w, p);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(150,190,240,.34)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, w, h);
});
gridTex.wrapS = gridTex.wrapT = THREE.RepeatWrapping;
gridTex.repeat.set(16, 16);
const grid = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, opacity: 0.62, depthWrite: false })
);
grid.rotation.x = -Math.PI / 2;
grid.position.y = 0.012;
world.add(grid);

// gradient sky dome
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    top: { value: C('#0a1020') },
    bottom: { value: C('#05070a') },
    glowA: { value: C('#ff7a2f') },
  },
  vertexShader: `
    varying vec3 vPos;
    void main(){
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
    }`,
  fragmentShader: `
    uniform vec3 top; uniform vec3 bottom; uniform vec3 glowA;
    varying vec3 vPos;
    void main(){
      float h = normalize(vPos).y * 0.5 + 0.5;
      vec3 col = mix(bottom, top, pow(h, 0.9));
      float near = smoothstep(0.0, 0.32, h) * (1.0 - smoothstep(0.32, 0.7, h));
      col += glowA * near * 0.06;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 24), skyMat);
world.add(sky);

// lights
scene.add(new THREE.HemisphereLight(0xa8c6ff, 0x11151b, 0.95));

const key = new THREE.DirectionalLight(0xfff1e0, 2.35);
key.position.set(-34, 44, 26);
key.castShadow = true;
key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
key.shadow.camera.near = 1;
key.shadow.camera.far = 160;
const sc = 62;
key.shadow.camera.left = -sc;
key.shadow.camera.right = sc;
key.shadow.camera.top = sc;
key.shadow.camera.bottom = -sc;
key.shadow.bias = -0.0012;
key.shadow.normalBias = 0.035;
scene.add(key);

const fill = new THREE.DirectionalLight(0x88aaff, 0.7);
fill.position.set(30, 26, -28);
scene.add(fill);

// stage-coloured accent lights
const accentLights = [];
for (const st of Object.values(STAGES)) {
  const l = new THREE.PointLight(st.color, 12, 26, 2);
  l.position.set(0, 4, 0);
  world.add(l);
  accentLights.push(l);
}

// atmosphere dust
const dustCount = reduceMotion ? 120 : 420;
const dustGeo = new THREE.BufferGeometry();
const dustPos = new Float32Array(dustCount * 3);
for (let i = 0; i < dustCount; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 110;
  dustPos[i * 3 + 1] = Math.random() * 22;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 80;
}
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(
  dustGeo,
  new THREE.PointsMaterial({
    color: 0xbcd2ff,
    size: 0.09,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
world.add(dust);

// ------------------------------------------------------------
// station layout — 20 waypoints in 4 stage zones
// ------------------------------------------------------------
const stepObjects = []; // { step, group, pad, hit, label, beam, ring, mesMark }

// ------------------------------------------------------------
// zone plates
// ------------------------------------------------------------
function buildZone(stage) {
  const z = ZONES[stage.id];
  const c = C(stage.color);
  const g = new THREE.Group();
  g.position.set(z.cx, 0, z.cz);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(z.w, z.d),
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
    })
  );
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.016;
  g.add(plate);

  // glowing rounded border
  const pts = [];
  const hw = z.w / 2;
  const hd = z.d / 2;
  pts.push(new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(hw, 0, -hd));
  pts.push(new THREE.Vector3(hw, 0, -hd), new THREE.Vector3(hw, 0, hd));
  pts.push(new THREE.Vector3(hw, 0, hd), new THREE.Vector3(-hw, 0, hd));
  pts.push(new THREE.Vector3(-hw, 0, hd), new THREE.Vector3(-hw, 0, -hd));
  const border = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.62 })
  );
  border.position.y = 0.02;
  g.add(border);

  // stage name painted flat on the floor — reads as a plant marking
  const nameTex = canvasTexture(1024, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = stage.css;
    ctx.globalAlpha = 0.42;
    ctx.font = '700 96px "Segoe UI Variable Display", "Segoe UI", Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.letterSpacing = '14px';
    ctx.fillText(stage.name, w / 2, h / 2 - 22);
    ctx.globalAlpha = 0.26;
    ctx.font = '600 44px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText(`${stage.sub.toUpperCase()}  ·  ${stage.range[0]}–${stage.range[1]}`, w / 2, h / 2 + 62);
  });
  const floorName = new THREE.Mesh(
    new THREE.PlaneGeometry(z.w * 0.78, z.w * 0.195),
    new THREE.MeshBasicMaterial({ map: nameTex, transparent: true, depthWrite: false })
  );
  floorName.rotation.x = -Math.PI / 2;
  floorName.position.set(0, 0.028, -(hd - z.d * 0.16));
  floorName.userData.stageLabel = stage.id;
  g.add(floorName);


  world.add(g);
  return g;
}

Object.values(STAGES).forEach(buildZone);

// ------------------------------------------------------------
// step stations
// ------------------------------------------------------------
// radial falloff used for ground glows
const glowTex = canvasTexture(128, 128, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,.55)');
  g.addColorStop(0.45, 'rgba(255,255,255,.18)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

// soft vertical fade used by the station beams
const fadeTex = canvasTexture(8, 128, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, h, 0, 0);
  g.addColorStop(0, 'rgba(255,255,255,.95)');
  g.addColorStop(0.45, 'rgba(255,255,255,.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
});

function buildStation(step) {
  const stage = STAGES[step.stage];
  const col = C(stage.color);
  const [x, z] = WAYPOINTS[step.n - 1];

  const group = new THREE.Group();
  group.position.set(x, 0, z);

  // base pad
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.95, 0.15, 44),
    new THREE.MeshStandardMaterial({ color: 0x151920, roughness: 0.5, metalness: 0.42 })
  );
  pad.position.y = 0.075;
  pad.receiveShadow = true;
  pad.castShadow = true;
  group.add(pad);

  // number engraved on pad
  const numTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = stage.css;
    ctx.font = '800 128px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(step.n).padStart(2, '0'), w / 2, h / 2);
  });
  const numFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.66, 40),
    new THREE.MeshBasicMaterial({ map: numTex, transparent: true, depthWrite: false })
  );
  numFace.rotation.x = -Math.PI / 2;
  numFace.position.y = 0.155;
  group.add(numFace);

  // emissive ring
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.97, 0.042, 8, 64),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.1,
      roughness: 0.28,
      metalness: 0.4,
    })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.16;
  group.add(ring);

  // red-flag marker
  if (step.flag) {
    const flagRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.16, 0.03, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0xff4b4b, transparent: true, opacity: 0.9 })
    );
    flagRing.rotation.x = Math.PI / 2;
    flagRing.position.y = 0.17;
    group.add(flagRing);
    group.userData.flagRing = flagRing;
  }

  // always-visible number pill (small, never collides with neighbours)
  const num = makeLabel(String(step.n).padStart(2, '0'), {
    size: 30,
    bg: 'rgba(8,10,14,.82)',
    border: stage.css,
    color: '#fdfbf5',
    mono: true,
    padX: 11,
    padY: 6,
    pxPerUnit: 0.0088,
  });
  num.position.set(0, 0.42, 1.42);
  num.userData.kind = 'num';
  num.userData.stepLabel = step.n;
  group.add(num);

  // contextual title label — only shown for the active / hovered station
  const label = makeLabel(step.title, {
    size: 40,
    bg: 'rgba(8,10,14,.92)',
    border: stage.css,
    color: '#fdfbf5',
    padX: 16,
    padY: 7,
    pxPerUnit: 0.0063,
  });
  label.position.set(0, 3.15, 0);
  label.userData.kind = 'title';
  label.visible = false;
  label.material.opacity = 0;
  group.add(label);

  // vertical beam (revealed when active) — fades out towards the top
  const beamMat = new THREE.MeshBasicMaterial({
    color: col,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    alphaMap: fadeTex,
  });
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.46, 3.6, 22, 1, true),
    beamMat
  );
  beam.position.y = 1.9;
  group.add(beam);

  // MES marker (octahedron) — shown with MES lock
  const mesMark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.26, 0),
    new THREE.MeshStandardMaterial({
      color: 0x4d8dff,
      emissive: 0x4d8dff,
      emissiveIntensity: 1.6,
      roughness: 0.2,
      metalness: 0.5,
    })
  );
  mesMark.position.set(0.95, 2.55, 0.35);
  mesMark.visible = false;
  group.add(mesMark);

  // invisible click target (bigger than the pad)
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(1.85, 1.85, 1.6, 20),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.y = 0.9;
  hit.userData.step = step.n;
  group.add(hit);

  // thin marker post with a glowing cap — reads as plant wayfinding
  const post = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.055, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x2b333d, roughness: 0.4, metalness: 0.8 })
  );
  post.position.set(1.16, 0.75, 0.55);
  post.castShadow = true;
  group.add(post);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 12),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 2.2,
      roughness: 0.3,
    })
  );
  cap.position.set(1.16, 1.56, 0.55);
  group.add(cap);

  // soft ground glow under the pad
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.2, 36),
    new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: glowTex,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  group.add(glow);

  world.add(group);
  return { step, group, pad, ring, label, num, beam, hit, mesMark, glow };
}

for (const step of STEPS) stepObjects.push(buildStation(step));

// ------------------------------------------------------------
// walking path through the 20 stations
// ------------------------------------------------------------
const pathPts = WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0.055, z));
const curve = new THREE.CatmullRomCurve3(pathPts, false, 'catmullrom', 0.35);
const pathGeom = new THREE.TubeGeometry(curve, 460, 0.055, 8, false);
const pathMesh = new THREE.Mesh(
  pathGeom,
  new THREE.MeshStandardMaterial({
    color: 0x2c3440,
    emissive: 0x2f9bd6,
    emissiveIntensity: 0.4,
    roughness: 0.4,
    metalness: 0.3,
  })
);
pathMesh.receiveShadow = true;
world.add(pathMesh);

// travelling pulse along the path
const pulse = new THREE.Mesh(
  new THREE.SphereGeometry(0.2, 18, 14),
  new THREE.MeshBasicMaterial({ color: 0xffb27a })
);
const pulseGlow = new THREE.Mesh(
  new THREE.SphereGeometry(0.62, 18, 14),
  new THREE.MeshBasicMaterial({
    color: 0xff7a2f,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
);
world.add(pulse, pulseGlow);

// ------------------------------------------------------------
// props : container, dock, racks, IQC lab, kitting, conveyor
// ------------------------------------------------------------
function buildContainerSite() {
  const g = new THREE.Group();
  g.position.set(-30.5, 0, -21.5);
  g.rotation.y = 0.62;

  // corrugated texture
  const corr = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#24556f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 32; i++) {
      const x = (i / 32) * w;
      const grad = ctx.createLinearGradient(x, 0, x + w / 32, 0);
      grad.addColorStop(0, 'rgba(0,0,0,.32)');
      grad.addColorStop(0.5, 'rgba(255,255,255,.10)');
      grad.addColorStop(1, 'rgba(0,0,0,.32)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, w / 32, h);
    }
    ctx.fillStyle = 'rgba(255,255,255,.1)';
    ctx.fillRect(0, h * 0.72, w, 4);
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.fillRect(0, h * 0.78, w, 3);
  });
  corr.wrapS = corr.wrapT = THREE.RepeatWrapping;
  corr.repeat.set(3, 1);

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(13.4, 2.9, 2.9),
    new THREE.MeshStandardMaterial({ map: corr, roughness: 0.62, metalness: 0.45 })
  );
  body.position.y = 2.05;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // door end
  const doors = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 2.86, 2.86),
    new THREE.MeshStandardMaterial({ color: 0x1b4358, roughness: 0.7, metalness: 0.4 })
  );
  doors.position.set(6.78, 2.05, 0);
  g.add(doors);

  // chassis + wheels
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.42, 3.05),
    new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.8, metalness: 0.3 })
  );
  chassis.position.y = 0.5;
  chassis.castShadow = true;
  g.add(chassis);

  const wheelGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.36, 18);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.95 });
  for (const x of [-4.6, -3.4, 3.4, 4.6]) {
    for (const z of [-1.42, 1.42]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.52, z);
      g.add(w);
    }
  }

  // container number
  const idLabel = makeLabel('MSKU 812 345 7', {
    size: 40,
    bg: 'rgba(10,14,18,.9)',
    color: '#cfe6ff',
    mono: true,
    pxPerUnit: 0.013,
  });
  idLabel.position.set(-1.6, 3.6, 1.62);
  g.add(idLabel);

  const tagLabel = makeLabel('45G1  ·  RAW MATERIAL', {
    size: 26,
    bg: 'rgba(255,122,47,.16)',
    border: '#ff7a2f',
    color: '#ffd7bd',
    mono: true,
    pxPerUnit: 0.012,
  });
  tagLabel.position.set(3.8, 1.35, 1.62);
  g.add(tagLabel);

  // dock plate
  const dock = new THREE.Mesh(
    new THREE.BoxGeometry(15, 0.34, 5.6),
    new THREE.MeshStandardMaterial({ color: 0x1a1f26, roughness: 0.85 })
  );
  dock.position.set(1.5, 0.17, 4.1);
  dock.receiveShadow = true;
  g.add(dock);

  // pallets waiting
  const palletMat = new THREE.MeshStandardMaterial({ color: 0x6b5236, roughness: 0.9 });
  const totePalette = [0xb2643c, 0xa9a294, 0x46789c, 0x7d8557];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 1.3), palletMat);
    base.position.y = 0.08;
    base.castShadow = true;
    p.add(base);
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.52, 0.58),
        new THREE.MeshStandardMaterial({
          color: totePalette[(i + k) % 4],
          roughness: 0.75,
          metalness: 0.1,
        })
      );
      b.position.set((k % 2 ? 0.4 : -0.4), 0.42 + Math.floor(k / 2) * 0.54, 0);
      b.castShadow = true;
      p.add(b);
    }
    p.position.set(-2.5 + i * 2.1, 0.02, 7.4 + (i % 2) * 1.4);
    p.rotation.y = (i % 3) * 0.24;
    g.add(p);
  }

  world.add(g);
  return g;
}

function buildStoreRacks() {
  const g = new THREE.Group();
  g.position.set(-24, 0, 6);
  const steel = new THREE.MeshStandardMaterial({
    color: 0x2a3340,
    roughness: 0.5,
    metalness: 0.7,
  });
  const toteColors = [0xa8552f, 0x3f6f96, 0x6f7a47, 0x8c6d4f];

  for (let r = 0; r < 3; r++) {
    const rack = new THREE.Group();
    rack.position.set(0, 0, r * 4.6);

    // uprights
    for (const x of [-4.2, 4.2]) {
      for (const z of [-1.1, 1.1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 5, 0.16), steel);
        post.position.set(x, 2.5, z);
        post.castShadow = true;
        rack.add(post);
      }
    }
    // shelves + totes
    for (let level = 0; level < 3; level++) {
      const y = 0.9 + level * 1.5;
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.1, 2.4), steel);
      shelf.position.set(0, y, 0);
      shelf.receiveShadow = true;
      shelf.castShadow = true;
      rack.add(shelf);

      for (let i = 0; i < 5; i++) {
        const tote = new THREE.Mesh(
          new THREE.BoxGeometry(1.35, 0.72, 1.05),
          new THREE.MeshStandardMaterial({
            color: toteColors[(i + level) % 4],
            roughness: 0.78,
            metalness: 0.1,
          })
        );
        tote.position.set(-3.4 + i * 1.7, y + 0.41, 0);
        tote.castShadow = true;
        rack.add(tote);
      }
    }
    g.add(rack);
  }

  world.add(g);
  return g;
}

function buildIqcLab() {
  const g = new THREE.Group();
  g.position.set(0, 0, 11.5);

  const steel = new THREE.MeshStandardMaterial({
    color: 0x39424f,
    roughness: 0.45,
    metalness: 0.75,
  });

  // inspection bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(9, 0.16, 3.4), steel);
  bench.position.y = 1.0;
  bench.castShadow = true;
  bench.receiveShadow = true;
  g.add(bench);

  for (const x of [-4, 4]) {
    for (const z of [-1.35, 1.35]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1, 0.14), steel);
      leg.position.set(x, 0.5, z);
      g.add(leg);
    }
  }

  // sample jars
  const jarMat = new THREE.MeshStandardMaterial({
    color: 0x9fd8ff,
    transparent: true,
    opacity: 0.55,
    roughness: 0.15,
    metalness: 0.2,
  });
  for (let i = 0; i < 7; i++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 18), jarMat);
    jar.position.set(-3 + i * 1, 1.26, 0.4 + (i % 2) * 0.5);
    g.add(jar);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.21, 0.21, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0x4d8dff, roughness: 0.4, metalness: 0.6 })
    );
    cap.position.set(jar.position.x, 1.46, jar.position.z);
    g.add(cap);
  }

  // observation chart screens
  const screenTex = canvasTexture(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0a1320';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(77,141,255,.6)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#4d8dff';
    ctx.font = '700 30px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('OBSERVATION', 34, 62);
    ctx.fillStyle = 'rgba(200,220,255,.8)';
    ctx.font = '500 20px ui-monospace, Menlo, Consolas, monospace';
    const rows = ['SAMPLE SIZE  5/5', 'AQL     2.5', 'LOT     45', 'RESULT  PASS'];
    rows.forEach((r, i) => ctx.fillText(r, 34, 120 + i * 44));
  });

  for (const [x, rot] of [
    [-3.2, 0.3],
    [3.2, -0.3],
  ]) {
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.65),
      new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false })
    );
    screen.position.set(x, 2.1, -0.3);
    screen.rotation.y = rot;
    g.add(screen);
  }

  // inspection lamp cone
  const lamp = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 3.4, 26, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x9fc4ff,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  lamp.position.set(0, 3.3, 0.6);
  g.add(lamp);

  world.add(g);
  return g;
}

function buildKitting() {
  const g = new THREE.Group();
  g.position.set(14, 0, 17);

  const steel = new THREE.MeshStandardMaterial({
    color: 0x3a3346,
    roughness: 0.5,
    metalness: 0.65,
  });

  // kitting rack (3 bays)
  for (let i = 0; i < 3; i++) {
    const bay = new THREE.Group();
    bay.position.x = -5 + i * 5;

    for (const x of [-1.9, 1.9]) {
      for (const z of [-1.1, 1.1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.2, 0.14), steel);
        post.position.set(x, 2.1, z);
        post.castShadow = true;
        bay.add(post);
      }
    }
    for (let lvl = 0; lvl < 2; lvl++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(4, 0.1, 2.3), steel);
      shelf.position.y = 1 + lvl * 1.6;
      shelf.receiveShadow = true;
      bay.add(shelf);
      for (let k = 0; k < 3; k++) {
        const bin = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 0.6, 0.85),
          new THREE.MeshStandardMaterial({
            color: [0x9d7bff, 0x6f56c9, 0xb49bff][k],
            roughness: 0.7,
            metalness: 0.12,
          })
        );
        bin.position.set(-1.2 + k * 1.2, 1 + lvl * 1.6 + 0.36, 0);
        bin.castShadow = true;
        bay.add(bin);
      }
    }
    g.add(bay);
  }

  // BOM board
  const bomTex = canvasTexture(512, 340, (ctx, w, h) => {
    ctx.fillStyle = '#120d1f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(157,123,255,.7)';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#b49bff';
    ctx.font = '700 34px ui-monospace, Menlo, Consolas, monospace';
    ctx.fillText('BOM', 30, 66);
    ctx.fillStyle = 'rgba(226,220,255,.85)';
    ctx.font = '500 19px ui-monospace, Menlo, Consolas, monospace';
    ['RM-1042   ×120', 'RM-2288   ×40', 'PK-7710   ×12', 'PK-1180   ×12'].forEach((r, i) =>
      ctx.fillText(r, 30, 122 + i * 42)
    );
    ctx.fillStyle = 'rgba(157,123,255,.18)';
    ctx.fillRect(30, 288, w - 60, 8);
  });
  const bom = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.26),
    new THREE.MeshBasicMaterial({ map: bomTex, toneMapped: false })
  );
  bom.position.set(0.4, 2.6, 2.5);
  bom.rotation.y = Math.PI;
  g.add(bom);

  // kitting trolley
  const trolley = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.12, 1.3),
    new THREE.MeshStandardMaterial({ color: 0x9d7bff, roughness: 0.5, metalness: 0.5 })
  );
  deck.position.y = 0.7;
  trolley.add(deck);
  for (const x of [-0.95, 0.95]) {
    for (const z of [-0.55, 0.55]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12),
        new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.9 })
      );
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.14, z);
      trolley.add(wheel);
    }
  }
  for (let i = 0; i < 3; i++) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.42, 0.5),
      new THREE.MeshStandardMaterial({
        color: [0x6f56c9, 0xb49bff, 0x5b4a9c][i],
        roughness: 0.7,
      })
    );
    box.position.set(-0.6 + i * 0.62, 0.97, 0);
    box.castShadow = true;
    trolley.add(box);
  }
  trolley.position.set(4.6, 0, 2.6);
  g.add(trolley);

  world.add(g);
  return g;
}

function buildConveyor() {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({
    color: 0x2b323c,
    roughness: 0.45,
    metalness: 0.8,
  });

  // rollers between store-C and kitting-D
  const rollerGeo = new THREE.CylinderGeometry(0.19, 0.19, 3.1, 14);
  const rollerMat = new THREE.MeshStandardMaterial({
    color: 0x8b96a6,
    roughness: 0.32,
    metalness: 0.9,
  });
  for (let i = 0; i < 16; i++) {
    const r = new THREE.Mesh(rollerGeo, rollerMat);
    r.rotation.x = Math.PI / 2;
    r.position.set(18.5 - i * 0.62, 0.92, 5.2);
    r.userData.roller = true;
    g.add(r);
  }
  // side rails
  for (const z of [3.72, 6.68]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.1, 0.12), steel);
    rail.position.set(13.9, 1.12, z);
    g.add(rail);
  }
  for (let i = 0; i < 5; i++) {
    for (const z of [3.72, 6.68]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), steel);
      leg.position.set(9.3 + i * 2.3, 0.55, z);
      g.add(leg);
    }
  }
  world.add(g);
  return g;
}

buildContainerSite();
buildStoreRacks();
buildIqcLab();
buildKitting();
const conveyor = buildConveyor();

// ------------------------------------------------------------
// camera framing
// ------------------------------------------------------------
const cam = {
  active: false,
  pos: new THREE.Vector3(),
  target: new THREE.Vector3(),
};

const _tmpCam = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

/** keep the active station inside the part of the screen the HUD leaves free */
function uiInsets() {
  const fw = window.innerWidth;
  const fh = window.innerHeight;
  const card = document.getElementById('card');
  const rail = document.getElementById('rail');
  if (isMobile) {
    const cardH = card ? Math.min(card.offsetHeight || fh * 0.42, fh * 0.46) : fh * 0.4;
    return { left: 12, right: 12, top: 62, bottom: cardH + 74 };
  }
  const cardW = card && card.offsetWidth ? card.offsetWidth : 352;
  const railW = rail && rail.offsetWidth ? rail.offsetWidth : 78;
  return { left: railW + 34, right: cardW + 30, top: 78, bottom: 62 };
}

/** where the camera should look so that `p` sits in the middle of the free area */
function anchoredTarget(eye, p) {
  const fw = window.innerWidth;
  const fh = window.innerHeight;
  const ins = uiInsets();
  const freeW = Math.max(160, fw - ins.left - ins.right);
  const freeH = Math.max(160, fh - ins.top - ins.bottom);
  const nx = ((ins.left + freeW / 2) / fw) * 2 - 1;
  const ny = -(((ins.top + freeH / 2) / fh) * 2 - 1);

  _tmpCam.fov = camera.fov;
  _tmpCam.aspect = camera.aspect;
  _tmpCam.position.copy(eye);
  _tmpCam.lookAt(p);
  _tmpCam.updateProjectionMatrix();
  _tmpCam.updateMatrixWorld(true);

  const right = new THREE.Vector3().setFromMatrixColumn(_tmpCam.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(_tmpCam.matrixWorld, 1);

  const d = eye.distanceTo(p);
  const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * d;
  const halfW = halfH * camera.aspect;

  return p
    .clone()
    .addScaledVector(right, -nx * halfW)
    .addScaledVector(up, -ny * halfH);
}

function frameStation(n, { instant = false } = {}) {
  const wp = WAYPOINTS[n - 1];
  const p = new THREE.Vector3(wp[0], 1.1, wp[1]);

  const [dx, dy, dz] = CAM_OFFSET[STEPS[n - 1].stage];
  const k = isMobile ? 1.2 : 1;
  const eye = new THREE.Vector3(p.x + dx * k, dy * (isMobile ? 1.06 : 1), p.z + dz * k);

  cam.pos.copy(eye);
  cam.target.copy(anchoredTarget(eye, p));
  cam.active = true;

  if (instant) {
    camera.position.copy(cam.pos);
    controls.target.copy(cam.target);
    controls.update();
  }
}

const OVERVIEW = {
  pos: new THREE.Vector3(-9, 47, 52),
  target: new THREE.Vector3(2, 0, 2),
};

function overview(instant = false) {
  cam.pos.copy(OVERVIEW.pos);
  cam.target.copy(anchoredTarget(OVERVIEW.pos, OVERVIEW.target));
  cam.active = true;
  if (instant) {
    camera.position.copy(cam.pos);
    controls.target.copy(cam.target);
    controls.update();
  }
}

controls.addEventListener('start', () => {
  cam.active = false;
});

// ------------------------------------------------------------
// HUD state
// ------------------------------------------------------------
const ui = {
  rail: document.getElementById('rail'),
  legend: document.getElementById('legend'),
  card: document.getElementById('card'),
  stagetag: document.getElementById('stagetag'),
  flagtag: document.getElementById('flagtag'),
  steptag: document.getElementById('steptag'),
  title: document.getElementById('title'),
  verify: document.getElementById('verify'),
  mescheck: document.getElementById('mescheck'),
  note: document.getElementById('note'),
  counter: document.getElementById('counter'),
  trackfill: document.getElementById('trackfill'),
  prev: document.getElementById('prev'),
  next: document.getElementById('next'),
  dockstep: document.getElementById('dockstep'),
  docktitle: document.getElementById('docktitle'),
  dprev: document.getElementById('dprev'),
  dnext: document.getElementById('dnext'),
  mesOverlay: document.getElementById('mesOverlay'),
  meslist: document.getElementById('meslist'),
  loader: document.getElementById('loader'),
};

let selected = 1;
let labelsOn = true;
let mesLockOn = false;
let tourOn = false;
let tourNextAt = 0;
const TOUR_MS = 4400;

// build legend
for (const st of Object.values(STAGES)) {
  const b = document.createElement('button');
  b.innerHTML = `<span class="dot" style="color:${st.css}"></span>${st.name}<small>${st.range[0]}–${st.range[1]}</small>`;
  b.dataset.stage = st.id;
  b.addEventListener('click', () => {
    manual();
    select(st.range[0]);
  });
  ui.legend.appendChild(b);
}

// build rail
for (const st of Object.values(STAGES)) {
  const b = document.createElement('button');
  b.dataset.stage = st.id;
  b.innerHTML = `
    <span class="num">${st.range[0]}–${st.range[1]}</span>
    <b>${st.name}</b>
    <i>${st.sub}</i>
    <span class="fill" style="background:${st.css}"></span>`;
  b.addEventListener('click', () => {
    manual();
    select(st.range[0]);
  });
  ui.rail.appendChild(b);
}

// MES question list
MES_QUESTIONS.forEach((q, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<b>${i + 1}</b><span>${q}</span>`;
  ui.meslist.appendChild(li);
});

function syncLegend() {
  const st = STEPS[selected - 1].stage;
  ui.legend.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.stage === st);
  });
  ui.rail.querySelectorAll('button').forEach((b) => {
    b.classList.toggle('active', b.dataset.stage === st);
  });
}

function setStageLight() {
  const stage = STEPS[selected - 1].stage;
  Object.values(STAGES).forEach((st, i) => {
    const wp = ZONES[st.id];
    const l = accentLights[i];
    const active = st.id === stage;
    l.position.set(wp.cx, active ? 5 : 6, wp.cz);
    l.intensity = active ? 26 : 9;
    l.distance = active ? 34 : 24;
  });
}

function paintCard(step) {
  const st = STAGES[step.stage];
  ui.card.classList.remove('swap');
  void ui.card.offsetWidth;
  ui.card.classList.add('swap');

  ui.stagetag.textContent = `${st.name} · ${st.sub.toUpperCase()}`;
  ui.stagetag.style.background = `${st.css}22`;
  ui.stagetag.style.color = st.css;
  ui.stagetag.style.borderColor = `${st.css}66`;

  ui.flagtag.hidden = !step.flag;
  ui.steptag.textContent = `STEP ${String(step.n).padStart(2, '0')}`;
  ui.title.textContent = step.title;
  ui.verify.textContent = step.verify;
  ui.mescheck.textContent = step.mes;
  ui.note.textContent = step.note;
  ui.counter.textContent = `${step.n} / 20`;
  ui.trackfill.style.width = `${(step.n / 20) * 100}%`;
  ui.trackfill.style.background = st.css;

  ui.prev.disabled = step.n === 1;
  ui.next.disabled = step.n === 20;
  ui.dprev.disabled = step.n === 1;
  ui.dnext.disabled = step.n === 20;

  ui.dockstep.textContent = `STEP ${String(step.n).padStart(2, '0')} · ${st.name}`;
  ui.docktitle.textContent = step.title;

  document.title = `${String(step.n).padStart(2, '0')} · ${step.title} — 3D Audit Floor`;
}

function applySelectionVisuals() {
  for (const o of stepObjects) {
    const on = o.step.n === selected;
    const hovered = o.hovered;
    o.beam.material.opacity = on ? 0.26 : hovered ? 0.09 : 0;
    o.glow.material.opacity = on ? 0.3 : hovered ? 0.16 : 0;
    o.ring.material.emissiveIntensity = on ? 2.6 : hovered ? 1.7 : 1.05;
    o.pad.material.color.set(on ? 0x252d38 : 0x151920);
    o.group.scale.setScalar(on ? 1.14 : hovered ? 1.06 : 1);
    o.num.visible = labelsOn;
    o.num.material.opacity = on ? 1 : 0.5;
    const showTitle = labelsOn && (on || hovered);
    o.label.visible = showTitle;
    o.label.material.opacity = showTitle ? 1 : 0;
  }
}

/** any manual navigation stops the auto-tour */
function manual() {
  if (tourOn) setTour(false);
}

function select(n, opt = {}) {
  n = Math.max(1, Math.min(20, n));
  selected = n;
  const step = STEPS[n - 1];
  paintCard(step);
  syncLegend();
  setStageLight();
  applySelectionVisuals();
  if (opt.focus !== false) frameStation(n, { instant: !!opt.instant });
  if (opt.history !== false) {
    try {
      history.replaceState(null, '', `#${n}`);
    } catch (_) {
      /* sandboxed iframe may block history writes — harmless */
    }
  }
}

ui.prev.addEventListener('click', () => { manual(); select(selected - 1); });
ui.next.addEventListener('click', () => { manual(); select(selected + 1); });
ui.dprev.addEventListener('click', () => { manual(); select(selected - 1); });
ui.dnext.addEventListener('click', () => { manual(); select(selected + 1); });

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') {
    e.preventDefault();
    manual();
    select(selected + 1);
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
    e.preventDefault();
    manual();
    select(selected - 1);
  } else if (e.key === 'Escape') {
    ui.mesOverlay.hidden = true;
    helpOverlay.hidden = true;
  } else if (e.key >= '1' && e.key <= '9') {
    manual();
    select(Number(e.key));
  }
});

// ------------------------------------------------------------
// tools
// ------------------------------------------------------------
const tourBtn = document.querySelector('[data-act="tour"]');
const labelsBtn = document.querySelector('[data-act="labels"]');
const mesBtn = document.querySelector('[data-act="mes"]');
const resetBtn = document.querySelector('[data-act="reset"]');

function setTour(on) {
  tourOn = on;
  tourBtn.classList.toggle('on', on);
  tourBtn.innerHTML = on ? '❚❚<span>Pause</span>' : '▶<span>Tour</span>';
  tourNextAt = performance.now() + TOUR_MS;
  if (on) {
    select(selected, { history: false });
  }
}

tourBtn.addEventListener('click', () => setTour(!tourOn));

labelsBtn.addEventListener('click', () => {
  labelsOn = !labelsOn;
  labelsBtn.classList.toggle('on', labelsOn);
  applySelectionVisuals();
});

mesBtn.addEventListener('click', () => {
  mesLockOn = !mesLockOn;
  mesBtn.classList.toggle('on', mesLockOn);
  for (const o of stepObjects) o.mesMark.visible = mesLockOn;
});

resetBtn.addEventListener('click', () => {
  setTour(false);
  overview();
  cam.active = true;
  select(selected, { history: false, focus: false });
});

ui.mesOverlay.addEventListener('click', (e) => {
  if (e.target === ui.mesOverlay) ui.mesOverlay.hidden = true;
});
document.getElementById('mesbtn').addEventListener('click', () => {
  ui.mesOverlay.hidden = false;
});
document.getElementById('mesclose').addEventListener('click', () => {
  ui.mesOverlay.hidden = true;
});

// ---- guide panel ----
const helpOverlay = document.getElementById('helpOverlay');
document.getElementById('linkDeck').href = DECK_URL;
document.getElementById('linkSheet').href = TRACKER_URL;
document.querySelector('[data-act="help"]').addEventListener('click', () => {
  helpOverlay.hidden = false;
});
function closeGuide() {
  helpOverlay.hidden = true;
  try {
    localStorage.setItem('audit3d.guide', 'seen');
  } catch (_) {
    /* storage may be blocked in an embedded frame — fine */
  }
}
document.getElementById('helpclose').addEventListener('click', closeGuide);
helpOverlay.addEventListener('click', (e) => {
  if (e.target === helpOverlay) closeGuide();
});

// ------------------------------------------------------------
// pointer interaction (raycast)
// ------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hoverId = null;

const hitMeshes = stepObjects.map((o) => o.hit);

function updatePointer(e) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
  pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
}

function pick() {
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  return hits.length ? hits[0].object.userData.step : null;
}

renderer.domElement.addEventListener('pointermove', (e) => {
  updatePointer(e);
  const id = pick();
  if (id !== hoverId) {
    hoverId = id;
    for (const o of stepObjects) o.hovered = o.step.n === id;
    applySelectionVisuals();
    renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
  }
});

let downAt = 0;
renderer.domElement.addEventListener('pointerdown', () => {
  downAt = performance.now();
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (performance.now() - downAt > 420) return; // was a drag
  updatePointer(e);
  const id = pick();
  if (id) {
    manual();
    select(id);
  }
});

// ------------------------------------------------------------
// resize
// ------------------------------------------------------------
function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);

// ------------------------------------------------------------
// loop
// ------------------------------------------------------------
const clock = new THREE.Clock();
const _wp = new THREE.Vector3();
let t = 0;

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  t += dt;

  // camera easing
  if (cam.active) {
    const k = 1 - Math.pow(0.0016, dt);
    camera.position.lerp(cam.pos, k);
    controls.target.lerp(cam.target, k);
    if (camera.position.distanceTo(cam.pos) < 0.12) cam.active = false;
  }

  // travelling pulse
  const p = (t * 0.045) % 1;
  const point = curve.getPointAt(p);
  pulse.position.copy(point).setY(0.34);
  pulseGlow.position.copy(pulse.position);

  // rollers
  conveyor.children.forEach((c) => {
    if (c.userData.roller) c.rotation.y += dt * 1.6;
  });

  // keep every floating label at a readable, roughly constant screen size
  for (const o of stepObjects) {
    for (const sprite of [o.num, o.label]) {
      if (!sprite.visible || sprite.material.opacity < 0.01) continue;
      if (sprite.userData.noScale) continue;
      const base = sprite.userData.baseScale;
      sprite.getWorldPosition(_wp);
      const d = camera.position.distanceTo(_wp);
      const k = THREE.MathUtils.clamp(d / 19, 0.5, 1.7);
      sprite.scale.set(base.x * k, base.y * k, 1);
    }
  }

  // floating flags + labels
  for (const o of stepObjects) {
    if (o.step.flag) {
      const fr = o.group.userData.flagRing;
      if (fr) {
        fr.rotation.z += dt * 0.6;
        fr.material.opacity = 0.55 + Math.sin(t * 2.4) * 0.3;
      }
    }
    if (o.mesMark.visible) {
      o.mesMark.rotation.y += dt * 1.1;
      o.mesMark.position.y = 2.55 + Math.sin(t * 1.8 + o.step.n) * 0.09;
    }
    if (o.step.n === selected) {
      o.group.position.y = Math.sin(t * 1.2) * 0.035;
    } else if (o.group.position.y !== 0) {
      o.group.position.y += (0 - o.group.position.y) * Math.min(1, dt * 6);
    }
  }

  // dust drift
  if (!reduceMotion) {
    dust.rotation.y += dt * 0.008;
    const pos = dust.geometry.attributes.position;
    for (let i = 0; i < dustCount; i += 7) {
      let y = pos.getY(i);
      y += dt * 0.22;
      if (y > 22) y = 0;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  // tour advance
  if (tourOn) {
    const now = performance.now();
    if (now >= tourNextAt) {
      tourNextAt = now + TOUR_MS;
      if (selected >= 20) {
        setTour(false);
      } else {
        select(selected + 1, { history: false });
      }
    }
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

// ------------------------------------------------------------
// boot
// ------------------------------------------------------------
function boot() {
  const hash = parseInt(location.hash.replace('#', ''), 10);
  const start = Number.isFinite(hash) && hash >= 1 && hash <= 20 ? hash : 1;

  // warm-up render so the loader doesn't flash an empty canvas
  overview(true);
  select(start, { history: false });

  // intro dolly: start high and far, then settle on the chosen station
  camera.position.set(-64, 66, 72);
  controls.target.set(2, 0, 2);
  cam.active = true;

  setTimeout(() => {
    ui.loader.classList.add('gone');
  }, 520);

  // first visit: explain the floor before the user has to guess
  let seen = 'seen';
  try {
    seen = localStorage.getItem('audit3d.guide') || '';
  } catch (_) {
    seen = 'seen';
  }
  if (seen !== 'seen') setTimeout(() => { helpOverlay.hidden = false; }, 1100);

  setTimeout(() => {
    frameStation(start);
  }, 780);

  animate();
}

boot();

window.addEventListener('hashchange', () => {
  const n = parseInt(location.hash.replace('#', ''), 10);
  if (Number.isFinite(n) && n >= 1 && n <= 20 && n !== selected) {
    select(n, { history: false });
  }
});

// expose a tiny hook for deep links / debugging
window.__auditFloor = {
  select,
  overview: () => overview(true),
  state: () => ({ selected, labelsOn, mesLockOn, tourOn }),
};
