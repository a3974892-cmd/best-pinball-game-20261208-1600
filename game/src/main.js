// Neon Nova Pinball: bootstrap. Fixed-step loop at 240 Hz, sound cues drained
// from the game each frame, and the ?shot= / ?seed= hooks the screenshots use:
//   ?shot=start|play|end&seed=1  stages a deterministic scene and draws one frame.
//   ?seed=N                      starts a game with that random seed.
import { Game, STEP } from './game.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot') || '';

const canvas = document.getElementById('game');
const game = new Game(seed);
const renderer = new Renderer(canvas);
const sounds = new SoundBank();

function playCues() {
  for (const cue of game.events.splice(0)) {
    if (typeof sounds[cue] === 'function') sounds[cue]();
  }
}

const input = new Input(canvas, {
  onUnlock: () => sounds.unlock(),
  onStart: () => {
    if (game.state === 'title' || game.state === 'gameover') game.startGame();
  },
  onPlunge: (power) => game.plunge(power),
  onPause: () => {
    if (game.state === 'playing') game.paused = !game.paused;
  },
  onMute: () => sounds.toggleMute(),
});

renderer.fit();
window.addEventListener('resize', () => renderer.fit());

if (shot) {
  // Screenshot mode: stage the scene deterministically, draw once, stop.
  stageShot(shot, game);
  renderer.draw(game);
  document.title = `Neon Nova Pinball — ${shot}`;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    // Plunger charge is tracked by the input; mirror it into the game.
    game.plungerCharging = input.plungerHeld && game.balls.some((b) => b.inLane);
    if (game.plungerCharging) {
      game.plungerPower = Math.min(1, game.plungerPower + dt / 1.1);
    } else {
      game.plungerPower = 0;
    }
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 200) {
      game.step(STEP, input);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 200) acc = 0;
    playCues();
    renderer.draw(game);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
