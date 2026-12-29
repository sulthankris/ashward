// Ashward Browser Host — Native Blood WASM Runtime + Keyboard/Gamepad Input + 60Hz Fixed Step
import { AshwardAudio } from './audio.js';
import { AshwardRenderer, DOJO_LESSONS } from './renderer.js';

const SNAP_LEN = 576;

// Input bits matching src/types.blood
const IN_LEFT  = 1;
const IN_RIGHT = 2;
const IN_JUMP  = 4;
const IN_SLASH = 8;
const IN_PARRY = 16;
const IN_DASH  = 32;
const IN_ART   = 64;
const IN_UP    = 128;
const IN_DOWN  = 256;
const IN_ULT   = 512;

class AshwardApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new AshwardRenderer(this.canvas);
    this.audio = new AshwardAudio();
    this.keys = new Set();
    this.ex = null;
    this.mem = null;
    this.handle = 0n;
    this.snapPtr = 0;
    this.currentBoss = 4; // Start in Dojo!
    this.currentRush = 2;
    this.slowMo = false;
    this.paused = false;
    this.lastTime = 0;
    this.accum = 0;
    this.prevTrack = -1;
  }

  async init() {
    const statusEl = document.getElementById('wasm-status');
    try {
      const imports = {
        env: {
          // Blood runtime minimal WASM host stubs if referenced
          emscripten_notify_memory_growth: () => {},
        },
        wasi_snapshot_preview1: {
          fd_write: () => 0,
          proc_exit: () => {},
          random_get: (ptr, len) => {
            if (this.mem) {
              const view = new Uint8Array(this.mem.buffer, ptr >>> 0, len >>> 0);
              crypto.getRandomValues(view);
            }
            return 0;
          },
          clock_time_get: () => 0,
        },
      };

      let result;
      const resp = await fetch('./ashward.wasm');
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ashward.wasm`);
      const bytes = await resp.arrayBuffer();
      result = await WebAssembly.instantiate(bytes, imports);

      this.ex = result.instance.exports;
      this.mem = this.ex.memory;
      if (typeof this.ex.__wasm_call_ctors === 'function') {
        this.ex.__wasm_call_ctors();
      }
      this.snapPtr = this.ex.blood_alloc(SNAP_LEN * 4, 16) >>> 0;
      this.handle = this.ex.game_init(4, 2); // Start in Sanctuary Dojo

      if (statusEl) statusEl.textContent = 'BLOOD WASM · 60HZ';
      this._bindInputs();
      this._bindUi();
      this._syncModeUi();

      // Render initial frame immediately
      const snap = this._readSnap(true);
      this.renderer.render(snap, this.slowMo);

      this.lastTime = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    } catch (err) {
      console.error(err);
      if (statusEl) {
        statusEl.textContent = `WASM LOAD ERROR: ${err.message}`;
        statusEl.style.color = '#f87171';
      }
    }
  }

  _readSnap(snapshotOnly = false, inputBits = 0) {
    if (snapshotOnly) {
      this.ex.game_snapshot(this.handle, this.snapPtr, SNAP_LEN);
    } else {
      this.ex.game_step(this.handle, inputBits, this.snapPtr, SNAP_LEN);
    }
    return new Int32Array(this.mem.buffer, this.snapPtr, SNAP_LEN);
  }

  startMode(bossIdx, rushMode) {
    this.audio.unlock();
    this.currentBoss = bossIdx;
    this.currentRush = rushMode;
    this.ex.game_reset(this.handle, bossIdx, rushMode);
    this._syncModeUi();
    this.audio.setTrack(bossIdx, 1);
    this.canvas.focus();
  }

  dojoCmd(cmd, arg) {
    this.audio.unlock();
    this.ex.game_dojo_cmd(this.handle, cmd, arg);
    this.canvas.focus();
  }

  _pollInput() {
    let bits = 0;
    const k = this.keys;
    if (k.has('KeyA') || k.has('ArrowLeft'))  bits |= IN_LEFT;
    if (k.has('KeyD') || k.has('ArrowRight')) bits |= IN_RIGHT;
    if (k.has('KeyW') || k.has('ArrowUp'))    bits |= IN_UP;
    if (k.has('KeyS') || k.has('ArrowDown'))  bits |= IN_DOWN;
    if (k.has('Space') || k.has('KeyW') || k.has('ArrowUp')) bits |= IN_JUMP;
    if (k.has('KeyJ') || k.has('KeyZ'))       bits |= IN_SLASH;
    if (k.has('KeyK') || k.has('KeyX'))       bits |= IN_PARRY;
    if (k.has('KeyL') || k.has('KeyC') || k.has('ShiftLeft') || k.has('ShiftRight')) bits |= IN_DASH;
    if (k.has('KeyI') || k.has('KeyV'))       bits |= IN_ART;
    if (k.has('KeyU') || k.has('KeyQ') || k.has('KeyF')) bits |= IN_ULT;

    // Optional Gamepad support (Standard Xbox/PS layout)
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const ax = pad.axes[0] || 0;
      const ay = pad.axes[1] || 0;
      if (ax < -0.35 || pad.buttons[14]?.pressed) bits |= IN_LEFT;
      if (ax > 0.35  || pad.buttons[15]?.pressed) bits |= IN_RIGHT;
      if (ay < -0.45 || pad.buttons[12]?.pressed) bits |= IN_UP;
      if (ay > 0.45  || pad.buttons[13]?.pressed) bits |= IN_DOWN;
      if (pad.buttons[0]?.pressed) bits |= IN_JUMP;  // A / Cross
      if (pad.buttons[2]?.pressed) bits |= IN_SLASH; // X / Square
      if (pad.buttons[4]?.pressed || pad.buttons[5]?.pressed) bits |= IN_PARRY; // LB / RB
      if (pad.buttons[1]?.pressed || pad.buttons[7]?.pressed) bits |= IN_DASH;  // B / RT
      if (pad.buttons[3]?.pressed) bits |= IN_ART;   // Y / Triangle
      if (pad.buttons[6]?.pressed) bits |= IN_ULT;   // LT
    }
    return bits;
  }

  _bindInputs() {
    const preventKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
    window.addEventListener('keydown', (e) => {
      if (preventKeys.has(e.code)) e.preventDefault();
      this.audio.unlock();
      if (this.audio.currentTrack === -1) this.audio.setTrack(this.currentBoss, 1);

      if (e.code === 'Tab' || e.key === '?') {
        this._toggleModal();
        return;
      }
      if (e.code === 'Escape') {
        this._closeModal();
        return;
      }
      if (!e.repeat) {
        if (e.code === 'KeyR') {
          this.startMode(this.currentBoss, this.currentRush);
          return;
        }
        if (e.code === 'KeyH') {
          this.renderer.showHitboxes = !this.renderer.showHitboxes;
          this._syncDojoToggles();
          return;
        }
        if (e.code === 'KeyT') {
          this.slowMo = !this.slowMo;
          this._syncDojoToggles();
          return;
        }
        if (e.code === 'KeyM') {
          this.audio.setMuted(!this.audio.muted);
          this._syncAudioButtons();
          return;
        }
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  _bindUi() {
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [b, r] = btn.dataset.mode.split(',').map(Number);
        this.startMode(b, r);
      });
    });

    // Dojo drill selector
    const drillSel = document.getElementById('dojo-drill');
    if (drillSel) {
      DOJO_LESSONS.forEach((l, i) => {
        const opt = document.createElement('option');
        opt.value = String(i);
        opt.textContent = l.title;
        drillSel.appendChild(opt);
      });
      drillSel.addEventListener('change', () => {
        this.dojoCmd(1, Number(drillSel.value));
        const behSel = document.getElementById('dojo-behavior');
        if (behSel) behSel.value = '0';
      });
    }

    const behSel = document.getElementById('dojo-behavior');
    if (behSel) {
      behSel.addEventListener('change', () => {
        this.dojoCmd(2, Number(behSel.value));
      });
    }

    document.getElementById('btn-hitbox')?.addEventListener('click', () => {
      this.renderer.showHitboxes = !this.renderer.showHitboxes;
      this._syncDojoToggles();
    });
    document.getElementById('btn-slowmo')?.addEventListener('click', () => {
      this.slowMo = !this.slowMo;
      this._syncDojoToggles();
    });
    document.getElementById('btn-refill')?.addEventListener('click', () => {
      this.dojoCmd(3, 0);
    });

    document.getElementById('btn-sfx')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMuted(!this.audio.muted);
      this._syncAudioButtons();
    });
    document.getElementById('btn-music')?.addEventListener('click', () => {
      this.audio.unlock();
      this.audio.setMusicMuted(!this.audio.musicMuted);
      if (!this.audio.musicMuted && this.audio.currentTrack === -1) {
        this.audio.setTrack(this.currentBoss, 1);
      }
      this._syncAudioButtons();
    });
    document.getElementById('btn-moves')?.addEventListener('click', () => this._toggleModal());
    document.getElementById('modal-close')?.addEventListener('click', () => this._closeModal());
    document.getElementById('moves-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'moves-modal') this._closeModal();
    });
  }

  _toggleModal() {
    const m = document.getElementById('moves-modal');
    if (!m) return;
    const open = m.classList.toggle('open');
    this.paused = open;
  }

  _closeModal() {
    const m = document.getElementById('moves-modal');
    if (!m) return;
    m.classList.remove('open');
    this.paused = false;
  }

  _syncModeUi() {
    document.querySelectorAll('[data-mode]').forEach((btn) => {
      const [b, r] = btn.dataset.mode.split(',').map(Number);
      const active = (this.currentRush === 1 && r === 1) || (this.currentRush !== 1 && b === this.currentBoss && r === this.currentRush);
      btn.classList.toggle('active', active);
    });
    const dojoBar = document.getElementById('dojo-bar');
    if (dojoBar) {
      dojoBar.style.display = this.currentBoss === 4 ? 'flex' : 'none';
    }
  }

  _syncDojoToggles() {
    document.getElementById('btn-hitbox')?.classList.toggle('active', this.renderer.showHitboxes);
    document.getElementById('btn-slowmo')?.classList.toggle('active', this.slowMo);
  }

  _syncAudioButtons() {
    const sfxBtn = document.getElementById('btn-sfx');
    if (sfxBtn) sfxBtn.textContent = this.audio.muted ? 'SFX: OFF' : 'SFX: ON';
    const musBtn = document.getElementById('btn-music');
    if (musBtn) musBtn.textContent = this.audio.musicMuted ? 'BGM: OFF' : 'BGM: ON';
  }

  _loop(now) {
    const dt = Math.min(50, now - this.lastTime);
    this.lastTime = now;

    if (!this.paused) {
      const stepMs = this.slowMo ? (1000 / 30) : (1000 / 60);
      this.accum += dt;
      let snap = null;
      let steps = 0;
      while (this.accum >= stepMs && steps < 3) {
        const inp = this._pollInput();
        snap = this._readSnap(false, inp);
        const sfxMask = snap[13];
        const parryPitch = snap[14];
        const comboStep = snap[45];
        if (sfxMask) this.audio.playMask(sfxMask, parryPitch, comboStep);
        // Update adaptive music track / phase if boss transitioned in Boss Rush
        const bIdx = snap[1];
        const bPhase = snap[69];
        if (this.audio.ctx && (bIdx !== this.audio.currentTrack || bPhase !== this.audio.currentPhase)) {
          this.audio.setTrack(bIdx, bPhase);
        }
        this.accum -= stepMs;
        steps++;
      }
      if (snap) {
        this.renderer.render(snap, this.slowMo);
        // Sync Dojo drill dropdown when advancing naturally
        if (snap[1] === 4 && snap[20] === 0) {
          const ds = document.getElementById('dojo-drill');
          if (ds && Number(ds.value) !== snap[16]) ds.value = String(snap[16]);
        }
      }
    }
    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const app = new AshwardApp();
  app.init();
  window.__ashward = app;
});
