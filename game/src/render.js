// Neon Nova Pinball: everything on screen. The canvas is 600 x 960: a 60px HUD
// strip, then the 600 x 900 table translated down by HUD_H. All drawing is
// plain canvas 2D, no images, so the game needs no assets at all.
import { TABLE_W, TABLE_H, HUD_H, COLORS, FLIPPER_R } from './config.js';
import { PLUNGER_SPOT } from './table.js';

const W = TABLE_W;
const H = TABLE_H + HUD_H;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function glowText(ctx, text, x, y, font, color, glow = '#3df2ff') {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    let seed = 1234567;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    for (let i = 0; i < 90; i += 1) {
      this.stars.push({ x: rnd() * W, y: rnd() * TABLE_H, r: rnd() * 1.6 + 0.4, a: 0.25 + rnd() * 0.6 });
    }
  }

  fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.canvas.style.width = `${Math.round(W * scale)}px`;
    this.canvas.style.height = `${Math.round(H * scale)}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(game) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, W, H);
    this._drawBackground(ctx);
    this._drawHud(ctx, game);
    ctx.save();
    ctx.translate(0, HUD_H);
    this._drawTable(ctx, game);
    this._drawRamps(ctx, game);
    this._drawFeatures(ctx, game);
    this._drawFlippers(ctx, game);
    this._drawBalls(ctx, game);
    this._drawParticles(ctx, game);
    this._drawFloaters(ctx, game);
    this._drawMessage(ctx, game);
    ctx.restore();
    if (game.state === 'title') this._drawTitle(ctx, game);
    else if (game.state === 'gameover') this._drawGameOver(ctx, game);
    else if (game.paused) this._drawPaused(ctx);
  }

  _drawBackground(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0e24');
    g.addColorStop(1, COLORS.bg);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  _drawHud(ctx, game) {
    ctx.fillStyle = '#0a0e24';
    ctx.fillRect(0, 0, W, HUD_H);
    ctx.strokeStyle = COLORS.tableEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HUD_H - 1);
    ctx.lineTo(W, HUD_H - 1);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SCORE', 16, 14);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText(game.score.toLocaleString('en-US'), 16, 38);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('BEST', W / 2, 14);
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(game.best.toLocaleString('en-US'), W / 2, 38);
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('BALL', W - 92, 14);
    for (let i = 0; i < game.ballsLeft; i += 1) {
      ctx.beginPath();
      ctx.arc(W - 92 + i * 18, 38, 6, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.ball;
      ctx.fill();
    }
    ctx.fillStyle = game.multiplier > 1 ? COLORS.gold : COLORS.textDim;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`x${game.multiplier}`, W - 16, 38);
    if (game.saveTimer > 0 && game.state === 'playing') {
      ctx.fillStyle = COLORS.gold;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`BALL SAVE ${Math.ceil(game.saveTimer)}`, W / 2, 56);
    }
  }

  _drawTable(ctx, game) {
    // Table body.
    const g = ctx.createRadialGradient(300, 320, 60, 300, 450, 620);
    g.addColorStop(0, '#141a44');
    g.addColorStop(1, COLORS.table);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(36, 150);
    ctx.arc(300, 429.3, 384.3, (-133.4 * Math.PI) / 180, (-46.6 * Math.PI) / 180, false);
    ctx.lineTo(564, 800);
    ctx.lineTo(388, 806);
    ctx.lineTo(212, 806);
    ctx.lineTo(36, 800);
    ctx.closePath();
    ctx.fill();
    // Starfield.
    for (const s of this.stars) {
      ctx.globalAlpha = s.a;
      ctx.fillStyle = '#cfe9ff';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;
    // Orbit rings for decoration.
    ctx.strokeStyle = 'rgba(61,242,255,0.10)';
    ctx.lineWidth = 1.5;
    for (const r of [150, 210, 270]) {
      ctx.beginPath();
      ctx.arc(300, 430, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Rails: every wall as a glowing rail.
    ctx.lineCap = 'round';
    for (const w of game.table.walls) {
      ctx.strokeStyle = COLORS.railDim;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.rail;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();
    }
    // Drain marker between the flippers.
    ctx.fillStyle = COLORS.drain;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('▼ DRAIN ▼', 300, 872);
  }

  _drawRamps(ctx, game) {
    for (const ramp of game.table.ramps) {
      ctx.strokeStyle = 'rgba(123,92,255,0.35)';
      ctx.lineWidth = 16;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ramp.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = COLORS.rampEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ramp.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.fillStyle = COLORS.ramp;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      // Label each ramp on its own side (point 3 of the path), not at the
      // shared top, so the two names never stack on each other.
      const label = ramp.points[3];
      ctx.fillText(ramp.name, label.x, label.y - 14);
    }
  }

  _drawFeatures(ctx, game) {
    const t = game.table;
    // NOVA lane lights.
    for (const lane of t.novaLanes) {
      const lit = game.novaLit[lane.id];
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, 15, 0, Math.PI * 2);
      ctx.fillStyle = lit ? COLORS.laneLit : COLORS.laneDark;
      if (lit) { ctx.shadowColor = COLORS.laneLit; ctx.shadowBlur = 16; }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = lit ? '#201505' : COLORS.textDim;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.letter, lane.x, lane.y + 0.5);
    }
    // Side lane lights.
    for (const lane of t.sideLanes) {
      const lit = game.sideLit[lane.id];
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = lit ? COLORS.laneLit : COLORS.laneDark;
      if (lit) { ctx.shadowColor = COLORS.laneLit; ctx.shadowBlur = 12; }
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    // Pop bumpers.
    for (let i = 0; i < t.bumpers.length; i += 1) {
      const b = t.bumpers[i];
      const flashing = game.bumperFlash[i] > 0;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 4, 0, Math.PI * 2);
      ctx.fillStyle = '#1a1030';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fillStyle = flashing ? COLORS.bumperLit : COLORS.bumperCap;
      if (flashing) { ctx.shadowColor = COLORS.bumperLit; ctx.shadowBlur = 22; }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.bumperRing;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r - 10, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    // Drop targets.
    for (const target of t.targets) {
      const down = game.targetsDown[target.id];
      ctx.fillStyle = down ? COLORS.targetDown : COLORS.target;
      if (!down) { ctx.shadowColor = COLORS.target; ctx.shadowBlur = 10; }
      roundRect(ctx, target.x - 4, target.y1, 10, target.y2 - target.y1, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = COLORS.textDim;
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BANK', 52, 340);
    // Slingshots.
    for (const sling of t.slingshots) {
      ctx.beginPath();
      sling.body.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = game.slingFlash[sling.name] > 0 ? '#ffd166' : '#2a1a08';
      if (game.slingFlash[sling.name] > 0) { ctx.shadowColor = COLORS.sling; ctx.shadowBlur = 14; }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = COLORS.sling;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    // Spinner.
    const sp = t.spinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(game.spinnerAngle);
    ctx.fillStyle = COLORS.spinner;
    ctx.shadowColor = COLORS.spinner;
    ctx.shadowBlur = 8;
    roundRect(ctx, -3, -sp.half, 6, sp.half * 2, 3);
    ctx.fill();
    ctx.restore();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#eaf2ff';
    ctx.fill();
    // Plunger gauge while charging, and the launch hint.
    const laneBall = game.balls.find((b) => b.inLane);
    if (laneBall && game.state === 'playing') {
      ctx.fillStyle = COLORS.textDim;
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOLD SPACE — RELEASE TO LAUNCH', 300, 660);
      if (game.plungerCharging) {
        const p = game.plungerPower;
        ctx.fillStyle = '#1a1030';
        roundRect(ctx, PLUNGER_SPOT.x - 8, 700, 16, 130, 6);
        ctx.fill();
        ctx.fillStyle = p > 0.75 ? COLORS.drain : p > 0.45 ? COLORS.gold : COLORS.rail;
        const h = 130 * p;
        roundRect(ctx, PLUNGER_SPOT.x - 8, 700 + 130 - h, 16, h, 6);
        ctx.fill();
      }
    }
  }

  _drawFlippers(ctx, game) {
    for (const side of ['left', 'right']) {
      const seg = game.flipperSegment(side);
      ctx.strokeStyle = COLORS.flipperEdge;
      ctx.lineWidth = FLIPPER_R * 2 + 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.strokeStyle = COLORS.flipper;
      ctx.lineWidth = FLIPPER_R * 2;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(seg.x1, seg.y1, FLIPPER_R - 1, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.flipperEdge;
      ctx.fill();
    }
  }

  _drawBalls(ctx, game) {
    for (const ball of game.balls) {
      const onRamp = !!ball.onRamp;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r + (onRamp ? 2 : 0), 0, Math.PI * 2);
      ctx.fillStyle = COLORS.ballCore;
      if (onRamp) { ctx.shadowColor = COLORS.ramp; ctx.shadowBlur = 18; }
      else { ctx.shadowColor = '#9fd8ff'; ctx.shadowBlur = 8; }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(ball.x - 2.5, ball.y - 2.5, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
    }
  }

  _drawParticles(ctx, game) {
    for (const p of game.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  _drawFloaters(ctx, game) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of game.floaters) {
      ctx.globalAlpha = Math.min(1, f.life * 2);
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(f.text, f.x, f.y - (0.9 - f.life) * 30);
    }
    ctx.globalAlpha = 1;
  }

  _drawMessage(ctx, game) {
    if (game.message.timer > 0) {
      ctx.globalAlpha = Math.min(1, game.message.timer);
      glowText(ctx, game.message.text, 300, 560, 'bold 26px system-ui, sans-serif', COLORS.gold, COLORS.gold);
      ctx.globalAlpha = 1;
    }
  }

  _drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(4,6,16,0.72)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, 'NEON NOVA', W / 2, 300, 'bold 64px system-ui, sans-serif', '#ffffff', '#ff2e88');
    glowText(ctx, 'P I N B A L L', W / 2, 360, 'bold 28px system-ui, sans-serif', COLORS.rail, COLORS.rail);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Light NOVA, clear the bank, ride the loops —', W / 2, 440);
    ctx.fillText('and keep the ball out of the drain.', W / 2, 466);
    ctx.fillStyle = COLORS.textDim;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Z / ←  left flipper      /  or  →  right flipper', W / 2, 540);
    ctx.fillText('Hold SPACE to charge the plunger, release to launch', W / 2, 566);
    ctx.fillText('Mouse: click left / right half to flip  •  P pause  •  M mute', W / 2, 592);
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO PLAY', W / 2, 660);
    if (game.best > 0) {
      ctx.fillStyle = COLORS.textDim;
      ctx.font = '15px system-ui, sans-serif';
      ctx.fillText(`Best score: ${game.best.toLocaleString('en-US')}`, W / 2, 700);
    }
  }

  _drawGameOver(ctx, game) {
    ctx.fillStyle = 'rgba(4,6,16,0.78)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, 'GAME OVER', W / 2, 330, 'bold 56px system-ui, sans-serif', '#ffffff', '#ff3860');
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`Score  ${game.score.toLocaleString('en-US')}`, W / 2, 420);
    ctx.fillStyle = game.score >= game.best && game.score > 0 ? COLORS.gold : COLORS.textDim;
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(
      game.score >= game.best && game.score > 0 ? '★ New best score! ★' : `Best  ${game.best.toLocaleString('en-US')}`,
      W / 2, 462,
    );
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO PLAY AGAIN', W / 2, 540);
  }

  _drawPaused(ctx) {
    ctx.fillStyle = 'rgba(4,6,16,0.6)';
    ctx.fillRect(0, 0, W, H);
    glowText(ctx, 'PAUSED', W / 2, H / 2, 'bold 44px system-ui, sans-serif', COLORS.text, COLORS.rail);
  }
}
