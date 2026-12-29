// Ashward 1920x1080 HD-2D Renderer & Dynamic Camera
// Logical arena 320x180 (fixed-point x16) -> exact 6x integer world mapping onto 1920x1080.
// Pixel art sprites render nearest-neighbor at crisp integer 4x-5x scale; lighting, slashes,
// particles, shadows, and UI render natively at razor-sharp 1080p!

import { buildSpriteBank } from './sprites.js';

const SCALE = 16;
export const W = 1920;
export const H = 1080;
const WORLD_SCALE = 6; // 320*6 = 1920, 180*6 = 1080
const FLOOR_PX = 148 * WORLD_SCALE; // 888

export const BOSS_META = [
  { name: 'VEYR, THE CINDER WARDEN', title: 'MASTER OF RHYTHM PARRY & POGO', accent: '#ff7838', glow: '#ff4818', bg: 'forge' },
  { name: 'SERAPHINA, THE ASTRAL WEAVER', title: 'MASTER OF REFLECTION & AERIAL STRIKE', accent: '#c084fc', glow: '#a855f7', bg: 'observatory' },
  { name: 'KALDOR, THE IRON JUGGERNAUT', title: 'MASTER OF ARMOR BREAK & HEAVY PUNISH', accent: '#38bdf8', glow: '#0ea5e9', bg: 'bastion' },
  { name: 'MALAKOR, THE ECLIPSE SOVEREIGN', title: 'MASTER OF ALL RUNES', accent: '#fbbf24', glow: '#f59e0b', bg: 'eclipse' },
  { name: 'CLOCKWORK AUTOMATON', title: 'SANCTUARY DOJO', accent: '#34d399', glow: '#10b981', bg: 'dojo' },
];

export function getDojoLessons(k) {
  return [
    { title: 'I. RUNIC FINISHER & CHARGED CLEAVE', line1: `Tap [${k.slash}] ×4 for Runic Finisher`, line2: `or HOLD [${k.slash}] (0.3s) & release!` },
    { title: 'II. PERFECT PARRY & FLASH COUNTER', line1: `Press [${k.parry}] on the GOLD glint,`, line2: `then tap [${k.slash}] for Flash Counter!` },
    { title: 'III. SPELL REFLECTION', line1: `Press [${k.parry}] right as the glowing`, line2: `Arcane Orb reaches you to reflect it!` },
    { title: 'IV. PHASE-DASH & DASH-SLASH', line1: `CRIMSON (!) cannot be parried!`, line2: `Press [${k.dash}] to Dash through, then [${k.slash}]!` },
    { title: 'V. JUMP & DOWN-THRUST POGO', line1: `Jump [${k.jump}] over the shockwave`, line2: `and press [${k.down}+${k.slash}] to bounce!` },
    { title: 'VI. ARCANE ARTS & ARMOR SHATTER', line1: `[${k.art}] Wave · [${k.up}+${k.art}] Blink Strike`, line2: `[${k.down}+${k.art}] Aegis Ward — shatters armor!` },
    { title: 'VII. POSTURE BREAK & RUNIC RIPOSTE', line1: `Parry or strike to break Posture,`, line2: `walk close & press [${k.art}] or [${k.slash}]!` },
    { title: 'DOJO MASTERED — FREE SPARRING', line1: `Press [${k.ult}] at 75 Mana for Ultimate,`, line2: `or press [ESC] to enter the Boss Rush!` },
  ];
}

// Draw a tapered, blazing HD curved crescent ribbon polygon
function drawCrescentRibbon(ctx, cx, cy, rOuter, rInner, aStart, aEnd, outerCol, innerCol, alpha = 1) {
  const segs = 18;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const x = cx + Math.cos(a) * rOuter;
    const y = cy + Math.sin(a) * rOuter;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    // Taper thickness smoothly to razor tips at both ends
    const taper = Math.sin(t * Math.PI);
    const r = rOuter - (rOuter - rInner) * taper;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.shadowColor = outerCol;
  ctx.shadowBlur = 24;
  ctx.fillStyle = outerCol;
  ctx.fill();

  // Hot white core
  ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const r = rOuter - 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const taper = Math.sin(t * Math.PI);
    const r = rOuter - 4 - (rOuter - rInner) * 0.42 * taper;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = innerCol;
  ctx.fill();
  ctx.restore();
}

export class AshwardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.sprites = buildSpriteBank();

    // Runtime visual settings (controlled from ESC Settings Menu)
    this.showHitboxes = false;
    this.showFps = false;
    this.shakeScale = 1.0;

    // Smooth camera state
    this.camX = W / 2;
    this.camY = H / 2;
    this.camZoom = 1.0;
    this.titleTick = 0;

    // Ambient embers / dust / stars / rain
    this.ambient = Array.from({ length: 72 }, (_, i) => ({
      x: (i * 173) % W,
      y: (i * 97) % FLOOR_PX,
      vx: ((i % 7) - 3) * 0.45,
      vy: -0.35 - (i % 5) * 0.25,
      s: 2 + (i % 4),
      alpha: 0.25 + (i % 5) * 0.12,
    }));
  }

  _drawPixelSprite(ctx, spriteObj, x, y, scale, facing = 1, useFlash = false, alpha = 1) {
    const img = useFlash ? spriteObj.flash : spriteObj.canvas;
    const dw = spriteObj.w * scale;
    const dh = spriteObj.h * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(-dw / 2), Math.round(-dh), dw, dh);
    ctx.restore();
  }

  renderTitleScene(dtTick) {
    this.titleTick += 1;
    const ctx = this.ctx;
    const t = this.titleTick;

    // Deep atmospheric Eclipse Sanctuary backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_PX);
    sky.addColorStop(0, '#05060f');
    sky.addColorStop(0.55, '#120e24');
    sky.addColorStop(1, '#261428');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_PX);

    // Distant solar eclipse high on right-center
    const ex = W * 0.68, ey = H * 0.34;
    const corona = ctx.createRadialGradient(ex, ey, 95, ex, ey, 380);
    corona.addColorStop(0, 'rgba(251, 191, 36, 0.85)');
    corona.addColorStop(0.35, 'rgba(217, 119, 6, 0.28)');
    corona.addColorStop(0.7, 'rgba(139, 92, 246, 0.08)');
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, FLOOR_PX);

    ctx.fillStyle = '#06050d';
    ctx.beginPath();
    ctx.arc(ex, ey, 98, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(ex, ey, 100, 0, Math.PI * 2);
    ctx.stroke();

    // Gothic cathedral arches silhouettes
    ctx.fillStyle = '#0c0917';
    for (const px of [120, 440, 1080, 1460, 1740]) {
      ctx.fillRect(px, 0, 72, FLOOR_PX);
      ctx.fillStyle = '#1b1430';
      ctx.fillRect(px + 4, 0, 8, FLOOR_PX);
      ctx.fillStyle = '#0c0917';
    }

    // Volumetric cyan-gold shaft hitting the Sword-in-Stone altar
    const altarX = W * 0.68;
    ctx.save();
    const beam = ctx.createLinearGradient(altarX, 180, altarX, FLOOR_PX);
    beam.addColorStop(0, 'rgba(56, 189, 248, 0.0)');
    beam.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
    beam.addColorStop(1, 'rgba(251, 191, 36, 0.22)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(altarX - 60, 0);
    ctx.lineTo(altarX + 60, 0);
    ctx.lineTo(altarX + 240, FLOOR_PX);
    ctx.lineTo(altarX - 240, FLOOR_PX);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Stone cathedral floor with luminous reflection
    const fg = ctx.createLinearGradient(0, FLOOR_PX, 0, H);
    fg.addColorStop(0, '#231829');
    fg.addColorStop(0.25, '#120d1a');
    fg.addColorStop(1, '#06050a');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_PX, W, H - FLOOR_PX);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.fillRect(0, FLOOR_PX, W, 3);

    // Crisp integer-scaled Pixel Art Sword-in-Stone + Hero kneeling/standing guard
    const pulse = 0.75 + Math.sin(t * 0.05) * 0.25;
    const glow = ctx.createRadialGradient(altarX, FLOOR_PX - 110, 10, altarX, FLOOR_PX - 110, 160 * pulse);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(altarX - 180, FLOOR_PX - 280, 360, 300);

    this._drawPixelSprite(ctx, this.sprites.props.swordStone, altarX, FLOOR_PX + 8, 6, 1);
    const heroPose = Math.floor(t / 30) % 2 === 0 ? this.sprites.hero.idle0 : this.sprites.hero.idle1;
    this._drawPixelSprite(ctx, heroPose, altarX - 165, FLOOR_PX + 4, 5, 1);

    // Drifting golden/cyan embers across 1080p scene
    for (const a of this.ambient) {
      const ax = ((a.x + t * a.vx * 1.4) % W + W) % W;
      const ay = ((a.y + t * a.vy * 1.6) % FLOOR_PX + FLOOR_PX) % FLOOR_PX;
      ctx.fillStyle = a.s > 3 ? `rgba(253, 224, 71, ${a.alpha})` : `rgba(103, 232, 249, ${a.alpha})`;
      ctx.fillRect(Math.round(ax), Math.round(ay), a.s, a.s);
    }

    // Cinematic dark gradient on left for crisp Title Menu readability
    const leftGrad = ctx.createLinearGradient(0, 0, W * 0.56, 0);
    leftGrad.addColorStop(0, 'rgba(5, 6, 13, 0.92)');
    leftGrad.addColorStop(0.7, 'rgba(5, 6, 13, 0.65)');
    leftGrad.addColorStop(1, 'rgba(5, 6, 13, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, W * 0.56, H);
  }

  render(snap, opts = {}) {
    const ctx = this.ctx;
    const { slowMo = false, fps = 60, keyLabels = {} } = opts;

    const mode = snap[0];
    const bossIdx = snap[1];
    const tick = snap[2];
    const shake = snap[4];
    const flashType = snap[5];
    const flashTimer = snap[6];
    const modeTimer = snap[7];
    const totalParries = snap[8];
    const parryStreak = snap[9];
    const maxStreak = snap[10];
    const dmgTaken = snap[11];
    const rushMode = snap[12];
    const rank = snap[15];
    const tutStep = snap[16];
    const tutProg = snap[17];
    const tutGoal = snap[18];
    const tutBanner = snap[19];
    const dojoBeh = snap[20];
    const fbKind = snap[21];
    const fbTimer = snap[22];
    const fbDelta = snap[23];
    const comboDmg = snap[24];
    const comboHits = snap[25];

    const px = (snap[32] / SCALE) * WORLD_SCALE;
    const py = (snap[33] / SCALE) * WORLD_SCALE;
    const pState = snap[37];
    const bx = (snap[56] / SCALE) * WORLD_SCALE;
    const by = (snap[57] / SCALE) * WORLD_SCALE;
    const bState = snap[61];
    const bossPhase = snap[69];
    const meta = BOSS_META[bossIdx] || BOSS_META[0];

    // Update smooth dynamic game camera (subtle tracking + dramatic Riposte/Ult zoom)
    const dramatic = pState === 21 || pState === 22 || bState === 7 || bState === 8;
    const targetZoom = pState === 22 || pState === 21 ? 1.07 : dramatic ? 1.03 : 1.0;
    const focusX = bState === 10 ? px : (px * 0.55 + bx * 0.45);
    const targetCamX = W / 2 + (focusX - W / 2) * 0.14;
    const targetCamY = H / 2 + ((py + by) * 0.5 - FLOOR_PX) * 0.06;
    this.camX += (targetCamX - this.camX) * 0.1;
    this.camY += (targetCamY - this.camY) * 0.1;
    this.camZoom += (targetZoom - this.camZoom) * 0.12;

    const camOffsetX = (this.camX - W / 2);

    ctx.save();
    // Apply camera zoom & shake cleanly around screen center
    let shakeX = 0, shakeY = 0;
    if (shake > 0 && this.shakeScale > 0) {
      const mag = shake * 4.5 * this.shakeScale;
      shakeX = Math.round((Math.random() - 0.5) * mag);
      shakeY = Math.round((Math.random() - 0.5) * mag);
    }
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Multi-layer 1080p parallax atmospheric arena
    this._drawArena(ctx, bossIdx, tick, bossPhase, camOffsetX);

    // 2. Telegraphs (Blink runes, Crimson Pillars, Meteor drop rings)
    this._drawTelegraphs(ctx, snap, tick);

    // 3. Motion ghosts (crisp pixel afterimages!)
    const gc = snap[90];
    for (let i = 0; i < gc; i++) {
      const b = 416 + i * 5;
      const gx = (snap[b] / SCALE) * WORLD_SCALE;
      const gy = (snap[b + 1] / SCALE) * WORLD_SCALE;
      const gf = snap[b + 2];
      const gl = snap[b + 3];
      const isBoss = snap[b + 4];
      const spr = isBoss ? this.sprites.bosses[bossIdx].attack : this.sprites.hero.dash;
      ctx.save();
      ctx.globalAlpha = Math.min(0.42, gl / 18);
      ctx.filter = isBoss ? 'hue-rotate(280deg) brightness(1.4)' : 'brightness(1.8) saturate(2.5)';
      this._drawPixelSprite(ctx, spr, gx, gy, isBoss ? 4 : 4, gf, false, Math.min(0.42, gl / 18));
      ctx.restore();
    }

    // 4. Boss entity + weapon ribbons + armor barrier + timing telegraphs
    this._drawBoss(ctx, snap, bossIdx, tick, keyLabels);

    // 5. Hero entity + dynamic flowing scarf + razor-sharp 1080p slash ribbons + ward + parry
    this._drawPlayer(ctx, snap, tick);

    // 6. Projectiles with dynamic 1080p glow halos
    this._drawProjectiles(ctx, snap, tick);

    // 7. Crisp 1080p particle sparks & shockwave rings
    this._drawVfx(ctx, snap);

    // 8. Optional Hitbox / Hurtbox overlay
    if (this.showHitboxes) {
      this._drawHitboxes(ctx, snap);
    }

    // 9. Crisp 1080p floating damage numbers & callouts
    this._drawDmgNums(ctx, snap);

    ctx.restore();

    // 10. Screen impact flashes
    if (flashTimer > 0) {
      const a = Math.min(0.38, flashTimer / 18);
      const colors = {
        1: `rgba(253, 224, 71, ${a})`,
        2: `rgba(255, 255, 255, ${a * 1.1})`,
        3: `rgba(239, 68, 68, ${a})`,
        4: `rgba(168, 85, 247, ${a})`,
        5: `rgba(220, 38, 38, ${a * 0.5})`,
        6: `rgba(56, 189, 248, ${a * 1.05})`,
        7: `rgba(56, 189, 248, ${a * 0.55})`,
      };
      if (colors[flashType]) {
        ctx.fillStyle = colors[flashType];
        ctx.fillRect(0, 0, W, H);
      }
    }

    // Cinematic subtle vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(3,4,10,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 11. Razor-sharp native 1080p Diegetic HUD
    this._drawHud(ctx, snap, meta, slowMo, fps, keyLabels, {
      bossIdx, tick, totalParries, parryStreak, tutStep, tutProg, tutGoal, tutBanner, dojoBeh, fbKind, fbTimer, fbDelta, comboDmg, comboHits,
    });

    // 12. Mode Overlays (Intro, Boss Clear, Victory, Game Over)
    if (mode === 2) {
      this._drawBanner(ctx, meta.name, meta.title, meta.accent, Math.min(1, modeTimer / 14));
    } else if (mode === 3) {
      this._drawBanner(ctx, 'CHALLENGER VANQUISHED', rushMode === 1 && bossIdx < 3 ? 'ADVANCING GAUNTLET  ·  +3 SOUL RESTORED' : 'TRIAL COMPLETE', '#fbbf24', 1);
    } else if (mode === 4) {
      this._drawResultScreen(ctx, true, rank, totalParries, maxStreak, dmgTaken, rushMode, tick, keyLabels);
    } else if (mode === 5) {
      this._drawResultScreen(ctx, false, rank, totalParries, maxStreak, dmgTaken, rushMode, tick, keyLabels);
    }
  }

  _drawArena(ctx, bossIdx, tick, phase, camOffset) {
    const p2 = phase >= 2;
    const pad = 160;
    const g = ctx.createLinearGradient(0, -pad, 0, FLOOR_PX);
    if (bossIdx === 4) {
      g.addColorStop(0, '#120e0c'); g.addColorStop(0.55, '#211813'); g.addColorStop(1, '#332318');
    } else if (bossIdx === 0) {
      g.addColorStop(0, p2 ? '#210706' : '#120708'); g.addColorStop(0.6, p2 ? '#451209' : '#290f0b'); g.addColorStop(1, p2 ? '#6e210d' : '#42170d');
    } else if (bossIdx === 1) {
      g.addColorStop(0, '#050616'); g.addColorStop(0.55, p2 ? '#1f0e3d' : '#120d2b'); g.addColorStop(1, p2 ? '#3b1761' : '#221547');
    } else if (bossIdx === 2) {
      g.addColorStop(0, '#060b14'); g.addColorStop(0.6, p2 ? '#0f253b' : '#0e1b2c'); g.addColorStop(1, '#1a2e45');
    } else {
      g.addColorStop(0, '#07040f'); g.addColorStop(0.55, p2 ? '#2e0b1f' : '#190a21'); g.addColorStop(1, p2 ? '#54131c' : '#2d1124');
    }
    ctx.fillStyle = g;
    ctx.fillRect(-pad, -pad, W + pad * 2, FLOOR_PX + pad);

    // Subtle parallax shift for distant layer
    const pxFar = -camOffset * 0.25;
    const pxMid = -camOffset * 0.1;

    ctx.save();
    ctx.translate(pxFar, 0);
    if (bossIdx === 4) {
      // DOJO: Backlit shoji timber wall + warm volumetric shafts + pixel lanterns + scroll
      for (let x = 90; x < W - 90; x += 320) {
        ctx.fillStyle = 'rgba(255, 206, 130, 0.07)';
        ctx.fillRect(x, 120, 240, FLOOR_PX - 150);
        ctx.strokeStyle = '#3b281c';
        ctx.lineWidth = 8;
        ctx.strokeRect(x, 120, 240, FLOOR_PX - 150);
        ctx.lineWidth = 4;
        for (let gy = 220; gy < FLOOR_PX - 40; gy += 100) {
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + 240, gy); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x + 120, 120); ctx.lineTo(x + 120, FLOOR_PX - 30); ctx.stroke();
      }
      // Center calligraphy scroll
      ctx.fillStyle = '#3d1515';
      ctx.fillRect(W / 2 - 66, 260, 132, 280);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 5;
      ctx.strokeRect(W / 2 - 66, 260, 132, 280);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 64px serif';
      ctx.textAlign = 'center';
      ctx.fillText('剣', W / 2, 375);
      ctx.fillText('道', W / 2, 475);
    } else if (bossIdx === 0) {
      // VEYR: Molten lava waterfalls + basalt ribs
      for (const lx of [340, 960, 1580]) {
        const lg = ctx.createLinearGradient(lx - 44, 160, lx + 44, FLOOR_PX);
        lg.addColorStop(0, '#ff4500'); lg.addColorStop(0.5, '#ff8c1a'); lg.addColorStop(1, '#fde047');
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.25;
        ctx.fillRect(lx - 44, 160, 88, FLOOR_PX - 160);
        ctx.globalAlpha = 0.55;
        const off = (tick * 5) % 68;
        for (let y = 160 + off; y < FLOOR_PX; y += 68) ctx.fillRect(lx - 26, y, 52, 28);
        ctx.globalAlpha = 1;
        // Lava bloom mist at base
        const mist = ctx.createRadialGradient(lx, FLOOR_PX, 10, lx, FLOOR_PX, 210);
        mist.addColorStop(0, 'rgba(255, 100, 20, 0.35)');
        mist.addColorStop(1, 'rgba(255, 100, 20, 0)');
        ctx.fillStyle = mist;
        ctx.fillRect(lx - 210, FLOOR_PX - 210, 420, 210);
      }
    } else if (bossIdx === 1) {
      // SERAPHINA: Starfield + giant rotating ornate golden astrolabe
      ctx.fillStyle = '#e9d5ff';
      for (let i = 0; i < 90; i++) {
        const sx = (i * 211) % W;
        const sy = (i * 113) % (FLOOR_PX - 120);
        ctx.globalAlpha = 0.2 + (Math.sin(tick * 0.04 + i) + 1) * 0.35;
        const sz = (i % 4 === 0) ? 4 : 2;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(W / 2, 390);
      ctx.strokeStyle = p2 ? 'rgba(216, 180, 254, 0.34)' : 'rgba(250, 204, 21, 0.24)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 290, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(tick * 0.005);
      ctx.beginPath(); ctx.arc(0, 0, 215, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 215, Math.sin(a) * 215);
        ctx.lineTo(Math.cos(a) * 290, Math.sin(a) * 290);
        ctx.stroke();
      }
      ctx.restore();
    } else if (bossIdx === 2) {
      // KALDOR: Storm lightning + towering rune monoliths
      if ((tick % 210) < 5) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
        ctx.fillRect(-pad, -pad, W + pad * 2, FLOOR_PX + pad);
      }
      for (const mx of [280, 740, 1180, 1640]) {
        ctx.fillStyle = '#0f1b2b';
        ctx.fillRect(mx - 64, 170, 128, FLOOR_PX - 170);
        ctx.fillStyle = '#1e334d';
        ctx.fillRect(mx - 56, 180, 16, FLOOR_PX - 180);
        const pulse = 0.45 + Math.sin(tick * 0.05 + mx) * 0.25;
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.fillRect(mx - 6, 260, 12, 340);
        ctx.fillRect(mx - 26, 350, 52, 8);
        ctx.fillRect(mx - 26, 470, 52, 8);
      }
    } else {
      // MALAKOR: Colossal Solar Eclipse + radiating corona
      const ex = W / 2, ey = 355;
      const corona = ctx.createRadialGradient(ex, ey, 120, ex, ey, p2 ? 460 : 370);
      corona.addColorStop(0, p2 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(251, 191, 36, 0.85)');
      corona.addColorStop(0.35, p2 ? 'rgba(185, 28, 28, 0.36)' : 'rgba(217, 119, 6, 0.3)');
      corona.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = corona;
      ctx.fillRect(ex - 480, 0, 960, FLOOR_PX);
      ctx.fillStyle = '#07050c';
      ctx.beginPath(); ctx.arc(ex, ey, 130, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p2 ? '#f87171' : '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(ex, ey, 133, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Mid-ground pillars & hanging pixel lanterns
    ctx.save();
    ctx.translate(pxMid, 0);
    if (bossIdx === 4) {
      for (const lx of [340, 1580]) {
        const pulse = 0.88 + Math.sin(tick * 0.05 + lx) * 0.12;
        const lg = ctx.createRadialGradient(lx, 210, 15, lx, 210, 220 * pulse);
        lg.addColorStop(0, 'rgba(255, 200, 100, 0.3)');
        lg.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(lx - 230, 0, 460, 440);
        ctx.fillStyle = '#4a2e1b';
        ctx.fillRect(lx - 3, -pad, 6, 175 + pad);
        this._drawPixelSprite(ctx, this.sprites.props.lantern, lx, 240, 4, 1);
      }
    } else {
      ctx.fillStyle = bossIdx === 0 ? '#140b0c' : bossIdx === 1 ? '#151030' : bossIdx === 2 ? '#0b1421' : '#100918';
      for (const px of [90, 560, 1360, 1770]) {
        ctx.fillRect(px, -pad, 84, FLOOR_PX + pad);
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(px + 6, -pad, 10, FLOOR_PX + pad);
        ctx.fillStyle = bossIdx === 0 ? '#140b0c' : bossIdx === 1 ? '#151030' : bossIdx === 2 ? '#0b1421' : '#100918';
      }
    }
    ctx.restore();

    // Kaldor rain streaks
    if (bossIdx === 2) {
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.22)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 48; i++) {
        const rx = ((i * 97 + tick * 12) % (W + 120)) - 60;
        const ry = ((i * 73 + tick * 26) % FLOOR_PX);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 14, ry + 38); ctx.stroke();
      }
    }

    // Drifting ambient motes/embers
    for (const a of this.ambient) {
      const ax = ((a.x + tick * a.vx) % W + W) % W;
      const ay = ((a.y + tick * a.vy) % FLOOR_PX + FLOOR_PX) % FLOOR_PX;
      ctx.fillStyle = bossIdx === 0 ? `rgba(255,140,40,${a.alpha * 1.4})`
        : bossIdx === 1 ? `rgba(196,181,253,${a.alpha})`
        : bossIdx === 2 ? `rgba(125,211,252,${a.alpha})`
        : bossIdx === 3 ? `rgba(253,224,71,${a.alpha})`
        : `rgba(253,230,138,${a.alpha})`;
      ctx.fillRect(Math.round(ax), Math.round(ay), a.s, a.s);
    }

    // Arena Floor with stone/timber blocks, specular rim light, and subtle reflection
    const fg = ctx.createLinearGradient(0, FLOOR_PX, 0, H + pad);
    if (bossIdx === 4) {
      fg.addColorStop(0, '#443022'); fg.addColorStop(0.25, '#261a12'); fg.addColorStop(1, '#0e0906');
    } else if (bossIdx === 0) {
      fg.addColorStop(0, '#361a16'); fg.addColorStop(0.25, '#1d0f0e'); fg.addColorStop(1, '#0a0607');
    } else if (bossIdx === 1) {
      fg.addColorStop(0, '#2a214f'); fg.addColorStop(0.25, '#15102c'); fg.addColorStop(1, '#070614');
    } else if (bossIdx === 2) {
      fg.addColorStop(0, '#273a52'); fg.addColorStop(0.25, '#131f2e'); fg.addColorStop(1, '#070b14');
    } else {
      fg.addColorStop(0, '#2f192b'); fg.addColorStop(0.25, '#170d1a'); fg.addColorStop(1, '#07040c');
    }
    ctx.fillStyle = fg;
    ctx.fillRect(-pad, FLOOR_PX, W + pad * 2, H - FLOOR_PX + pad);

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    ctx.fillStyle = meta.accent;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(-pad, FLOOR_PX, W + pad * 2, 4);
    ctx.globalAlpha = 0.16;
    ctx.fillRect(-pad, FLOOR_PX + 4, W + pad * 2, 18);
    ctx.globalAlpha = 1;

    // Perspective floor masonry joints
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 3;
    for (let tx = 0; tx <= W; tx += 120) {
      ctx.beginPath();
      ctx.moveTo(tx, FLOOR_PX + 4);
      ctx.lineTo(tx + (tx - W / 2) * 0.22, H + pad);
      ctx.stroke();
    }
  }

  _drawTelegraphs(ctx, snap, tick) {
    const tKind = snap[80];
    if (!tKind) return;
    const tx = (snap[76] / SCALE) * WORLD_SCALE;
    const ty = (snap[77] / SCALE) * WORLD_SCALE;
    const tx2 = (snap[78] / SCALE) * WORLD_SCALE;
    const tx3 = (snap[79] / SCALE) * WORLD_SCALE;
    const bT = snap[62];
    const bDur = Math.max(1, snap[63]);
    const prog = Math.min(1, bT / bDur);
    const bPhase = snap[69];

    if (tKind === 1) {
      const xs = bPhase >= 2 ? [tx, tx2, tx3] : [tx, tx2];
      for (const px of xs) {
        const w = 52 + prog * 76;
        ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + prog * 0.26})`;
        ctx.fillRect(px - w / 2, 0, w, FLOOR_PX);
        ctx.strokeStyle = `rgba(254, 202, 202, ${0.5 + prog * 0.5})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px - w / 2, 0); ctx.lineTo(px - w / 2, FLOOR_PX);
        ctx.moveTo(px + w / 2, 0); ctx.lineTo(px + w / 2, FLOOR_PX);
        ctx.stroke();
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(px, FLOOR_PX - 4, w * 0.72, 16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (tKind === 2) {
      // Rotating violet Blink destination seal
      ctx.save();
      ctx.translate(tx, ty - 84);
      ctx.rotate(tick * 0.12);
      const r = 42 + (1 - prog) * 56;
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.5 + prog * 0.5})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(-r * 0.58, -r * 0.58, r * 1.16, r * 1.16);
      ctx.restore();
    } else if (tKind === 3) {
      // Meteor Hammer target ring
      const r = 60 + (1 - prog) * 130;
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + prog * 0.55})`;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.ellipse(tx, FLOOR_PX - 4, r, 24, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(251, 146, 60, ${0.14 + prog * 0.22})`;
      ctx.beginPath(); ctx.ellipse(tx, FLOOR_PX - 4, 140, 26, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(251, 191, 36, ${0.08 + prog * 0.16})`;
      ctx.fillRect(tx - 16, 0, 32, FLOOR_PX);
    }
  }

  _drawBoss(ctx, snap, bossIdx, tick, keyLabels) {
    const bx = (snap[56] / SCALE) * WORLD_SCALE;
    const by = (snap[57] / SCALE) * WORLD_SCALE;
    const facing = snap[60] || -1;
    const st = snap[61];
    const stT = snap[62];
    const stDur = Math.max(1, snap[63]);
    const phase = snap[69];
    const hurtFlash = snap[70];
    const armor = snap[81];

    if (st === 10) return;

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    const bank = this.sprites.bosses[bossIdx] || this.sprites.bosses[0];

    let pose = Math.floor(tick / 24) % 2 === 0 ? bank.idle0 : bank.idle1;
    if (st === 2 || st === 3) pose = bank.windup;
    else if (st === 4 || st === 5) pose = bank.attack;
    else if (st === 7) pose = bank.stagger;

    // Ground contact shadow + subtle reflection
    const shadowScale = Math.max(0.35, 1 - (FLOOR_PX - by) / 600);
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath();
    ctx.ellipse(bx, FLOOR_PX + 6, 84 * shadowScale, 18 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Phase 2 glowing aura behind boss
    if (phase >= 2 && st !== 9) {
      const aura = ctx.createRadialGradient(bx, by - 95, 20, bx, by - 95, 165);
      aura.addColorStop(0, meta.glow + '60');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(bx - 170, by - 265, 340, 320);
    }

    // Seraphina rotating golden halo rings behind sprite
    if (bossIdx === 1 && st !== 9) {
      ctx.save();
      ctx.translate(bx, by - 108);
      ctx.rotate(tick * 0.04);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.45)';
      ctx.beginPath(); ctx.ellipse(0, 0, 96, 36, 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    let bob = bossIdx === 1 ? Math.sin(tick * 0.09) * 12 : 0;
    const alpha = st === 9 ? Math.max(0, 1 - stT / 60) : 1;
    const pxScale = bossIdx === 2 ? 5 : 4.5; // Crisp high-presence boss scale
    const intScale = bossIdx === 2 ? 5 : 4; // True integer pixel scale for razor-sharp edges!

    this._drawPixelSprite(ctx, pose, bx, by + bob + 4, intScale, facing, hurtFlash > 0, alpha);

    // Boss sweeping HD attack crescent ribbon!
    if (st === 4 || st === 5) {
      const isCrim = st === 5;
      const a0 = facing > 0 ? -1.35 : Math.PI - 0.85;
      const a1 = facing > 0 ? 0.85 : Math.PI + 1.35;
      drawCrescentRibbon(ctx, bx + facing * 22, by - 88, isCrim ? 148 : 132, isCrim ? 86 : 82, a0, a1, isCrim ? '#ef4444' : meta.accent, '#ffffff', 0.92);
    }

    // Runic Armor Tower Shield Overlay (Kaldor / Malakor P2 / Dojo Armor)
    if (armor > 0) {
      const pulse = 0.72 + Math.sin(tick * 0.18) * 0.2;
      ctx.save();
      ctx.translate(bx, by + bob);
      ctx.scale(facing, 1);
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.2})`;
      ctx.lineWidth = 6;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(52, -172); ctx.lineTo(94, -142); ctx.lineTo(94, -22); ctx.lineTo(52, 8); ctx.lineTo(32, -22); ctx.lineTo(32, -142);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // CRYSTAL-CLEAR 1080p COMBAT TELEGRAPHS
    if (st === 2) {
      // Gold 4-point star glint + shrinking timing ring!
      const prog = Math.min(1, stT / stDur);
      const gx = bx - facing * 42;
      const gy = by - 144;
      const r = Math.max(12, (1 - prog) * 108);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + prog * 0.6})`;
      ctx.lineWidth = 5;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.stroke();
      const sl = 24 + prog * 46;
      ctx.strokeStyle = '#fefce8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx - sl, gy); ctx.lineTo(gx + sl, gy);
      ctx.moveTo(gx, gy - sl); ctx.lineTo(gx, gy + sl);
      ctx.stroke();
      ctx.restore();
    } else if (st === 3) {
      // Crimson Perilous Diamond (!) + shrinking danger ring
      const prog = Math.min(1, stT / stDur);
      const gx = bx;
      const gy = by - 216;
      const pulse = 1 + Math.sin(tick * 0.48) * 0.14;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(pulse, pulse);
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 24;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.95)';
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(34, 0); ctx.lineTo(0, 34); ctx.lineTo(-34, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 2);
      ctx.restore();
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + prog * 0.5})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(bx, by - 96, Math.max(24, (1 - prog) * 140), 0, Math.PI * 2); ctx.stroke();
    } else if (st === 7) {
      // STAGGERED: Riposte Prompt with player's actual keybind!
      const pulse = 0.72 + Math.sin(tick * 0.25) * 0.28;
      ctx.save();
      ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 12;
      ctx.fillText(`[${keyLabels.art || 'I'} / ${keyLabels.slash || 'LMB'}] RUNIC RIPOSTE!`, bx, by - 210);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(bx, by - 88, 56 + Math.sin(tick * 0.25) * 12, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    } else if (st === 11 && armor > 0) {
      ctx.save();
      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = '#000';
      ctx.shadowBlur = 10;
      ctx.fillText(`RUNIC ARMOR — HOLD [${keyLabels.slash || 'LMB'}] OR [${keyLabels.art || 'I'}]`, bx, by - 210);
      ctx.restore();
    }
  }

  _drawPlayer(ctx, snap, tick) {
    const px = (snap[32] / SCALE) * WORLD_SCALE;
    const py = (snap[33] / SCALE) * WORLD_SCALE;
    const facing = snap[36] || 1;
    const st = snap[37];
    const stT = snap[38];
    const invul = snap[43];
    const chargeT = snap[47];
    const counterWin = snap[48];
    const wardTimer = snap[49];

    // Ground shadow
    const sh = Math.max(0.3, 1 - (FLOOR_PX - py) / 560);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(px, FLOOR_PX + 5, 48 * sh, 12 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hero separation rim-glow so Hero stays crystal-clear even when overlapping dark bosses!
    const hGlow = ctx.createRadialGradient(px, py - 58, 12, px, py - 58, 76);
    hGlow.addColorStop(0, counterWin > 0 ? 'rgba(253, 224, 71, 0.28)' : 'rgba(56, 189, 248, 0.22)');
    hGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(px - 80, py - 138, 160, 156);

    // Flowing HD cyan/gold scarf behind hero
    ctx.save();
    ctx.strokeStyle = counterWin > 0 ? '#fde047' : '#38bdf8';
    ctx.shadowColor = counterWin > 0 ? '#facc15' : '#0ea5e9';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - facing * 12, py - 76);
    const w1 = Math.sin(tick * 0.24) * 16;
    const w2 = Math.cos(tick * 0.24) * 22;
    ctx.quadraticCurveTo(px - facing * 52, py - 76 + w1, px - facing * 84, py - 58 + w2);
    ctx.stroke();
    ctx.restore();

    // Pick animated pixel-art pose frame
    const HBank = this.sprites.hero;
    let spr = Math.floor(tick / 20) % 2 === 0 ? HBank.idle0 : HBank.idle1;
    if (st === 1) {
      const f = Math.floor(tick / 5) % 4;
      spr = HBank['run' + f];
    } else if (st === 2) spr = HBank.jump;
    else if (st === 3) spr = HBank.fall;
    else if (st === 4 || st === 6 || st === 9 || st === 11) spr = HBank.slash1;
    else if (st === 5) spr = HBank.slash2;
    else if (st === 7 || st === 12 || st === 13) spr = HBank.slash_heavy;
    else if (st === 8) spr = HBank.up_slash;
    else if (st === 10) spr = HBank.pogo;
    else if (st === 14 || st === 15) spr = HBank.parry;
    else if (st === 17) spr = HBank.dash;
    else if (st === 23) spr = HBank.hurt;

    const blink = invul > 0 && st !== 17 && st !== 21 && st !== 22 && Math.floor(tick / 3) % 2 === 0;
    const useFlash = st === 23 && stT < 4;
    this._drawPixelSprite(ctx, spr, px, py + 4, 4, facing, useFlash, blink ? 0.5 : 1);

    // Hero weapon ribbons & held blade
    this._drawHeroWeapon(ctx, px, py, facing, st, stT, chargeT, counterWin, tick);

    // Charge Aura (Hold Slash)
    if (chargeT >= 6) {
      const ready = chargeT >= 18;
      const r = ready ? 76 + Math.sin(tick * 0.45) * 12 : 40 + chargeT * 1.8;
      ctx.save();
      ctx.strokeStyle = ready ? '#fde047' : '#38bdf8';
      ctx.shadowColor = ready ? '#facc15' : '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.lineWidth = ready ? 6 : 4;
      ctx.beginPath(); ctx.arc(px, py - 56, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Flash Counter Ready Aura
    if (counterWin > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(1, counterWin / 10)})`;
      ctx.lineWidth = 5;
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 18;
      ctx.beginPath(); ctx.arc(px, py - 56, 68, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Aegis Ward Hex Barrier
    if (wardTimer > 0) {
      ctx.save();
      ctx.translate(px, py - 56);
      ctx.rotate(tick * 0.035);
      const pulse = 0.6 + Math.sin(tick * 0.18) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.16})`;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * 74, hy = Math.sin(a) * 74;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Parry Runic Ward Arc
    if (st === 14 || st === 15) {
      const isPerfect = st === 14;
      const a0 = facing > 0 ? -1.15 : Math.PI - 1.15;
      const a1 = facing > 0 ? 1.15 : Math.PI + 1.15;
      drawCrescentRibbon(ctx, px + facing * 34, py - 56, 72, isPerfect ? 52 : 60, a0, a1, isPerfect ? '#fde047' : '#fb923c', '#ffffff', isPerfect ? 0.95 : 0.65);
    }
  }

  _drawHeroWeapon(ctx, px, py, facing, st, stT, chargeT, counterWin, tick) {
    if (st >= 4 && st <= 13) {
      const isGold = st === 7 || st === 12 || st === 13;
      const col = isGold ? '#fde047' : st === 11 ? '#c084fc' : '#38bdf8';
      if (st === 8) {
        // Sky Cleave vertical ribbon
        drawCrescentRibbon(ctx, px + facing * 12, py - 76, 134, 82, -2.6, -0.45, col, '#ffffff', 0.95);
      } else if (st === 10) {
        // Down-Thrust Pogo beam spear!
        ctx.save();
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 20;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(px - 18, py - 24); ctx.lineTo(px + 18, py - 24); ctx.lineTo(px, py + 94);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(px - 7, py - 20); ctx.lineTo(px + 7, py - 20); ctx.lineTo(px, py + 86);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const rOut = st === 13 || st === 12 ? 156 : st === 7 || st === 11 ? 136 : 114;
        const rIn = rOut - (isGold ? 54 : 40);
        const a0 = facing > 0 ? -1.2 : Math.PI - 0.95;
        const a1 = facing > 0 ? 0.95 : Math.PI + 1.2;
        drawCrescentRibbon(ctx, px + facing * 18, py - 58, rOut, rIn, a0, a1, col, '#ffffff', 0.95);
      }
      return;
    }
    if (st === 19 || st === 21 || st === 22) {
      // Blink Strike / Ultimate / Riposte cross-cleave!
      const col = st === 19 ? '#c084fc' : '#fde047';
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 28;
      ctx.strokeStyle = col; ctx.lineWidth = 18; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - 96, py - 140); ctx.lineTo(px + 116, py + 12);
      ctx.moveTo(px + 116, py - 140); ctx.lineTo(px - 96, py + 12);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
      return;
    }
    // Resting glowing runic blade held across back/side (skip during parry where sprite holds raised blade)
    if (st !== 14 && st !== 15) {
      const bladeCol = chargeT >= 18 || counterWin > 0 ? '#fde047' : '#67f6ff';
      const bob = Math.sin(tick * 0.14) * 5;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(facing, 1);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#06070d';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(14, -44); ctx.lineTo(-48, -94 + bob); ctx.stroke();
      ctx.strokeStyle = bladeCol;
      ctx.shadowColor = bladeCol; ctx.shadowBlur = 12;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawProjectiles(ctx, snap, tick) {
    const pc = snap[88];
    for (let i = 0; i < pc; i++) {
      const b = 96 + i * 8;
      const kind = snap[b];
      const x = (snap[b + 2] / SCALE) * WORLD_SCALE;
      const y = (snap[b + 3] / SCALE) * WORLD_SCALE;
      const vx = snap[b + 4];
      const r = (snap[b + 6] / SCALE) * WORLD_SCALE;
      const flags = snap[b + 7];
      const parryable = (flags & 1) !== 0;

      ctx.save();
      if (kind === 7) {
        const g = ctx.createLinearGradient(x - r * 1.4, 0, x + r * 1.4, 0);
        g.addColorStop(0, 'rgba(220,38,38,0)'); g.addColorStop(0.5, '#ef4444'); g.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 1.4, 0, r * 2.8, FLOOR_PX);
        ctx.fillStyle = '#fef2f2';
        ctx.fillRect(x - r * 0.35, 0, r * 0.7, FLOOR_PX);
      } else if (kind === 2) {
        // Pogoable ground shockwave crest!
        const dir = vx >= 0 ? 1 : -1;
        ctx.shadowColor = '#ff6a1a'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#ff6a1a';
        ctx.beginPath();
        ctx.moveTo(x - dir * r, FLOOR_PX);
        ctx.quadraticCurveTo(x, FLOOR_PX - r * 1.85, x + dir * r, FLOOR_PX);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fde047'; ctx.lineWidth = 5; ctx.stroke();
      } else if (kind === 1 || kind === 8 || kind === 3 || kind === 5) {
        const dir = vx >= 0 ? 1 : -1;
        const col = kind === 1 ? '#38bdf8' : kind === 8 ? '#fde047' : kind === 3 ? '#fb923c' : '#c084fc';
        const a0 = dir > 0 ? -1.05 : Math.PI - 1.05;
        const a1 = dir > 0 ? 1.05 : Math.PI + 1.05;
        drawCrescentRibbon(ctx, x - dir * 18, y, r * 1.25, r * 0.72, a0, a1, col, '#ffffff', 0.96);
        if (parryable) {
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        const col = kind === 6 ? '#fde047' : kind === 9 ? '#38bdf8' : kind === 4 ? '#f472b6' : '#c084fc';
        const glow = ctx.createRadialGradient(x, y, 4, x, y, r * 1.35);
        glow.addColorStop(0, '#ffffff'); glow.addColorStop(0.45, col); glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, Math.PI * 2); ctx.fill();
        if (parryable) {
          ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.arc(x, y, r * (1.1 + Math.sin(tick * 0.35) * 0.14), 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  _drawVfx(ctx, snap) {
    const vc = snap[89];
    const palette = ['#fde047', '#38bdf8', '#ef4444', '#facc15', '#c084fc', '#fb923c', '#ffffff', '#fef08a', '#7dd3fc', '#67e8f9', '#f472b6', '#6ee7b7'];
    for (let i = 0; i < vc; i++) {
      const b = 224 + i * 6;
      const kind = snap[b];
      const x = (snap[b + 1] / SCALE) * WORLD_SCALE;
      const y = (snap[b + 2] / SCALE) * WORLD_SCALE;
      const vx = snap[b + 3];
      const vy = snap[b + 4];
      const life = snap[b + 5];
      ctx.save();
      ctx.globalAlpha = Math.min(1, life / 14);
      ctx.strokeStyle = palette[kind] || '#ffffff';
      ctx.fillStyle = palette[kind] || '#ffffff';
      if (kind === 0 || kind === 7 || kind === 10) {
        ctx.lineWidth = kind === 7 ? 7 : 5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * 0.85, y - vy * 0.85); ctx.stroke();
      } else if (kind === 11 || kind === 6) {
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(x, y, Math.max(8, (16 - life) * 5.2), 0, Math.PI * 2); ctx.stroke();
      } else {
        const s = kind === 8 ? 14 : 10;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.restore();
    }
  }

  _drawHitboxes(ctx, snap) {
    const px = (snap[32] / SCALE) * WORLD_SCALE;
    const py = (snap[33] / SCALE) * WORLD_SCALE;
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.strokeRect(px - 7 * WORLD_SCALE, py - 22 * WORLD_SCALE, 14 * WORLD_SCALE, 22 * WORLD_SCALE);
    if (snap[53] > 0 && snap[54] > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.strokeStyle = '#38bdf8';
      const x = (snap[51] / SCALE) * WORLD_SCALE, y = (snap[52] / SCALE) * WORLD_SCALE;
      const w = (snap[53] / SCALE) * WORLD_SCALE, h = (snap[54] / SCALE) * WORLD_SCALE;
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    }
    if (snap[71] > 0 && snap[74] > 0) {
      const crim = snap[71] === 2;
      ctx.fillStyle = crim ? 'rgba(239,68,68,0.26)' : 'rgba(250,204,21,0.26)';
      ctx.strokeStyle = crim ? '#ef4444' : '#facc15';
      const x = (snap[72] / SCALE) * WORLD_SCALE, y = (snap[73] / SCALE) * WORLD_SCALE;
      const w = (snap[74] / SCALE) * WORLD_SCALE, h = (snap[75] / SCALE) * WORLD_SCALE;
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    }
  }

  _drawDmgNums(ctx, snap) {
    const dc = snap[91];
    ctx.textAlign = 'center';
    for (let i = 0; i < dc; i++) {
      const b = 464 + i * 5;
      const x = (snap[b] / SCALE) * WORLD_SCALE;
      const y = (snap[b + 1] / SCALE) * WORLD_SCALE;
      const val = snap[b + 2];
      const kind = snap[b + 3];
      const life = snap[b + 4];
      ctx.save();
      ctx.globalAlpha = Math.min(1, life / 14);
      let txt = `${val}`, col = '#f1f5f9', size = 34;
      if (kind === 1) { txt = `PARRY ×${val}`; col = '#fde047'; size = 40; }
      else if (kind === 2) { txt = `RIPOSTE ${val}!`; col = '#fef08a'; size = 50; }
      else if (kind === 3) { txt = `REFLECT ${val}!`; col = '#a7f3d0'; size = 44; }
      else if (kind === 4) { txt = `-1 SOUL`; col = '#f87171'; size = 36; }
      else if (kind === 5) { txt = `POSTURE BROKEN!`; col = '#fde047'; size = 48; }
      else if (kind === 6) { txt = `GUARD CRUSH!`; col = '#ef4444'; size = 44; }
      else if (kind === 7) { txt = `LATE DEFLECT`; col = '#fb923c'; size = 34; }
      else if (kind === 8) { txt = `COUNTER ${val}!`; col = '#fde047'; size = 44; }
      else if (kind === 9) { txt = val > 0 ? `POGO ${val}` : `POGO!`; col = '#67e8f9'; size = 38; }
      else if (kind === 10) { txt = `SHATTER ${val}!`; col = '#7dd3fc'; size = 46; }
      else if (kind === 11) { txt = `WARD BLOCK!`; col = '#38bdf8'; size = 40; }
      else if (kind === 12) { txt = `${val}!`; col = '#bae6fd'; size = 42; }
      ctx.font = `900 ${size}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(5, 6, 12, 0.9)';
      ctx.strokeText(txt, x, y);
      ctx.fillStyle = col;
      ctx.fillText(txt, x, y);
      ctx.restore();
    }
  }

  _drawHud(ctx, snap, meta, slowMo, fps, k, info) {
    const hp = snap[39], maxHp = snap[40];
    const mana = snap[41], maxMana = snap[42];
    const counterWin = snap[48];
    const wardTimer = snap[49];
    const chargeT = snap[47];
    const bossHp = snap[65], bossMaxHp = snap[66];
    const bossPosture = snap[67], bossMaxPosture = snap[68];
    const bossPhase = snap[69];
    const bossArmor = snap[81];

    // TOP-LEFT: Ornate Player Vitality & Runic Mana Panel (Native 1080p!)
    ctx.fillStyle = 'rgba(8, 10, 18, 0.78)';
    ctx.fillRect(36, 28, 430, 118);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 28, 430, 118);

    // 6 Beveled Crimson Soul Gems
    for (let i = 0; i < maxHp; i++) {
      const gx = 74 + i * 62;
      const gy = 64;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gx, gy - 20); ctx.lineTo(gx + 20, gy); ctx.lineTo(gx, gy + 20); ctx.lineTo(gx - 20, gy);
      ctx.closePath();
      if (i < hp) {
        ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#dc2626';
      } else {
        ctx.fillStyle = '#181e2e';
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = i < hp ? '#fecaca' : '#334155';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      if (i < hp) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.moveTo(gx, gy - 14); ctx.lineTo(gx + 8, gy - 4); ctx.lineTo(gx, gy - 2); ctx.lineTo(gx - 8, gy - 4); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // 4-Crystal Runic Mana Gauge
    const ultReady = mana >= 75;
    ctx.fillStyle = '#0c1220';
    ctx.fillRect(54, 102, 392, 26);
    const mw = (mana / Math.max(1, maxMana)) * 392;
    const mg = ctx.createLinearGradient(54, 0, 446, 0);
    mg.addColorStop(0, ultReady ? '#d97706' : '#0284c7');
    mg.addColorStop(1, ultReady ? '#fef08a' : '#67e8f9');
    ctx.fillStyle = mg;
    ctx.fillRect(54, 102, mw, 26);
    ctx.strokeStyle = ultReady ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(54, 102, 392, 26);
    for (let d = 1; d < 4; d++) {
      ctx.fillStyle = '#070912';
      ctx.fillRect(54 + d * 98 - 2, 102, 4, 26);
    }

    // Dynamic Status Pills under Player Panel
    let pillX = 36;
    const drawPill = (label, bg, fg) => {
      ctx.font = '800 18px system-ui, sans-serif';
      const tw = ctx.measureText(label).width + 24;
      ctx.fillStyle = bg;
      ctx.fillRect(pillX, 158, tw, 34);
      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.fillText(label, pillX + 12, 181);
      pillX += tw + 10;
    };
    if (ultReady) drawPill(`[${k.ult || 'U'}] ULTIMATE READY`, 'rgba(245,158,11,0.92)', '#09090b');
    if (wardTimer > 0) drawPill(`AEGIS WARD ${(wardTimer / 60).toFixed(1)}s`, 'rgba(14,165,233,0.9)', '#fff');
    if (counterWin > 0) drawPill(`FLASH COUNTER [${k.slash || 'LMB'}]`, 'rgba(250,204,21,0.94)', '#09090b');
    if (chargeT >= 18) drawPill('CHARGED CLEAVE!', 'rgba(253,224,71,0.94)', '#09090b');
    if (slowMo) drawPill('SLOW-MO 50%', 'rgba(168,85,247,0.9)', '#fff');

    // TOP-RIGHT: Minimal [ESC] Menu Hint + Parry Streak + Combo + Feedback Badge
    ctx.textAlign = 'right';
    ctx.font = '700 18px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
    const mins = Math.floor(info.tick / 3600);
    const secs = ((info.tick % 3600) / 60).toFixed(1).padStart(4, '0');
    const rightTop = `${this.showFps ? `${fps} FPS  ·  ` : ''}${mins}:${secs}  ·  [ESC] MENU`;
    ctx.fillText(rightTop, W - 38, 52);

    if (info.parryStreak > 0) {
      ctx.font = '900 28px system-ui, sans-serif';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`PARRY STREAK ×${info.parryStreak}`, W - 38, 92);
    }
    if (info.comboHits >= 2) {
      ctx.font = '900 26px system-ui, sans-serif';
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`${info.comboHits} HIT COMBO  ·  ${info.comboDmg} DMG`, W - 38, 128);
    }

    if (info.fbTimer > 0 && info.fbKind > 0) {
      const fbMap = {
        1: ['PERFECT PARRY!', '#fde047'],
        2: [`LATE DEFLECT (+${info.fbDelta}f) — 0 DMG`, '#fb923c'],
        3: [`EARLY PARRY (-${info.fbDelta}f)`, '#f87171'],
        4: ['FLASH COUNTER!', '#fef08a'],
        5: ['POGO BOUNCE!', '#67e8f9'],
        6: ['RUNIC ARMOR SHATTERED!', '#7dd3fc'],
        7: ['SPELL REFLECTED!', '#a7f3d0'],
        8: ['PHASE DASH!', '#38bdf8'],
        9: ['AEGIS WARD BLOCKED!', '#38bdf8'],
      };
      const entry = fbMap[info.fbKind];
      if (entry) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, info.fbTimer / 12);
        ctx.font = '900 24px system-ui, sans-serif';
        const tw = ctx.measureText(entry[0]).width + 36;
        ctx.fillStyle = 'rgba(8, 10, 18, 0.88)';
        ctx.fillRect(W - 38 - tw, 144, tw, 46);
        ctx.strokeStyle = entry[1];
        ctx.lineWidth = 2.5;
        ctx.strokeRect(W - 38 - tw, 144, tw, 46);
        ctx.fillStyle = entry[1];
        ctx.textAlign = 'right';
        ctx.fillText(entry[0], W - 56, 175);
        ctx.restore();
      }
    }

    // TOP-CENTER: DOJO LESSON CARD (Crisp 1080p, generously spaced!)
    if (info.bossIdx === 4) {
      const lessons = getDojoLessons(k);
      const lesson = lessons[Math.min(7, info.tutStep)];
      const bw = 680, bh = 148, bx = (W - bw) / 2, by = 24;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = info.tutBanner > 0 ? '#fde047' : '#10b981';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.textAlign = 'center';
      ctx.font = '900 23px system-ui, sans-serif';
      ctx.fillStyle = info.tutBanner > 0 ? '#fde047' : '#6ee7b7';
      ctx.fillText(info.dojoBeh === 0 ? lesson.title : 'SANCTUARY DOJO  ·  CUSTOM DRILL', W / 2, by + 36);
      ctx.font = '600 21px system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      if (info.dojoBeh === 0) {
        ctx.fillText(lesson.line1, W / 2, by + 72);
        ctx.fillText(lesson.line2, W / 2, by + 102);
      } else {
        ctx.fillText('Custom training dummy active — open [ESC] to switch drills', W / 2, by + 76);
        ctx.fillText('Press [H] for Hitboxes  ·  [T] for 50% Slow-Motion', W / 2, by + 108);
      }
      if (info.dojoBeh === 0 && info.tutGoal > 0) {
        ctx.fillStyle = '#fde047';
        ctx.font = '800 19px ui-monospace, monospace';
        ctx.fillText(`PROGRESS  ${info.tutProg} / ${info.tutGoal}   ·   [ESC] DOJO OPTIONS`, W / 2, by + 134);
      }
    }

    // BOTTOM-CENTER: Ornate 1080p Boss Bar
    const barW = 1080;
    const barX = (W - barW) / 2;
    const barY = H - 104;
    ctx.fillStyle = 'rgba(7, 9, 16, 0.84)';
    ctx.fillRect(barX - 24, barY - 46, barW + 48, 120);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX - 24, barY - 46, barW + 48, 120);

    ctx.textAlign = 'left';
    ctx.font = '900 24px Georgia, serif';
    ctx.fillStyle = meta.accent;
    ctx.fillText(meta.name + (bossPhase >= 2 ? '   —   PHASE II' : ''), barX, barY - 14);

    ctx.textAlign = 'right';
    if (bossArmor > 0) {
      ctx.font = '800 21px system-ui, sans-serif';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`RUNIC ARMOR ×${bossArmor}`, barX + barW, barY - 14);
    } else if (info.bossIdx < 4) {
      ctx.font = '700 20px ui-monospace, monospace';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`CHALLENGER ${info.bossIdx + 1} / 4`, barX + barW, barY - 14);
    }

    // HP Bar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(barX, barY, barW, 24);
    const hpw = (bossHp / Math.max(1, bossMaxHp)) * barW;
    const hpg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    hpg.addColorStop(0, '#991b1b');
    hpg.addColorStop(1, meta.accent);
    ctx.fillStyle = hpg;
    ctx.fillRect(barX, barY, hpw, 24);
    if (info.bossIdx < 4) {
      ctx.fillStyle = '#070912';
      ctx.fillRect(barX + barW / 2 - 2, barY, 4, 24);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(barX, barY, barW, 24);

    // Sekiro-style center-out Posture Gauge
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(barX, barY + 34, barW, 18);
    const pRatio = bossPosture / Math.max(1, bossMaxPosture);
    const pw = pRatio * barW;
    ctx.fillStyle = pRatio >= 0.8 ? '#fef08a' : '#f59e0b';
    ctx.fillRect(barX + (barW - pw) / 2, barY + 34, pw, 18);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
    ctx.strokeRect(barX, barY + 34, barW, 18);
  }

  _drawBanner(ctx, title, subtitle, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(5, 7, 14, 0.82)';
    ctx.fillRect(0, H / 2 - 110, W, 220);
    ctx.fillStyle = color;
    ctx.fillRect(0, H / 2 - 110, W, 4);
    ctx.fillRect(0, H / 2 + 106, W, 4);
    ctx.textAlign = 'center';
    ctx.font = '900 62px Georgia, serif';
    ctx.fillStyle = color;
    ctx.fillText(title, W / 2, H / 2 - 8);
    ctx.font = '700 26px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subtitle, W / 2, H / 2 + 56);
    ctx.restore();
  }

  _drawResultScreen(ctx, win, rank, parries, maxStreak, dmgTaken, rushMode, tick, k) {
    ctx.fillStyle = 'rgba(5, 7, 14, 0.86)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '900 84px Georgia, serif';
    ctx.fillStyle = win ? '#fde047' : '#ef4444';
    ctx.fillText(win ? (rushMode === 1 ? 'GAUNTLET CONQUERED' : 'DUEL VICTORY') : 'FALLEN IN BATTLE', W / 2, 340);

    const ranks = ['C', 'B', 'A', 'S'];
    if (win) {
      ctx.font = '900 112px Georgia, serif';
      ctx.fillStyle = rank === 3 ? '#fef08a' : '#38bdf8';
      ctx.fillText(`RANK ${ranks[rank] || 'C'}`, W / 2, 488);
    }
    const mins = Math.floor(tick / 3600);
    const secs = ((tick % 3600) / 60).toFixed(1).padStart(4, '0');
    ctx.font = '700 32px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`TIME ${mins}:${secs}   ·   PARRIES ${parries}   ·   BEST STREAK ×${maxStreak}   ·   HITS TAKEN ${dmgTaken}`, W / 2, 620);
    ctx.font = '700 28px ui-monospace, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('PRESS [R] TO RETRY   ·   PRESS [ESC] FOR MENU', W / 2, 720);
  }
}
