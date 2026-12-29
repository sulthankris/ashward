// Ashward Full-Screen 1080p Game Application Host
// Native Blood WASM simulation + True Game Title Screen + ESC Pause Menu + Full Mouse/KB/Gamepad Keybind Remapping

import { AshwardAudio } from './audio.js';
import { AshwardRenderer, BOSS_META, getDojoLessons } from './renderer.js';
import { InputManager, ACTION_DEFS, PRESETS, formatCode } from './input.js';

const SNAP_LEN = 576;

class AshwardGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new AshwardRenderer(this.canvas);
    this.audio = new AshwardAudio();
    this.input = new InputManager();

    this.ex = null;
    this.mem = null;
    this.handle = 0n;
    this.snapPtr = 0;

    // App screen state: 'title' | 'playing' | 'paused'
    // Submenu panel: 'none' | 'challengers' | 'controls' | 'settings' | 'dojo' | 'moves'
    this.screen = 'title';
    this.submenu = 'none';
    this.currentBoss = 4;
    this.currentRush = 2;
    this.slowMo = false;
    this.capturingSlot = null;

    this.lastTime = 0;
    this.accum = 0;
    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
    this.lastSnap = null;
  }

  async init() {
    // Suppress browser context menu & drag selection globally so RMB works as a true game button!
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('dragstart', (e) => e.preventDefault());

    try {
      const resp = await fetch('./ashward.wasm');
      if (!resp.ok) throw new Error(`HTTP ${resp.status} loading ashward.wasm`);
      const bytes = await resp.arrayBuffer();
      const result = await WebAssembly.instantiate(bytes, {});

      this.ex = result.instance.exports;
      this.mem = this.ex.memory;
      if (typeof this.ex.__wasm_call_ctors === 'function') this.ex.__wasm_call_ctors();
      this.snapPtr = this.ex.blood_alloc(SNAP_LEN * 4, 16) >>> 0;
      this.handle = this.ex.game_init(4, 2);

      this._bindGlobalEvents();
      this._buildDynamicUi();
      this._syncOverlays();

      const bootEl = document.getElementById('boot-badge');
      if (bootEl) bootEl.textContent = '1920×1080 HD-2D  ·  BLOOD WASM ENGINE';

      this.lastTime = performance.now();
      this.fpsTimer = this.lastTime;
      requestAnimationFrame((t) => this._loop(t));
    } catch (err) {
      console.error(err);
      const bootEl = document.getElementById('boot-badge');
      if (bootEl) {
        bootEl.textContent = `ENGINE ERROR: ${err.message}`;
        bootEl.style.color = '#f87171';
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

  startEncounter(bossIdx, rushMode) {
    this.audio.unlock();
    this.audio.playUiClick(true);
    this.currentBoss = bossIdx;
    this.currentRush = rushMode;
    this.ex.game_reset(this.handle, bossIdx, rushMode);
    this.input.clearAll();
    this.screen = 'playing';
    this.submenu = 'none';
    this._syncOverlays();
    this.audio.setTrack(bossIdx, 1);
    this.lastSnap = this._readSnap(true);
  }

  returnToTitle() {
    this.audio.playUiClick(false);
    this.audio.stopMusic();
    this.input.clearAll();
    this.screen = 'title';
    this.submenu = 'none';
    this._syncOverlays();
  }

  pauseGame(sub = 'none') {
    if (this.screen !== 'playing') return;
    this.audio.playUiClick(false);
    this.input.clearAll();
    this.screen = 'paused';
    this.submenu = sub;
    this._syncOverlays();
  }

  resumeGame() {
    if (this.screen !== 'paused') return;
    this.audio.playUiClick(true);
    this.input.clearAll();
    this.screen = 'playing';
    this.submenu = 'none';
    this._syncOverlays();
  }

  openSubmenu(name) {
    this.audio.playUiClick(false);
    this.submenu = name;
    if (name === 'controls') this._renderKeybindRows();
    if (name === 'moves') this._renderMovesContent();
    if (name === 'dojo') this._syncDojoUi();
    this._syncOverlays();
  }

  closeSubmenu() {
    this.audio.playUiClick(false);
    this.input.cancelCapture();
    this.capturingSlot = null;
    this.submenu = 'none';
    this._syncOverlays();
  }

  dojoCmd(cmd, arg) {
    this.audio.unlock();
    this.audio.playUiClick(true);
    this.ex.game_dojo_cmd(this.handle, cmd, arg);
    this.lastSnap = this._readSnap(true);
    this._syncDojoUi();
  }

  toggleFullscreen() {
    const root = document.getElementById('game-shell');
    if (!document.fullscreenElement) {
      root.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  _bindGlobalEvents() {
    const blockKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

    window.addEventListener('keydown', (e) => {
      if (blockKeys.has(e.code)) e.preventDefault();
      this.audio.unlock();

      // If currently capturing a custom keybind, hand it straight to InputManager!
      if (this.input.captureCallback) {
        e.preventDefault();
        e.stopPropagation();
        this.input.handleKeyDown(e.code);
        return;
      }

      if (!e.repeat) {
        if (e.code === 'Escape') {
          if (this.submenu !== 'none') {
            this.closeSubmenu();
          } else if (this.screen === 'playing') {
            this.pauseGame('none');
          } else if (this.screen === 'paused') {
            this.resumeGame();
          }
          return;
        }
        if (e.code === 'Tab' && (this.screen === 'playing' || this.screen === 'paused')) {
          if (this.screen === 'playing') this.pauseGame('moves');
          else if (this.submenu === 'moves') this.resumeGame();
          else this.openSubmenu('moves');
          return;
        }
        if (this.screen === 'playing') {
          if (e.code === 'KeyR') {
            this.startEncounter(this.currentBoss, this.currentRush);
            return;
          }
          if (e.code === 'KeyH') {
            this.renderer.showHitboxes = !this.renderer.showHitboxes;
            this._syncSettingsUi();
            return;
          }
          if (e.code === 'KeyT') {
            this.slowMo = !this.slowMo;
            this._syncSettingsUi();
            return;
          }
          if (e.code === 'KeyM') {
            this.audio.setMuted(!this.audio.muted);
            this._syncSettingsUi();
            return;
          }
        }
      }

      this.input.handleKeyDown(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.input.handleKeyUp(e.code);
    });

    // Mouse buttons! LMB (0), MMB (1), RMB (2), Side buttons (3, 4) all work as game buttons!
    window.addEventListener('mousedown', (e) => {
      if (e.button === 1 || e.button === 2) e.preventDefault();
      this.audio.unlock();
      if (this.input.captureCallback) {
        e.preventDefault();
        e.stopPropagation();
        this.input.handleMouseDown(e.button, false);
        return;
      }
      if (this.screen === 'playing') {
        this.input.handleMouseDown(e.button, true);
      }
    });

    window.addEventListener('mouseup', (e) => {
      this.input.handleMouseUp(e.button);
    });

    window.addEventListener('blur', () => {
      this.input.clearAll();
    });
  }

  _buildDynamicUi() {
    // Title Menu Actions
    document.getElementById('t-dojo')?.addEventListener('click', () => this.startEncounter(4, 2));
    document.getElementById('t-rush')?.addEventListener('click', () => this.startEncounter(0, 1));
    document.getElementById('t-challengers')?.addEventListener('click', () => this.openSubmenu('challengers'));
    document.getElementById('t-controls')?.addEventListener('click', () => this.openSubmenu('controls'));
    document.getElementById('t-settings')?.addEventListener('click', () => this.openSubmenu('settings'));
    document.getElementById('t-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());

    // Pause Menu Actions
    document.getElementById('p-resume')?.addEventListener('click', () => this.resumeGame());
    document.getElementById('p-restart')?.addEventListener('click', () => this.startEncounter(this.currentBoss, this.currentRush));
    document.getElementById('p-dojo')?.addEventListener('click', () => this.openSubmenu('dojo'));
    document.getElementById('p-challengers')?.addEventListener('click', () => this.openSubmenu('challengers'));
    document.getElementById('p-moves')?.addEventListener('click', () => this.openSubmenu('moves'));
    document.getElementById('p-controls')?.addEventListener('click', () => this.openSubmenu('controls'));
    document.getElementById('p-settings')?.addEventListener('click', () => this.openSubmenu('settings'));
    document.getElementById('p-title')?.addEventListener('click', () => this.returnToTitle());

    // Back buttons on all submenus
    document.querySelectorAll('[data-back]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeSubmenu());
    });

    // Challenger Select cards
    document.querySelectorAll('[data-encounter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [b, r] = btn.dataset.encounter.split(',').map(Number);
        this.startEncounter(b, r);
      });
    });

    // Keybind Presets
    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.input.applyPreset(btn.dataset.preset);
        this._renderKeybindRows();
      });
    });

    // Dojo Submenu Controls
    const lessonList = document.getElementById('dojo-lessons-grid');
    if (lessonList) {
      const k = this.input.getPrimaryLabels();
      getDojoLessons(k).forEach((l, idx) => {
        const btn = document.createElement('button');
        btn.className = 'g-btn sm';
        btn.textContent = l.title;
        btn.dataset.drill = String(idx);
        btn.addEventListener('click', () => {
          this.dojoCmd(1, idx);
          this.resumeGame();
        });
        lessonList.appendChild(btn);
      });
    }

    document.querySelectorAll('[data-dummy]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.dojoCmd(2, Number(btn.dataset.dummy));
        this.resumeGame();
      });
    });
    document.getElementById('dojo-refill')?.addEventListener('click', () => {
      this.dojoCmd(3, 0);
      this.resumeGame();
    });

    // Settings Sliders & Toggles
    const bindSlider = (id, valId, fn) => {
      const el = document.getElementById(id);
      const out = document.getElementById(valId);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = Number(el.value);
        if (out) out.textContent = `${v}%`;
        fn(v / 100);
      });
    };
    bindSlider('set-master', 'val-master', (v) => this.audio.setMasterVol(v));
    bindSlider('set-sfx', 'val-sfx', (v) => this.audio.setSfxVol(v));
    bindSlider('set-music', 'val-music', (v) => this.audio.setMusicVol(v));
    bindSlider('set-shake', 'val-shake', (v) => { this.renderer.shakeScale = v; });

    document.getElementById('tog-mute')?.addEventListener('click', () => {
      this.audio.setMuted(!this.audio.muted);
      this._syncSettingsUi();
    });
    document.getElementById('tog-bgm')?.addEventListener('click', () => {
      this.audio.setMusicMuted(!this.audio.musicMuted);
      this._syncSettingsUi();
    });
    document.getElementById('tog-hitbox')?.addEventListener('click', () => {
      this.renderer.showHitboxes = !this.renderer.showHitboxes;
      this._syncSettingsUi();
    });
    document.getElementById('tog-slowmo')?.addEventListener('click', () => {
      this.slowMo = !this.slowMo;
      this._syncSettingsUi();
    });
    document.getElementById('tog-fps')?.addEventListener('click', () => {
      this.renderer.showFps = !this.renderer.showFps;
      this._syncSettingsUi();
    });
    document.getElementById('tog-full')?.addEventListener('click', () => this.toggleFullscreen());

    this._renderKeybindRows();
    this._renderMovesContent();
    this._syncSettingsUi();
  }

  _renderKeybindRows() {
    const tbody = document.getElementById('keybind-rows');
    if (!tbody) return;
    tbody.innerHTML = '';
    for (const def of ACTION_DEFS) {
      const pair = this.input.binds[def.id] || [null, null];
      const row = document.createElement('div');
      row.className = 'kb-row';

      const name = document.createElement('span');
      name.className = 'kb-label';
      name.textContent = def.label;
      row.appendChild(name);

      for (let slot = 0; slot < 2; slot++) {
        const btn = document.createElement('button');
        btn.className = 'kb-slot';
        const isCap = this.capturingSlot && this.capturingSlot.id === def.id && this.capturingSlot.slot === slot;
        if (isCap) {
          btn.classList.add('capturing');
          btn.textContent = 'PRESS KEY / CLICK…';
        } else {
          btn.textContent = formatCode(pair[slot]);
        }
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.audio.playUiClick(false);
          this.capturingSlot = { id: def.id, slot };
          this._renderKeybindRows();
          this.input.startCapture((code) => {
            this.capturingSlot = null;
            if (code) {
              this.input.setBind(def.id, slot, code);
              this.audio.playUiClick(true);
            }
            this._renderKeybindRows();
          });
        });
        row.appendChild(btn);
      }
      tbody.appendChild(row);
    }
  }

  _renderMovesContent() {
    const el = document.getElementById('moves-dynamic');
    if (!el) return;
    const k = this.input.getPrimaryLabels();
    el.innerHTML = `
      <div class="moves-grid">
        <div class="m-card">
          <h3>BLADE ARTS &amp; COMBOS</h3>
          <ul>
            <li><b>[${k.slash}] × 4 (4-Hit Combo):</b> Ends in a golden Runic Finisher that breaks armor &amp; fires a shock arc.</li>
            <li><b>Hold [${k.slash}] (0.3s) &amp; Release:</b> <b>Charged Rune Cleave</b> — huge posture + shatters Runic Armor.</li>
            <li><b>[${k.up}] + [${k.slash}] (Sky Cleave):</b> High vertical slash to punish floating/aerial bosses.</li>
            <li><b>Air [${k.down}] + [${k.slash}] (Down-Thrust Pogo):</b> Bounce high off shockwaves or bosses; resets Air Dash!</li>
            <li><b>[${k.dash}] → [${k.slash}] (Dash-Slash):</b> Cancel Phase-Dash straight into a lunging slash.</li>
            <li><b>[${k.parry}] → [${k.slash}] (Flash Counter):</b> Tap Slash right after a Perfect Parry for a blazing counter-thrust!</li>
          </ul>
        </div>
        <div class="m-card">
          <h3>PARRY &amp; RUNIC MAGIC</h3>
          <ul>
            <li><b>[${k.parry}] (Parry — 14f Perfect + 6f Late Deflect):</b> Cancels attacks! Perfect parries reset cooldown &amp; reflect projectiles. Late deflects still protect your Soul!</li>
            <li><b>[${k.dash}] (Phase-Dash):</b> Invulnerable dash through <b>CRIMSON (!)</b> attacks.</li>
            <li><b>[${k.art}] (Arcane Crescent — 25 Mana):</b> Piercing wave that shatters Runic Armor.</li>
            <li><b>[${k.up}] + [${k.art}] (Blink Strike — 25 Mana):</b> Teleport behind/above the boss with i-frames + strike.</li>
            <li><b>[${k.down}] + [${k.art}] (Aegis Ward — 25 Mana):</b> Runic hex barrier absorbing 1 hit (even Crimson!).</li>
            <li><b>[${k.ult}] (Astral Judgement — 75 Mana):</b> Invulnerable 3-hit constellation ultimate!</li>
            <li><b>Staggered Boss + [${k.art}]/[${k.slash}]:</b> <b>Runic Riposte</b> — 70 DMG + heals +1 Soul!</li>
          </ul>
        </div>
      </div>
    `;
  }

  _syncDojoUi() {
    if (!this.lastSnap) return;
    const step = this.lastSnap[16];
    const beh = this.lastSnap[20];
    document.querySelectorAll('[data-drill]').forEach((b) => {
      b.classList.toggle('active', beh === 0 && Number(b.dataset.drill) === step);
    });
    document.querySelectorAll('[data-dummy]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dummy) === beh);
    });
  }

  _syncSettingsUi() {
    const setText = (id, label, on) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
      el.classList.toggle('active', on);
    };
    setText('tog-mute', 'ALL AUDIO', !this.audio.muted);
    setText('tog-bgm', 'MUSIC', !this.audio.musicMuted);
    setText('tog-hitbox', 'HITBOXES [H]', this.renderer.showHitboxes);
    setText('tog-slowmo', 'SLOW-MO 50% [T]', this.slowMo);
    setText('tog-fps', 'FPS COUNTER', this.renderer.showFps);
  }

  _syncOverlays() {
    const titleEl = document.getElementById('screen-title');
    const pauseEl = document.getElementById('screen-pause');
    const pauseMain = document.getElementById('pause-main');
    const pDojoBtn = document.getElementById('p-dojo');

    const hasSub = this.submenu !== 'none';
    titleEl.classList.toggle('open', this.screen === 'title' && !hasSub);
    pauseEl.classList.toggle('open', this.screen === 'paused' || (this.screen === 'title' && hasSub));
    pauseMain.style.display = (this.screen === 'paused' && !hasSub) ? 'flex' : 'none';
    if (pDojoBtn) pDojoBtn.style.display = this.currentBoss === 4 ? 'flex' : 'none';

    const panels = ['challengers', 'controls', 'settings', 'dojo', 'moves'];
    for (const p of panels) {
      const el = document.getElementById(`sub-${p}`);
      if (el) el.style.display = this.submenu === p ? 'flex' : 'none';
    }
  }

  _loop(now) {
    const dt = Math.min(50, now - this.lastTime);
    this.lastTime = now;

    // FPS counter
    this.fpsFrames++;
    if (now - this.fpsTimer >= 500) {
      this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsTimer));
      this.fpsFrames = 0;
      this.fpsTimer = now;
    }

    const keyLabels = this.input.getPrimaryLabels();

    if (this.screen === 'title') {
      this.renderer.renderTitleScene(dt);
    } else if (this.screen === 'playing') {
      const stepMs = this.slowMo ? (1000 / 30) : (1000 / 60);
      this.accum += dt;
      let snap = null;
      let steps = 0;
      while (this.accum >= stepMs && steps < 3) {
        const inp = this.input.pollBits();
        snap = this._readSnap(false, inp);
        const sfxMask = snap[13];
        const parryPitch = snap[14];
        const comboStep = snap[45];
        if (sfxMask) this.audio.playMask(sfxMask, parryPitch, comboStep);
        const bIdx = snap[1];
        const bPhase = snap[69];
        if (this.audio.ctx && (bIdx !== this.audio.currentTrack || bPhase !== this.audio.currentPhase)) {
          this.audio.setTrack(bIdx, bPhase);
        }
        this.accum -= stepMs;
        steps++;
      }
      if (snap) {
        this.lastSnap = snap;
        this.renderer.render(snap, { slowMo: this.slowMo, fps: this.fps, keyLabels });
      }
    } else if (this.screen === 'paused' && this.lastSnap) {
      // Keep frozen frame rendered cleanly behind blurred ESC menu
      this.renderer.render(this.lastSnap, { slowMo: this.slowMo, fps: this.fps, keyLabels });
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new AshwardGame();
  game.init();
  window.__ashward = game;
});
