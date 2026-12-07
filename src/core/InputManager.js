import { bus } from './EventBus.js';

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.touch = {
      accel: false,
      brake: false,
      left: false,
      right: false,
      drift: false,
    };
    this._bindKeyboard();
    this._bindTouchButtons();
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
          e.preventDefault();
        }
      }
      const firstPress = !this.keys.has(code);
      this.keys.add(code);
      if (firstPress) {
        bus.emit('input:keydown', { code, key: e.key });
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      Object.keys(this.touch).forEach((k) => { this.touch[k] = false; });
    });
  }

  _bindTouchButtons() {
    const container = document.getElementById('touch-controls');
    if (!container) return;

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) container.classList.add('visible');

    container.querySelectorAll('button[data-touch]').forEach((btn) => {
      const action = btn.dataset.touch;
      const setState = (val) => (e) => {
        e.preventDefault();
        this.touch[action] = val;
      };
      btn.addEventListener('touchstart', setState(true), { passive: false });
      btn.addEventListener('touchend', setState(false), { passive: false });
      btn.addEventListener('touchcancel', setState(false), { passive: false });
      btn.addEventListener('mousedown', setState(true));
      btn.addEventListener('mouseup', setState(false));
      btn.addEventListener('mouseleave', setState(false));
    });
  }

  getDriveControls() {
    const forward = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touch.accel;
    const backward = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touch.brake;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touch.left;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touch.right;
    const handbrake = this.keys.has('Space') || this.touch.drift;
    const boost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    return {
      throttle: (forward ? 1 : 0) - (backward ? 1 : 0),
      steer: (left ? 1 : 0) - (right ? 1 : 0),
      handbrake,
      boost,
    };
  }
}
