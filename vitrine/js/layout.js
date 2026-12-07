// ============================================================
//  Layout constants — kept dependency-free so the geometry can
//  be verified in Node without a browser (see tools/verify.mjs)
// ============================================================

/** stage footprint on the floor */
export const ZONES = {
  A: { cx: -19.5, cz: -4.5, w: 16.5, d: 12.5 },
  B: { cx: -2, cz: 3.75, w: 17, d: 9 },
  C: { cx: 14.5, cz: 1, w: 10, d: 7 },
  D: { cx: 17.5, cz: 8.5, w: 12.5, d: 7 },
};

/**
 * Camera stand-off per stage: (dx, dy, dz) added to the station position.
 * Chosen so the station reads in the free part of the viewport and the
 * container / dock / kitting racks stay in frame as context.
 */
export const CAM_OFFSET = {
  A: [16, 13, 15], // from the dock side, container in frame
  B: [11, 12.5, 15], // over the inspection line
  C: [9, 11.5, -11], // from the north, conveyor in front
  D: [13.5, 13, 13.5], // kitting racks behind the stations
};

/** world XZ position of each of the 20 stations */
export const WAYPOINTS = [
  // A · receiving, steps 1–6
  [-26, -9], [-23.4, -7.2], [-20.8, -5.4], [-18.2, -3.6], [-15.6, -1.8], [-13, 0],
  // B · IQC serpentine, steps 7–14
  [-8.5, 1.5], [-4.5, 1.5], [-0.5, 1.5], [3.5, 1.5],
  [4.5, 6], [0.5, 6], [-3.5, 6], [-7.5, 6],
  // C · store after IQC, steps 15–17
  [11, 1.5], [14.5, 0.4], [18, 0.4],
  // D · kitting, steps 18–20
  [22, 8], [17.5, 8.6], [13, 9],
];

/**
 * Coarse footprints of the big props, used to check that no station pad
 * lands inside a prop and that no prop blocks the camera view of a station.
 * x,z = centre, y = base height, w,h,d = extents before rotation, r = rotation.y
 */
export const PROPS = [
  { name: 'container body', x: -30.5, z: -21.5, y: 0.6, h: 2.9, w: 13.6, d: 3.1, r: 0.62 },
  { name: 'container dock', x: -28.0, z: -17.6, y: 0, h: 0.35, w: 15, d: 5.6, r: 0.62 },
  { name: 'unloaded pallets', x: -25.4, z: -14.6, y: 0, h: 1.1, w: 9.5, d: 4.4, r: 0.62 },
  { name: 'store racks A', x: -24, z: 6, y: 0, h: 5.1, w: 8.6, d: 2.4, r: 0 },
  { name: 'store racks B', x: -24, z: 10.6, y: 0, h: 5.1, w: 8.6, d: 2.4, r: 0 },
  { name: 'store racks C', x: -24, z: 15.2, y: 0, h: 5.1, w: 8.6, d: 2.4, r: 0 },
  { name: 'IQC bench', x: 0, z: 11.5, y: 1.0, h: 0.9, w: 9, d: 3.4, r: 0 },
  { name: 'kitting racks', x: 14, z: 17, y: 0, h: 4.3, w: 15, d: 2.4, r: 0 },
  { name: 'kitting trolley', x: 18.6, z: 19.6, y: 0, h: 1.3, w: 2.2, d: 1.4, r: 0 },
  { name: 'conveyor', x: 14, z: 5.2, y: 0.9, h: 0.4, w: 10.2, d: 3.2, r: 0 },
];

/** pad radius (visual) and click radius */
export const PAD_R = 1.0;
export const HIT_R = 1.85;
