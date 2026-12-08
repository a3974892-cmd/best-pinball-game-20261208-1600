// Neon Nova Pinball: keyboard and mouse input. Flippers are held, not tapped:
// the game reads `left` / `right` every step. The plunger is charged while
// Space is held and fires on release. Mouse: left half flips left, right half
// flips right, and a click starts the game from the title screen.
export class Input {
  constructor(canvas, hooks) {
    this.left = false;
    this.right = false;
    this.plungerHeld = false;
    this.hooks = hooks; // {onStart, onPlunge(power), onPause, onMute, onUnlock}
    this._chargeStart = 0;
    this._spaceDown = false;

    window.addEventListener('keydown', (e) => this._key(e, true));
    window.addEventListener('keyup', (e) => this._key(e, false));
    canvas.addEventListener('mousedown', (e) => this._down(e));
    window.addEventListener('mouseup', (e) => this._up(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  _key(e, down) {
    const k = e.key;
    if (k === 'z' || k === 'Z' || k === 'ArrowLeft') {
      this.left = down;
      e.preventDefault();
    } else if (k === '/' || k === 'ArrowRight') {
      this.right = down;
      e.preventDefault();
    } else if (k === ' ') {
      if (down && !this._spaceDown) {
        this._spaceDown = true;
        this.plungerHeld = true;
        this._chargeStart = performance.now();
        this.hooks.onUnlock?.();
      } else if (!down && this._spaceDown) {
        this._spaceDown = false;
        this.plungerHeld = false;
        const power = Math.min(1, (performance.now() - this._chargeStart) / 1100);
        this.hooks.onPlunge?.(power);
      }
      e.preventDefault();
    } else if (down && (k === 'Enter' || k === 'p' || k === 'P' || k === 'm' || k === 'M')) {
      if (k === 'Enter') this.hooks.onStart?.();
      else if (k === 'p' || k === 'P') this.hooks.onPause?.();
      else this.hooks.onMute?.();
    }
    if (down) this.hooks.onUnlock?.();
  }

  _down(e) {
    this.hooks.onUnlock?.();
    const rect = e.target.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    if (x < 0.5) this.left = true;
    else this.right = true;
    this._mouseSide = x < 0.5 ? 'left' : 'right';
    this.hooks.onStart?.();
  }

  _up() {
    if (this._mouseSide === 'left') this.left = false;
    if (this._mouseSide === 'right') this.right = false;
    this._mouseSide = null;
  }
}
