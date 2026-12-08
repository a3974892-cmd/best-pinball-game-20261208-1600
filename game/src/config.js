// Neon Nova Pinball: table constants and the seeded random source.
// The table lives in its own 600 x 900 space; the page draws a 60px HUD strip
// above it, so the canvas is 600 x 960 and the table is translated down by HUD_H.
export const TABLE_W = 600;
export const TABLE_H = 900;
export const HUD_H = 60;

export const BALL_R = 9;
export const GRAVITY = 1500;
export const MAX_SPEED = 2100;
export const BALLS_PER_GAME = 3;
export const SAVE_SECONDS = 12;

export const FLIPPER_LEN = 76;
export const FLIPPER_R = 11;
export const FLIPPER_REST = 0.5; // radians below horizontal at rest
export const FLIPPER_UP = -0.55; // radians above horizontal when flipped
export const FLIPPER_SPEED = 22; // radians per second while swinging
export const FLIPPER_REST_X = 212;
export const FLIPPER_REST_X_R = 388;
export const FLIPPER_Y = 806;

// Points. The drain bonus is the accumulated bonus pool times the multiplier.
export const PTS = {
  bumper: 100,
  bumperMulti: 500,
  sling: 50,
  target: 250,
  bank: 2500,
  novaLane: 250,
  novaSet: 5000,
  sideLane: 150,
  ramp: 1000,
  rampChain: 500,
  spinner: 100,
  skill: 1000,
  bonusUnit: 100,
};
export const MAX_MULTIPLIER = 5;

// Plunger: hold to charge, release to launch. Full power loops the ball all the
// way around the top; a soft launch drops it into the NOVA lanes.
export const PLUNGE_MIN = 620;
export const PLUNGE_MAX = 1750;

// A tiny seeded generator so ?shot= scenes and ?seed= games replay the same way.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Neon palette: deep space table, hot rails, glowing playfield features.
export const COLORS = {
  bg: '#070a18',
  table: '#0d1230',
  tableEdge: '#1c2450',
  rail: '#3df2ff',
  railDim: '#1d5f7a',
  bumperCap: '#ff2e88',
  bumperRing: '#ff7ab8',
  bumperLit: '#ffe14d',
  sling: '#ff9f1c',
  target: '#ff3860',
  targetDown: '#3a1030',
  flipper: '#f5f5f5',
  flipperEdge: '#ff2e88',
  ball: '#ffffff',
  ballCore: '#cfe9ff',
  laneLit: '#ffe14d',
  laneDark: '#2a2f55',
  ramp: '#7b5cff',
  rampEdge: '#b9a5ff',
  spinner: '#3df2ff',
  text: '#eaf2ff',
  textDim: '#8fa3d9',
  gold: '#ffe14d',
  drain: '#ff3860',
};
