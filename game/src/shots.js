// Neon Nova Pinball: deterministic screenshot scenes behind ?shot=start|play|end.
// Each scene plays the real rules forward from a fresh game for a fixed number
// of fixed steps, steered by a simple autopilot, so the frame is what a real
// game looks like and the same seed always gives the same frame.
import { STEP } from './game.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 26;
const END_LIMIT_SECONDS = 600;

/**
 * The autopilot: flip a flipper when a ball is falling toward it on that side,
 * and plunge when a ball is waiting in the lane. `skill` 1 flips well; 0 never
 * flips, so the balls drain and the game ends.
 */
function autopilot(game, skill) {
  const input = { left: false, right: false };
  if (skill <= 0) return input;
  for (const ball of game.balls) {
    if (ball.onRamp || ball.inLane) continue;
    if (ball.vy > 60 && ball.y > 640) {
      if (ball.x < 300 && ball.x > 120) input.left = true;
      if (ball.x >= 300 && ball.x < 480) input.right = true;
    }
  }
  return input;
}

function plungeIfWaiting(game, power) {
  const ball = game.balls.find((b) => b.inLane);
  if (ball && game.state === 'playing') game.plunge(power);
}

/** Step the game forward `seconds` of play with the autopilot. */
function playForward(game, seconds, skill, plungePower) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    plungeIfWaiting(game, plungePower);
    game.step(STEP, autopilot(game, skill));
    if (game.state === 'gameover') break;
  }
}

/**
 * Set `game` to the named scene and return the screen to draw over it.
 * start: title screen after a few seconds of attract play behind it.
 * play: a live game, mid-rally, with score on the board.
 * end: the game-over screen after three drained balls.
 */
export function stageShot(name, game) {
  game.startGame();
  if (name !== 'play' && name !== 'end') {
    playForward(game, START_SECONDS, 1, 0.85);
    game.state = 'title';
    game.message = { text: '', timer: 0 };
    return 'title';
  }
  if (name === 'play') {
    playForward(game, PLAY_SECONDS, 1, 0.85);
    if (game.state === 'gameover') {
      game.startGame();
      playForward(game, 12, 1, 0.85);
    }
    return 'playing';
  }
  // end: a careless pilot that never flips, so all three balls drain.
  playForward(game, END_LIMIT_SECONDS, 0, 0.85);
  if (game.state !== 'gameover') {
    game.state = 'gameover';
    if (game.score > game.best) game.best = game.score;
  }
  return 'gameover';
}
