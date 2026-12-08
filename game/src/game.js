// Neon Nova Pinball: the game itself. Fixed-step simulation (240 Hz) over the
// table from table.js: gravity, flippers, bumpers, slingshots, drop targets,
// rollover lanes, ramps, spinner, ball save, multiball and the bonus tally.
// Scoring lives here; drawing lives in render.js; input lives in input.js.
import {
  BALL_R, GRAVITY, MAX_SPEED, BALLS_PER_GAME, SAVE_SECONDS,
  FLIPPER_LEN, FLIPPER_R, FLIPPER_REST, FLIPPER_UP, FLIPPER_SPEED,
  FLIPPER_REST_X, FLIPPER_REST_X_R, FLIPPER_Y,
  PTS, MAX_MULTIPLIER, PLUNGE_MIN, PLUNGE_MAX, mulberry32,
} from './config.js';
import { collideSegment, collideMovingSegment, collideCircle, clampSpeed } from './physics.js';
import { buildTable, PLUNGER_SPOT } from './table.js';

export const STEP = 1 / 240;
const DRAIN_Y = 890;
const BEST_KEY = 'neon-nova-best';

function rampLengths(points) {
  const lens = [0];
  for (let i = 1; i < points.length; i += 1) {
    lens.push(lens[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  return lens;
}
function rampPointAt(points, lens, s) {
  const total = lens[lens.length - 1];
  const c = Math.max(0, Math.min(total, s));
  let i = 1;
  while (i < lens.length - 1 && lens[i] < c) i += 1;
  const segLen = lens[i] - lens[i - 1] || 1;
  const t = (c - lens[i - 1]) / segLen;
  return {
    x: points[i - 1].x + (points[i].x - points[i - 1].x) * t,
    y: points[i - 1].y + (points[i].y - points[i - 1].y) * t,
    tx: (points[i].x - points[i - 1].x) / segLen,
    ty: (points[i].y - points[i - 1].y) / segLen,
  };
}

export class Game {
  constructor(seed = 1) {
    this.table = buildTable();
    this.rng = mulberry32(seed);
    this.seed = seed;
    this.reset();
  }

  reset() {
    this.state = 'title'; // title | playing | gameover
    this.paused = false;
    this.score = 0;
    this.best = 0;
    try { this.best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0; } catch { this.best = 0; }
    this.multiplier = 1;
    this.bonusPool = 0;
    this.ballsLeft = BALLS_PER_GAME;
    this.balls = [];
    this.targetsDown = [false, false, false];
    this.targetResetIn = 0;
    this.novaLit = [false, false, false, false];
    this.sideLit = [false, false, false, false];
    this.multiball = false;
    this.saveTimer = 0;
    this.skillWindow = 0;
    this.rampChain = 0;
    this.rampChainIn = 0;
    this.spinnerAngle = 0;
    this.spinnerVel = 0;
    this.spinnerCrossed = 0;
    this.slingCd = { left: 0, right: 0 };
    this.bumperFlash = [0, 0, 0];
    this.slingFlash = { left: 0, right: 0 };
    this.floaters = [];
    this.particles = [];
    this.message = { text: '', timer: 0 };
    this.plungerPower = 0;
    this.plungerCharging = false;
    this.flippers = {
      left: { angle: FLIPPER_REST, omega: 0 },
      right: { angle: Math.PI - FLIPPER_REST, omega: 0 },
    };
    this.time = 0;
    this.shotsFired = 0;
    this.events = []; // sound cues consumed by main.js: 'flip','bumper',...
    this._laneGrace = 0;
  }

  startGame() {
    this.reset();
    this.state = 'playing';
    this.spawnBall(true);
    this.say('BALL 1 — GOOD LUCK');
  }

  spawnBall(inLane, fresh = true) {
    const ball = {
      x: PLUNGER_SPOT.x, y: PLUNGER_SPOT.y, vx: 0, vy: 0, r: BALL_R,
      onRamp: null, inLane: !!inLane, fresh,
    };
    this.balls.push(ball);
    return ball;
  }

  say(text, seconds = 2.2) {
    this.message = { text, timer: seconds };
  }

  addScore(n, x, y) {
    this.score += n * this.multiplier;
    if (x !== undefined) this.floaters.push({ x, y, text: `+${n * this.multiplier}`, life: 0.9 });
  }

  addBonusUnit() {
    this.bonusPool += PTS.bonusUnit;
  }

  plunge(power) {
    const ball = this.balls.find((b) => b.inLane);
    if (!ball || this.state !== 'playing' || this.paused) return false;
    ball.inLane = false;
    ball.vy = -(PLUNGE_MIN + power * (PLUNGE_MAX - PLUNGE_MIN));
    ball.vx = 0;
    // Ball save only covers a fresh ball's first launch: a ball that fell
    // back into the lane and is re-plunged gets no new save.
    if (ball.fresh) {
      ball.fresh = false;
      this.saveTimer = SAVE_SECONDS;
    }
    this.skillWindow = 3;
    this.shotsFired += 1;
    this.events.push('launch');
    return true;
  }

  flipperSegment(side) {
    const f = this.flippers[side];
    const px = side === 'left' ? FLIPPER_REST_X : FLIPPER_REST_X_R;
    return {
      x1: px, y1: FLIPPER_Y,
      x2: px + FLIPPER_LEN * Math.cos(f.angle),
      y2: FLIPPER_Y + FLIPPER_LEN * Math.sin(f.angle),
      r: FLIPPER_R, rest: 0.2,
    };
  }

  step(dt, input) {
    if (this.state !== 'playing' || this.paused) return;
    this.time += dt;
    if (this.message.timer > 0) this.message.timer -= dt;
    if (this.saveTimer > 0) this.saveTimer -= dt;
    if (this.skillWindow > 0) this.skillWindow -= dt;
    if (this.rampChainIn > 0) { this.rampChainIn -= dt; if (this.rampChainIn <= 0) this.rampChain = 0; }
    if (this.targetResetIn > 0) {
      this.targetResetIn -= dt;
      if (this.targetResetIn <= 0) this.targetsDown = [false, false, false];
    }
    for (const k of ['left', 'right']) {
      if (this.slingCd[k] > 0) this.slingCd[k] -= dt;
      if (this.slingFlash[k] > 0) this.slingFlash[k] -= dt;
    }
    for (let i = 0; i < 3; i += 1) if (this.bumperFlash[i] > 0) this.bumperFlash[i] -= dt;
    this.floaters = this.floaters.filter((f) => (f.life -= dt) > 0);
    this.particles = this.particles.filter((p) => (p.life -= dt) > 0);
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; }
    this.spinnerAngle += this.spinnerVel * dt;
    this.spinnerVel *= Math.pow(0.4, dt);
    if (this._laneGrace > 0) this._laneGrace -= dt;

    this._stepFlippers(dt, input);
    for (const ball of [...this.balls]) this._stepBall(ball, dt);
    this._collideBalls();
    if (this.balls.length === 0) this._onAllDrained();
  }

  _stepFlippers(dt, input) {
    const left = this.flippers.left;
    if (input.left) {
      if (left.angle > FLIPPER_UP) { left.angle = Math.max(FLIPPER_UP, left.angle - FLIPPER_SPEED * dt); left.omega = -FLIPPER_SPEED; }
      else left.omega = 0;
    } else if (left.angle < FLIPPER_REST) {
      left.angle = Math.min(FLIPPER_REST, left.angle + 12 * dt);
      left.omega = 12;
    } else left.omega = 0;
    const right = this.flippers.right;
    const upR = Math.PI - FLIPPER_UP;
    const restR = Math.PI - FLIPPER_REST;
    if (input.right) {
      if (right.angle < upR) { right.angle = Math.min(upR, right.angle + FLIPPER_SPEED * dt); right.omega = FLIPPER_SPEED; }
      else right.omega = 0;
    } else if (right.angle > restR) {
      right.angle = Math.max(restR, right.angle - 12 * dt);
      right.omega = -12;
    } else right.omega = 0;
  }

  _stepBall(ball, dt) {
    if (ball.onRamp) {
      const ramp = ball.onRamp.ramp;
      ball.onRamp.s += ball.onRamp.speed * dt;
      ball.onRamp.speed = Math.max(240, ball.onRamp.speed - 30 * dt);
      const lens = ramp._lens;
      const total = lens[lens.length - 1];
      if (ball.onRamp.s >= total) {
        const exit = ramp.exit;
        ball.x = exit.x;
        ball.y = exit.y;
        ball.vx = ramp.exitVx;
        ball.vy = ramp.exitVy;
        ball.onRamp = null;
      } else {
        const p = rampPointAt(ramp.points, lens, ball.onRamp.s);
        ball.x = p.x;
        ball.y = p.y;
      }
      return;
    }

    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    clampSpeed(ball, MAX_SPEED);

    for (const wall of this.table.walls) collideSegment(ball, wall);

    for (let i = 0; i < this.table.bumpers.length; i += 1) {
      const b = this.table.bumpers[i];
      const speedBefore = Math.hypot(ball.vx, ball.vy);
      if (collideCircle(ball, b.x, b.y, b.r, 1.0) && speedBefore > 120) {
        const nx = (ball.x - b.x) / (ball.r + b.r);
        const ny = (ball.y - b.y) / (ball.r + b.r);
        const kick = Math.max(760, speedBefore * 1.05);
        const jit = (this.rng() - 0.5) * 90;
        ball.vx = nx * kick - ny * jit;
        ball.vy = ny * kick + nx * jit;
        const pts = this.multiball ? PTS.bumperMulti : PTS.bumper;
        this.addScore(pts, b.x, b.y - 34);
        this.addBonusUnit();
        this.bumperFlash[i] = 0.18;
        this.events.push('bumper');
        this._sparks(b.x, b.y, '#ff7ab8', 8);
      }
    }

    for (const sling of this.table.slingshots) {
      if (this.slingCd[sling.name] > 0) continue;
      const seg = { x1: sling.x1, y1: sling.y1, x2: sling.x2, y2: sling.y2, r: 6, rest: 0.3 };
      if (collideSegment(ball, seg)) {
        ball.vx += sling.kx;
        ball.vy += sling.ky;
        this.slingCd[sling.name] = 0.15;
        this.slingFlash[sling.name] = 0.15;
        this.addScore(PTS.sling, (sling.x1 + sling.x2) / 2, (sling.y1 + sling.y2) / 2 - 14);
        this.addBonusUnit();
        this.events.push('sling');
      }
    }

    for (const t of this.table.targets) {
      if (this.targetsDown[t.id]) continue;
      if (collideSegment(ball, { x1: t.x, y1: t.y1, x2: t.x, y2: t.y2, r: 5, rest: 0.5 })) {
        this.targetsDown[t.id] = true;
        this.addScore(PTS.target, t.x + 26, (t.y1 + t.y2) / 2);
        this.addBonusUnit();
        this.events.push('target');
        this._sparks(t.x + 10, (t.y1 + t.y2) / 2, '#ff3860', 6);
        if (this.targetsDown.every(Boolean)) this._bankComplete();
      }
    }

    for (const side of ['left', 'right']) {
      const seg = this.flipperSegment(side);
      const px = side === 'left' ? FLIPPER_REST_X : FLIPPER_REST_X_R;
      collideMovingSegment(ball, seg, px, FLIPPER_Y, this.flippers[side].omega);
    }

    // Spinner: a pass through the gate spins it and scores.
    const sp = this.table.spinner;
    if (Math.abs(ball.x - sp.x) < 14 && Math.abs(ball.y - sp.y) < sp.half + 10 && Math.abs(ball.vy) > 90) {
      if (!ball._spun) {
        ball._spun = true;
        this.spinnerVel += ball.vy * 0.03;
        this.addScore(PTS.spinner, sp.x + 30, sp.y);
        this.events.push('spinner');
      }
    } else if (Math.abs(ball.x - sp.x) > 30 || Math.abs(ball.y - sp.y) > sp.half + 24) {
      ball._spun = false;
    }

    // Rollover lanes.
    if (this._laneGrace <= 0) {
      for (const lane of this.table.novaLanes) {
        if (!this.novaLit[lane.id] && ball.vy > 0 && Math.hypot(ball.x - lane.x, ball.y - lane.y) < 26) {
          this.novaLit[lane.id] = true;
          this.addScore(PTS.novaLane, lane.x, lane.y + 30);
          this.addBonusUnit();
          this.events.push('lane');
          if (this.skillWindow > 0) {
            this.skillWindow = 0;
            this.addScore(PTS.skill, lane.x, lane.y + 52);
            this.say('SKILL SHOT!');
            this.events.push('ramp');
          }
          if (this.novaLit.every(Boolean)) {
            this.addScore(PTS.novaSet, 300, 220);
            this.multiplier = Math.min(MAX_MULTIPLIER, this.multiplier + 1);
            this.novaLit = [false, false, false, false];
            this.say(`NOVA! MULTIPLIER x${this.multiplier}`);
            this.events.push('ramp');
          }
        }
      }
      for (const lane of this.table.sideLanes) {
        if (!this.sideLit[lane.id] && Math.hypot(ball.x - lane.x, ball.y - lane.y) < 26) {
          this.sideLit[lane.id] = true;
          this.addScore(PTS.sideLane, lane.x, lane.y - 24);
          this.addBonusUnit();
          this.events.push('lane');
          if (this.sideLit.every(Boolean)) {
            this.multiplier = Math.min(MAX_MULTIPLIER, this.multiplier + 1);
            this.sideLit = [false, false, false, false];
            this.say(`LANES LIT! MULTIPLIER x${this.multiplier}`);
            this.events.push('ramp');
          }
        }
      }
    }

    // Ramps: enter fast and moving up.
    for (const ramp of this.table.ramps) {
      if (!ramp._lens) ramp._lens = rampLengths(ramp.points);
      const d = Math.hypot(ball.x - ramp.entry.x, ball.y - ramp.entry.y);
      const speed = Math.hypot(ball.vx, ball.vy);
      if (d < 30 && speed > 450 && ball.vy < -150) {
        ball.onRamp = { ramp, s: 0, speed };
        this.rampChain = this.rampChainIn > 0 ? this.rampChain + 1 : 1;
        this.rampChainIn = 8;
        const pts = PTS.ramp + (this.rampChain - 1) * PTS.rampChain;
        this.addScore(pts, ramp.entry.x, ramp.entry.y - 30);
        this.addBonusUnit();
        this.say(`${ramp.name} +${pts * this.multiplier}`);
        this.events.push('ramp');
        break;
      }
    }

    // Resting in the plunger lane: settle the ball on its floor.
    if (ball.x > 528 && ball.y > 700) {
      if (Math.abs(ball.vy) < 80 && ball.y > 830) {
        ball.inLane = true;
        ball.x = PLUNGER_SPOT.x;
        ball.y = PLUNGER_SPOT.y;
        ball.vx = 0;
        ball.vy = 0;
      }
    } else if (ball.y > DRAIN_Y) {
      this._drainBall(ball);
    }
  }

  _collideBalls() {
    for (let i = 0; i < this.balls.length; i += 1) {
      for (let j = i + 1; j < this.balls.length; j += 1) {
        const a = this.balls[i];
        const b = this.balls[j];
        if (a.onRamp || b.onRamp) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = a.r + b.r;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          a.vx += vn * nx; a.vy += vn * ny;
          b.vx -= vn * nx; b.vy -= vn * ny;
        }
      }
    }
  }

  _bankComplete() {
    this.addScore(PTS.bank, 120, 430);
    this.targetResetIn = 1.0;
    if (!this.multiball) {
      this.multiball = true;
      const extra = this.spawnBall(false);
      extra.x = 300; extra.y = 120; extra.vx = 60; extra.vy = 320;
      this.say('MULTIBALL!');
      this.events.push('multiball');
    } else {
      this.say('BANK CLEAR! +2500');
      this.events.push('ramp');
    }
  }

  _drainBall(ball) {
    this.balls.splice(this.balls.indexOf(ball), 1);
    if (this.multiball && this.balls.length > 0) {
      if (this.balls.length === 1) this.multiball = false;
      return;
    }
    const bonus = this.bonusPool * this.multiplier;
    if (bonus > 0) {
      this.score += bonus;
      this.floaters.push({ x: 300, y: 700, text: `BONUS +${bonus}`, life: 1.4 });
    }
    this.bonusPool = 0;
    this.events.push('drain');
    if (this.saveTimer > 0) {
      this.say('BALL SAVED!');
      // The saved ball is the same ball, not a fresh one: its next plunge
      // gets no new save, so the save cannot chain forever.
      this.spawnBall(true, false);
      return;
    }
    this.ballsLeft -= 1;
    if (this.ballsLeft > 0) {
      this.say(`BALL ${BALLS_PER_GAME - this.ballsLeft + 1}`);
      this.spawnBall(true);
    }
  }

  _onAllDrained() {
    if (this.state !== 'playing') return;
    this.state = 'gameover';
    if (this.score > this.best) {
      this.best = this.score;
      try { window.localStorage.setItem(BEST_KEY, String(this.best)); } catch { /* no storage */ }
    }
    this.events.push('gameOver');
  }

  _sparks(x, y, color, n) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = 60 + this.rng() * 180;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: 0.5 + this.rng() * 0.3, color });
    }
  }
}
