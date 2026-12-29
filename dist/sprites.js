// Ashward Pixel Art Sprite Engine
// Builds true integer-grid pixel art sprites (26x30 hero, 34x38..40x42 bosses, animated props)
// with multi-tone shading, dithering, emissive accents, and crisp 1px dark-ink outlines.
// Drawn at crisp integer nearest-neighbor scale inside the 1920x1080 HD-2D engine.

class PixelGrid {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.px = new Array(w * h).fill(null);
  }
  set(x, y, col) {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.px[iy * this.w + ix] = col;
  }
  get(x, y) {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return null;
    return this.px[y * this.w + x];
  }
  rect(x, y, w, h, col) {
    const x0 = Math.round(x), y0 = Math.round(y);
    const rw = Math.round(w), rh = Math.round(h);
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        this.set(x0 + dx, y0 + dy, col);
      }
    }
  }
  // Shaded vertical-lit pixel rect (dark right/bottom, bright top/left highlight)
  box(x, y, w, h, dark, mid, hi) {
    this.rect(x, y, w, h, mid);
    this.rect(x, y, w, 1, hi);
    this.rect(x, y, 1, h, hi);
    this.rect(x + w - 1, y, 1, h, dark);
    this.rect(x, y + h - 1, w, 1, dark);
  }
  line(x0, y0, x1, y1, col) {
    let ix0 = Math.round(x0), iy0 = Math.round(y0);
    const ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1, sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      this.set(ix0, iy0, col);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; ix0 += sx; }
      if (e2 < dx) { err += dx; iy0 += sy; }
    }
  }
  ellipse(cx, cy, rx, ry, col) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) this.set(x, y, col);
      }
    }
  }
  bake(outline = '#06070d', trimShadow = null) {
    const c = document.createElement('canvas');
    c.width = this.w + 2;
    c.height = this.h + 2;
    const g = c.getContext('2d');
    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    // 1px dark-ink outline pass
    if (outline) {
      g.fillStyle = outline;
      for (let y = 0; y < this.h + 2; y++) {
        for (let x = 0; x < this.w + 2; x++) {
          if (this.get(x - 1, y - 1)) continue;
          for (const [dx, dy] of dirs) {
            if (this.get(x - 1 + dx, y - 1 + dy)) {
              g.fillRect(x, y, 1, 1);
              break;
            }
          }
        }
      }
    }
    // Pixel fill pass
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.px[y * this.w + x];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
    // Optional white flash silhouette copy for crisp hit-flashes
    const flash = document.createElement('canvas');
    flash.width = c.width;
    flash.height = c.height;
    const fg = flash.getContext('2d');
    fg.drawImage(c, 0, 0);
    fg.globalCompositeOperation = 'source-in';
    fg.fillStyle = '#ffffff';
    fg.fillRect(0, 0, flash.width, flash.height);
    return { canvas: c, flash, w: c.width, h: c.height };
  }
}

// ---------- HERO: ASHWARD RUNESWORDSMAN (28x32 pixel grid) ----------
function makeHeroFrame(pose) {
  const g = new PixelGrid(28, 32);
  const P = {
    hoodD: '#141c30', hoodM: '#223052', hoodH: '#3a5085', hoodRim: '#5b76b8',
    face: '#090c14', eye: '#7ef9ff', eyeCore: '#ffffff',
    scarfD: '#0369a1', scarfM: '#0ea5e9', scarfH: '#7dd3fc',
    steelD: '#475569', steelM: '#94a3b8', steelH: '#e2e8f0',
    tunicD: '#1b253d', tunicM: '#2b3a5e', tunicH: '#44598c',
    goldD: '#b45309', goldM: '#f59e0b', goldH: '#fef08a',
    bootD: '#0f131f', bootM: '#1e2638', bootH: '#475569',
    cloakD: '#111829', cloakM: '#1d2945', cloakH: '#2f4169',
  };

  let bx = 13, by = 3; // torso/head anchor
  let lean = 0;
  if (pose === 'idle1') by = 4;
  if (pose === 'run0' || pose === 'run2') { by = 4; lean = 2; }
  if (pose === 'run1' || pose === 'run3') { by = 3; lean = 2; }
  if (pose === 'jump') { by = 2; lean = 1; }
  if (pose === 'fall') { by = 3; lean = -1; }
  if (pose === 'slash1' || pose === 'slash_heavy') { by = 5; lean = 3; }
  if (pose === 'slash2') { by = 4; lean = 2; }
  if (pose === 'up_slash') { by = 2; lean = -1; }
  if (pose === 'parry') { by = 5; lean = -1; }
  if (pose === 'dash') { by = 8; lean = 5; }
  if (pose === 'pogo') { by = 4; lean = 0; }
  if (pose === 'hurt') { by = 5; lean = -3; }

  // Flowing back cloak
  const capeSway = pose === 'dash' ? -7 : pose.startsWith('run') ? -4 : pose === 'fall' ? -3 : -2;
  g.line(bx - 2, by + 9, bx - 6 + capeSway, by + 21, P.cloakD);
  g.line(bx - 1, by + 9, bx - 4 + capeSway, by + 22, P.cloakM);
  g.line(bx, by + 9, bx - 2 + capeSway, by + 22, P.cloakH);
  g.rect(bx - 5 + Math.round(capeSway * 0.5), by + 13, 5, 8, P.cloakD);
  g.rect(bx - 4 + Math.round(capeSway * 0.5), by + 12, 4, 7, P.cloakM);

  // Legs & Armored Boots (per pose!)
  const footY = 30;
  if (pose === 'idle0' || pose === 'idle1') {
    g.box(bx - 4, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
    g.rect(bx - 4, footY - 1, 5, 2, P.bootD);
    g.rect(bx + 1, footY - 1, 5, 2, P.bootD);
  } else if (pose === 'run0') {
    g.box(bx - 7, by + 20, 4, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 3, by + 19, 4, 7, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run1') {
    g.box(bx - 3, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 19, 4, 5, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run2') {
    g.box(bx - 6, by + 19, 4, 5, P.bootD, P.bootM, P.bootH);
    g.box(bx + 2, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run3') {
    g.box(bx - 2, by + 20, 4, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 20, 4, 6, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'jump' || pose === 'pogo') {
    g.box(bx - 4, by + 19, 4, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 18, 4, 5, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'fall') {
    g.box(bx - 5, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 21, 4, 6, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'dash') {
    g.box(bx - 8, by + 14, 6, 4, P.bootD, P.bootM, P.bootH);
    g.box(bx - 2, by + 15, 5, 4, P.bootD, P.bootM, P.bootH);
  } else {
    // Wide planted combat stance (slash / parry / hurt)
    g.box(bx - 6, by + 19, 4, 7, P.bootD, P.bootM, P.bootH);
    g.box(bx + 3, by + 19, 4, 7, P.bootD, P.bootM, P.bootH);
  }

  // Torso Cuirass & Tabard
  const tx = bx - 4 + Math.round(lean * 0.5);
  const ty = by + 10;
  g.box(tx, ty, 9, 10, P.tunicD, P.tunicM, P.tunicH);
  // Armor chestplate & gold runic belt clasp
  g.box(tx + 1, ty + 1, 7, 5, P.steelD, P.steelM, P.steelH);
  g.rect(tx + 1, ty + 7, 7, 2, P.goldD);
  g.rect(tx + 3, ty + 7, 3, 2, P.goldH);
  // Lower tabard skirt
  g.rect(tx + 1, ty + 9, 7, 3, P.tunicD);
  g.rect(tx + 3, ty + 9, 3, 3, P.scarfD);

  // Silver Shoulder Pauldrons
  g.box(tx - 2, ty, 4, 4, P.steelD, P.steelM, P.steelH);
  g.box(tx + 7, ty, 4, 4, P.steelD, P.steelM, P.steelH);

  // Cyan Runic Scarf Collar
  g.rect(tx - 1, ty - 2, 11, 3, P.scarfD);
  g.rect(tx, ty - 2, 9, 2, P.scarfM);
  g.rect(tx + 1, ty - 2, 5, 1, P.scarfH);

  // Hooded Head & Glowing Cyan Visor Eye
  const hx = bx - 4 + lean;
  const hy = by;
  g.box(hx, hy + 1, 9, 8, P.hoodD, P.hoodM, P.hoodH);
  g.rect(hx + 1, hy, 7, 2, P.hoodH);
  g.rect(hx + 2, hy, 4, 1, P.hoodRim);
  // Pointed hood tail
  g.rect(hx - 2, hy + 2, 2, 4, P.hoodD);
  g.set(hx - 3, hy + 4, P.hoodD);
  // Shadowed face interior
  g.rect(hx + 3, hy + 3, 5, 5, P.face);
  // Glowing cyan eye + core glint
  g.rect(hx + 5, hy + 4, 2, 2, P.eye);
  g.set(hx + 6, hy + 4, P.eyeCore);

  // Front armored gauntlet/arm posed cleanly for combat
  if (pose === 'parry') {
    g.box(tx + 7, ty - 1, 4, 5, P.steelD, P.steelM, P.steelH);
    // Raised vertical runic parry blade!
    g.rect(tx + 10, ty - 11, 2, 14, P.goldM);
    g.rect(tx + 10, ty - 11, 1, 12, P.goldH);
    g.rect(tx + 8, ty + 2, 6, 2, P.goldD);
  } else if (pose === 'slash1' || pose === 'slash_heavy') {
    g.box(tx + 8, ty + 2, 4, 3, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'up_slash') {
    g.box(tx + 6, ty - 3, 4, 4, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'pogo') {
    g.box(tx + 2, ty + 6, 5, 4, P.steelD, P.steelM, P.steelH);
  } else {
    g.box(tx + 6, ty + 4, 3, 4, P.steelD, P.steelM, P.steelH);
  }

  return g.bake('#06070d');
}

// ---------- BOSS 0: VEYR, THE CINDER WARDEN (38x42 pixel grid) ----------
function makeVeyrFrame(pose) {
  const g = new PixelGrid(38, 42);
  const P = {
    obsD: '#110f10', obsM: '#282324', obsH: '#4a4042', obsRim: '#756668',
    capeD: '#450a0a', capeM: '#881313', capeH: '#dc2626',
    fireD: '#c2410c', fireM: '#ff6a1a', fireH: '#fde047', fireC: '#ffffff',
    bronzeD: '#78350f', bronzeM: '#d97706', bronzeH: '#fcd34d',
  };
  let cx = 19, cy = 4;
  if (pose === 'idle1') cy = 5;
  if (pose === 'windup') { cx = 16; cy = 3; }
  if (pose === 'attack') { cx = 22; cy = 6; }
  if (pose === 'stagger') { cx = 17; cy = 9; }

  // Tattered Crimson Mantle
  g.rect(cx - 11, cy + 12, 8, 20, P.capeD);
  g.rect(cx - 10, cy + 12, 6, 18, P.capeM);
  g.rect(cx - 10, cy + 12, 2, 16, P.capeH);
  // Tattered edges
  g.rect(cx - 12, cy + 28, 3, 5, P.capeD);
  g.rect(cx - 8, cy + 29, 3, 5, P.capeM);

  // Heavy Obsidian Greaves
  const legSpread = pose === 'attack' ? 6 : pose === 'stagger' ? 5 : 4;
  g.box(cx - legSpread - 3, cy + 26, 6, 11, P.obsD, P.obsM, P.obsH);
  g.box(cx + legSpread - 2, cy + 26, 6, 11, P.obsD, P.obsM, P.obsH);
  g.rect(cx - legSpread - 3, cy + 31, 6, 2, P.bronzeM);
  g.rect(cx + legSpread - 2, cy + 31, 6, 2, P.bronzeM);

  // Massive Armored Torso + Glowing Furnace Grate
  g.box(cx - 8, cy + 11, 16, 16, P.obsD, P.obsM, P.obsH);
  // Molten furnace core visible through armor ribs!
  g.rect(cx - 4, cy + 14, 8, 9, P.fireD);
  g.rect(cx - 3, cy + 15, 6, 7, P.fireM);
  g.rect(cx - 2, cy + 16, 4, 5, P.fireH);
  g.rect(cx - 1, cy + 17, 2, 2, P.fireC);
  // Horizontal iron grate bars across furnace
  g.rect(cx - 5, cy + 16, 10, 1, P.obsD);
  g.rect(cx - 5, cy + 19, 10, 1, P.obsD);
  g.rect(cx - 5, cy + 22, 10, 1, P.obsD);
  // Bronze belt
  g.box(cx - 8, cy + 24, 16, 3, P.bronzeD, P.bronzeM, P.bronzeH);

  // Massive Horned Pauldrons
  g.box(cx - 13, cy + 10, 7, 8, P.obsD, P.obsM, P.obsRim);
  g.box(cx + 6, cy + 10, 7, 8, P.obsD, P.obsM, P.obsRim);
  g.rect(cx - 12, cy + 11, 5, 2, P.bronzeH);
  g.rect(cx + 7, cy + 11, 5, 2, P.bronzeH);

  // Horned Greathelm + Blazing Visor
  g.box(cx - 5, cy + 2, 10, 9, P.obsD, P.obsM, P.obsRim);
  // Curved horns!
  g.line(cx - 5, cy + 4, cx - 10, cy - 1, P.obsH);
  g.line(cx - 5, cy + 5, cx - 9, cy, P.obsM);
  g.line(cx + 5, cy + 4, cx + 10, cy - 1, P.obsH);
  g.line(cx + 5, cy + 5, cx + 9, cy, P.obsM);
  // Glowing molten visor slit
  g.rect(cx - 2, cy + 5, 6, 2, P.fireM);
  g.rect(cx, cy + 5, 3, 2, P.fireH);
  g.set(cx + 1, cy + 5, P.fireC);

  // Colossal Cinder Greatsword posed per state
  if (pose === 'windup') {
    g.line(cx - 4, cy + 14, cx - 13, cy - 2, P.fireM);
    g.line(cx - 3, cy + 14, cx - 12, cy - 2, P.fireH);
    g.line(cx - 2, cy + 14, cx - 11, cy - 2, P.obsH);
  } else if (pose === 'attack') {
    g.rect(cx + 7, cy + 16, 10, 4, P.obsH);
    g.rect(cx + 8, cy + 17, 8, 2, P.fireH);
  } else {
    // Resting shoulder blade
    g.line(cx + 6, cy + 22, cx + 14, cy + 6, P.obsH);
    g.line(cx + 7, cy + 22, cx + 15, cy + 6, P.fireM);
    g.line(cx + 8, cy + 22, cx + 16, cy + 6, P.fireH);
  }

  return g.bake('#06070d');
}

// ---------- BOSS 1: SERAPHINA, THE ASTRAL WEAVER (34x40 pixel grid) ----------
function makeSeraphinaFrame(pose) {
  const g = new PixelGrid(34, 40);
  const P = {
    plumD: '#240742', plumM: '#581c87', plumH: '#9333ea', lav: '#d8b4fe',
    voidD: '#0f102b', voidM: '#1e1b4b', voidH: '#3730a3',
    goldD: '#b45309', goldM: '#f59e0b', goldH: '#fef08a',
    skin: '#e2e8f0', eye: '#f5d0fe', eyeC: '#ffffff',
  };
  let cx = 17, cy = 4;
  if (pose === 'idle1') cy = 2;
  if (pose === 'windup') { cx = 15; cy = 2; }
  if (pose === 'attack') { cx = 20; cy = 5; }
  if (pose === 'stagger') { cx = 16; cy = 10; }

  // Flowing Starlight Mantle & Robes (tapering levitation)
  g.box(cx - 7, cy + 12, 14, 15, P.voidD, P.voidM, P.voidH);
  g.rect(cx - 6, cy + 26, 12, 5, P.plumD);
  g.rect(cx - 4, cy + 30, 8, 4, P.plumM);
  g.rect(cx - 2, cy + 34, 4, 3, P.plumH);
  // Star speckles on robes
  g.set(cx - 4, cy + 18, P.goldH);
  g.set(cx + 3, cy + 22, P.lav);
  g.set(cx - 1, cy + 27, P.goldH);
  g.set(cx + 2, cy + 15, P.lav);

  // Flowing Sleeves
  const armLift = pose === 'windup' ? -5 : pose === 'attack' ? 1 : 0;
  g.box(cx - 12, cy + 13 + armLift, 6, 9, P.plumD, P.plumM, P.lav);
  g.box(cx + 6, cy + 13 + armLift, 6, 9, P.plumD, P.plumM, P.lav);

  // Golden Astral Collar & Sash
  g.box(cx - 6, cy + 11, 12, 3, P.goldD, P.goldM, P.goldH);
  g.rect(cx - 1, cy + 14, 2, 14, P.goldM);
  g.rect(cx, cy + 14, 1, 12, P.goldH);

  // Veiled Head + Golden Astrolabe Crown
  g.box(cx - 4, cy + 3, 8, 8, P.plumD, P.plumM, P.lav);
  g.rect(cx - 2, cy + 5, 6, 5, P.voidD);
  // Luminous eyes
  g.rect(cx, cy + 6, 2, 2, P.eye);
  g.set(cx + 1, cy + 6, P.eyeC);
  // Crescent golden crown
  g.rect(cx - 5, cy + 1, 10, 2, P.goldM);
  g.rect(cx - 3, cy, 6, 2, P.goldH);
  g.set(cx - 5, cy, P.goldH);
  g.set(cx + 4, cy, P.goldH);
  g.set(cx, cy - 1, P.eyeC);

  return g.bake('#070514');
}

// ---------- BOSS 2: KALDOR, THE IRON JUGGERNAUT (42x44 pixel grid) ----------
function makeKaldorFrame(pose) {
  const g = new PixelGrid(42, 44);
  const P = {
    ironD: '#0f172a', ironM: '#334155', ironH: '#64748b', steel: '#cbd5e1',
    goldD: '#92400e', goldM: '#eab308', goldH: '#fef08a',
    runeD: '#0284c7', runeM: '#38bdf8', runeH: '#bae6fd',
  };
  let cx = 20, cy = 4;
  if (pose === 'idle1') cy = 5;
  if (pose === 'windup') { cx = 17; cy = 3; }
  if (pose === 'attack') { cx = 24; cy = 6; }
  if (pose === 'stagger') { cx = 18; cy = 9; }

  // Massive Pillar Legs
  g.box(cx - 9, cy + 26, 7, 13, P.ironD, P.ironM, P.ironH);
  g.box(cx + 2, cy + 26, 7, 13, P.ironD, P.ironM, P.ironH);
  g.rect(cx - 9, cy + 32, 7, 2, P.goldM);
  g.rect(cx + 2, cy + 32, 7, 2, P.goldM);

  // Broad Hulking Torso with Glowing Cyan Rune Core
  g.box(cx - 11, cy + 10, 22, 18, P.ironD, P.ironM, P.ironH);
  g.box(cx - 7, cy + 13, 14, 10, P.ironD, P.ironH, P.steel);
  // Central runic reactor channel
  g.rect(cx - 2, cy + 14, 4, 8, P.runeD);
  g.rect(cx - 1, cy + 15, 2, 6, P.runeM);
  g.rect(cx - 1, cy + 16, 2, 2, P.runeH);
  g.box(cx - 10, cy + 24, 20, 3, P.goldD, P.goldM, P.goldH);

  // Titanic Riveted Pauldrons
  g.box(cx - 16, cy + 8, 8, 10, P.ironD, P.ironH, P.steel);
  g.box(cx + 8, cy + 8, 8, 10, P.ironD, P.ironH, P.steel);
  g.rect(cx - 14, cy + 10, 4, 2, P.runeM);
  g.rect(cx + 10, cy + 10, 4, 2, P.runeM);

  // Heavy Visored Juggernaut Helm
  g.box(cx - 5, cy + 2, 10, 9, P.ironD, P.ironH, P.steel);
  g.rect(cx - 3, cy + 5, 7, 2, P.runeM);
  g.rect(cx - 1, cy + 5, 3, 2, P.runeH);
  g.rect(cx - 1, cy, 2, 3, P.goldH);

  // Heavy Molten Warhammer
  if (pose === 'windup') {
    g.rect(cx - 15, cy - 2, 9, 7, P.ironH);
    g.rect(cx - 14, cy - 1, 7, 5, P.goldM);
    g.line(cx - 10, cy + 5, cx - 5, cy + 16, P.ironD);
  } else if (pose === 'attack') {
    g.rect(cx + 11, cy + 15, 9, 8, P.ironH);
    g.rect(cx + 12, cy + 16, 7, 6, P.runeH);
  } else {
    g.rect(cx + 11, cy + 21, 8, 6, P.ironH);
    g.rect(cx + 12, cy + 22, 6, 4, P.goldM);
    g.line(cx + 14, cy + 10, cx + 14, cy + 21, P.ironD);
  }

  return g.bake('#06070d');
}

// ---------- BOSS 3: MALAKOR, THE ECLIPSE SOVEREIGN (40x44 pixel grid) ----------
function makeMalakorFrame(pose) {
  const g = new PixelGrid(40, 44);
  const P = {
    voidD: '#0b0814', voidM: '#1e1633', voidH: '#3d2f63', voidRim: '#6d57a8',
    goldD: '#92400e', goldM: '#f59e0b', goldH: '#fef08a',
    crimD: '#7f1d1d', crimM: '#dc2626', crimH: '#fca5a5',
    wingD: '#120d21', wingM: '#261b42',
  };
  let cx = 20, cy = 4;
  if (pose === 'idle1') cy = 5;
  if (pose === 'windup') { cx = 17; cy = 3; }
  if (pose === 'attack') { cx = 23; cy = 6; }
  if (pose === 'stagger') { cx = 18; cy = 10; }

  // Tattered Eclipse Wings!
  const wFlare = pose === 'windup' ? 3 : pose === 'attack' ? -2 : 0;
  g.line(cx - 5, cy + 14, cx - 17, cy + 7 - wFlare, P.wingM);
  g.line(cx - 5, cy + 16, cx - 16, cy + 13 - wFlare, P.wingD);
  g.line(cx - 5, cy + 18, cx - 14, cy + 20, P.wingD);
  g.rect(cx - 14, cy + 10 - wFlare, 9, 9, P.wingD);
  g.line(cx + 5, cy + 14, cx + 17, cy + 7 - wFlare, P.wingM);
  g.line(cx + 5, cy + 16, cx + 16, cy + 13 - wFlare, P.wingD);
  g.rect(cx + 5, cy + 10 - wFlare, 9, 9, P.wingD);

  // Tall Sovereign Legs
  g.box(cx - 6, cy + 26, 5, 13, P.voidD, P.voidM, P.voidH);
  g.box(cx + 1, cy + 26, 5, 13, P.voidD, P.voidM, P.voidH);
  g.rect(cx - 6, cy + 32, 5, 2, P.goldM);
  g.rect(cx + 1, cy + 32, 5, 2, P.goldM);

  // Ornate Sovereign Torso + Eclipse Sigil
  g.box(cx - 7, cy + 11, 14, 16, P.voidD, P.voidM, P.voidH);
  // Eclipse ring emblem on chest
  g.ellipse(cx, cy + 17, 3.5, 3.5, P.goldM);
  g.ellipse(cx, cy + 17, 2.1, 2.1, P.voidD);
  g.set(cx, cy + 14, P.goldH);
  g.box(cx - 7, cy + 24, 14, 3, P.goldD, P.goldM, P.goldH);

  // Sharp Winged Pauldrons
  g.box(cx - 11, cy + 10, 6, 6, P.voidD, P.voidH, P.goldM);
  g.box(cx + 5, cy + 10, 6, 6, P.voidD, P.voidH, P.goldM);

  // Spiked Solar Crown & Glowing Crimson-Gold Visor
  g.box(cx - 4, cy + 3, 8, 8, P.voidD, P.voidM, P.voidRim);
  g.rect(cx - 2, cy + 6, 6, 2, P.crimM);
  g.rect(cx, cy + 6, 2, 2, P.goldH);
  // Crown spikes
  g.rect(cx - 5, cy + 1, 10, 2, P.goldM);
  g.rect(cx - 5, cy - 2, 2, 3, P.goldH);
  g.rect(cx - 1, cy - 3, 2, 4, P.goldH);
  g.rect(cx + 3, cy - 2, 2, 3, P.goldH);

  return g.bake('#06050c');
}

// ---------- BOSS 4: DOJO CLOCKWORK AUTOMATON (34x38 pixel grid) ----------
function makeDojoFrame(pose) {
  const g = new PixelGrid(34, 38);
  const P = {
    oakD: '#3b2313', oakM: '#6e4323', oakH: '#a1683a',
    brassD: '#92400e', brassM: '#d97706', brassH: '#fde68a',
    jadeD: '#047857', jadeM: '#10b981', jadeH: '#a7f3d0', jadeC: '#ffffff',
    iron: '#1c1917',
  };
  let cx = 17, cy = 4;
  if (pose === 'idle1') cy = 5;
  if (pose === 'windup') { cx = 14; cy = 3; }
  if (pose === 'attack') { cx = 20; cy = 6; }
  if (pose === 'stagger') { cx = 16; cy = 9; }

  // Articulated Wooden Samurai Legs
  g.box(cx - 6, cy + 23, 5, 10, P.oakD, P.oakM, P.oakH);
  g.box(cx + 1, cy + 23, 5, 10, P.oakD, P.oakM, P.oakH);
  g.rect(cx - 6, cy + 27, 5, 2, P.brassM);
  g.rect(cx + 1, cy + 27, 5, 2, P.brassM);

  // Lacquered Oak & Brass Torso + Glowing Jade Rune Core
  g.box(cx - 7, cy + 10, 14, 14, P.oakD, P.oakM, P.oakH);
  g.box(cx - 4, cy + 13, 8, 8, P.brassD, P.brassM, P.brassH);
  g.rect(cx - 2, cy + 15, 4, 4, P.jadeM);
  g.rect(cx - 1, cy + 16, 2, 2, P.jadeH);
  g.set(cx, cy + 16, P.jadeC);

  // Samurai Sode Shoulder Plates
  g.box(cx - 11, cy + 10, 5, 7, P.brassD, P.brassM, P.brassH);
  g.box(cx + 6, cy + 10, 5, 7, P.brassD, P.brassM, P.brassH);

  // Horned Kabuto Wooden Mask
  g.box(cx - 5, cy + 2, 10, 8, P.oakD, P.oakM, P.oakH);
  g.rect(cx - 4, cy + 1, 8, 2, P.brassM);
  g.line(cx - 4, cy + 1, cx - 7, cy - 2, P.brassH);
  g.line(cx + 4, cy + 1, cx + 7, cy - 2, P.brassH);
  // Glowing jade visor bar
  g.rect(cx - 3, cy + 5, 6, 2, P.jadeM);
  g.rect(cx - 1, cy + 5, 3, 2, P.jadeH);

  return g.bake('#0c0907');
}

export function buildSpriteBank() {
  const heroPoses = ['idle0', 'idle1', 'run0', 'run1', 'run2', 'run3', 'jump', 'fall', 'slash1', 'slash2', 'slash_heavy', 'up_slash', 'pogo', 'parry', 'dash', 'hurt'];
  const hero = {};
  for (const p of heroPoses) hero[p] = makeHeroFrame(p);

  const bossPoses = ['idle0', 'idle1', 'windup', 'attack', 'stagger'];
  const makers = [makeVeyrFrame, makeSeraphinaFrame, makeKaldorFrame, makeMalakorFrame, makeDojoFrame];
  const bosses = makers.map((fn) => {
    const map = {};
    for (const p of bossPoses) map[p] = fn(p);
    return map;
  });

  // Pixel art lantern & brazier props for crisp 1080p arena dressing
  const lanternGrid = new PixelGrid(10, 14);
  lanternGrid.rect(4, 0, 2, 2, '#451a03');
  lanternGrid.box(1, 2, 8, 10, '#78350f', '#f59e0b', '#fef3c7');
  lanternGrid.rect(3, 4, 4, 6, '#fffbeb');
  lanternGrid.rect(2, 12, 6, 2, '#451a03');
  const lantern = lanternGrid.bake('#090707');

  const swordStoneGrid = new PixelGrid(20, 32);
  // Mossy altar stone
  swordStoneGrid.box(2, 20, 16, 11, '#1e293b', '#334155', '#64748b');
  swordStoneGrid.box(4, 17, 12, 5, '#1e293b', '#475569', '#94a3b8');
  // Runic greatsword plunged into stone
  swordStoneGrid.rect(9, 4, 2, 14, '#e2e8f0');
  swordStoneGrid.rect(9, 6, 1, 12, '#7ef9ff');
  swordStoneGrid.box(5, 3, 10, 2, '#92400e', '#f59e0b', '#fef08a');
  swordStoneGrid.rect(9, 0, 2, 3, '#38bdf8');
  const swordStone = swordStoneGrid.bake('#06070d');

  return { hero, bosses, props: { lantern, swordStone } };
}
