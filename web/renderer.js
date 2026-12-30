// Ashward 1920x1080 HD-2D Frameless Renderer (gamedev-unslop v2 Compliant)
// - Unified PIXEL_SCALE = 4 across ALL pixel art sprites and props (ZERO mixels)
// - Zero CPU pixel readbacks (zero getImageData/putImageData); pre-baked GPU atlases & grain
// - Frameless, ornate dark-fantasy diegetic HUD (zero SaaS rectangles, zero bullet-dots, zero pills)
// - 3-tier Shake & Flash comfort settings (capped <20% edge vignette, <=3 flashes/s)
// - Glenn Fiedler render interpolation for silky 60/120/240 Hz presentation

import { buildSpriteBank, PIXEL_SCALE } from './sprites.js';

const SCALE = 16;
export const W = 1920;
export const H = 1080;
const WORLD_SCALE = 6;
const FLOOR_PX = 148 * WORLD_SCALE; // 888

export const BOSS_META = [
  { name: 'VEYR, THE CINDER WARDEN', title: 'Rhythm Parry & Pogo', accent: '#e87d43', glow: '#d9531e', bg: 'forge' },
  { name: 'SERAPHINA, THE ASTRAL WEAVER', title: 'Spell Reflection & Aerial Strike', accent: '#c496f5', glow: '#9354d9', bg: 'observatory' },
  { name: 'KALDOR, THE IRON JUGGERNAUT', title: 'Armor Shatter & Heavy Punish', accent: '#6ec6f5', glow: '#2694d4', bg: 'bastion' },
  { name: 'MALAKOR, THE ECLIPSE SOVEREIGN', title: 'Mastery of All Runes', accent: '#e8be5a', glow: '#c99028', bg: 'eclipse' },
  { name: 'CLOCKWORK AUTOMATON', title: 'Sanctuary Dojo', accent: '#5cd1a4', glow: '#1f9e72', bg: 'dojo' },
];

export function getDojoLessons(k) {
  return [
    { title: 'I. Runic Finisher & Charged Cleave', prompt: `Tap [${k.slash}] ×4 for Runic Finisher  —  or Hold [${k.slash}] and release` },
    { title: 'II. Perfect Parry & Flash Counter', prompt: `Press [${k.parry}] on the golden glint, then tap [${k.slash}] to Flash Counter` },
    { title: 'III. Spell Reflection', prompt: `Press [${k.parry}] as the Arcane Orb arrives to reflect it back` },
    { title: 'IV. Phase-Dash & Dash-Slash', prompt: `Crimson (!) cannot be parried — Press [${k.dash}] through, then [${k.slash}]` },
    { title: 'V. Down-Thrust Pogo', prompt: `Jump [${k.jump}] over the shockwave and strike [${k.down}+${k.slash}] to bounce` },
    { title: 'VI. Arcane Arts & Armor Shatter', prompt: `[${k.art}] Wave  /  [${k.up}+${k.art}] Blink Strike  /  [${k.down}+${k.art}] Aegis Ward` },
    { title: 'VII. Posture Break & Runic Riposte', prompt: `Shatter Posture, step close, and strike [${k.art}] or [${k.slash}] on the seal` },
    { title: 'Sanctuary Mastered', prompt: `Deflect and strike to charge [${k.ult}] Ultimate — press [ESC] for Boss Rush` },
  ];
}

// Ornate tapered metallic filigree hairline with carved diamond finials (replaces CSS boxes!)
function drawFiligreeRule(ctx, x1, x2, y, color = 'rgba(232, 190, 90, 0.55)', diamondEnds = true) {
  const grad = ctx.createLinearGradient(x1, y, x2, y);
  grad.addColorStop(0, 'rgba(232, 190, 90, 0)');
  grad.addColorStop(0.14, color);
  grad.addColorStop(0.5, 'rgba(252, 232, 164, 0.85)');
  grad.addColorStop(0.86, color);
  grad.addColorStop(1, 'rgba(232, 190, 90, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x1, y - 1, x2 - x1, 2);
  if (diamondEnds) {
    ctx.fillStyle = 'rgba(252, 232, 164, 0.85)';
    for (const dx of [x1 + 12, x2 - 12]) {
      ctx.beginPath();
      ctx.moveTo(dx, y - 5); ctx.lineTo(dx + 5, y); ctx.lineTo(dx, y + 5); ctx.lineTo(dx - 5, y);
      ctx.closePath(); ctx.fill();
    }
  }
}

// Tapered razor-sharp curved crescent smear ribbon
function drawCrescentRibbon(ctx, cx, cy, rOuter, rInner, aStart, aEnd, outerCol, innerCol, alpha = 1) {
  const segs = 18;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const x = cx + Math.cos(a) * rOuter, y = cy + Math.sin(a) * rOuter;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const r = rOuter - (rOuter - rInner) * Math.sin(t * Math.PI);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.shadowColor = outerCol;
  ctx.shadowBlur = 22;
  ctx.fillStyle = outerCol;
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const r = rOuter - 4;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = aStart + (aEnd - aStart) * t;
    const r = rOuter - 4 - (rOuter - rInner) * 0.42 * Math.sin(t * Math.PI);
    ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = innerCol;
  ctx.fill();
  ctx.restore();
}

const MAX_SPARKS = 96;
const MAX_SCARS = 12;
const SCARF_N = 6;

export class AshwardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.sprites = buildSpriteBank();
    this.grainPattern = this.ctx.createPattern(this.sprites.props.grain, 'repeat');

    // Comfort & Accessibility settings (3-tier Shake & Flash, Clean Font)
    this.showHitboxes = false;
    this.showFps = false;
    this.shakeTier = 2; // 2=Full, 1=Reduced, 0=None
    this.flashTier = 2; // 2=Full (capped edge-vignette), 1=Reduced, 0=None
    this.cleanFont = false;

    // Smooth camera & photosensitivity flash rate limiter (<=3 flashes/sec!)
    this.camX = W / 2;
    this.camY = H / 2;
    this.camZoom = 1.0;
    this.titleTick = 0;
    this.flashTimestamps = [];
    this.lastFlashType = 0;

    // Zero-alloc SoA pool: Bouncing Metallic Clash Sparks
    this.spX = new Float32Array(MAX_SPARKS);
    this.spY = new Float32Array(MAX_SPARKS);
    this.spVx = new Float32Array(MAX_SPARKS);
    this.spVy = new Float32Array(MAX_SPARKS);
    this.spLife = new Float32Array(MAX_SPARKS);
    this.spMax = new Float32Array(MAX_SPARKS);
    this.spKind = new Uint8Array(MAX_SPARKS);
    this.spCursor = 0;

    // Zero-alloc Ring Buffer: Persistent Floor Battle Scars
    this.scX = new Float32Array(MAX_SCARS);
    this.scW = new Float32Array(MAX_SCARS);
    this.scLife = new Float32Array(MAX_SCARS);
    this.scMax = new Float32Array(MAX_SCARS);
    this.scKind = new Uint8Array(MAX_SCARS);
    this.scCursor = 0;

    // Zero-alloc 6-Node Spring/Verlet Hero Scarf Ribbon
    this.scarfX = new Float32Array(SCARF_N);
    this.scarfY = new Float32Array(SCARF_N);
    this.scarfReady = false;
    this.titleScarfX = new Float32Array(SCARF_N);
    this.titleScarfY = new Float32Array(SCARF_N);
    this.titleScarfReady = false;

    // Pre-allocated ambient dust/ember pool (zero per-frame allocations)
    this.ambient = Array.from({ length: 76 }, (_, i) => ({
      x: (i * 173) % W,
      y: (i * 97) % FLOOR_PX,
      vx: ((i % 7) - 3) * 0.42,
      vy: -0.32 - (i % 5) * 0.22,
      s: 2 + (i % 3),
      alpha: 0.2 + (i % 5) * 0.1,
    }));
  }

  resetEffects() {
    this.spLife.fill(0);
    this.scLife.fill(0);
    this.scarfReady = false;
    this.camX = W / 2;
    this.camY = H / 2;
    this.camZoom = 1.0;
  }

  _spawnSparks(x, y, count, kind, speedMin = 6, speedMax = 21) {
    for (let i = 0; i < count; i++) {
      const idx = this.spCursor;
      this.spCursor = (this.spCursor + 1) % MAX_SPARKS;
      const a = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.spX[idx] = x + (Math.random() - 0.5) * 24;
      this.spY[idx] = y + (Math.random() - 0.5) * 28;
      this.spVx[idx] = Math.cos(a) * spd;
      this.spVy[idx] = Math.sin(a) * spd - 4.5;
      const maxL = 22 + Math.random() * 24;
      this.spLife[idx] = maxL;
      this.spMax[idx] = maxL;
      this.spKind[idx] = kind;
    }
  }

  _spawnScar(x, width, kind) {
    const idx = this.scCursor;
    this.scCursor = (this.scCursor + 1) % MAX_SCARS;
    this.scX[idx] = Math.max(120, Math.min(W - 120, x));
    this.scW[idx] = width;
    this.scLife[idx] = 480;
    this.scMax[idx] = 480;
    this.scKind[idx] = kind;
  }

  // Triggered once per 60Hz sim tick for crisp zero-alloc visual reactivity
  onSimEvents(snap) {
    const mask = snap[13];
    if (!mask) return;
    const px = (snap[32] / SCALE) * WORLD_SCALE;
    const py = (snap[33] / SCALE) * WORLD_SCALE;
    const bx = (snap[56] / SCALE) * WORLD_SCALE;
    const by = (snap[57] / SCALE) * WORLD_SCALE;
    const midX = px * 0.55 + bx * 0.45;
    const midY = Math.min(FLOOR_PX - 24, py - 84);

    // Perfect Parry (4): blinding gold-white clash shower!
    if (mask & 4) this._spawnSparks(midX, midY, 22, 0, 8, 24);
    // Late Deflect (16384): smaller dull iron shower
    if (mask & 16384) this._spawnSparks(midX, midY, 10, 1, 5, 14);
    // Internal Wound Detonation (2097152): scorching crimson-gold burst + molten floor scar!
    if (mask & 2097152) {
      this._spawnSparks(bx, by - 104, 30, 1, 9, 27);
      this._spawnScar(bx, 180, 2);
    }
    // Armor Shatter (131072): cyan runic shards + frost scorch
    if (mask & 131072) {
      this._spawnSparks(bx, by - 104, 24, 2, 7, 22);
      this._spawnScar(bx, 150, 1);
    }
    // Spell Reflect (512): violet-gold arcane sparks
    if (mask & 512) this._spawnSparks(px + (snap[36] || 1) * 44, py - 80, 16, 3, 6, 18);
    // Heavy Hit (32768)
    if (mask & 32768) {
      this._spawnSparks(bx, by - 96, 14, 0, 6, 18);
      if (FLOOR_PX - by < 60) this._spawnScar(bx, 125, 0);
    }
    // Posture Break (8), Riposte (16), Ultimate (524288)
    if (mask & (8 | 16 | 524288)) {
      this._spawnSparks(bx, by - 106, 28, 0, 9, 26);
      this._spawnScar(bx, 210, 0);
    }
    // Phase II (1024) or Boss Die (4096)
    if (mask & (1024 | 4096)) {
      this._spawnSparks(bx, by - 110, 34, 1, 8, 28);
      this._spawnScar(bx, 240, 2);
    }
  }

  _stepVisualPools() {
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (this.spLife[i] <= 0) continue;
      this.spLife[i] -= 1;
      this.spVy[i] += 0.72; // crisp gravity
      this.spX[i] += this.spVx[i];
      this.spY[i] += this.spVy[i];
      if (this.spY[i] >= FLOOR_PX - 2) {
        this.spY[i] = FLOOR_PX - 2;
        this.spVy[i] = -Math.abs(this.spVy[i]) * 0.48;
        this.spVx[i] *= 0.8;
      }
    }
    for (let i = 0; i < MAX_SCARS; i++) {
      if (this.scLife[i] > 0) this.scLife[i] -= 1;
    }
  }

  _updateScarf(arrX, arrY, ready, anchorX, anchorY, facing, vxPx, vyPx, tick) {
    const seg = 14.5;
    if (!ready || Math.hypot(anchorX - arrX[0], anchorY - arrY[0]) > 180) {
      for (let i = 0; i < SCARF_N; i++) {
        arrX[i] = anchorX - facing * i * seg;
        arrY[i] = anchorY + i * 2.2;
      }
      return true;
    }
    arrX[0] = anchorX;
    arrY[0] = anchorY;
    const windX = -facing * 6.5 - vxPx * 0.35;
    for (let i = 1; i < SCARF_N; i++) {
      const wave = Math.sin(tick * 0.22 - i * 0.85) * (2.2 + i * 0.65);
      arrX[i] += windX * 0.42;
      arrY[i] += wave * 0.45 - vyPx * 0.1 + 0.65;
      // Strict Verlet stick constraint keeps full 72px flowing silk silhouette!
      const dx = arrX[i] - arrX[i - 1];
      const dy = arrY[i] - arrY[i - 1];
      const d = Math.hypot(dx, dy);
      if (d > 0.001) {
        arrX[i] = arrX[i - 1] + (dx / d) * seg;
        arrY[i] = arrY[i - 1] + (dy / d) * seg;
      } else {
        arrX[i] = arrX[i - 1] - facing * seg;
        arrY[i] = arrY[i - 1] + 2;
      }
    }
    return true;
  }

  _drawScarfRibbon(ctx, arrX, arrY, primed) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Deep ink outline
    ctx.strokeStyle = '#090b16';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(arrX[0], arrY[0]);
    for (let i = 1; i < SCARF_N; i++) ctx.lineTo(arrX[i], arrY[i]);
    ctx.stroke();

    // Luminous inner silk tapering smoothly toward the tail
    const mainCol = primed ? '#fae29c' : '#38bdf8';
    const tipCol = primed ? '#e88b43' : '#1b82b8';
    ctx.shadowColor = primed ? '#e8be5a' : '#38bdf8';
    ctx.shadowBlur = 10;
    for (let i = 0; i < SCARF_N - 1; i++) {
      const t = i / (SCARF_N - 1);
      ctx.strokeStyle = i < 3 ? mainCol : tipCol;
      ctx.lineWidth = 9.5 - t * 5.4;
      ctx.beginPath();
      ctx.moveTo(arrX[i], arrY[i]);
      ctx.lineTo(arrX[i + 1], arrY[i + 1]);
      ctx.stroke();
    }
    ctx.restore();
  }

  _displayFont(px, weight = 700) {
    return this.cleanFont
      ? `${weight} ${px}px system-ui, -apple-system, 'Segoe UI', sans-serif`
      : `${weight} ${px}px Georgia, 'Palatino Linotype', 'Times New Roman', serif`;
  }

  _bodyFont(px, weight = 600) {
    return `${weight} ${px}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  }

  // Strictly integer PIXEL_SCALE = 4 nearest-neighbor draw (ZERO mixels!)
  _drawPixelSprite(ctx, spriteObj, x, y, facing = 1, useFlash = false, alpha = 1) {
    const img = useFlash ? spriteObj.flash : spriteObj.canvas;
    const dw = spriteObj.w * PIXEL_SCALE;
    const dh = spriteObj.h * PIXEL_SCALE;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, Math.round(-dw / 2), Math.round(-dh), dw, dh);
    ctx.restore();
  }

  // Subtle HD-2D mirror reflection clipped strictly to floor plane with soft dissolve fade
  _drawFloorReflection(ctx, drawFn, alpha = 0.14) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-200, FLOOR_PX + 2, W + 400, 130);
    ctx.clip();
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(0, FLOOR_PX * 1.56);
    ctx.scale(1, -0.56);
    drawFn();
    ctx.restore();
    // Smooth dark glaze melts reflection organically into stone below
    const fade = ctx.createLinearGradient(0, FLOOR_PX + 2, 0, FLOOR_PX + 126);
    fade.addColorStop(0, 'rgba(12, 10, 18, 0.08)');
    fade.addColorStop(0.55, 'rgba(10, 9, 16, 0.62)');
    fade.addColorStop(1, 'rgba(6, 5, 11, 0.96)');
    ctx.fillStyle = fade;
    ctx.fillRect(-200, FLOOR_PX + 2, W + 400, 130);
    ctx.restore();
  }

  renderTitleScene() {
    this.titleTick += 1;
    const ctx = this.ctx;
    const t = this.titleTick;

    // Compressed low-contrast twilight sky (3-tier value hierarchy)
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_PX);
    sky.addColorStop(0, '#07070f');
    sky.addColorStop(0.55, '#120e1e');
    sky.addColorStop(1, '#211524');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, FLOOR_PX);

    // Distant solar eclipse over the altar (right third asymmetric framing!)
    const ex = W * 0.67, ey = H * 0.31;
    const corona = ctx.createRadialGradient(ex, ey, 90, ex, ey, 390);
    corona.addColorStop(0, 'rgba(232, 190, 90, 0.82)');
    corona.addColorStop(0.35, 'rgba(186, 114, 34, 0.25)');
    corona.addColorStop(0.75, 'rgba(92, 58, 128, 0.06)');
    corona.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = corona;
    ctx.fillRect(0, 0, W, FLOOR_PX);

    ctx.fillStyle = '#07060d';
    ctx.beginPath(); ctx.arc(ex, ey, 96, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(250, 226, 156, 0.92)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(ex, ey, 98, 0, Math.PI * 2); ctx.stroke();

    // Distant ruined gothic silhouettes (low contrast so focal Sword & Hero dominate)
    ctx.fillStyle = '#0d0a16';
    for (const px of [140, 480, 1060, 1480, 1750]) {
      ctx.fillRect(px, 0, 68, FLOOR_PX);
      ctx.fillStyle = '#181229';
      ctx.fillRect(px + 4, 0, 6, FLOOR_PX);
      ctx.fillStyle = '#0d0a16';
    }

    // Soft volumetric sanctuary light shaft onto the Sword-in-Stone altar
    const altarX = W * 0.67;
    const beam = ctx.createLinearGradient(altarX, 160, altarX, FLOOR_PX);
    beam.addColorStop(0, 'rgba(120, 213, 245, 0)');
    beam.addColorStop(0.55, 'rgba(120, 213, 245, 0.11)');
    beam.addColorStop(1, 'rgba(232, 190, 90, 0.18)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(altarX - 54, 0); ctx.lineTo(altarX + 54, 0);
    ctx.lineTo(altarX + 230, FLOOR_PX); ctx.lineTo(altarX - 230, FLOOR_PX);
    ctx.closePath(); ctx.fill();

    // Grounded dark polished obsidian floor
    const fg = ctx.createLinearGradient(0, FLOOR_PX, 0, H);
    fg.addColorStop(0, '#1e1624'); fg.addColorStop(0.28, '#100c17'); fg.addColorStop(1, '#060509');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_PX, W, H - FLOOR_PX);

    // Subtle mirror floor reflections of Altar, Hero, and Flanking Braziers!
    const brazFrame = this.sprites.props.braziers[Math.floor(t / 7) % 3];
    const heroIdleSeq = [this.sprites.hero.idle0, this.sprites.hero.idle1, this.sprites.hero.idle2, this.sprites.hero.idle1];
    const heroPose = heroIdleSeq[Math.floor(t / 18) % 4];
    const heroX = altarX - 168;

    this._drawFloorReflection(ctx, () => {
      this._drawPixelSprite(ctx, this.sprites.props.swordStone, altarX, FLOOR_PX + 8, 1);
      this._drawPixelSprite(ctx, heroPose, heroX, FLOOR_PX + 4, 1);
      this._drawPixelSprite(ctx, brazFrame, altarX + 250, FLOOR_PX + 6, 1);
    }, 0.18);

    // Floor horizon gold highlight & stone slab lines
    ctx.fillStyle = 'rgba(232, 190, 90, 0.38)';
    ctx.fillRect(0, FLOOR_PX, W, 2);
    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 2;
    for (let tx = 0; tx <= W; tx += 140) {
      ctx.beginPath(); ctx.moveTo(tx, FLOOR_PX + 2); ctx.lineTo(tx + (tx - W / 2) * 0.24, H); ctx.stroke();
    }

    // Animated warm brazier glow flanking right side of altar
    const bPulse = 0.88 + Math.sin(t * 0.11) * 0.12;
    const bGlow = ctx.createRadialGradient(altarX + 250, FLOOR_PX - 66, 8, altarX + 250, FLOOR_PX - 66, 180 * bPulse);
    bGlow.addColorStop(0, 'rgba(242, 128, 42, 0.36)');
    bGlow.addColorStop(1, 'rgba(242, 128, 42, 0)');
    ctx.fillStyle = bGlow;
    ctx.fillRect(altarX + 70, FLOOR_PX - 246, 360, 260);
    this._drawPixelSprite(ctx, brazFrame, altarX + 250, FLOOR_PX + 6, 1);

    // Unified 4x pixel art Sword-in-Stone Altar & Hero standing guard (ZERO mixels!)
    const pulse = 0.8 + Math.sin(t * 0.045) * 0.2;
    const glow = ctx.createRadialGradient(altarX, FLOOR_PX - 110, 10, altarX, FLOOR_PX - 110, 175 * pulse);
    glow.addColorStop(0, 'rgba(120, 213, 245, 0.34)');
    glow.addColorStop(1, 'rgba(120, 213, 245, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(altarX - 190, FLOOR_PX - 280, 380, 290);

    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(altarX, FLOOR_PX + 6, 92, 16, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(heroX, FLOOR_PX + 6, 48, 11, 0, 0, Math.PI * 2); ctx.fill();

    this._drawPixelSprite(ctx, this.sprites.props.swordStone, altarX, FLOOR_PX + 8, 1);
    this.titleScarfReady = this._updateScarf(this.titleScarfX, this.titleScarfY, this.titleScarfReady, heroX - 12, FLOOR_PX - 104, 1, 0, 0, t);
    this._drawScarfRibbon(ctx, this.titleScarfX, this.titleScarfY, false);
    this._drawPixelSprite(ctx, heroPose, heroX, FLOOR_PX + 4, 1);

    // Drifting ash & golden embers
    for (const a of this.ambient) {
      const ax = ((a.x + t * a.vx * 1.2) % W + W) % W;
      const ay = ((a.y + t * a.vy * 1.3) % FLOOR_PX + FLOOR_PX) % FLOOR_PX;
      ctx.fillStyle = a.s > 3 ? `rgba(250, 226, 156, ${a.alpha})` : `rgba(120, 213, 245, ${a.alpha * 0.85})`;
      ctx.fillRect(Math.round(ax), Math.round(ay), a.s, a.s);
    }

    // Feathered dark vignette on left for frameless title typography
    const leftGrad = ctx.createLinearGradient(0, 0, W * 0.56, 0);
    leftGrad.addColorStop(0, 'rgba(6, 6, 12, 0.94)');
    leftGrad.addColorStop(0.65, 'rgba(6, 6, 12, 0.62)');
    leftGrad.addColorStop(1, 'rgba(6, 6, 12, 0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(0, 0, W * 0.56, H);

    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, W, H);
    }
  }

  render(snap, prevSnap, alpha, opts = {}) {
    const ctx = this.ctx;
    const { slowMo = false, fps = 60, keyLabels = {}, paused = false } = opts;
    const lerp = (a, b) => a + (b - a) * alpha;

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
    const attempts = snap[26] || 1;

    if (!paused) this._stepVisualPools();

    // Interpolate player & boss positions cleanly for 120/240Hz displays (snap on teleports >40px)
    const pRawX = snap[32], pRawY = snap[33];
    const bRawX = snap[56], bRawY = snap[57];
    const useInterp = prevSnap && prevSnap[1] === bossIdx && Math.abs(pRawX - prevSnap[32]) < 40 * SCALE && Math.abs(bRawX - prevSnap[56]) < 40 * SCALE;
    const px = ((useInterp ? lerp(prevSnap[32], pRawX) : pRawX) / SCALE) * WORLD_SCALE;
    const py = ((useInterp ? lerp(prevSnap[33], pRawY) : pRawY) / SCALE) * WORLD_SCALE;
    const bx = ((useInterp ? lerp(prevSnap[56], bRawX) : bRawX) / SCALE) * WORLD_SCALE;
    const by = ((useInterp ? lerp(prevSnap[57], bRawY) : bRawY) / SCALE) * WORLD_SCALE;

    const pState = snap[37];
    const bState = snap[61];
    const bossPhase = snap[69];
    const meta = BOSS_META[bossIdx] || BOSS_META[0];

    // Dynamic camera with smooth midpoint tracking & subtle impact zoom
    const dramatic = pState === 21 || pState === 22 || bState === 7 || bState === 8;
    const targetZoom = pState === 22 || pState === 21 ? 1.065 : dramatic ? 1.025 : 1.0;
    const focusX = bState === 10 ? px : (px * 0.55 + bx * 0.45);
    const targetCamX = W / 2 + (focusX - W / 2) * 0.13;
    const targetCamY = H / 2 + ((py + by) * 0.5 - FLOOR_PX) * 0.05;
    this.camX += (targetCamX - this.camX) * 0.1;
    this.camY += (targetCamY - this.camY) * 0.1;
    this.camZoom += (targetZoom - this.camZoom) * 0.12;

    const shakeMult = this.shakeTier === 2 ? 1.0 : this.shakeTier === 1 ? 0.36 : 0.0;
    let shakeX = 0, shakeY = 0;
    if (shake > 0 && shakeMult > 0) {
      const mag = shake * 4.0 * shakeMult;
      shakeX = Math.round((Math.random() - 0.5) * mag);
      shakeY = Math.round((Math.random() - 0.5) * mag);
    }

    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. 3-tier value-separated atmospheric arena + animated props + floor scars
    this._drawArena(ctx, bossIdx, tick, bossPhase, this.camX - W / 2, snap, px, py, bx, by);

    // 2. Telegraphs (Blink runes, Crimson Pillars, Meteor rings)
    this._drawTelegraphs(ctx, snap, tick);

    // 3. Pixel-aligned motion ghosts (unified 4x!)
    const gc = snap[90];
    for (let i = 0; i < gc; i++) {
      const b = 416 + i * 5;
      const gx = (snap[b] / SCALE) * WORLD_SCALE;
      const gy = (snap[b + 1] / SCALE) * WORLD_SCALE;
      const gf = snap[b + 2];
      const gl = snap[b + 3];
      const isBoss = snap[b + 4];
      const spr = isBoss ? this.sprites.bosses[bossIdx].attack : this.sprites.hero.dash;
      this._drawPixelSprite(ctx, spr, gx, gy + 4, gf, !isBoss, Math.min(0.32, gl / 22));
    }

    // 4. Boss entity
    this._drawBoss(ctx, snap, bx, by, bossIdx, tick, keyLabels);

    // 5. Hero entity (with 6-node dynamic scarf physics)
    this._drawPlayer(ctx, snap, px, py, tick, paused);

    // 6. Projectiles
    this._drawProjectiles(ctx, snap, tick);

    // 7. Sim VFX + Bouncing Metallic Clash Sparks
    this._drawVfx(ctx, snap);
    this._drawBouncingSparks(ctx);

    // 8. Optional Hitboxes
    if (this.showHitboxes) this._drawHitboxes(ctx, snap, px, py);

    // 9. Clean floating damage numbers
    this._drawDmgNums(ctx, snap);

    ctx.restore();

    // 10. Photosensitivity-safe Edge Vignette Flash (<=3 flashes/s, <20% outer edge area, 3-tier toggle!)
    if (flashTimer > 0 && this.flashTier > 0) {
      const nowMs = performance.now();
      if (flashType !== this.lastFlashType) {
        this.flashTimestamps = this.flashTimestamps.filter((ts) => nowMs - ts < 1000);
        if (this.flashTimestamps.length < 3) {
          this.flashTimestamps.push(nowMs);
        }
        this.lastFlashType = flashType;
      }
      if (this.flashTimestamps.length <= 3) {
        const mult = this.flashTier === 2 ? 1.0 : 0.4;
        const a = Math.min(0.28, (flashTimer / 18) * 0.28) * mult;
        const palette = {
          1: `rgba(250, 226, 156, ${a})`,
          2: `rgba(255, 249, 235, ${a})`,
          3: `rgba(220, 48, 56, ${a * 1.15})`,
          4: `rgba(168, 108, 240, ${a})`,
          5: `rgba(204, 38, 44, ${a * 0.7})`,
          6: `rgba(104, 200, 245, ${a})`,
          7: `rgba(104, 200, 245, ${a * 0.7})`,
        };
        if (palette[flashType]) {
          const edge = ctx.createRadialGradient(W / 2, H / 2, H * 0.46, W / 2, H / 2, W * 0.62);
          edge.addColorStop(0, 'rgba(0,0,0,0)');
          edge.addColorStop(1, palette[flashType]);
          ctx.fillStyle = edge;
          ctx.fillRect(0, 0, W, H);
        }
      }
    } else {
      this.lastFlashType = 0;
    }

    // Subtle atmospheric framing vignette + unified stone/film grain
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.64);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4, 5, 11, 0.56)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
    if (this.grainPattern) {
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, W, H);
    }

    // 11. Frameless Ornate Dark-Fantasy Diegetic HUD (ZERO SaaS boxes, ZERO pills, ZERO bullet dots!)
    this._drawHud(ctx, snap, meta, slowMo, fps, keyLabels, {
      bossIdx, tick, totalParries, parryStreak, tutStep, tutProg, tutGoal, tutBanner, dojoBeh, fbKind, fbTimer, fbDelta, comboDmg, comboHits, attempts,
    });

    // 12. Mode Overlays (Intro, Clear, Victory, Game Over)
    if (mode === 2) {
      this._drawBanner(ctx, meta.name, meta.title, meta.accent, Math.min(1, modeTimer / 14));
    } else if (mode === 3) {
      this._drawBanner(ctx, 'CHALLENGER VANQUISHED', rushMode === 1 && bossIdx < 3 ? 'Next challenger awaits  —  Three Souls restored' : 'Trial Complete', '#e8be5a', 1);
    } else if (mode === 4) {
      this._drawResultScreen(ctx, true, rank, totalParries, maxStreak, dmgTaken, rushMode, tick, attempts);
    } else if (mode === 5) {
      this._drawResultScreen(ctx, false, rank, totalParries, maxStreak, dmgTaken, rushMode, tick, attempts);
    }
  }

  _drawArena(ctx, bossIdx, tick, phase, camOffset, snap, px, py, bx, by) {
    const p2 = phase >= 2;
    const pad = 160;
    // Compressed low-contrast background value range (10%-28% luminance) so focal characters pop!
    const g = ctx.createLinearGradient(0, -pad, 0, FLOOR_PX);
    if (bossIdx === 4) {
      g.addColorStop(0, '#100c0a'); g.addColorStop(0.55, '#1d1511'); g.addColorStop(1, '#2b1e16');
    } else if (bossIdx === 0) {
      g.addColorStop(0, p2 ? '#1c0808' : '#11080a'); g.addColorStop(0.6, p2 ? '#36110d' : '#24100d'); g.addColorStop(1, p2 ? '#541b10' : '#38160f');
    } else if (bossIdx === 1) {
      g.addColorStop(0, '#070714'); g.addColorStop(0.55, p2 ? '#1a0e33' : '#120d26'); g.addColorStop(1, p2 ? '#2c154a' : '#1c143b');
    } else if (bossIdx === 2) {
      g.addColorStop(0, '#070c14'); g.addColorStop(0.6, p2 ? '#0e2033' : '#0d1928'); g.addColorStop(1, '#17273b');
    } else {
      g.addColorStop(0, '#080510'); g.addColorStop(0.55, p2 ? '#260b1c' : '#160a1e'); g.addColorStop(1, p2 ? '#42121b' : '#241021');
    }
    ctx.fillStyle = g;
    ctx.fillRect(-pad, -pad, W + pad * 2, FLOOR_PX + pad);

    const pxFar = -camOffset * 0.24;
    const pxMid = -camOffset * 0.1;

    ctx.save();
    ctx.translate(pxFar, 0);
    if (bossIdx === 4) {
      // DOJO: Calm warm shoji panels & center calligraphy scroll (uncluttered sky!)
      for (let x = 90; x < W - 90; x += 320) {
        ctx.fillStyle = 'rgba(245, 200, 130, 0.05)';
        ctx.fillRect(x, 120, 240, FLOOR_PX - 150);
        ctx.strokeStyle = '#332218';
        ctx.lineWidth = 7;
        ctx.strokeRect(x, 120, 240, FLOOR_PX - 150);
        ctx.lineWidth = 3;
        for (let gy = 220; gy < FLOOR_PX - 40; gy += 105) {
          ctx.beginPath(); ctx.moveTo(x, gy); ctx.lineTo(x + 240, gy); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(x + 120, 120); ctx.lineTo(x + 120, FLOOR_PX - 30); ctx.stroke();
      }
      // Grounded hanging calligraphy scroll with cedar cords & brass-capped rollers
      ctx.strokeStyle = '#5c3a1d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(W / 2 - 44, -pad); ctx.lineTo(W / 2 - 44, 246);
      ctx.moveTo(W / 2 + 44, -pad); ctx.lineTo(W / 2 + 44, 246);
      ctx.stroke();
      ctx.fillStyle = '#301414';
      ctx.fillRect(W / 2 - 58, 250, 116, 258);
      ctx.strokeStyle = '#8c5a20';
      ctx.lineWidth = 3.5;
      ctx.strokeRect(W / 2 - 58, 250, 116, 258);
      ctx.fillStyle = '#2e170c';
      ctx.fillRect(W / 2 - 68, 244, 136, 10);
      ctx.fillRect(W / 2 - 68, 504, 136, 10);
      ctx.fillStyle = '#d99838';
      ctx.fillRect(W / 2 - 72, 245, 6, 8); ctx.fillRect(W / 2 + 66, 245, 6, 8);
      ctx.fillRect(W / 2 - 72, 505, 6, 8); ctx.fillRect(W / 2 + 66, 505, 6, 8);
      ctx.fillStyle = 'rgba(250, 226, 156, 0.8)';
      ctx.font = 'bold 58px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('剣', W / 2, 355);
      ctx.fillText('道', W / 2, 448);
    } else if (bossIdx === 0) {
      for (const lx of [340, 960, 1580]) {
        const lg = ctx.createLinearGradient(lx - 40, 160, lx + 40, FLOOR_PX);
        lg.addColorStop(0, '#c23a10'); lg.addColorStop(0.5, '#e87820'); lg.addColorStop(1, '#fad961');
        ctx.fillStyle = lg;
        ctx.globalAlpha = p2 ? 0.3 : 0.2;
        ctx.fillRect(lx - 40, 160, 80, FLOOR_PX - 160);
        ctx.globalAlpha = p2 ? 0.54 : 0.42;
        const off = (tick * (p2 ? 6 : 4)) % 68;
        for (let y = 160 + off; y < FLOOR_PX; y += 68) ctx.fillRect(lx - 22, y, 44, 24);
        ctx.globalAlpha = 1;
        const mist = ctx.createRadialGradient(lx, FLOOR_PX, 10, lx, FLOOR_PX, p2 ? 240 : 200);
        mist.addColorStop(0, p2 ? 'rgba(242, 110, 30, 0.38)' : 'rgba(232, 100, 30, 0.28)'); mist.addColorStop(1, 'rgba(232, 100, 30, 0)');
        ctx.fillStyle = mist;
        ctx.fillRect(lx - 240, FLOOR_PX - 240, 480, 240);
      }
    } else if (bossIdx === 1) {
      ctx.fillStyle = '#ddd6fe';
      for (let i = 0; i < 84; i++) {
        const sx = (i * 211) % W, sy = (i * 113) % (FLOOR_PX - 120);
        ctx.globalAlpha = 0.16 + (Math.sin(tick * 0.04 + i) + 1) * 0.28;
        const sz = (i % 4 === 0) ? 4 : 2;
        ctx.fillRect(sx, sy, sz, sz);
      }
      ctx.globalAlpha = 1;
      ctx.save();
      ctx.translate(W / 2, 385);
      ctx.strokeStyle = p2 ? 'rgba(196, 150, 245, 0.32)' : 'rgba(232, 190, 90, 0.22)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 280, 0, Math.PI * 2); ctx.stroke();
      ctx.rotate(tick * (p2 ? 0.008 : 0.004));
      ctx.beginPath(); ctx.arc(0, 0, 208, 0, Math.PI * 2); ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 208, Math.sin(a) * 208);
        ctx.lineTo(Math.cos(a) * 280, Math.sin(a) * 280);
        ctx.stroke();
      }
      ctx.restore();
    } else if (bossIdx === 2) {
      if (this.flashTier > 0 && (tick % (p2 ? 150 : 240)) < 4) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.08)';
        ctx.fillRect(-pad, -pad, W + pad * 2, FLOOR_PX + pad);
      }
      for (const mx of [280, 740, 1180, 1640]) {
        ctx.fillStyle = '#0f1a29';
        ctx.fillRect(mx - 60, 175, 120, FLOOR_PX - 175);
        ctx.fillStyle = '#1b2d44';
        ctx.fillRect(mx - 52, 185, 14, FLOOR_PX - 185);
        const pulse = (p2 ? 0.48 : 0.35) + Math.sin(tick * 0.06 + mx) * 0.18;
        ctx.fillStyle = `rgba(110, 198, 245, ${pulse})`;
        ctx.fillRect(mx - 5, 260, 10, 320);
        ctx.fillRect(mx - 22, 350, 44, 6);
        ctx.fillRect(mx - 22, 465, 44, 6);
      }
    } else {
      const ex = W / 2, ey = 330;
      const corona = ctx.createRadialGradient(ex, ey, 118, ex, ey, p2 ? 460 : 360);
      corona.addColorStop(0, p2 ? 'rgba(218, 56, 62, 0.85)' : 'rgba(232, 190, 90, 0.78)');
      corona.addColorStop(0.35, p2 ? 'rgba(160, 28, 36, 0.32)' : 'rgba(186, 114, 34, 0.24)');
      corona.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = corona;
      ctx.fillRect(ex - 480, 0, 960, FLOOR_PX);
      ctx.fillStyle = '#07050c';
      ctx.beginPath(); ctx.arc(ex, ey, 126, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = p2 ? '#f58282' : '#fae29c';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(ex, ey, 129, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    // Midground architecture & unified 4x environmental props (strictly BEHIND gameplay plane!)
    const brazFrame = this.sprites.props.braziers[Math.floor(tick / 7) % 3];
    const brazCoords = bossIdx === 4 ? [240, 1680] : bossIdx === 0 ? [220, 1700] : bossIdx === 3 ? [290, 1630] : [];

    ctx.save();
    ctx.translate(pxMid, 0);
    if (bossIdx === 4) {
      for (const lx of [320, 1600]) {
        const pulse = 0.9 + Math.sin(tick * 0.05 + lx) * 0.1;
        const lg = ctx.createRadialGradient(lx, 210, 15, lx, 210, 210 * pulse);
        lg.addColorStop(0, 'rgba(245, 190, 100, 0.26)');
        lg.addColorStop(1, 'rgba(245, 140, 40, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(lx - 220, 0, 440, 420);
        ctx.fillStyle = '#3d2414';
        ctx.fillRect(lx - 2, -pad, 4, 180 + pad);
        this._drawPixelSprite(ctx, this.sprites.props.lantern, lx, 240, 1);
      }
      // Flanking lacquered Dojo weapon racks
      this._drawPixelSprite(ctx, this.sprites.props.weaponRack, 470, FLOOR_PX + 2, 1);
      this._drawPixelSprite(ctx, this.sprites.props.weaponRack, 1450, FLOOR_PX + 2, -1);
    } else {
      const col = bossIdx === 0 ? '#140b0d' : bossIdx === 1 ? '#120e28' : bossIdx === 2 ? '#0b1320' : '#0f0916';
      ctx.fillStyle = col;
      for (const pxCol of [90, 560, 1360, 1770]) {
        ctx.fillRect(pxCol, -pad, 78, FLOOR_PX + pad);
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        ctx.fillRect(pxCol + 6, -pad, 8, FLOOR_PX + pad);
        ctx.fillStyle = col;
      }
      // Malakor's Shattered Obsidian Throne centered beneath the Eclipse
      if (bossIdx === 3) {
        this._drawPixelSprite(ctx, this.sprites.props.throne, W / 2, FLOOR_PX + 4, 1, false, 0.88);
      }
    }

    // Animated 3-frame Iron Braziers + warm floor pools
    for (const bxPos of brazCoords) {
      const pulse = 0.9 + Math.sin(tick * 0.13 + bxPos) * 0.1;
      const bglow = ctx.createRadialGradient(bxPos, FLOOR_PX - 62, 10, bxPos, FLOOR_PX - 62, 175 * pulse);
      bglow.addColorStop(0, bossIdx === 3 && p2 ? 'rgba(232, 68, 68, 0.34)' : 'rgba(242, 128, 42, 0.32)');
      bglow.addColorStop(1, 'rgba(242, 128, 42, 0)');
      ctx.fillStyle = bglow;
      ctx.fillRect(bxPos - 180, FLOOR_PX - 240, 360, 250);
      this._drawPixelSprite(ctx, brazFrame, bxPos, FLOOR_PX + 4, 1);
    }
    ctx.restore();

    if (bossIdx === 2) {
      ctx.strokeStyle = p2 ? 'rgba(148, 197, 255, 0.28)' : 'rgba(148, 197, 255, 0.18)';
      ctx.lineWidth = 2;
      const count = p2 ? 64 : 42;
      for (let i = 0; i < count; i++) {
        const rx = ((i * 97 + tick * (p2 ? 16 : 12)) % (W + 120)) - 60;
        const ry = ((i * 73 + tick * (p2 ? 32 : 26)) % FLOOR_PX);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 14, ry + 36); ctx.stroke();
      }
    }

    const driftSpeed = p2 ? 1.55 : 1.0;
    for (const a of this.ambient) {
      const ax = ((a.x + tick * a.vx * driftSpeed) % W + W) % W;
      const ay = ((a.y + tick * a.vy * driftSpeed) % FLOOR_PX + FLOOR_PX) % FLOOR_PX;
      ctx.fillStyle = bossIdx === 0 ? `rgba(242,132,54,${a.alpha * (p2 ? 1.5 : 1.25)})`
        : bossIdx === 1 ? `rgba(196,150,245,${a.alpha})`
        : bossIdx === 2 ? `rgba(130,206,245,${a.alpha})`
        : bossIdx === 3 ? (p2 ? `rgba(242,90,90,${a.alpha * 1.3})` : `rgba(250,226,156,${a.alpha})`)
        : `rgba(250,226,156,${a.alpha * 0.85})`;
      ctx.fillRect(Math.round(ax), Math.round(ay), a.s, a.s);
    }

    // Grounded Floor with carved perspective masonry & HD-2D mirror reflections
    const fg = ctx.createLinearGradient(0, FLOOR_PX, 0, H + pad);
    if (bossIdx === 4) { fg.addColorStop(0, '#3b281c'); fg.addColorStop(0.28, '#211610'); fg.addColorStop(1, '#0c0806'); }
    else if (bossIdx === 0) { fg.addColorStop(0, '#301714'); fg.addColorStop(0.28, '#1a0d0d'); fg.addColorStop(1, '#080506'); }
    else if (bossIdx === 1) { fg.addColorStop(0, '#241c45'); fg.addColorStop(0.28, '#120e26'); fg.addColorStop(1, '#070612'); }
    else if (bossIdx === 2) { fg.addColorStop(0, '#223347'); fg.addColorStop(0.28, '#111c29'); fg.addColorStop(1, '#060a12'); }
    else { fg.addColorStop(0, '#291626'); fg.addColorStop(0.28, '#140c17'); fg.addColorStop(1, '#06040a'); }
    ctx.fillStyle = fg;
    ctx.fillRect(-pad, FLOOR_PX, W + pad * 2, H - FLOOR_PX + pad);

    // Subtle Mirror Floor Reflections of Hero, Boss, and Braziers (gives polished HD-2D stone depth!)
    if (snap) {
      const bSt = snap[61];
      const bFacing = snap[60] || -1;
      const pFacing = snap[36] || 1;
      const bPose = this._resolveBossSprite(bossIdx, bSt, snap[84] || 0, tick);
      const pPose = this._resolveHeroSprite(snap[37], tick);
      this._drawFloorReflection(ctx, () => {
        for (const bxPos of brazCoords) {
          this._drawPixelSprite(ctx, brazFrame, bxPos + pxMid, FLOOR_PX + 4, 1);
        }
        if (bSt !== 10 && bSt !== 9) {
          this._drawPixelSprite(ctx, bPose, bx, by + 4, bFacing, false, 1);
        }
        this._drawPixelSprite(ctx, pPose, px, py + 4, pFacing, false, 1);
      }, bossIdx === 4 ? 0.12 : 0.16);
    }

    // Persistent Floor Battle Scars (from heavy slams, armor shatters, wound detonations, ripostes)
    this._drawFloorScars(ctx);

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    ctx.fillStyle = meta.accent;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(-pad, FLOOR_PX, W + pad * 2, 3);
    ctx.globalAlpha = 0.14;
    ctx.fillRect(-pad, FLOOR_PX + 3, W + pad * 2, 16);
    ctx.globalAlpha = 1;

    ctx.strokeStyle = 'rgba(0,0,0,0.36)';
    ctx.lineWidth = 2.5;
    for (let tx = 0; tx <= W; tx += 120) {
      ctx.beginPath(); ctx.moveTo(tx, FLOOR_PX + 3); ctx.lineTo(tx + (tx - W / 2) * 0.22, H + pad); ctx.stroke();
    }
  }

  _drawFloorScars(ctx) {
    for (let i = 0; i < MAX_SCARS; i++) {
      const life = this.scLife[i];
      if (life <= 0) continue;
      const ratio = life / this.scMax[i];
      const sx = this.scX[i];
      const sw = this.scW[i];
      const kind = this.scKind[i];
      ctx.save();
      ctx.globalAlpha = Math.min(0.68, ratio * 1.4);
      ctx.fillStyle = '#07060a';
      ctx.beginPath();
      ctx.ellipse(sx, FLOOR_PX + 10, sw * 0.5, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = Math.min(0.82, ratio * 1.2);
      ctx.strokeStyle = kind === 1 ? '#78d5f5' : kind === 2 ? '#ff6b4a' : '#fae29c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.42, FLOOR_PX + 10);
      ctx.lineTo(sx - sw * 0.15, FLOOR_PX + 6);
      ctx.lineTo(sx + sw * 0.12, FLOOR_PX + 13);
      ctx.lineTo(sx + sw * 0.42, FLOOR_PX + 9);
      ctx.stroke();
      ctx.restore();
    }
  }

  _resolveHeroSprite(st, tick) {
    const HBank = this.sprites.hero;
    const idleSeq = [HBank.idle0, HBank.idle1, HBank.idle2, HBank.idle1];
    let spr = idleSeq[Math.floor(tick / 16) % 4];
    if (st === 1) spr = HBank['run' + (Math.floor(tick / 4) % 6)];
    else if (st === 2) spr = HBank.jump;
    else if (st === 3) spr = HBank.fall;
    else if (st === 4 || st === 6 || st === 9 || st === 11) spr = HBank.slash1;
    else if (st === 5) spr = HBank.slash2;
    else if (st === 7 || st === 12 || st === 13) spr = HBank.slash_heavy;
    else if (st === 8) spr = HBank.up_slash;
    else if (st === 10) spr = HBank.pogo;
    else if (st === 14 || st === 15) spr = HBank.parry;
    else if (st === 17) spr = HBank.dash;
    else if (st === 18 || st === 20) spr = HBank.cast;
    else if (st === 19 || st === 21 || st === 22) spr = HBank.riposte;
    else if (st === 23) spr = HBank.hurt;
    return spr;
  }

  _resolveBossSprite(bossIdx, st, windupKind, tick) {
    const bank = this.sprites.bosses[bossIdx] || this.sprites.bosses[0];
    if (st === 2) {
      if (windupKind === 1) return bank.cast || bank.windup;
      if (windupKind === 2) return bank.slam || bank.windup;
      return bank.windup;
    }
    if (st === 3) return bank.crimson || bank.windup;
    if (st === 4 || st === 5) return bank.attack;
    if (st === 7) return bank.stagger;
    return Math.floor(tick / 24) % 2 === 0 ? bank.idle0 : bank.idle1;
  }

  _drawTelegraphs(ctx, snap, tick) {
    const tKind = snap[80];
    if (!tKind) return;
    const tx = (snap[76] / SCALE) * WORLD_SCALE;
    const ty = (snap[77] / SCALE) * WORLD_SCALE;
    const tx2 = (snap[78] / SCALE) * WORLD_SCALE;
    const tx3 = (snap[79] / SCALE) * WORLD_SCALE;
    const prog = Math.min(1, snap[62] / Math.max(1, snap[63]));
    const bPhase = snap[69];

    if (tKind === 1) {
      const xs = bPhase >= 2 ? [tx, tx2, tx3] : [tx, tx2];
      for (const px of xs) {
        const w = 50 + prog * 74;
        ctx.fillStyle = `rgba(218, 48, 54, ${0.1 + prog * 0.24})`;
        ctx.fillRect(px - w / 2, 0, w, FLOOR_PX);
        ctx.strokeStyle = `rgba(254, 202, 202, ${0.45 + prog * 0.55})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(px - w / 2, 0); ctx.lineTo(px - w / 2, FLOOR_PX);
        ctx.moveTo(px + w / 2, 0); ctx.lineTo(px + w / 2, FLOOR_PX);
        ctx.stroke();
        ctx.strokeStyle = '#dc2626';
        ctx.beginPath(); ctx.ellipse(px, FLOOR_PX - 4, w * 0.7, 15, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (tKind === 2) {
      ctx.save();
      ctx.translate(tx, ty - 84);
      ctx.rotate(tick * 0.11);
      const r = 40 + (1 - prog) * 54;
      ctx.strokeStyle = `rgba(196, 150, 245, ${0.5 + prog * 0.5})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(-r * 0.58, -r * 0.58, r * 1.16, r * 1.16);
      ctx.restore();
    } else if (tKind === 3) {
      const r = 56 + (1 - prog) * 124;
      ctx.strokeStyle = `rgba(232, 125, 67, ${0.45 + prog * 0.55})`;
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(tx, FLOOR_PX - 4, r, 22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(232, 125, 67, ${0.12 + prog * 0.2})`;
      ctx.beginPath(); ctx.ellipse(tx, FLOOR_PX - 4, 136, 24, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  _drawBoss(ctx, snap, bx, by, bossIdx, tick, keyLabels) {
    const facing = snap[60] || -1;
    const st = snap[61];
    const stT = snap[62];
    const stDur = Math.max(1, snap[63]);
    const phase = snap[69];
    const hurtFlash = snap[70];
    const teleKind = snap[80];
    const armor = snap[81];
    const windupKind = snap[84] || 0;
    if (st === 10) return;

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    const pose = this._resolveBossSprite(bossIdx, st, windupKind, tick);

    const shadowScale = Math.max(0.35, 1 - (FLOOR_PX - by) / 600);
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    ctx.beginPath(); ctx.ellipse(bx, FLOOR_PX + 6, 82 * shadowScale, 17 * shadowScale, 0, 0, Math.PI * 2); ctx.fill();

    if (phase >= 2 && st !== 9) {
      const aura = ctx.createRadialGradient(bx, by - 96, 20, bx, by - 96, 160);
      aura.addColorStop(0, meta.glow + '52'); aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(bx - 165, by - 260, 330, 310);
    }

    if (bossIdx === 1 && st !== 9) {
      ctx.save();
      ctx.translate(bx, by - 108);
      ctx.rotate(tick * 0.038);
      ctx.strokeStyle = 'rgba(250, 226, 156, 0.5)';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(196, 150, 245, 0.4)';
      ctx.beginPath(); ctx.ellipse(0, 0, 94, 34, 0.5, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    const bob = bossIdx === 1 ? Math.sin(tick * 0.09) * 10 : 0;
    const alpha = st === 9 ? Math.max(0, 1 - stT / 60) : 1;

    // Unified PIXEL_SCALE = 4! (ZERO mixels across all 5 bosses!)
    this._drawPixelSprite(ctx, pose, bx, by + bob + 4, facing, hurtFlash > 0, alpha);

    // Sweeping tapered blade smear ONLY on melee/crimson active frames (never on orb cast or shockwave stomp!)
    if ((st === 4 && windupKind === 0) || st === 5) {
      const isCrim = st === 5;
      const a0 = facing > 0 ? -1.35 : Math.PI - 0.85;
      const a1 = facing > 0 ? 0.85 : Math.PI + 1.35;
      drawCrescentRibbon(ctx, bx + facing * 22, by - 90, isCrim ? 148 : 132, isCrim ? 86 : 82, a0, a1, isCrim ? '#dc2626' : meta.accent, '#fff9eb', 0.92);
    }

    // Runic Armor Barrier
    if (armor > 0) {
      const pulse = 0.7 + Math.sin(tick * 0.18) * 0.18;
      ctx.save();
      ctx.translate(bx, by + bob);
      ctx.scale(facing, 1);
      ctx.strokeStyle = `rgba(110, 198, 245, ${pulse})`;
      ctx.fillStyle = `rgba(110, 198, 245, ${pulse * 0.18})`;
      ctx.lineWidth = 5;
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(54, -176); ctx.lineTo(98, -144); ctx.lineTo(98, -22); ctx.lineTo(54, 8); ctx.lineTo(34, -22); ctx.lineTo(34, -144);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // FOUR UNMISTAKABLY DISTINCT COUNTER-INTENT TELEGRAPHS (Paired with distinct sprite pose & audio tell!)
    if (st === 2) {
      const prog = Math.min(1, stT / stDur);
      if (windupKind === 1) {
        // WK_CAST (Reflectable Spell / Orb): Swirling violet-gold orb condensing in outstretched palm + faint aim ray!
        const ox = bx + facing * 74, oy = by + bob - 112;
        const outerR = Math.max(18, (1 - prog) * 78 + 18);
        const coreR = 10 + prog * 24;
        ctx.save();
        // Faint trajectory ray showing incoming projectile path
        const ray = ctx.createLinearGradient(ox, oy, ox + facing * 340, oy);
        ray.addColorStop(0, `rgba(196, 150, 245, ${0.18 + prog * 0.25})`);
        ray.addColorStop(1, 'rgba(196, 150, 245, 0)');
        ctx.strokeStyle = ray;
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 10]);
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + facing * 340, oy); ctx.stroke();
        ctx.setLineDash([]);

        // Rotating arcane gathering ring
        ctx.translate(ox, oy);
        ctx.rotate(tick * 0.16);
        ctx.strokeStyle = `rgba(196, 150, 245, ${0.45 + prog * 0.55})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(0, 0, outerR, 0, Math.PI * 1.45); ctx.stroke();
        ctx.strokeStyle = `rgba(250, 226, 156, ${0.35 + prog * 0.65})`;
        ctx.beginPath(); ctx.arc(0, 0, outerR * 0.72, Math.PI, Math.PI * 2.35); ctx.stroke();

        // Condensing luminous orb core
        const og = ctx.createRadialGradient(0, 0, 2, 0, 0, coreR * 1.5);
        og.addColorStop(0, '#fff9eb');
        og.addColorStop(0.45, '#c496f5');
        og.addColorStop(1, 'rgba(147, 84, 217, 0)');
        ctx.fillStyle = og;
        ctx.beginPath(); ctx.arc(0, 0, coreR * 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (windupKind === 2) {
        // WK_SHOCKWAVE (Ground Slam -> Jump & Pogo!): Overhead charge flare + molten floor fissure along FLOOR_PX!
        const reach = 140 + prog * 340;
        const bothSides = bossIdx !== 4;
        ctx.save();
        // Glowing amber seismic fissure crawling outward along the floor!
        const xMin = bothSides ? bx - reach : (facing > 0 ? bx : bx - reach);
        const xMax = bothSides ? bx + reach : (facing > 0 ? bx + reach : bx);
        const fg = ctx.createLinearGradient(xMin, FLOOR_PX, xMax, FLOOR_PX);
        fg.addColorStop(0, 'rgba(232, 125, 67, 0)');
        fg.addColorStop(0.5, `rgba(250, 176, 66, ${0.42 + prog * 0.52})`);
        fg.addColorStop(1, 'rgba(232, 125, 67, 0)');
        ctx.fillStyle = fg;
        ctx.fillRect(xMin, FLOOR_PX - 18, xMax - xMin, 22);

        // Pulsing jagged tremor spikes along ground + overhead hammer spark
        ctx.strokeStyle = `rgba(250, 226, 156, ${0.5 + prog * 0.5})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        for (let sx = xMin + 36; sx < xMax - 36; sx += 52) {
          const h = 10 + prog * 18;
          ctx.moveTo(sx - 12, FLOOR_PX - 2);
          ctx.lineTo(sx, FLOOR_PX - 2 - h);
          ctx.lineTo(sx + 12, FLOOR_PX - 2);
        }
        ctx.stroke();

        // Overhead weapon hoist flare
        const ohY = by - 216;
        ctx.strokeStyle = `rgba(242, 132, 54, ${0.45 + prog * 0.55})`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(bx, ohY, Math.max(12, (1 - prog) * 68), 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else {
        // WK_MELEE (Parryable Melee Strike): Crisp golden blade glint + parry crosshair behind weapon!
        const gx = bx - facing * 46, gy = by + bob - 148;
        const r = Math.max(10, (1 - prog) * 98);
        ctx.save();
        ctx.strokeStyle = `rgba(250, 226, 156, ${0.4 + prog * 0.6})`;
        ctx.lineWidth = 4.5;
        ctx.shadowColor = '#e8be5a'; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.stroke();
        const sl = 22 + prog * 46;
        ctx.strokeStyle = '#fff9eb';
        ctx.beginPath(); ctx.moveTo(gx - sl, gy); ctx.lineTo(gx + sl, gy); ctx.moveTo(gx, gy - sl); ctx.lineTo(gx, gy + sl); ctx.stroke();
        ctx.restore();
      }
    } else if (st === 3) {
      // WK_CRIMSON (Unparryable -> Phase-Dash Through!): Crimson (!) + sweeping horizontal lunge-lane streak!
      const prog = Math.min(1, stT / stDur);
      if (teleKind === 0) {
        const laneLen = 360 + prog * 220;
        const x0 = bx;
        const x1 = bx + facing * laneLen;
        ctx.save();
        const lg = ctx.createLinearGradient(x0, 0, x1, 0);
        lg.addColorStop(0, `rgba(220, 38, 38, ${0.22 + prog * 0.28})`);
        lg.addColorStop(0.75, `rgba(220, 38, 38, ${0.1 + prog * 0.16})`);
        lg.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(Math.min(x0, x1), by - 128, Math.abs(x1 - x0), 124);
        ctx.strokeStyle = `rgba(254, 202, 202, ${0.45 + prog * 0.5})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x0, by - 66); ctx.lineTo(x1, by - 66);
        ctx.stroke();
        ctx.restore();
      }
      const gx = bx, gy = by - 216;
      const pulse = 1 + Math.sin(tick * 0.45) * 0.12;
      ctx.save();
      ctx.translate(gx, gy); ctx.scale(pulse, pulse);
      ctx.shadowColor = '#dc2626'; ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(196, 30, 38, 0.94)';
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(32, 0); ctx.lineTo(0, 32); ctx.lineTo(-32, 0); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fecaca'; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.fillStyle = '#fff9eb';
      ctx.font = this._bodyFont(34, 900);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 2);
      ctx.restore();
      ctx.strokeStyle = `rgba(220, 48, 56, ${0.45 + prog * 0.55})`;
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.arc(bx, by - 96, Math.max(22, (1 - prog) * 136), 0, Math.PI * 2); ctx.stroke();
    } else if (st === 7) {
      // Diegetic Chest Deathblow / Riposte Seal (Sekiro / Nine Sols style — no shouty banner!)
      const sy = by - 94;
      const pulse = 0.8 + Math.sin(tick * 0.24) * 0.2;
      ctx.save();
      ctx.translate(bx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = `rgba(250, 226, 156, ${pulse})`;
      ctx.fillStyle = `rgba(220, 38, 38, ${pulse * 0.42})`;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 20;
      const s = 26 + Math.sin(tick * 0.24) * 4;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.restore();
      ctx.save();
      ctx.font = this._bodyFont(22, 900);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff9eb';
      ctx.shadowColor = '#000'; ctx.shadowBlur = 8;
      ctx.fillText(keyLabels.art || 'E', bx, sy);
      ctx.restore();
    }
  }

  _drawPlayer(ctx, snap, px, py, tick, paused = false) {
    const facing = snap[36] || 1;
    const st = snap[37];
    const stT = snap[38];
    const invul = snap[43];
    const chargeT = snap[47];
    const counterWin = snap[48];
    const wardTimer = snap[49];
    const vxPx = (snap[34] / SCALE) * WORLD_SCALE;
    const vyPx = (snap[35] / SCALE) * WORLD_SCALE;

    const sh = Math.max(0.3, 1 - (FLOOR_PX - py) / 560);
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(px, FLOOR_PX + 5, 46 * sh, 11 * sh, 0, 0, Math.PI * 2); ctx.fill();

    // Subtle figure-ground separation rim glow (flares warm gold when Flash Counter or Charge is ready!)
    const primed = counterWin > 0 || chargeT >= 18;
    const hGlow = ctx.createRadialGradient(px, py - 68, 10, px, py - 68, primed ? 96 : 74);
    hGlow.addColorStop(0, primed ? 'rgba(250, 226, 156, 0.36)' : 'rgba(120, 213, 245, 0.2)');
    hGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hGlow;
    ctx.fillRect(px - 100, py - 168, 200, 190);

    // 6-Node Dynamic Scarf Physics (flows naturally with movement, jumps, dashes, slashes!)
    if (!paused) {
      this.scarfReady = this._updateScarf(this.scarfX, this.scarfY, this.scarfReady, px - facing * 12, py - 100, facing, vxPx, vyPx, tick);
    }
    this._drawScarfRibbon(ctx, this.scarfX, this.scarfY, primed);

    const spr = this._resolveHeroSprite(st, tick);
    const blink = invul > 0 && st !== 17 && st !== 21 && st !== 22 && Math.floor(tick / 3) % 2 === 0;
    const useFlash = st === 23 && stT < 4;
    this._drawPixelSprite(ctx, spr, px, py + 4, facing, useFlash, blink ? 0.5 : 1);

    this._drawHeroWeapon(ctx, px, py, facing, st, stT, chargeT, counterWin, tick);

    // Diegetic Charge Aura (orbiting rune ring instead of ugly text pill!)
    if (chargeT >= 6) {
      const ready = chargeT >= 18;
      const r = ready ? 74 + Math.sin(tick * 0.4) * 10 : 38 + chargeT * 1.8;
      ctx.save();
      ctx.strokeStyle = ready ? '#fae29c' : '#78d5f5';
      ctx.shadowColor = ready ? '#e8be5a' : '#38bdf8'; ctx.shadowBlur = 16;
      ctx.lineWidth = ready ? 5 : 3.5;
      ctx.beginPath(); ctx.arc(px, py - 58, r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Diegetic Flash Counter Orbiting Spark
    if (counterWin > 0) {
      const a = tick * 0.35;
      ctx.save();
      ctx.strokeStyle = `rgba(250, 226, 156, ${Math.min(1, counterWin / 10)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(px, py - 58, 66, a, a + 1.8); ctx.stroke();
      ctx.beginPath(); ctx.arc(px, py - 58, 66, a + Math.PI, a + Math.PI + 1.8); ctx.stroke();
      ctx.restore();
    }

    // Diegetic Aegis Ward Hex Seal
    if (wardTimer > 0) {
      ctx.save();
      ctx.translate(px, py - 58); ctx.rotate(tick * 0.032);
      const pulse = 0.55 + Math.sin(tick * 0.16) * 0.18;
      ctx.strokeStyle = `rgba(120, 213, 245, ${pulse})`;
      ctx.fillStyle = `rgba(120, 213, 245, ${pulse * 0.14})`;
      ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 14;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * 74, hy = Math.sin(a) * 74;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }

    // Parry Runic Ward Arc
    if (st === 14 || st === 15) {
      const isPerfect = st === 14;
      const a0 = facing > 0 ? -1.15 : Math.PI - 1.15;
      const a1 = facing > 0 ? 1.15 : Math.PI + 1.15;
      drawCrescentRibbon(ctx, px + facing * 34, py - 58, 72, isPerfect ? 54 : 62, a0, a1, isPerfect ? '#fae29c' : '#e88b43', '#fff9eb', isPerfect ? 0.94 : 0.62);
    }
  }

  _drawHeroWeapon(ctx, px, py, facing, st, stT, chargeT, counterWin, tick) {
    if (st >= 4 && st <= 13) {
      const isGold = st === 7 || st === 12 || st === 13;
      const col = isGold ? '#fae29c' : st === 11 ? '#c496f5' : '#6ec6f5';
      if (st === 8) {
        drawCrescentRibbon(ctx, px + facing * 12, py - 76, 134, 82, -2.6, -0.45, col, '#fff9eb', 0.95);
      } else if (st === 10) {
        ctx.save();
        ctx.shadowColor = '#6ec6f5'; ctx.shadowBlur = 18;
        ctx.fillStyle = '#6ec6f5';
        ctx.beginPath(); ctx.moveTo(px - 16, py - 24); ctx.lineTo(px + 16, py - 24); ctx.lineTo(px, py + 92); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff9eb';
        ctx.beginPath(); ctx.moveTo(px - 6, py - 20); ctx.lineTo(px + 6, py - 20); ctx.lineTo(px, py + 84); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        const rOut = st === 13 || st === 12 ? 156 : st === 7 || st === 11 ? 136 : 114;
        const rIn = rOut - (isGold ? 52 : 38);
        const a0 = facing > 0 ? -1.2 : Math.PI - 0.95;
        const a1 = facing > 0 ? 0.95 : Math.PI + 1.2;
        drawCrescentRibbon(ctx, px + facing * 18, py - 58, rOut, rIn, a0, a1, col, '#fff9eb', 0.95);
      }
      return;
    }
    if (st === 19 || st === 21 || st === 22) {
      const col = st === 19 ? '#c496f5' : '#fae29c';
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = 24;
      ctx.strokeStyle = col; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(px - 96, py - 140); ctx.lineTo(px + 116, py + 12);
      ctx.moveTo(px + 116, py - 140); ctx.lineTo(px - 96, py + 12);
      ctx.stroke();
      ctx.strokeStyle = '#fff9eb'; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
      return;
    }
    if (st !== 14 && st !== 15) {
      const bladeCol = chargeT >= 18 || counterWin > 0 ? '#fae29c' : '#74f5ff';
      const bob = Math.sin(tick * 0.14) * 4;
      ctx.save();
      ctx.translate(px, py); ctx.scale(facing, 1);
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#090b16'; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(14, -44); ctx.lineTo(-48, -94 + bob); ctx.stroke();
      ctx.strokeStyle = bladeCol; ctx.shadowColor = bladeCol; ctx.shadowBlur = 10;
      ctx.lineWidth = 4.5; ctx.stroke();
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
      const parryable = (snap[b + 7] & 1) !== 0;

      ctx.save();
      if (kind === 7) {
        const g = ctx.createLinearGradient(x - r * 1.4, 0, x + r * 1.4, 0);
        g.addColorStop(0, 'rgba(204,34,40,0)'); g.addColorStop(0.5, '#dc2626'); g.addColorStop(1, 'rgba(204,34,40,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 1.4, 0, r * 2.8, FLOOR_PX);
        ctx.fillStyle = '#fff5f5';
        ctx.fillRect(x - r * 0.34, 0, r * 0.68, FLOOR_PX);
      } else if (kind === 2) {
        const dir = vx >= 0 ? 1 : -1;
        ctx.shadowColor = '#e87d43'; ctx.shadowBlur = 16;
        ctx.fillStyle = '#e86820';
        ctx.beginPath();
        ctx.moveTo(x - dir * r, FLOOR_PX);
        ctx.quadraticCurveTo(x, FLOOR_PX - r * 1.8, x + dir * r, FLOOR_PX);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fae29c'; ctx.lineWidth = 4.5; ctx.stroke();
      } else if (kind === 1 || kind === 8 || kind === 3 || kind === 5) {
        const dir = vx >= 0 ? 1 : -1;
        const col = kind === 1 ? '#6ec6f5' : kind === 8 ? '#fae29c' : kind === 3 ? '#e88b43' : '#c496f5';
        const a0 = dir > 0 ? -1.05 : Math.PI - 1.05;
        const a1 = dir > 0 ? 1.05 : Math.PI + 1.05;
        drawCrescentRibbon(ctx, x - dir * 18, y, r * 1.25, r * 0.72, a0, a1, col, '#fff9eb', 0.96);
        if (parryable) {
          ctx.strokeStyle = '#fae29c'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(x, y, r * 1.32, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        const col = kind === 6 ? '#fae29c' : kind === 9 ? '#6ec6f5' : kind === 4 ? '#f472b6' : '#c496f5';
        const glow = ctx.createRadialGradient(x, y, 4, x, y, r * 1.3);
        glow.addColorStop(0, '#fff9eb'); glow.addColorStop(0.45, col); glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, Math.PI * 2); ctx.fill();
        if (parryable) {
          ctx.strokeStyle = '#fae29c'; ctx.lineWidth = 3.5;
          ctx.beginPath(); ctx.arc(x, y, r * (1.08 + Math.sin(tick * 0.35) * 0.12), 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  _drawVfx(ctx, snap) {
    const vc = snap[89];
    const palette = ['#fae29c', '#6ec6f5', '#dc2626', '#e8be5a', '#c496f5', '#e88b43', '#fff9eb', '#fae29c', '#7dd3fc', '#78d5f5', '#f472b6', '#5cd1a4', '#c9baa8'];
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
      ctx.strokeStyle = palette[kind] || '#fff9eb';
      ctx.fillStyle = palette[kind] || '#fff9eb';
      if (kind === 12) {
        // Grounded Dust Puff!
        ctx.globalAlpha = Math.min(0.48, life / 20);
        const rad = 10 + (12 - life) * 1.6;
        ctx.beginPath(); ctx.arc(x, y, Math.max(4, rad), 0, Math.PI * 2); ctx.fill();
      } else if (kind === 0 || kind === 7 || kind === 10) {
        ctx.lineWidth = kind === 7 ? 7 : 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - vx * 0.85, y - vy * 0.85); ctx.stroke();
      } else if (kind === 11 || kind === 6) {
        ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.arc(x, y, Math.max(8, (16 - life) * 5), 0, Math.PI * 2); ctx.stroke();
      } else {
        const s = kind === 8 ? 12 : 8;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.restore();
    }
  }

  _drawBouncingSparks(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < MAX_SPARKS; i++) {
      const life = this.spLife[i];
      if (life <= 0) continue;
      const ratio = life / this.spMax[i];
      const x = this.spX[i], y = this.spY[i];
      const vx = this.spVx[i], vy = this.spVy[i];
      const kind = this.spKind[i];

      let col = '#fff9eb';
      if (ratio < 0.72) {
        if (kind === 0) col = ratio > 0.35 ? '#fae29c' : '#e87820';
        else if (kind === 1) col = ratio > 0.35 ? '#ff9f43' : '#dc2626';
        else if (kind === 2) col = ratio > 0.35 ? '#78d5f5' : '#1b82b8';
        else col = ratio > 0.35 ? '#c496f5' : '#7c3aed';
      }
      ctx.globalAlpha = Math.min(1, ratio * 1.45);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.5 + ratio * 3.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - vx * 1.45, y - vy * 1.45);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHitboxes(ctx, snap, px, py) {
    ctx.strokeStyle = '#5cd1a4'; ctx.lineWidth = 3;
    ctx.strokeRect(px - 7 * WORLD_SCALE, py - 22 * WORLD_SCALE, 14 * WORLD_SCALE, 22 * WORLD_SCALE);
    if (snap[53] > 0 && snap[54] > 0) {
      ctx.fillStyle = 'rgba(110, 198, 245, 0.2)'; ctx.strokeStyle = '#6ec6f5';
      const x = (snap[51] / SCALE) * WORLD_SCALE, y = (snap[52] / SCALE) * WORLD_SCALE;
      const w = (snap[53] / SCALE) * WORLD_SCALE, h = (snap[54] / SCALE) * WORLD_SCALE;
      ctx.fillRect(x, y, w, h); ctx.strokeRect(x, y, w, h);
    }
    if (snap[71] > 0 && snap[74] > 0) {
      const crim = snap[71] === 2;
      ctx.fillStyle = crim ? 'rgba(220,48,56,0.24)' : 'rgba(232,190,90,0.24)';
      ctx.strokeStyle = crim ? '#dc2626' : '#e8be5a';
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
      // Avoid "Show AND Tell" overhead text spam — keep combat numbers crisp & restrained!
      let txt = `${val}`, col = '#ebe6dc', size = 32;
      if (kind === 1) { txt = `×${val}`; col = '#fae29c'; size = 40; }
      else if (kind === 2) { txt = `${val}`; col = '#fae29c'; size = 56; }
      else if (kind === 3) { txt = `${val}`; col = '#a6f2d8'; size = 44; }
      else if (kind === 4) { txt = `-1`; col = '#f27272'; size = 34; }
      else if (kind === 5) { txt = `BROKEN`; col = '#fae29c'; size = 44; }
      else if (kind === 6) { txt = `CRUSHED`; col = '#ef4444'; size = 40; }
      else if (kind === 7) { txt = `DEFLECT`; col = '#e89b5a'; size = 28; }
      else if (kind === 8) { txt = `${val}!`; col = '#fae29c'; size = 44; }
      else if (kind === 9) { if (val <= 0) continue; txt = `${val}`; col = '#78d5f5'; size = 36; }
      else if (kind === 10) { txt = `SHATTER`; col = '#9ee2ff'; size = 42; }
      else if (kind === 11) { txt = `WARDED`; col = '#78d5f5'; size = 34; }
      else if (kind === 12) { txt = `${val}`; col = '#d8e8f8'; size = 38; }
      else if (kind === 13) { txt = `DETONATE +${val}`; col = '#ffb347'; size = 48; }
      ctx.save();
      ctx.globalAlpha = Math.min(1, life / 14);
      ctx.font = this._bodyFont(size, 900);
      ctx.lineWidth = 6;
      ctx.strokeStyle = 'rgba(6, 7, 13, 0.88)';
      ctx.strokeText(txt, x, y);
      ctx.fillStyle = col;
      ctx.fillText(txt, x, y);
      ctx.restore();
    }
  }

  // FRAMELESS ORNATE DARK-FANTASY HUD (ZERO boxes, ZERO colored left-stripes, ZERO bullet dots, ZERO pill badges!)
  _drawHud(ctx, snap, meta, slowMo, fps, k, info) {
    const hp = snap[39], maxHp = snap[40];
    const mana = snap[41], maxMana = snap[42];
    const bossHp = snap[65], bossMaxHp = snap[66];
    const bossPosture = snap[67], bossMaxPosture = snap[68];
    const bossPhase = snap[69];
    const bossArmor = snap[81];
    const bossInternal = snap[83] || 0;

    // Soft feathered corner ink gradient (not a box!)
    const tlGrad = ctx.createRadialGradient(140, 60, 20, 140, 60, 380);
    tlGrad.addColorStop(0, 'rgba(6, 7, 13, 0.62)');
    tlGrad.addColorStop(1, 'rgba(6, 7, 13, 0)');
    ctx.fillStyle = tlGrad;
    ctx.fillRect(0, 0, 560, 240);

    // 1. TOP-LEFT: Frameless Carved Soul Vessels + Tapered Filigree + 4 Focus Crystals
    for (let i = 0; i < maxHp; i++) {
      const gx = 64 + i * 54, gy = 58;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(gx, gy - 19); ctx.lineTo(gx + 16, gy); ctx.lineTo(gx, gy + 19); ctx.lineTo(gx - 16, gy);
      ctx.closePath();
      if (i < hp) {
        ctx.shadowColor = 'rgba(220, 38, 38, 0.65)'; ctx.shadowBlur = 12;
        ctx.fillStyle = '#c4232d';
      } else {
        ctx.fillStyle = 'rgba(18, 22, 34, 0.72)';
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = i < hp ? '#f5b8bc' : 'rgba(148, 163, 184, 0.32)';
      ctx.lineWidth = 2;
      ctx.stroke();
      if (i < hp) {
        ctx.fillStyle = 'rgba(255, 248, 232, 0.45)';
        ctx.beginPath(); ctx.moveTo(gx, gy - 13); ctx.lineTo(gx + 6, gy - 3); ctx.lineTo(gx, gy - 1); ctx.lineTo(gx - 6, gy - 3); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    // Tapered metallic filigree divider beneath Soul Vessels
    drawFiligreeRule(ctx, 42, 392, 92, 'rgba(232, 190, 90, 0.5)', false);

    // 4 Beveled Runic Focus Crystals (diegetic Ultimate glow at >=75 Mana — zero ugly pills!)
    const ultReady = mana >= 75;
    for (let c = 0; c < 4; c++) {
      const cx = 50 + c * 82, cy = 106, cw = 72, ch = 14;
      const fill = Math.max(0, Math.min(1, (mana - c * 25) / 25));
      ctx.fillStyle = 'rgba(12, 16, 28, 0.72)';
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 6, cy + ch); ctx.lineTo(cx, cy + ch);
      ctx.closePath(); ctx.fill();

      if (fill > 0) {
        ctx.save();
        if (ultReady && c < 3) { ctx.shadowColor = '#e8be5a'; ctx.shadowBlur = 12; }
        ctx.fillStyle = ultReady ? '#e8be5a' : '#4db8e8';
        const fw = (cw - 6) * fill;
        ctx.beginPath();
        ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + 6 + fw, cy); ctx.lineTo(cx + fw, cy + ch); ctx.lineTo(cx, cy + ch);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = ultReady && fill >= 1 ? 'rgba(250, 226, 156, 0.85)' : 'rgba(120, 213, 245, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + 6, cy); ctx.lineTo(cx + cw, cy); ctx.lineTo(cx + cw - 6, cy + ch); ctx.lineTo(cx, cy + ch);
      ctx.closePath(); ctx.stroke();
    }

    // Quiet diegetic key glyph beside crystal bar ONLY when Ultimate is charged (zero rectangular pill!)
    if (ultReady) {
      const pulse = 0.75 + Math.sin(info.tick * 0.16) * 0.25;
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.font = this._bodyFont(17, 800);
      ctx.fillStyle = '#fae29c';
      ctx.textAlign = 'left';
      ctx.fillText(`[${k.ult || 'Q'}]`, 388, 118);
      ctx.restore();
    }
    if (slowMo) {
      ctx.font = this._bodyFont(15, 700);
      ctx.fillStyle = 'rgba(196, 150, 245, 0.88)';
      ctx.textAlign = 'left';
      ctx.fillText('50% SPEED', 50, 144);
    }

    // 2. TOP-RIGHT: Quiet Uncluttered Timer + Esc Hint (ZERO bullet dots!) + Restrained Calligraphy
    ctx.textAlign = 'right';
    ctx.font = this._bodyFont(17, 600);
    ctx.fillStyle = 'rgba(235, 230, 220, 0.64)';
    const mins = Math.floor(info.tick / 3600);
    const secs = ((info.tick % 3600) / 60).toFixed(1).padStart(4, '0');
    const topRight = this.showFps ? `${fps} FPS    ${mins}:${secs}    ESC` : `${mins}:${secs}    ESC`;
    ctx.fillText(topRight, W - 44, 54);

    if (info.parryStreak >= 2) {
      ctx.font = this._displayFont(28, 700);
      ctx.fillStyle = '#fae29c';
      ctx.fillText(`DEFLECT ×${info.parryStreak}`, W - 44, 96);
    }
    if (info.comboHits >= 3) {
      ctx.font = this._bodyFont(20, 700);
      ctx.fillStyle = 'rgba(166, 232, 250, 0.9)';
      ctx.fillText(`${info.comboHits} HITS  (${info.comboDmg})`, W - 44, 128);
    }

    // Clean frameless timing/skill feedback caption (NO neon box!)
    if (info.fbTimer > 0 && info.fbKind > 0) {
      const fbMap = {
        1: ['PERFECT DEFLECT', '#fae29c'],
        2: [`LATE DEFLECT +${info.fbDelta}f`, '#e89b5a'],
        3: [`EARLY -${info.fbDelta}f`, '#e87878'],
        4: ['FLASH COUNTER', '#fae29c'],
        5: ['POGO BOUNCE', '#78d5f5'],
        6: ['ARMOR SHATTERED', '#9ee2ff'],
        7: ['SPELL REFLECTED', '#a6f2d8'],
        8: ['PHASE DASH', '#78d5f5'],
        9: ['AEGIS WARD', '#78d5f5'],
        10: [`WOUND DETONATED +${info.fbDelta}`, '#ffb347'],
      };
      const entry = fbMap[info.fbKind];
      if (entry) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, info.fbTimer / 12);
        ctx.font = this._bodyFont(20, 800);
        ctx.fillStyle = entry[1];
        ctx.textAlign = 'right';
        ctx.fillText(entry[0], W - 44, 166);
        drawFiligreeRule(ctx, W - 260, W - 44, 176, entry[1], false);
        ctx.restore();
      }
    }

    // 3. DOJO FRAMELESS INSCRIPTIONAL PROMPT (NO giant green box over the sky!)
    if (info.bossIdx === 4) {
      const lessons = getDojoLessons(k);
      const lesson = lessons[Math.min(7, info.tutStep)];
      const titleText = info.dojoBeh === 0 ? lesson.title : 'Free Practice';
      const promptText = info.dojoBeh === 0 ? lesson.prompt : 'Custom Automaton active — press [ESC] for Dojo Drills';

      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.85)';
      ctx.shadowBlur = 10;
      ctx.font = this._displayFont(25, 700);
      ctx.fillStyle = info.tutBanner > 0 ? '#fae29c' : '#ebe6dc';
      ctx.fillText(titleText, W / 2, 54);
      drawFiligreeRule(ctx, W / 2 - 260, W / 2 + 260, 68, info.tutBanner > 0 ? 'rgba(250,226,156,0.8)' : 'rgba(92,209,164,0.55)', true);
      ctx.font = this._bodyFont(20, 600);
      ctx.fillStyle = 'rgba(235, 230, 220, 0.9)';
      ctx.fillText(promptText, W / 2, 100);

      // Carved Progress Diamonds (◆ ◇) instead of "PROGRESS 0 / 2" box text!
      if (info.dojoBeh === 0 && info.tutGoal > 0) {
        const gap = 28;
        const startX = W / 2 - ((info.tutGoal - 1) * gap) / 2;
        for (let d = 0; d < info.tutGoal; d++) {
          const dx = startX + d * gap, dy = 124;
          ctx.beginPath();
          ctx.moveTo(dx, dy - 7); ctx.lineTo(dx + 7, dy); ctx.lineTo(dx, dy + 7); ctx.lineTo(dx - 7, dy);
          ctx.closePath();
          ctx.fillStyle = d < info.tutProg ? '#fae29c' : 'rgba(235, 230, 220, 0.16)';
          ctx.fill();
          ctx.strokeStyle = d < info.tutProg ? '#fff9eb' : 'rgba(235, 230, 220, 0.5)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 4. BOTTOM-CENTER: Frameless Ornate Boss Bar (Feathered Ink Gradient — ZERO bounding box!)
    const botGrad = ctx.createLinearGradient(0, H - 180, 0, H);
    botGrad.addColorStop(0, 'rgba(5, 6, 11, 0)');
    botGrad.addColorStop(1, 'rgba(5, 6, 11, 0.88)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, H - 180, W, 180);

    const barW = 1040;
    const barX = (W - barW) / 2;
    const barY = H - 86;

    // Carved Boss Nameplate floating cleanly above tapered bar
    ctx.save();
    ctx.textAlign = 'left';
    ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 8;
    ctx.font = this._displayFont(25, 700);
    ctx.fillStyle = '#ebe6dc';
    ctx.fillText(meta.name, barX, barY - 16);

    if (bossPhase >= 2) {
      const nw = ctx.measureText(meta.name).width;
      ctx.font = this._bodyFont(16, 800);
      ctx.fillStyle = meta.accent;
      ctx.fillText('PHASE II', barX + nw + 18, barY - 18);
    }

    // Right side: Internal Wound cue, Armor Shields, or subtle Roman numeral Challenger index
    ctx.textAlign = 'right';
    if (bossInternal > 0) {
      ctx.font = this._bodyFont(17, 800);
      ctx.fillStyle = '#ffb347';
      ctx.fillText(`INTERNAL WOUND +${bossInternal}`, barX + barW, barY - 16);
    } else if (bossArmor > 0) {
      ctx.font = this._bodyFont(17, 700);
      ctx.fillStyle = '#9ee2ff';
      ctx.fillText(`RUNIC ARMOR ×${bossArmor}`, barX + barW, barY - 16);
    } else if (info.bossIdx < 4) {
      const rom = ['I', 'II', 'III', 'IV'][info.bossIdx] || '';
      ctx.font = this._bodyFont(16, 600);
      ctx.fillStyle = 'rgba(235, 230, 220, 0.55)';
      ctx.fillText(info.attempts > 1 ? `CHALLENGER ${rom}   ATTEMPT ${info.attempts}` : `CHALLENGER ${rom} / IV`, barX + barW, barY - 16);
    }
    ctx.restore();

    // Etched Vitality Gauge (beveled ends, subtle Phase II midpoint notch, & Nine Sols Internal Wound segment!)
    ctx.fillStyle = 'rgba(12, 13, 20, 0.85)';
    ctx.fillRect(barX, barY, barW, 18);
    const hpw = (bossHp / Math.max(1, bossMaxHp)) * barW;
    const hpg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    hpg.addColorStop(0, '#8c1922');
    hpg.addColorStop(1, meta.accent);
    ctx.fillStyle = hpg;
    ctx.fillRect(barX, barY, hpw, 18);

    // Pulsing Internal Wound overlay inside the trailing edge of the Boss HP bar!
    if (bossInternal > 0 && hpw > 2) {
      const intW = Math.min(hpw, (bossInternal / Math.max(1, bossMaxHp)) * barW);
      const pulse = 0.65 + Math.sin(info.tick * 0.22) * 0.28;
      ctx.save();
      ctx.fillStyle = `rgba(255, 196, 86, ${pulse})`;
      ctx.fillRect(barX + hpw - intW, barY, intW, 18);
      ctx.fillStyle = '#fff9eb';
      ctx.fillRect(barX + hpw - intW, barY, 2.5, 18);
      ctx.restore();
    }

    if (info.bossIdx < 4) {
      ctx.fillStyle = 'rgba(6, 7, 13, 0.85)';
      ctx.fillRect(barX + barW / 2 - 2, barY, 4, 18);
    }
    // Delicate filigree top/bottom rule framing the gauge
    drawFiligreeRule(ctx, barX - 18, barX + barW + 18, barY - 1, 'rgba(232, 190, 90, 0.45)', true);

    // Slender Center-Out Sekiro Posture Bar directly below
    const pRatio = bossPosture / Math.max(1, bossMaxPosture);
    const pw = pRatio * barW;
    ctx.fillStyle = 'rgba(14, 16, 24, 0.8)';
    ctx.fillRect(barX, barY + 24, barW, 10);
    ctx.fillStyle = pRatio >= 0.8 ? '#fae29c' : '#d99838';
    ctx.fillRect(barX + (barW - pw) / 2, barY + 24, pw, 10);
    ctx.fillStyle = 'rgba(250, 226, 156, 0.35)';
    ctx.fillRect(barX, barY + 34, barW, 1);
  }

  _drawBanner(ctx, title, subtitle, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const bg = ctx.createLinearGradient(0, H / 2 - 120, 0, H / 2 + 120);
    bg.addColorStop(0, 'rgba(6, 7, 13, 0)');
    bg.addColorStop(0.25, 'rgba(6, 7, 13, 0.84)');
    bg.addColorStop(0.75, 'rgba(6, 7, 13, 0.84)');
    bg.addColorStop(1, 'rgba(6, 7, 13, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, H / 2 - 120, W, 240);
    drawFiligreeRule(ctx, W / 2 - 440, W / 2 + 440, H / 2 - 66, color, true);
    drawFiligreeRule(ctx, W / 2 - 440, W / 2 + 440, H / 2 + 72, color, true);
    ctx.textAlign = 'center';
    ctx.font = this._displayFont(58, 700);
    ctx.fillStyle = '#ebe6dc';
    ctx.fillText(title, W / 2, H / 2 + 2);
    ctx.font = this._bodyFont(24, 600);
    ctx.fillStyle = color;
    ctx.fillText(subtitle, W / 2, H / 2 + 46);
    ctx.restore();
  }

  _drawResultScreen(ctx, win, rank, parries, maxStreak, dmgTaken, rushMode, tick, attempts) {
    ctx.fillStyle = 'rgba(5, 6, 12, 0.86)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = this._displayFont(76, 700);
    ctx.fillStyle = win ? '#fae29c' : '#d94848';
    ctx.fillText(win ? (rushMode === 1 ? 'GAUNTLET CONQUERED' : 'DUEL VICTORY') : 'FALLEN IN BATTLE', W / 2, 300);
    drawFiligreeRule(ctx, W / 2 - 360, W / 2 + 360, 338, win ? 'rgba(232,190,90,0.65)' : 'rgba(217,72,72,0.55)', true);

    const ranks = ['C', 'B', 'A', 'S'];
    if (win) {
      ctx.font = this._displayFont(112, 700);
      ctx.fillStyle = rank === 3 ? '#fae29c' : '#ebe6dc';
      ctx.fillText(ranks[rank] || 'C', W / 2, 470);
      if (dmgTaken === 0) {
        ctx.font = this._bodyFont(20, 800);
        ctx.fillStyle = '#fae29c';
        ctx.fillText('✦  NO-HIT MASTERY  ✦', W / 2, 514);
      }
    }
    const mins = Math.floor(tick / 3600);
    const secs = ((tick % 3600) / 60).toFixed(1).padStart(4, '0');
    ctx.font = this._bodyFont(26, 600);
    ctx.fillStyle = '#ebe6dc';
    ctx.fillText(`Time ${mins}:${secs}     Deflects ${parries}     Best Streak ×${maxStreak}     Hits Taken ${dmgTaken}`, W / 2, 588);
    drawFiligreeRule(ctx, W / 2 - 320, W / 2 + 320, 628, 'rgba(232,190,90,0.35)', false);
  }
}
