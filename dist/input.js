// Ashward Rebindable Input Manager (Keyboard + Mouse Buttons + Gamepad)
// Persists custom keybinds to localStorage and supplies live key labels for HUD & Dojo prompts.

const STORAGE_KEY = 'ashward_keybinds_v1';

export const ACTION_DEFS = [
  { id: 'left',  label: 'Move Left',               bit: 1   },
  { id: 'right', label: 'Move Right',              bit: 2   },
  { id: 'up',    label: 'Aim Up / Sky Cleave',     bit: 128 },
  { id: 'down',  label: 'Aim Down / Pogo / Ward',  bit: 256 },
  { id: 'jump',  label: 'Jump',                    bit: 4   },
  { id: 'slash', label: 'Slash / Hold = Charge',   bit: 8   },
  { id: 'parry', label: 'Parry / Spell Reflect',   bit: 16  },
  { id: 'dash',  label: 'Phase-Dash',              bit: 32  },
  { id: 'art',   label: 'Arcane Art (25 Mana)',    bit: 64  },
  { id: 'ult',   label: 'Astral Ultimate (75 Mana)', bit: 512 },
];

export const PRESETS = {
  mouse_wasd: {
    name: 'Mouse + WASD (Default)',
    binds: {
      left:  ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      up:    ['KeyW', 'ArrowUp'],
      down:  ['KeyS', 'ArrowDown'],
      jump:  ['Space', 'KeyW'],
      slash: ['Mouse0', 'KeyJ'],
      parry: ['Mouse2', 'KeyK'],
      dash:  ['ShiftLeft', 'KeyL'],
      art:   ['KeyE', 'KeyI'],
      ult:   ['KeyQ', 'KeyU'],
    },
  },
  kb_jkl: {
    name: 'Keyboard (WASD + JKL)',
    binds: {
      left:  ['KeyA', 'ArrowLeft'],
      right: ['KeyD', 'ArrowRight'],
      up:    ['KeyW', 'ArrowUp'],
      down:  ['KeyS', 'ArrowDown'],
      jump:  ['Space', 'KeyW'],
      slash: ['KeyJ', 'Mouse0'],
      parry: ['KeyK', 'Mouse2'],
      dash:  ['KeyL', 'ShiftLeft'],
      art:   ['KeyI', 'KeyE'],
      ult:   ['KeyU', 'KeyQ'],
    },
  },
  kb_zxc: {
    name: 'Keyboard (Arrows + ZXC)',
    binds: {
      left:  ['ArrowLeft', 'KeyA'],
      right: ['ArrowRight', 'KeyD'],
      up:    ['ArrowUp', 'KeyW'],
      down:  ['ArrowDown', 'KeyS'],
      jump:  ['Space', 'ArrowUp'],
      slash: ['KeyZ', 'Mouse0'],
      parry: ['KeyX', 'Mouse2'],
      dash:  ['KeyC', 'ShiftLeft'],
      art:   ['KeyV', 'KeyI'],
      ult:   ['KeyA', 'KeyQ'],
    },
  },
};

export function formatCode(code) {
  if (!code) return '—';
  const map = {
    Mouse0: 'LMB',
    Mouse1: 'MMB',
    Mouse2: 'RMB',
    Mouse3: 'MB4',
    Mouse4: 'MB5',
    Space: 'SPACE',
    ShiftLeft: 'L-SHIFT',
    ShiftRight: 'R-SHIFT',
    ControlLeft: 'L-CTRL',
    ControlRight: 'R-CTRL',
    AltLeft: 'L-ALT',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Enter: 'ENTER',
    Backquote: '`',
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.toUpperCase();
}

export class InputManager {
  constructor() {
    this.binds = this._load();
    this.down = new Set();
    this.latched = new Set();
    this.captureCallback = null;
  }

  _cloneBinds(src) {
    const out = {};
    for (const def of ACTION_DEFS) {
      out[def.id] = [...(src[def.id] || [null, null])];
    }
    return out;
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.slash && parsed.parry) {
          return this._cloneBinds(parsed);
        }
      }
    } catch (_) {}
    return this._cloneBinds(PRESETS.mouse_wasd.binds);
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.binds));
    } catch (_) {}
  }

  applyPreset(key) {
    const p = PRESETS[key];
    if (!p) return;
    this.binds = this._cloneBinds(p.binds);
    this.save();
  }

  setBind(actionId, slotIdx, code) {
    if (!this.binds[actionId]) return;
    this.binds[actionId][slotIdx] = code;
    this.save();
  }

  clearBind(actionId, slotIdx) {
    if (!this.binds[actionId]) return;
    this.binds[actionId][slotIdx] = null;
    this.save();
  }

  startCapture(cb) {
    this.captureCallback = cb;
  }

  cancelCapture() {
    this.captureCallback = null;
  }

  handleKeyDown(code) {
    if (this.captureCallback) {
      if (code === 'Escape') {
        const cb = this.captureCallback;
        this.captureCallback = null;
        cb(null);
        return true;
      }
      const cb = this.captureCallback;
      this.captureCallback = null;
      cb(code);
      return true;
    }
    this.down.add(code);
    this.latched.add(code);
    return false;
  }

  handleKeyUp(code) {
    this.down.delete(code);
  }

  handleMouseDown(button, isPlaying) {
    const code = `Mouse${button}`;
    if (this.captureCallback) {
      const cb = this.captureCallback;
      this.captureCallback = null;
      cb(code);
      return true;
    }
    if (isPlaying) {
      this.down.add(code);
      this.latched.add(code);
    }
    return false;
  }

  handleMouseUp(button) {
    this.down.delete(`Mouse${button}`);
  }

  clearAll() {
    this.down.clear();
    this.latched.clear();
  }

  getPrimaryLabels() {
    const labels = {};
    for (const def of ACTION_DEFS) {
      const pair = this.binds[def.id] || [];
      labels[def.id] = formatCode(pair[0] || pair[1]);
    }
    return labels;
  }

  pollBits() {
    let bits = 0;
    for (const def of ACTION_DEFS) {
      const pair = this.binds[def.id];
      if (!pair) continue;
      const a = pair[0], b = pair[1];
      if ((a && (this.down.has(a) || this.latched.has(a))) || (b && (this.down.has(b) || this.latched.has(b)))) {
        bits |= def.bit;
      }
    }
    this.latched.clear();
    // Standard Gamepad polling
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (ax < -0.35 || pad.buttons[14]?.pressed) bits |= 1;
      if (ax > 0.35  || pad.buttons[15]?.pressed) bits |= 2;
      if (ay < -0.45 || pad.buttons[12]?.pressed) bits |= 128;
      if (ay > 0.45  || pad.buttons[13]?.pressed) bits |= 256;
      if (pad.buttons[0]?.pressed) bits |= 4;   // A / Cross -> Jump
      if (pad.buttons[2]?.pressed) bits |= 8;   // X / Square -> Slash
      if (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) bits |= 16; // LB/RB -> Parry
      if (pad.buttons[1]?.pressed || pad.buttons[7]?.pressed) bits |= 32; // B/RT -> Dash
      if (pad.buttons[3]?.pressed) bits |= 64;  // Y / Triangle -> Art
      if (pad.buttons[6]?.pressed) bits |= 512; // LT -> Ultimate
    }
    return bits;
  }
}
