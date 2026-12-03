const CODE_TO_SLOT = {
  Digit1: 0, Numpad1: 0,
  Digit2: 1, Numpad2: 1,
  Digit3: 2, Numpad3: 2,
  Digit4: 3, Numpad4: 3,
  Digit5: 4, Numpad5: 4,
  Digit6: 5, Numpad6: 5,
  Digit7: 6, Numpad7: 6,
  Digit8: 7, Numpad8: 7,
  Digit9: 8, Numpad9: 8,
  Digit0: 9, Numpad0: 9
};

// Fallback character map when KeyboardEvent.code is unavailable (supports Thai Kedmanee unshifted keys)
const KEY_TO_SLOT = {
  '1': 0, 'ๅ': 0,
  '2': 1, '/': 1,
  '3': 2, '-': 2,
  '4': 3, 'ภ': 3,
  '5': 4, 'ถ': 4,
  '6': 5, 'ุ': 5,
  '7': 6, 'ึ': 6,
  '8': 7, 'ค': 7,
  '9': 8, 'ต': 8,
  '0': 9, 'จ': 9
};

const ARROW_TO_DIR = {
  ArrowUp: 0,
  ArrowDown: 1,
  ArrowLeft: 2,
  ArrowRight: 3
};

/**
 * InputManager.js
 * Handles keyboard triggers for 10 Guardian slots (Keys 1 to 0), Arrow keys for QTE, and Pause (Space).
 * Supports keydown/keyup for Hold-to-Charge animals and is layout-independent via KeyboardEvent.code.
 */
export class InputManager {
  constructor(onSlotDown, onTogglePause, onSlotUp = null, onToggleSpeed = null, onDirectionDown = null) {
    this.onSlotDown = onSlotDown;
    this.onTogglePause = onTogglePause;
    this.onSlotUp = onSlotUp;
    this.onToggleSpeed = onToggleSpeed;
    this.onDirectionDown = onDirectionDown;
    this.heldSlots = new Set();
    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.releaseAllHeld.bind(this);
  }

  init() {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    this.releaseAllHeld();
  }

  releaseAllHeld() {
    for (const slotIndex of this.heldSlots) {
      if (this.onSlotUp) this.onSlotUp(slotIndex);
    }
    this.heldSlots.clear();
  }

  _resolveSlotIndex(e) {
    const code = e.code;
    if (code && Object.prototype.hasOwnProperty.call(CODE_TO_SLOT, code)) {
      return CODE_TO_SLOT[code];
    }
    const key = e.key;
    if (key && Object.prototype.hasOwnProperty.call(KEY_TO_SLOT, key)) {
      return KEY_TO_SLOT[key];
    }
    return undefined;
  }

  handleKeyDown(e) {
    // Allow browser shortcuts (e.g., Cmd+R, Ctrl+1) and typing inside form fields
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA' || e.target.isContentEditable)) {
      return;
    }

    const dirIndex = ARROW_TO_DIR[e.code || e.key];
    if (dirIndex !== undefined) {
      e.preventDefault();
      if (e.repeat) return;
      if (this.onDirectionDown) {
        this.onDirectionDown(dirIndex);
      }
      return;
    }

    const slotIndex = this._resolveSlotIndex(e);
    if (slotIndex !== undefined) {
      e.preventDefault();
      // Ignore OS key-repeat so hold-to-charge & rapid-mash count genuine presses
      if (e.repeat) return;
      this.heldSlots.add(slotIndex);
      if (this.onSlotDown) {
        this.onSlotDown(slotIndex);
      }
      return;
    }

    if (e.code === 'Space' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      if (this.onTogglePause) {
        this.onTogglePause();
      }
      return;
    }

    if (e.code === 'KeyF' || e.code === 'Tab' || e.key === 'f' || e.key === 'F' || e.key === 'ด') {
      e.preventDefault();
      if (e.repeat) return;
      if (this.onToggleSpeed) {
        this.onToggleSpeed();
      }
    }
  }

  handleKeyUp(e) {
    const slotIndex = this._resolveSlotIndex(e);
    if (slotIndex !== undefined && this.heldSlots.has(slotIndex)) {
      this.heldSlots.delete(slotIndex);
      if (this.onSlotUp) {
        this.onSlotUp(slotIndex);
      }
    }
  }
}

