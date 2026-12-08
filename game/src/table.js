// Neon Nova Pinball: the table itself. All coordinates are in table space
// (600 x 900, y down). Walls are segments; bumpers are circles; the two ramps
// are polylines the ball rides kinematically once it enters fast enough.
// The top arc is a circle through (36,150), (300,45) and (564,150).
import { TABLE_W } from './config.js';

const ARC_CX = 300;
const ARC_CY = 429.3;
const ARC_R = 384.3;

function arcPoint(deg) {
  const a = (deg * Math.PI) / 180;
  return { x: ARC_CX + ARC_R * Math.cos(a), y: ARC_CY + ARC_R * Math.sin(a) };
}

/** The outer boundary: top arc plus the two side walls. */
function buildWalls() {
  const walls = [];
  // Top arc from (36,150) over (300,45) to (564,150), as 10 segments.
  const steps = 10;
  let prev = arcPoint(-133.4);
  for (let i = 1; i <= steps; i += 1) {
    const p = arcPoint(-133.4 + (i * (-46.6 + 133.4)) / steps);
    walls.push({ x1: prev.x, y1: prev.y, x2: p.x, y2: p.y, rest: 0.4 });
    prev = p;
  }
  walls.push({ x1: 36, y1: 150, x2: 36, y2: 800, rest: 0.4 }); // left wall
  walls.push({ x1: 564, y1: 150, x2: 564, y2: 800, rest: 0.4 }); // right wall
  // Plunger lane divider: the ball goes up the lane right of it and crosses
  // over its top into the playfield.
  walls.push({ x1: 528, y1: 160, x2: 528, y2: 855, rest: 0.4 });
  // Plunger lane floor: the ball rests here until launched.
  walls.push({ x1: 528, y1: 855, x2: 564, y2: 855, rest: 0.3 });
  // Lane dividers: left outlane / inlane, right inlane / outlane.
  walls.push({ x1: 100, y1: 620, x2: 100, y2: 770, rest: 0.4 });
  walls.push({ x1: 500, y1: 620, x2: 500, y2: 770, rest: 0.4 });
  // Inlane guides slope down to the flippers and end above the flipper
  // surface, so the ball drops cleanly onto a flipper instead of wedging
  // between the guide and the flipper's pivot. The outlanes stay open below
  // their dividers, so a ball there falls straight to the drain.
  walls.push({ x1: 100, y1: 770, x2: 230, y2: 800, rest: 0.3 });
  walls.push({ x1: 500, y1: 770, x2: 370, y2: 800, rest: 0.3 });
  // NOVA lane dividers hang from the top arc.
  for (const x of [180, 240, 300, 360, 420]) {
    walls.push({ x1: x, y1: 72, x2: x, y2: 175, rest: 0.4 });
  }
  return walls;
}

/** Three pop bumpers across the upper table. */
export const BUMPERS = [
  { x: 185, y: 225, r: 26 },
  { x: 300, y: 180, r: 26 },
  { x: 415, y: 225, r: 26 },
];

/** Slingshots above the flippers: a face segment plus a kick along its normal. */
export const SLINGSHOTS = [
  {
    name: 'left',
    x1: 150, y1: 680, x2: 215, y2: 738,
    kx: 150, ky: -260,
    body: [[150, 680], [215, 738], [150, 762]],
  },
  {
    name: 'right',
    x1: 450, y1: 680, x2: 385, y2: 738,
    kx: -150, ky: -260,
    body: [[450, 680], [385, 738], [450, 762]],
  },
];

/** Drop targets on the left wall: hit one and it drops; clear the bank for a bonus. */
export const TARGETS = [
  { id: 0, x: 64, y1: 360, y2: 396 },
  { id: 1, x: 64, y1: 410, y2: 446 },
  { id: 2, x: 64, y1: 460, y2: 496 },
];

/** Rollover lights. NOVA lanes hang under the top arc; side lanes sit above the flippers. */
export const NOVA_LANES = [
  { id: 0, letter: 'N', x: 210, y: 150 },
  { id: 1, letter: 'O', x: 270, y: 150 },
  { id: 2, letter: 'V', x: 330, y: 150 },
  { id: 3, letter: 'A', x: 390, y: 150 },
];
export const SIDE_LANES = [
  { id: 0, side: 'left', kind: 'out', x: 68, y: 700 },
  { id: 1, side: 'left', kind: 'in', x: 125, y: 700 },
  { id: 2, side: 'right', kind: 'in', x: 475, y: 700 },
  { id: 3, side: 'right', kind: 'out', x: 514, y: 700 },
];

/** The spinner gate mid-table: the ball spins it as it passes through. */
export const SPINNER = { x: 300, y: 430, half: 24 };

/**
 * A ramp is a path the ball rides when it enters fast enough. The left ramp
 * (NOVA LOOP) climbs the left side, crosses the top and drops out on the
 * right; the right ramp (COMET RUN) mirrors it.
 */
function rampPoints(list) {
  const pts = [];
  for (let i = 0; i < list.length; i += 2) pts.push({ x: list[i], y: list[i + 1] });
  return pts;
}
export const RAMPS = [
  {
    name: 'NOVA LOOP',
    entry: { x: 150, y: 600 },
    exit: { x: 450, y: 560 },
    exitVx: -60, exitVy: 430,
    points: rampPoints([
      150, 600, 122, 520, 106, 430, 112, 330, 148, 245, 205, 178,
      300, 128, 395, 178, 452, 245, 488, 330, 494, 430, 478, 520, 450, 560,
    ]),
  },
  {
    name: 'COMET RUN',
    entry: { x: 450, y: 600 },
    exit: { x: 150, y: 560 },
    exitVx: 60, exitVy: 430,
    points: rampPoints([
      450, 600, 478, 520, 494, 430, 488, 330, 452, 245, 395, 168,
      300, 142, 205, 168, 148, 245, 112, 330, 106, 430, 122, 520, 150, 560,
    ]),
  },
];

/** Where a fresh ball waits in the plunger lane. */
export const PLUNGER_SPOT = { x: 546, y: 846 };

/** Build the table: walls, bumpers and everything static. */
export function buildTable() {
  return {
    walls: buildWalls(),
    bumpers: BUMPERS,
    slingshots: SLINGSHOTS,
    targets: TARGETS,
    novaLanes: NOVA_LANES,
    sideLanes: SIDE_LANES,
    spinner: SPINNER,
    ramps: RAMPS,
    width: TABLE_W,
  };
}
