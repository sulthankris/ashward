// Ashward Full-Screen 1080p Game Host (gamedev-unslop v2 Compliant)
// - Glenn Fiedler Fixed-dt Accumulator (min(frameTime, 0.25)) + Double-Buffered Zero-Alloc Snapshots
// - Suppressed browser contextmenu -> native Right-Click Parry
// - Full Mouse/KB/Gamepad keybinds, 3-tier Shake/Flash, Clean Font, A/V Calibration, Celeste Assists

import { AshwardAudio } from './audio.js';
import { AshwardRenderer, getDojoLessons } from './renderer.js';
import { InputManager, ACTION_DEFS, formatCode } from './input.js';

const SNAP_LEN = 576;
const FIXED_DT = 1 / 60;

const CHALLENGER_LORE = {
  '0': {
    num: 'CHALLENGER I  —  CINDER FORGE',
    name: 'Veyr, the Cinder Warden',
    desc: 'A furnace-hearted knight swinging heavy two- and three-beat forge cadences. Clean deflects open instant Flash Counters, while crimson charges demand a Phase-Dash through his blade.',
    focus: 'Rhythm Deflects, Flash Counter, Phase-Dash, and Down-Thrust Pogo over magma waves.',
  },
  '1': {
    num: 'CHALLENGER II  —  ASTRAL OBSERVATORY',
    name: 'Seraphina, the Astral Weaver',
    desc: 'A levitating sorceress who bends distance with astral volleys, visible violet blink runes, and sky-to-floor crimson pillars.',
    focus: 'Multi-orb Spell Reflection, reading Blink Runes, Sky Cleave, and Blink Strike gap-closing.',
  },
  '2': {
    num: 'CHALLENGER III  —  STORM BASTION',
    name: 'Kaldor, the Iron Juggernaut',
    desc: 'A fortress colossus clad in regenerating Runic Armor that glances light slashes aside until shattered by heavy strikes or magic.',
    focus: 'Armor Shattering (Charged Cleave / Finisher / Arts), Pogo mobility, and punishing stuck hammer drops.',
  },
  '3': {
    num: 'CHALLENGER IV  —  ECLIPSE THRONE',
    name: 'Malakor, the Eclipse Sovereign',
    desc: 'The sovereign test uniting musical 4-beat sword cadences, twin void waves, crimson guillotine tremors, and Phase II aerial spears.',
    focus: 'Full mastery synthesis — chain-parry, spell reflection, Dash + Pogo, and Phase II Aegis breaking.',
  },
  rush: {
    num: 'GAUNTLET  —  ALL FOUR CHALLENGERS',
    name: 'Boss Rush Gauntlet',
    desc: 'Face Veyr, Seraphina, Kaldor, and Malakor in sequence. Defeating each challenger restores three Souls before the next arena opens.',
    focus: 'Endurance, mastery rank (C–S), and zero-runback instant retries.',
  },
  dojo: {
    num: 'SANCTUARY  —  GUIDED TRAINING',
    name: 'Sanctuary Dojo',
    desc: 'Seven focused combat drills and customizable Clockwork Automaton behaviors to practice every parry, pogo, dash-slash, and armor break.',
    focus: 'Safe rhythm training with Hitbox overlay, 50% speed, and instant focus refills.',
  },
};

const RECORDS_KEY = 'ashward_records_v1';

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

    // Pre-allocated zero-GC snapshot buffers for Glenn Fiedler render interpolation!
    this.prevSnap = new Int32Array(SNAP_LEN);
    this.currSnap = new Int32Array(SNAP_LEN);
    this.hasPrev = false;

    this.screen = 'title';
    this.submenu = 'none';
    this.currentBoss = 4;
    this.currentRush = 2;
    this.capturingSlot = null;
    this.recordedThisRun = false;
    this.lastResultMode = 0;

    this.records = this._loadRecords();

    // Comfort, Calibration & Assist state
    this.gameSpeedPct = 100;
    this.parryScalePct = 100;
    this.dmgMode = 0; // 0=Normal, 1=Half, 2=Off
    this.avOffsetMs = 0;

    this.lastTime = 0;
    this.accum = 0;
    this.fps = 60;
    this.fpsFrames = 0;
    this.fpsTimer = 0;
  }

  get lastSnap() { return this.currSnap; }

  _loadRecords() {
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  _saveRecords() {
    try { localStorage.setItem(RECORDS_KEY, JSON.stringify(this.records)); } catch (_) {}
  }

  _recordVictory(snap) {
    if (this.recordedThisRun) return;
    this.recordedThisRun = true;
    const rushMode = snap[12];
    const bossIdx = snap[1];
    if (rushMode === 2 || bossIdx >= 4) return;
    const key = rushMode === 1 ? 'rush' : String(bossIdx);
    const rank = snap[15] || 0;
    const ticks = snap[2] || 0;
    const maxStreak = snap[10] || 0;
    const noHit = (snap[11] || 0) === 0;
    const prev = this.records[key];
    this.records[key] = {
      rank: prev ? Math.max(prev.rank, rank) : rank,
      bestTicks: prev ? Math.min(prev.bestTicks, ticks) : ticks,
      maxStreak: prev ? Math.max(prev.maxStreak, maxStreak) : maxStreak,
      noHit: prev ? (prev.noHit || noHit) : noHit,
      clears: (prev?.clears || 0) + 1,
    };
    this._saveRecords();
    this._refreshChallengerBadges();
  }

  _formatTime(ticks) {
    const mins = Math.floor(ticks / 3600);
    const secs = ((ticks % 3600) / 60).toFixed(1).padStart(4, '0');
    return `${mins}:${secs}`;
  }

  _refreshChallengerBadges() {
    const ranks = ['C', 'B', 'A', 'S'];
    const defaultHints = { '0': 'Forge', '1': 'Observatory', '2': 'Bastion', '3': 'Throne', rush: 'All Four', dojo: 'Practice' };
    document.querySelectorAll('[data-encounter]').forEach((btn) => {
      const key = btn.dataset.preview;
      const hint = btn.querySelector('.hint');
      if (!hint || !key) return;
      const rec = this.records[key];
      if (rec) {
        hint.textContent = `${rec.noHit ? '✦ ' : ''}Rank ${ranks[rec.rank] || 'C'}  ·  ${this._formatTime(rec.bestTicks)}`;
      } else {
        hint.textContent = defaultHints[key] || '';
      }
    });
  }

  async init() {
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
      this._refreshChallengerBadges();
      this._syncOverlays();

      const bootEl = document.getElementById('boot-badge');
      if (bootEl) bootEl.textContent = '1920×1080 HD-2D   ·   BLOOD WASM';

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

  _stepIntoBuffers(snapshotOnly = false, inputBits = 0) {
    if (!snapshotOnly && this.hasPrev) {
      this.prevSnap.set(this.currSnap);
    }
    if (snapshotOnly) {
      this.ex.game_snapshot(this.handle, this.snapPtr, SNAP_LEN);
    } else {
      this.ex.game_step(this.handle, inputBits, this.snapPtr, SNAP_LEN);
    }
    const view = new Int32Array(this.mem.buffer, this.snapPtr, SNAP_LEN);
    this.currSnap.set(view);
    if (snapshotOnly || !this.hasPrev) {
      this.prevSnap.set(this.currSnap);
      this.hasPrev = true;
    }
  }

  startEncounter(bossIdx, rushMode) {
    this.audio.unlock();
    this.audio.playUiClick(true);
    this.currentBoss = bossIdx;
    this.currentRush = rushMode;
    this.recordedThisRun = false;
    this.lastResultMode = 0;
    this.renderer.resetEffects();
    this.ex.game_reset(this.handle, bossIdx, rushMode);
    this.ex.game_set_assist(this.handle, this.parryScalePct, this.dmgMode);
    this.input.clearAll();
    this.hasPrev = false;
    this.accum = 0;
    this.screen = 'playing';
    this.submenu = 'none';
    this._syncOverlays();
    this._syncResultOverlay(0);
    this.audio.setTrack(bossIdx, 1);
    this._stepIntoBuffers(true, 0);
  }

  returnToTitle() {
    this.audio.playUiClick(false);
    this.input.clearAll();
    this.screen = 'title';
    this.submenu = 'none';
    this.lastResultMode = 0;
    this._syncOverlays();
    this._syncResultOverlay(0);
    if (this.audio.ctx) this.audio.setTrack(-2, 1);
  }

  pauseGame(sub = 'none') {
    if (this.screen !== 'playing') return;
    this.audio.playUiClick(false);
    this.input.clearAll();
    this.screen = 'paused';
    this.submenu = sub;
    if (sub === 'moves') this._renderMovesContent();
    if (sub === 'dojo') this._syncDojoUi();
    this._syncOverlays();
    this._syncResultOverlay(0);
  }

  resumeGame() {
    if (this.screen !== 'paused') return;
    this.audio.playUiClick(true);
    this.input.clearAll();
    this.accum = 0;
    this.screen = 'playing';
    this.submenu = 'none';
    this._syncOverlays();
    this._syncResultOverlay(this.currSnap[0]);
  }

  openSubmenu(name) {
    this.audio.playUiClick(false);
    this.submenu = name;
    if (name === 'controls') this._renderKeybindRows();
    if (name === 'moves') this._renderMovesContent();
    if (name === 'dojo') this._syncDojoUi();
    if (name === 'challengers') {
      this._refreshChallengerBadges();
      if (this._updateChallengerPreview) this._updateChallengerPreview('0');
    }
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
    this._stepIntoBuffers(true, 0);
    this._syncDojoUi();
  }

  toggleFullscreen() {
    const root = document.getElementById('game-shell');
    if (!document.fullscreenElement) root.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  }

  _bindGlobalEvents() {
    const blockKeys = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

    window.addEventListener('keydown', (e) => {
      if (blockKeys.has(e.code)) e.preventDefault();
      this.audio.unlock();

      if (this.input.captureCallback) {
        e.preventDefault();
        e.stopPropagation();
        this.input.handleKeyDown(e.code);
        return;
      }

      if (!e.repeat) {
        if (e.code === 'Escape') {
          if (this.submenu !== 'none') this.closeSubmenu();
          else if (this.screen === 'playing') this.pauseGame('none');
          else if (this.screen === 'paused') this.resumeGame();
          return;
        }
        if (e.code === 'Tab' && (this.screen === 'playing' || this.screen === 'paused')) {
          if (this.screen === 'playing') this.pauseGame('moves');
          else if (this.submenu === 'moves') this.resumeGame();
          else this.openSubmenu('moves');
          return;
        }
        if (this.screen === 'playing') {
          if (e.code === 'KeyR') { this.startEncounter(this.currentBoss, this.currentRush); return; }
          if (e.code === 'KeyH') { this.renderer.showHitboxes = !this.renderer.showHitboxes; this._syncSettingsUi(); return; }
          if (e.code === 'KeyT') {
            this.gameSpeedPct = this.gameSpeedPct === 100 ? 50 : 100;
            this._syncSettingsUi();
            return;
          }
          if (e.code === 'KeyM') { this.audio.setMuted(!this.audio.muted); this._syncSettingsUi(); return; }
        }
      }
      this.input.handleKeyDown(e.code);
    });

    window.addEventListener('keyup', (e) => this.input.handleKeyUp(e.code));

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
        const mode = this.currSnap[0];
        if (mode !== 4 && mode !== 5) this.input.handleMouseDown(e.button, true);
      } else if (this.screen === 'title' && this.audio.ctx && this.audio.currentTrack === -1) {
        this.audio.setTrack(-2, 1);
      }
    });

    window.addEventListener('mouseup', (e) => this.input.handleMouseUp(e.button));
    window.addEventListener('blur', () => this.input.clearAll());
  }

  _buildDynamicUi() {
    document.getElementById('t-dojo')?.addEventListener('click', () => this.startEncounter(4, 2));
    document.getElementById('t-rush')?.addEventListener('click', () => this.startEncounter(0, 1));
    document.getElementById('t-challengers')?.addEventListener('click', () => this.openSubmenu('challengers'));
    document.getElementById('t-controls')?.addEventListener('click', () => this.openSubmenu('controls'));
    document.getElementById('t-settings')?.addEventListener('click', () => this.openSubmenu('settings'));
    document.getElementById('t-fullscreen')?.addEventListener('click', () => this.toggleFullscreen());

    document.getElementById('p-resume')?.addEventListener('click', () => this.resumeGame());
    document.getElementById('p-restart')?.addEventListener('click', () => this.startEncounter(this.currentBoss, this.currentRush));
    document.getElementById('p-dojo')?.addEventListener('click', () => this.openSubmenu('dojo'));
    document.getElementById('p-challengers')?.addEventListener('click', () => this.openSubmenu('challengers'));
    document.getElementById('p-moves')?.addEventListener('click', () => this.openSubmenu('moves'));
    document.getElementById('p-controls')?.addEventListener('click', () => this.openSubmenu('controls'));
    document.getElementById('p-settings')?.addEventListener('click', () => this.openSubmenu('settings'));
    document.getElementById('p-title')?.addEventListener('click', () => this.returnToTitle());

    // Frameless Victory / Defeat Interactive Action Links
    document.getElementById('res-retry')?.addEventListener('click', () => this.startEncounter(this.currentBoss, this.currentRush));
    document.getElementById('res-next')?.addEventListener('click', () => {
      if (this.currentBoss < 3) this.startEncounter(this.currentBoss + 1, 0);
    });
    document.getElementById('res-challengers')?.addEventListener('click', () => this.pauseGame('challengers'));
    document.getElementById('res-title')?.addEventListener('click', () => this.returnToTitle());

    document.querySelectorAll('[data-back]').forEach((btn) => btn.addEventListener('click', () => this.closeSubmenu()));

    // Challenger Ledger interactive preview + Personal Bests + launch
    const ranks = ['C', 'B', 'A', 'S'];
    const updatePreview = (key) => {
      const d = CHALLENGER_LORE[key];
      if (!d) return;
      document.getElementById('cd-num').textContent = d.num;
      document.getElementById('cd-name').textContent = d.name;
      document.getElementById('cd-desc').textContent = d.desc;
      document.getElementById('cd-focus').innerHTML = `<b>Mastery Focus:</b> ${d.focus}`;
      const recEl = document.getElementById('cd-record');
      if (recEl) {
        if (key === 'dojo') {
          recEl.textContent = 'Guided 7-Drill Mastery Path  ·  Free Sparring';
          recEl.classList.add('empty');
        } else {
          const rec = this.records[key];
          if (rec) {
            const noHitTag = rec.noHit ? '   ·   ✦ No-Hit' : '';
            recEl.textContent = `Personal Best: Rank ${ranks[rec.rank] || 'C'}   ·   ${this._formatTime(rec.bestTicks)}   ·   Streak ×${rec.maxStreak}${noHitTag}`;
            recEl.classList.remove('empty');
          } else {
            recEl.textContent = 'Personal Best: Undefeated';
            recEl.classList.add('empty');
          }
        }
      }
    };
    this._updateChallengerPreview = updatePreview;
    document.querySelectorAll('[data-encounter]').forEach((btn) => {
      btn.addEventListener('mouseenter', () => updatePreview(btn.dataset.preview));
      btn.addEventListener('focus', () => updatePreview(btn.dataset.preview));
      btn.addEventListener('click', () => {
        const [b, r] = btn.dataset.encounter.split(',').map(Number);
        this.startEncounter(b, r);
      });
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio.playUiClick(true);
        this.input.applyPreset(btn.dataset.preset);
        this._renderKeybindRows();
      });
    });

    const lessonList = document.getElementById('dojo-lessons-grid');
    if (lessonList) {
      getDojoLessons(this.input.getPrimaryLabels()).forEach((l, idx) => {
        const btn = document.createElement('button');
        btn.className = 'ink-btn';
        btn.style.textAlign = 'left';
        btn.textContent = l.title;
        btn.dataset.drill = String(idx);
        btn.addEventListener('click', () => { this.dojoCmd(1, idx); this.resumeGame(); });
        lessonList.appendChild(btn);
      });
    }
    document.querySelectorAll('[data-dummy]').forEach((btn) => {
      btn.style.textAlign = 'left';
      btn.addEventListener('click', () => { this.dojoCmd(2, Number(btn.dataset.dummy)); this.resumeGame(); });
    });
    document.getElementById('dojo-refill')?.addEventListener('click', () => { this.dojoCmd(3, 0); this.resumeGame(); });

    // Sliders: Master, SFX, Music, A/V Calibration, Game Speed, Parry Window
    const bindSlider = (id, valId, fmt, fn) => {
      const el = document.getElementById(id);
      const out = document.getElementById(valId);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = Number(el.value);
        if (out) out.textContent = fmt(v);
        fn(v);
      });
    };
    bindSlider('set-master', 'val-master', (v) => `${v}%`, (v) => this.audio.setMasterVol(v / 100));
    bindSlider('set-sfx', 'val-sfx', (v) => `${v}%`, (v) => this.audio.setSfxVol(v / 100));
    bindSlider('set-music', 'val-music', (v) => `${v}%`, (v) => this.audio.setMusicVol(v / 100));
    bindSlider('set-av', 'val-av', (v) => `${v > 0 ? '+' : ''}${v} ms`, (v) => { this.avOffsetMs = v; });
    bindSlider('set-speed', 'val-speed', (v) => `${v}%`, (v) => { this.gameSpeedPct = v; });
    bindSlider('set-parry', 'val-parry', (v) => `${v}%`, (v) => {
      this.parryScalePct = v;
      if (this.ex) this.ex.game_set_assist(this.handle, this.parryScalePct, this.dmgMode);
    });

    document.getElementById('btn-test-av')?.addEventListener('click', () => this.audio.playCalibrationChime());
    document.getElementById('tog-mute')?.addEventListener('click', () => { this.audio.setMuted(!this.audio.muted); this._syncSettingsUi(); });
    document.getElementById('tog-bgm')?.addEventListener('click', () => { this.audio.setMusicMuted(!this.audio.musicMuted); this._syncSettingsUi(); });

    // 3-tier Comfort Toggles: Full / Reduced / None
    document.getElementById('tog-shake')?.addEventListener('click', () => {
      this.renderer.shakeTier = (this.renderer.shakeTier + 2) % 3;
      this._syncSettingsUi();
    });
    document.getElementById('tog-flash')?.addEventListener('click', () => {
      this.renderer.flashTier = (this.renderer.flashTier + 2) % 3;
      this._syncSettingsUi();
    });
    document.getElementById('tog-font')?.addEventListener('click', () => {
      this.renderer.cleanFont = !this.renderer.cleanFont;
      document.body.classList.toggle('clean-font', this.renderer.cleanFont);
      this._syncSettingsUi();
    });
    document.getElementById('tog-dmg')?.addEventListener('click', () => {
      this.dmgMode = (this.dmgMode + 1) % 3;
      if (this.ex) this.ex.game_set_assist(this.handle, this.parryScalePct, this.dmgMode);
      this._syncSettingsUi();
    });
    document.getElementById('tog-hitbox')?.addEventListener('click', () => { this.renderer.showHitboxes = !this.renderer.showHitboxes; this._syncSettingsUi(); });
    document.getElementById('tog-fps')?.addEventListener('click', () => { this.renderer.showFps = !this.renderer.showFps; this._syncSettingsUi(); });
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
      <div class="two-col">
        <div class="plain-list">
          <div class="sec-cap">Blade Arts &amp; Combos</div>
          <ul class="moves-ul">
            <li><b>[${k.slash}] × 4 — Runic Finisher:</b> 4-hit string ending in a golden shock-cleave that shatters Runic Armor &amp; detonates Internal Wounds.</li>
            <li><b>Hold [${k.slash}] (0.3s) — Charged Cleave:</b> Massive posture strike that breaks Armor and cashes in Internal Wounds.</li>
            <li><b>[${k.up}] + [${k.slash}] — Sky Cleave:</b> High vertical arc for hovering and airborne foes.</li>
            <li><b>Air [${k.down}] + [${k.slash}] — Down-Thrust Pogo:</b> Bounce off floor shockwaves or bosses (max 2 per jump; first bounce refreshes Air Dash).</li>
            <li><b>[${k.dash}] → [${k.slash}] — Phantom Lunge:</b> Cancel Phase-Dash straight into a lunging slash.</li>
            <li><b>[${k.parry}] → [${k.slash}] — Flash Counter:</b> Strike right after a Perfect Deflect for a blazing thrust that detonates stacked Internal Wounds!</li>
          </ul>
        </div>
        <div class="v-rule"></div>
        <div class="plain-list">
          <div class="sec-cap">Deflect, Internal Wounds &amp; Runic Magic</div>
          <ul class="moves-ul">
            <li><b>[${k.parry}] — Deflect &amp; Internal Wounds:</b> Cancels attack and early spell startup (refunding Mana). Perfect Deflects stack glowing amber <b>Internal Wounds</b> on the boss HP bar — cash them in with Flash Counter, Finisher, Charged Cleave, or Arcane Arts!</li>
            <li><b>[${k.dash}] — Phase-Dash:</b> Invulnerable dash through <b>Crimson (!)</b> attacks.</li>
            <li><b>[${k.art}] — Arcane Crescent (1 Focus):</b> Piercing wave that shatters Runic Armor &amp; detonates Wounds.</li>
            <li><b>[${k.up}] + [${k.art}] — Blink Strike (1 Focus):</b> Teleport behind or above the boss with i-frames.</li>
            <li><b>[${k.down}] + [${k.art}] — Aegis Ward (1 Focus):</b> Orbiting hex seal absorbing 1 incoming hit, even Crimson.</li>
            <li><b>[${k.ult}] — Astral Judgement (3 Focus):</b> Invulnerable 3-strike constellation ultimate.</li>
            <li><b>Staggered Boss + [${k.art}]/[${k.slash}] — Runic Riposte:</b> Detonate the crimson chest seal for 70+ damage and +1 Soul.</li>
          </ul>
        </div>
      </div>
    `;
  }

  _syncDojoUi() {
    const step = this.currSnap[16];
    const beh = this.currSnap[20];
    document.querySelectorAll('[data-drill]').forEach((b) => {
      b.classList.toggle('active', beh === 0 && Number(b.dataset.drill) === step);
    });
    document.querySelectorAll('[data-dummy]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.dummy) === beh);
    });
  }

  _syncSettingsUi() {
    const tiers = ['None', 'Reduced', 'Full'];
    const dmgLabels = ['Normal', 'Half (Guarded)', 'Off (Invincible)'];
    const set = (id, text, active) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = text;
      el.classList.toggle('active', !!active);
    };
    set('tog-mute', this.audio.muted ? 'Audio: Off' : 'Audio: On', !this.audio.muted);
    set('tog-bgm', this.audio.musicMuted ? 'Music: Off' : 'Music: On', !this.audio.musicMuted);
    set('tog-shake', tiers[this.renderer.shakeTier], this.renderer.shakeTier > 0);
    set('tog-flash', tiers[this.renderer.flashTier], this.renderer.flashTier > 0);
    set('tog-font', this.renderer.cleanFont ? 'On (Clean Sans)' : 'Off (Serif)', this.renderer.cleanFont);
    set('tog-dmg', dmgLabels[this.dmgMode], this.dmgMode > 0);
    set('tog-hitbox', this.renderer.showHitboxes ? 'On' : 'Off', this.renderer.showHitboxes);
    set('tog-fps', this.renderer.showFps ? 'On' : 'Off', this.renderer.showFps);

    const spEl = document.getElementById('set-speed');
    const spVal = document.getElementById('val-speed');
    if (spEl) spEl.value = String(this.gameSpeedPct);
    if (spVal) spVal.textContent = `${this.gameSpeedPct}%`;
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

    for (const p of ['challengers', 'controls', 'settings', 'dojo', 'moves']) {
      const el = document.getElementById(`sub-${p}`);
      if (el) el.style.display = this.submenu === p ? 'flex' : 'none';
    }
  }

  _syncResultOverlay(mode) {
    const el = document.getElementById('result-actions');
    if (!el) return;
    const show = this.screen === 'playing' && (mode === 4 || mode === 5);
    el.classList.toggle('open', show);
    const nextBtn = document.getElementById('res-next');
    if (nextBtn) {
      nextBtn.style.display = (mode === 4 && this.currentRush === 0 && this.currentBoss < 3) ? 'flex' : 'none';
    }
  }

  _loop(now) {
    // Glenn Fiedler Fixed-dt Accumulator with spiral-of-death clamp (0.25s) & render interpolation!
    const frameTime = Math.min((now - this.lastTime) / 1000, 0.25);
    this.lastTime = now;

    this.fpsFrames++;
    if (now - this.fpsTimer >= 500) {
      this.fps = Math.round((this.fpsFrames * 1000) / (now - this.fpsTimer));
      this.fpsFrames = 0;
      this.fpsTimer = now;
    }

    const keyLabels = this.input.getPrimaryLabels();

    if (this.screen === 'title') {
      this.renderer.renderTitleScene();
    } else if (this.screen === 'playing') {
      const scaledDt = FIXED_DT / (this.gameSpeedPct / 100);
      this.accum += frameTime;
      let steps = 0;
      while (this.accum >= scaledDt && steps < 4) {
        const inp = this.input.pollBits();
        this._stepIntoBuffers(false, inp);
        this.renderer.onSimEvents(this.currSnap);

        const sfxMask = this.currSnap[13];
        const parryPitch = this.currSnap[14];
        const comboStep = this.currSnap[45];
        if (sfxMask) {
          // Spatial stereo pan based on combat midpoint X in arena (0..320 fixed-16)
          const focusFixed = (sfxMask & (2 | 8 | 16 | 32 | 1024 | 4096 | 32768 | 131072 | 2097152 | 4194304 | 8388608 | 16777216))
            ? this.currSnap[56] : this.currSnap[32];
          const panX = Math.max(-0.65, Math.min(0.65, ((focusFixed / 16) - 160) / 160 * 0.65));
          if (this.avOffsetMs > 0) {
            setTimeout(() => this.audio.playMask(sfxMask, parryPitch, comboStep, panX), this.avOffsetMs);
          } else {
            this.audio.playMask(sfxMask, parryPitch, comboStep, panX);
          }
        }

        const mode = this.currSnap[0];
        if (mode === 4) this._recordVictory(this.currSnap);
        if (mode !== this.lastResultMode) {
          this.lastResultMode = mode;
          this._syncResultOverlay(mode);
        }

        const bIdx = this.currSnap[1];
        const bPhase = this.currSnap[69];
        if (this.audio.ctx && (bIdx !== this.audio.currentTrack || bPhase !== this.audio.currentPhase)) {
          this.audio.setTrack(bIdx, bPhase);
        }
        this.accum -= scaledDt;
        steps++;
      }
      const alpha = Math.max(0, Math.min(1, this.accum / scaledDt));
      this.renderer.render(this.currSnap, this.prevSnap, alpha, {
        slowMo: this.gameSpeedPct < 100,
        fps: this.fps,
        keyLabels,
        paused: false,
      });
    } else if (this.screen === 'paused') {
      this.renderer.render(this.currSnap, this.currSnap, 1, {
        slowMo: this.gameSpeedPct < 100,
        fps: this.fps,
        keyLabels,
        paused: true,
      });
    }

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const game = new AshwardGame();
  game.init();
  window.__ashward = game;
});
