// ============================================================
//  AIAD · CONTAINER INTEGRITY CONSOLE — plant geometry
//  Pure data + constants, importable in Node for verification.
// ============================================================

/** floor footprint of each stage bay (metres, XZ plane) */
export const BAYS = {
  RECEIVING: { cx: -22, cz: 2, w: 17, d: 30 },
  IQC: { cx: 0, cz: 0, w: 22, d: 16 },
  PUTAWAY: { cx: 22.5, cz: 2.5, w: 14, d: 15 },
  KITTING: { cx: 24, cz: 20, w: 17, d: 14 },
};

/** container+trailer sits outside the dock door, facing the plant */
export const TRUCK = { x: -28.5, z: 15.5, rot: 0 };

/** dock door openings in the dock face */
export const DOORS = [-30, -14, 2];

/** dock face — the wall the container backs onto */
export const DOCK = { z: 21.5, width: 72, height: 9, x0: -46, x1: 26 };

/** straight inspection line inside IQC */
export const LINE = { z: 0, x0: -8.5, x1: 8.5, step: 2.4 };

/**
 * Station coordinates. Receiving runs in two files, IQC in one line,
 * putaway along the racks, kitting in an L. Every point is on open floor.
 */
export const STATIONS = [
  // RECEIVING · 1–6 — two files leading away from the dock
  [-20.5, 12.5], [-20.5, 8.5], [-20.5, 4.5], [-20.5, 0.5], [-20.5, -3.5], [-20.5, -7.5],
  // IQC · 7–14 — inspection line, left to right
  [-8.4, 0], [-6.0, 0], [-3.6, 0], [-1.2, 0], [1.2, 0], [3.6, 0], [6.0, 0], [8.4, 0],
  // PUTAWAY · 15–17 — past the racks toward the kitting door
  [19.0, 2.5], [22.5, 2.5], [26.0, 2.5],
  // KITTING · 18–20 — L into the kitting bay
  [28.5, 17.5], [26.0, 20.0], [23.0, 22.5],
];

/** racks and machines — obstacles the camera must respect */
export const OBSTACLES = [
  { name: 'trailer', x: -28.5, z: 15.5, y: 0, h: 4.2, w: 13.6, d: 3.0, r: 0 },
  { name: 'rack A1', x: 20, z: 8, y: 0, h: 7.2, w: 10, d: 2.2, r: 0 },
  { name: 'rack A2', x: 20, z: 12.6, y: 0, h: 7.2, w: 10, d: 2.2, r: 0 },
  { name: 'rack B1', x: 20.5, z: 27.5, y: 0, h: 6.4, w: 11, d: 2.2, r: 0 },
  { name: 'IQC bench', x: 0, z: -3.4, y: 0, h: 1.1, w: 19, d: 2.6, r: 0 },
  { name: 'conveyor', x: 26, z: 20.0, y: 0.9, h: 0.5, w: 9, d: 2.0, r: 0 },
];

/**
 * Plant interior. Cameras are derived from this, never hard-coded, so an eye
 * is always inside the building looking in at the station.
 */
export const INTERIOR = { x: 0, z: 8, minX: -50, maxX: 54, minZ: -20, maxZ: 18 };

/** per-stage camera shaping: distance, height, and swing around the station */
export const CAM = {
  // offsets are (east, height, north) from the station — the eye always sits
  // south of the point it inspects, so racks never fill the near plane
  RECEIVING: { off: [7.2, 7.0, -15.0] },   // trailer and dock behind the station
  IQC: { off: [8.0, 8.4, -15.0] },
  PUTAWAY: { off: [-11.0, 8.2, -10.0] },
  KITTING: { off: [9.2, 8.2, -13.0] },
};

/** derive an eye position that sits inside the plant, looking at the station */
export function cameraFor(station, stageKey, k = 1) {
  const [sx, sz] = station;
  const [ox, oy, oz] = CAM[stageKey].off;
  let ex = sx + ox * k;
  let ez = sz + oz * k;

  // never leave the building, never clip the dock face
  ex = Math.max(INTERIOR.minX + 5, Math.min(INTERIOR.maxX - 5, ex));
  ez = Math.max(INTERIOR.minZ + 5, Math.min(INTERIOR.maxZ - 3, ez));

  return [ex, oy * (k > 1 ? 1.04 : 1), ez];
}

/** wider lens for the tight receiving bay so the dock stays in frame */
export const FOV_FOR = {
  RECEIVING: 54,
  IQC: 48,
  PUTAWAY: 47,
  KITTING: 46,
};

/** crane gantry covers the whole receiving bay */
export const CRANE = { x0: -45, x1: -14, y: 14.2, z0: -10, z1: 20 };

export const PAD_R = 0.95;
export const HIT_R = 1.75;
