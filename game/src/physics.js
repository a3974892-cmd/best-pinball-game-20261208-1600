// Circle physics helpers: a ball is a point with a radius; the table is segments
// and circles. Everything here is pure math, no game state, so it can be tested
// on its own. Collisions resolve by pushing the ball out and reflecting the
// velocity component along the contact normal, with a restitution factor.

/** Squared distance from point (px,py) to segment (x1,y1)-(x2,y2); also returns the closest point. */
export function closestOnSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  const ddx = px - cx;
  const ddy = py - cy;
  return { x: cx, y: cy, t, dist2: ddx * ddx + ddy * ddy };
}

/**
 * Collide a ball with a static segment. The segment may carry its own
 * restitution and a tangential "kick" (slingshots). Returns true on contact.
 * `ball` is {x, y, vx, vy, r}. `seg` is {x1,y1,x2,y2,rest,kickX,kickY}.
 */
export function collideSegment(ball, seg) {
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const minDist = ball.r + (seg.r ?? 0);
  if (c.dist2 >= minDist * minDist) return false;
  let dist = Math.sqrt(c.dist2);
  let nx;
  let ny;
  if (dist < 1e-6) {
    // Centre exactly on the segment: push along the segment normal.
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy) || 1;
    nx = -dy / len;
    ny = dx / len;
    dist = 0;
  } else {
    nx = (ball.x - c.x) / dist;
    ny = (ball.y - c.y) / dist;
  }
  ball.x = c.x + nx * minDist;
  ball.y = c.y + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const rest = seg.rest ?? 0.35;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  if (seg.kickX || seg.kickY) {
    ball.vx += seg.kickX ?? 0;
    ball.vy += seg.kickY ?? 0;
  }
  return true;
}

/**
 * Collide a ball with a moving segment (a flipper): the contact point moves with
 * angular velocity `omega` around the pivot (px,py), so the ball picks up the
 * surface speed. Returns true on contact.
 */
export function collideMovingSegment(ball, seg, px, py, omega) {
  const c = closestOnSegment(ball.x, ball.y, seg.x1, seg.y1, seg.x2, seg.y2);
  const minDist = ball.r + (seg.r ?? 0);
  if (c.dist2 >= minDist * minDist) return false;
  let dist = Math.sqrt(c.dist2);
  let nx;
  let ny;
  if (dist < 1e-6) {
    const dx = seg.x2 - seg.x1;
    const dy = seg.y2 - seg.y1;
    const len = Math.hypot(dx, dy) || 1;
    nx = -dy / len;
    ny = dx / len;
    dist = 0;
  } else {
    nx = (ball.x - c.x) / dist;
    ny = (ball.y - c.y) / dist;
  }
  ball.x = c.x + nx * minDist;
  ball.y = c.y + ny * minDist;
  // Surface velocity at the contact point: omega x r from the pivot.
  const rx = c.x - px;
  const ry = c.y - py;
  const svx = -omega * ry;
  const svy = omega * rx;
  const rvx = ball.vx - svx;
  const rvy = ball.vy - svy;
  const vn = rvx * nx + rvy * ny;
  if (vn < 0) {
    const rest = seg.rest ?? 0.2;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    // A rising flipper adds its own upward shove so shots feel snappy.
    if (omega !== 0) {
      ball.vx += svx * 0.35;
      ball.vy += svy * 0.35;
    }
  }
  return true;
}

/** Collide a ball with a static circle (a pop bumper post). Returns true on contact. */
export function collideCircle(ball, cx, cy, cr, rest = 0.4) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  const minDist = ball.r + cr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return false;
  const dist = Math.sqrt(d2);
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = cx + nx * minDist;
  ball.y = cy + ny * minDist;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
  }
  return true;
}

/** Clamp a ball's speed so a long fall down the table never goes supersonic. */
export function clampSpeed(ball, max) {
  const s2 = ball.vx * ball.vx + ball.vy * ball.vy;
  if (s2 > max * max) {
    const s = Math.sqrt(s2);
    ball.vx = (ball.vx / s) * max;
    ball.vy = (ball.vy / s) * max;
  }
}
