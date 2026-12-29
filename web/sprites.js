// Ashward Unified 4x Integer-Grid Pixel Art Engine (Zero Mixels)
// Every sprite and prop in the entire game renders at exact PIXEL_SCALE = 4 on 1920x1080
// (480x270 unified virtual texel grid). Uses hue-shifted indexed palettes, selective dark outlines,
// anticipation/smear/recovery combat poses, and pre-baked hit-flash silhouettes.

export const PIXEL_SCALE = 4;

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
      for (let dx = 0; dx < rw; dx++) this.set(x0 + dx, y0 + dy, col);
    }
  }
  // Top-left key-lit shaded plate (hue-shifted shadow/mid/highlight)
  box(x, y, w, h, dark, mid, hi) {
    this.rect(x, y, w, h, mid);
    this.rect(x, y, w, 1, hi);
    this.rect(x, y, 1, h, hi);
    this.rect(x + w - 1, y, 1, h, dark);
    this.rect(x, y + h - 1, w, 1, dark);
  }
  ditherRect(x, y, w, h, c1, c2) {
    const x0 = Math.round(x), y0 = Math.round(y);
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.set(x0 + dx, y0 + dy, ((dx + dy) & 1) === 0 ? c1 : c2);
      }
    }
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
  bake(outline = '#090b16') {
    const c = document.createElement('canvas');
    c.width = this.w + 2;
    c.height = this.h + 2;
    const g = c.getContext('2d');
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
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
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const col = this.px[y * this.w + x];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
    const flash = document.createElement('canvas');
    flash.width = c.width;
    flash.height = c.height;
    const fg = flash.getContext('2d');
    fg.drawImage(c, 0, 0);
    fg.globalCompositeOperation = 'source-in';
    fg.fillStyle = '#fff9eb';
    fg.fillRect(0, 0, flash.width, flash.height);
    return { canvas: c, flash, w: c.width, h: c.height };
  }
}

// ---------- HERO: ASHWARD RUNESWORDSMAN (30x34 unified 4x grid = 128x144) ----------
function makeHeroFrame(pose) {
  const g = new PixelGrid(30, 34);
  // Hue-shifted palette: deep twilight indigo shadows -> slate blue -> warm bone/cyan highlights
  const P = {
    hoodD: '#131830', hoodM: '#243159', hoodH: '#3d538a', hoodRim: '#7596cc',
    face: '#0a0d18', eye: '#74f5ff', eyeC: '#f7ffff',
    scarfD: '#0f4c75', scarfM: '#1b82b8', scarfH: '#78d5f5', scarfRim: '#d9f7ff',
    steelD: '#384663', steelM: '#8397b5', steelH: '#d8e3f2', steelRim: '#fff9eb',
    tunicD: '#181f38', tunicM: '#2a375c', tunicH: '#44588c',
    goldD: '#8a4f16', goldM: '#d99838', goldH: '#fae29c',
    bootD: '#0f1221', bootM: '#212940', bootH: '#4c5c80',
    cloakD: '#111529', cloakM: '#1e2747', cloakH: '#324270',
  };

  let bx = 14, by = 4, lean = 0;
  if (pose === 'idle1') by = 5;
  if (pose === 'run0' || pose === 'run2') { by = 5; lean = 2; }
  if (pose === 'run1' || pose === 'run3') { by = 4; lean = 2; }
  if (pose === 'jump') { by = 3; lean = 1; }
  if (pose === 'fall') { by = 4; lean = -1; }
  if (pose === 'slash1' || pose === 'slash_heavy') { by = 6; lean = 3; }
  if (pose === 'slash2') { by = 5; lean = 2; }
  if (pose === 'up_slash') { by = 3; lean = -1; }
  if (pose === 'parry') { by = 6; lean = -1; }
  if (pose === 'dash') { by = 9; lean = 5; }
  if (pose === 'pogo') { by = 5; lean = 0; }
  if (pose === 'hurt') { by = 6; lean = -3; }

  // Flowing back cloak with stepped silhouette
  const sway = pose === 'dash' ? -8 : pose.startsWith('run') ? -5 : pose === 'fall' ? -4 : -2;
  g.line(bx - 3, by + 10, bx - 7 + sway, by + 23, P.cloakD);
  g.line(bx - 2, by + 10, bx - 5 + sway, by + 24, P.cloakM);
  g.line(bx - 1, by + 10, bx - 3 + sway, by + 24, P.cloakH);
  g.rect(bx - 6 + Math.round(sway * 0.5), by + 13, 6, 9, P.cloakD);
  g.rect(bx - 5 + Math.round(sway * 0.5), by + 12, 4, 8, P.cloakM);

  // Legs & Greaves
  if (pose === 'idle0' || pose === 'idle1') {
    g.box(bx - 4, by + 20, 4, 8, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 20, 4, 8, P.bootD, P.bootM, P.bootH);
    g.rect(bx - 4, by + 22, 4, 2, P.steelD);
    g.rect(bx + 1, by + 22, 4, 2, P.steelD);
  } else if (pose === 'run0') {
    g.box(bx - 8, by + 20, 5, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 3, by + 19, 4, 8, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run1') {
    g.box(bx - 3, by + 20, 4, 8, P.bootD, P.bootM, P.bootH);
    g.box(bx + 2, by + 19, 4, 6, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run2') {
    g.box(bx - 7, by + 19, 4, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 3, by + 20, 4, 8, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'run3') {
    g.box(bx - 2, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 20, 4, 7, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'jump' || pose === 'pogo') {
    g.box(bx - 4, by + 19, 4, 6, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 18, 4, 5, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'fall') {
    g.box(bx - 5, by + 20, 4, 8, P.bootD, P.bootM, P.bootH);
    g.box(bx + 1, by + 21, 4, 7, P.bootD, P.bootM, P.bootH);
  } else if (pose === 'dash') {
    g.box(bx - 9, by + 15, 7, 4, P.bootD, P.bootM, P.bootH);
    g.box(bx - 2, by + 16, 6, 4, P.bootD, P.bootM, P.bootH);
  } else {
    g.box(bx - 7, by + 19, 4, 8, P.bootD, P.bootM, P.bootH);
    g.box(bx + 4, by + 19, 4, 8, P.bootD, P.bootM, P.bootH);
  }

  // Armored Torso & Gold Clasp
  const tx = bx - 4 + Math.round(lean * 0.5);
  const ty = by + 10;
  g.box(tx, ty, 9, 10, P.tunicD, P.tunicM, P.tunicH);
  g.box(tx + 1, ty + 1, 7, 5, P.steelD, P.steelM, P.steelH);
  g.set(tx + 2, ty + 1, P.steelRim);
  g.rect(tx + 1, ty + 7, 7, 2, P.goldD);
  g.rect(tx + 3, ty + 7, 3, 2, P.goldH);
  g.rect(tx + 1, ty + 9, 7, 3, P.tunicD);
  g.rect(tx + 3, ty + 9, 3, 3, P.scarfD);

  // Layered Silver Pauldrons
  g.box(tx - 2, ty, 4, 5, P.steelD, P.steelM, P.steelH);
  g.set(tx - 1, ty, P.steelRim);
  g.box(tx + 7, ty, 4, 5, P.steelD, P.steelM, P.steelH);
  g.set(tx + 8, ty, P.steelRim);

  // Woven Runic Scarf Collar
  g.rect(tx - 1, ty - 2, 11, 3, P.scarfD);
  g.rect(tx, ty - 2, 9, 2, P.scarfM);
  g.rect(tx + 1, ty - 2, 5, 1, P.scarfH);
  g.set(tx + 2, ty - 2, P.scarfRim);

  // Hooded Head & Luminous Eye
  const hx = bx - 4 + lean;
  const hy = by;
  g.box(hx, hy + 1, 9, 8, P.hoodD, P.hoodM, P.hoodH);
  g.rect(hx + 1, hy, 7, 2, P.hoodH);
  g.rect(hx + 2, hy, 4, 1, P.hoodRim);
  g.rect(hx - 2, hy + 2, 2, 4, P.hoodD);
  g.set(hx - 3, hy + 4, P.hoodD);
  g.rect(hx + 3, hy + 3, 5, 5, P.face);
  g.rect(hx + 5, hy + 4, 2, 2, P.eye);
  g.set(hx + 6, hy + 4, P.eyeC);

  // Combat Arm & Braced Parry Blade
  if (pose === 'parry') {
    g.box(tx + 7, ty - 1, 4, 5, P.steelD, P.steelM, P.steelH);
    g.rect(tx + 10, ty - 12, 2, 15, P.goldM);
    g.rect(tx + 10, ty - 12, 1, 13, P.goldH);
    g.rect(tx + 8, ty + 2, 6, 2, P.goldD);
  } else if (pose === 'slash1' || pose === 'slash_heavy') {
    g.box(tx + 8, ty + 2, 5, 3, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'up_slash') {
    g.box(tx + 6, ty - 4, 4, 5, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'pogo') {
    g.box(tx + 2, ty + 6, 5, 4, P.steelD, P.steelM, P.steelH);
  } else {
    g.box(tx + 6, ty + 4, 3, 4, P.steelD, P.steelM, P.steelH);
  }

  return g.bake('#090b16');
}

// ---------- BOSS 0: VEYR, THE CINDER WARDEN (42x46 unified 4x grid) ----------
function makeVeyrFrame(pose) {
  const g = new PixelGrid(42, 46);
  const P = {
    obsD: '#170d12', obsM: '#302026', obsH: '#574247', obsRim: '#8c7275',
    capeD: '#3d0c16', capeM: '#7d1825', capeH: '#c92e36',
    fireD: '#b53a14', fireM: '#f26a1b', fireH: '#fad961', fireC: '#fff9e6',
    bronzeD: '#663414', bronzeM: '#c27829', bronzeH: '#f5cc7a',
  };
  let cx = 21, cy = 5;
  if (pose === 'idle1') cy = 6;
  if (pose === 'windup') { cx = 17; cy = 4; }
  if (pose === 'attack') { cx = 25; cy = 7; }
  if (pose === 'stagger') { cx = 19; cy = 10; }

  // Tattered Crimson Mantle
  g.rect(cx - 12, cy + 13, 9, 21, P.capeD);
  g.rect(cx - 11, cy + 13, 6, 19, P.capeM);
  g.rect(cx - 11, cy + 13, 2, 17, P.capeH);
  g.rect(cx - 13, cy + 30, 3, 6, P.capeD);
  g.rect(cx - 8, cy + 31, 3, 5, P.capeM);

  // Obsidian Greaves
  const sp = pose === 'attack' ? 7 : pose === 'stagger' ? 6 : 4;
  g.box(cx - sp - 3, cy + 27, 6, 12, P.obsD, P.obsM, P.obsH);
  g.box(cx + sp - 2, cy + 27, 6, 12, P.obsD, P.obsM, P.obsH);
  g.rect(cx - sp - 3, cy + 32, 6, 2, P.bronzeM);
  g.rect(cx + sp - 2, cy + 32, 6, 2, P.bronzeM);

  // Armored Torso + Molten Furnace Ribcage
  g.box(cx - 8, cy + 12, 16, 16, P.obsD, P.obsM, P.obsH);
  g.rect(cx - 4, cy + 15, 8, 9, P.fireD);
  g.rect(cx - 3, cy + 16, 6, 7, P.fireM);
  g.rect(cx - 2, cy + 17, 4, 5, P.fireH);
  g.rect(cx - 1, cy + 18, 2, 2, P.fireC);
  g.rect(cx - 5, cy + 17, 10, 1, P.obsD);
  g.rect(cx - 5, cy + 20, 10, 1, P.obsD);
  g.rect(cx - 5, cy + 23, 10, 1, P.obsD);
  g.box(cx - 8, cy + 25, 16, 3, P.bronzeD, P.bronzeM, P.bronzeH);

  // Horned Pauldrons
  g.box(cx - 14, cy + 11, 7, 8, P.obsD, P.obsM, P.obsRim);
  g.box(cx + 7, cy + 11, 7, 8, P.obsD, P.obsM, P.obsRim);
  g.rect(cx - 13, cy + 12, 5, 2, P.bronzeH);
  g.rect(cx + 8, cy + 12, 5, 2, P.bronzeH);

  // Horned Greathelm
  g.box(cx - 5, cy + 3, 10, 9, P.obsD, P.obsM, P.obsRim);
  g.line(cx - 5, cy + 5, cx - 11, cy - 1, P.obsRim);
  g.line(cx - 5, cy + 6, cx - 10, cy, P.obsM);
  g.line(cx + 5, cy + 5, cx + 11, cy - 1, P.obsRim);
  g.line(cx + 5, cy + 6, cx + 10, cy, P.obsM);
  g.rect(cx - 2, cy + 6, 6, 2, P.fireM);
  g.rect(cx, cy + 6, 3, 2, P.fireH);
  g.set(cx + 1, cy + 6, P.fireC);

  // Furnace Greatsword
  if (pose === 'windup') {
    g.line(cx - 4, cy + 15, cx - 15, cy - 2, P.fireM);
    g.line(cx - 3, cy + 15, cx - 14, cy - 2, P.fireH);
    g.line(cx - 2, cy + 15, cx - 13, cy - 2, P.obsRim);
  } else if (pose === 'attack') {
    g.rect(cx + 8, cy + 17, 11, 4, P.obsRim);
    g.rect(cx + 9, cy + 18, 9, 2, P.fireH);
  } else {
    g.line(cx + 7, cy + 23, cx + 16, cy + 6, P.obsRim);
    g.line(cx + 8, cy + 23, cx + 17, cy + 6, P.fireM);
    g.line(cx + 9, cy + 23, cx + 18, cy + 6, P.fireH);
  }
  return g.bake('#11080c');
}

// ---------- BOSS 1: SERAPHINA, THE ASTRAL WEAVER (38x44 unified 4x grid) ----------
function makeSeraphinaFrame(pose) {
  const g = new PixelGrid(38, 44);
  const P = {
    plumD: '#1d0a36', plumM: '#4e1d7a', plumH: '#8e44bd', lav: '#dbb8ff',
    voidD: '#0d0e26', voidM: '#1d1c47', voidH: '#3a3880',
    goldD: '#8a5219', goldM: '#dea23c', goldH: '#fae7a2',
    eye: '#f7d6ff', eyeC: '#ffffff',
  };
  let cx = 19, cy = 5;
  if (pose === 'idle1') cy = 3;
  if (pose === 'windup') { cx = 16; cy = 3; }
  if (pose === 'attack') { cx = 22; cy = 6; }
  if (pose === 'stagger') { cx = 18; cy = 11; }

  g.box(cx - 7, cy + 13, 14, 16, P.voidD, P.voidM, P.voidH);
  g.rect(cx - 6, cy + 28, 12, 5, P.plumD);
  g.rect(cx - 4, cy + 32, 8, 4, P.plumM);
  g.rect(cx - 2, cy + 36, 4, 3, P.plumH);
  g.set(cx - 4, cy + 19, P.goldH);
  g.set(cx + 3, cy + 23, P.lav);
  g.set(cx - 1, cy + 29, P.goldH);
  g.set(cx + 2, cy + 16, P.lav);

  const armLift = pose === 'windup' ? -5 : pose === 'attack' ? 1 : 0;
  g.box(cx - 13, cy + 14 + armLift, 6, 10, P.plumD, P.plumM, P.lav);
  g.box(cx + 7, cy + 14 + armLift, 6, 10, P.plumD, P.plumM, P.lav);

  g.box(cx - 6, cy + 12, 12, 3, P.goldD, P.goldM, P.goldH);
  g.rect(cx - 1, cy + 15, 2, 15, P.goldM);
  g.rect(cx, cy + 15, 1, 13, P.goldH);

  g.box(cx - 4, cy + 4, 8, 8, P.plumD, P.plumM, P.lav);
  g.rect(cx - 2, cy + 6, 6, 5, P.voidD);
  g.rect(cx, cy + 7, 2, 2, P.eye);
  g.set(cx + 1, cy + 7, P.eyeC);

  g.rect(cx - 5, cy + 2, 10, 2, P.goldM);
  g.rect(cx - 3, cy + 1, 6, 2, P.goldH);
  g.set(cx - 5, cy + 1, P.goldH);
  g.set(cx + 4, cy + 1, P.goldH);
  g.set(cx, cy, P.eyeC);

  return g.bake('#0b071c');
}

// ---------- BOSS 2: KALDOR, THE IRON JUGGERNAUT (50x52 unified 4x grid = 208x216!) ----------
function makeKaldorFrame(pose) {
  const g = new PixelGrid(50, 52);
  const P = {
    ironD: '#0d1526', ironM: '#2b3c54', ironH: '#5d7391', steel: '#c2d3e8', rim: '#f0f7ff',
    goldD: '#7a4b15', goldM: '#cf962e', goldH: '#fae29c',
    runeD: '#0c5c94', runeM: '#33b5e8', runeH: '#ccf2ff',
  };
  let cx = 24, cy = 5;
  if (pose === 'idle1') cy = 6;
  if (pose === 'windup') { cx = 20; cy = 4; }
  if (pose === 'attack') { cx = 28; cy = 7; }
  if (pose === 'stagger') { cx = 22; cy = 10; }

  // Massive Fortress Pillar Legs
  g.box(cx - 11, cy + 31, 9, 15, P.ironD, P.ironM, P.ironH);
  g.box(cx + 2, cy + 31, 9, 15, P.ironD, P.ironM, P.ironH);
  g.rect(cx - 11, cy + 38, 9, 2, P.goldM);
  g.rect(cx + 2, cy + 38, 9, 2, P.goldM);

  // Broad Hulking Torso with Glowing Cyan Rune Core
  g.box(cx - 13, cy + 12, 26, 20, P.ironD, P.ironM, P.ironH);
  g.box(cx - 8, cy + 15, 16, 12, P.ironD, P.ironH, P.steel);
  g.rect(cx - 2, cy + 17, 4, 8, P.runeD);
  g.rect(cx - 1, cy + 18, 2, 6, P.runeM);
  g.rect(cx - 1, cy + 19, 2, 2, P.runeH);
  g.box(cx - 12, cy + 28, 24, 3, P.goldD, P.goldM, P.goldH);

  // Titanic Riveted Pauldrons
  g.box(cx - 19, cy + 10, 10, 12, P.ironD, P.ironH, P.steel);
  g.set(cx - 18, cy + 10, P.rim);
  g.rect(cx - 17, cy + 13, 5, 2, P.runeM);
  g.box(cx + 9, cy + 10, 10, 12, P.ironD, P.ironH, P.steel);
  g.set(cx + 10, cy + 10, P.rim);
  g.rect(cx + 12, cy + 13, 5, 2, P.runeM);

  // Heavy Visored Helm
  g.box(cx - 6, cy + 2, 12, 10, P.ironD, P.ironH, P.steel);
  g.rect(cx - 4, cy + 6, 8, 2, P.runeM);
  g.rect(cx - 2, cy + 6, 4, 2, P.runeH);
  g.rect(cx - 1, cy, 2, 3, P.goldH);

  // Colossal Warhammer
  if (pose === 'windup') {
    g.box(cx - 19, cy - 2, 11, 8, P.ironD, P.ironH, P.steel);
    g.rect(cx - 17, cy, 7, 4, P.goldM);
    g.line(cx - 13, cy + 6, cx - 6, cy + 19, P.ironD);
  } else if (pose === 'attack') {
    g.box(cx + 13, cy + 17, 11, 9, P.ironD, P.ironH, P.steel);
    g.rect(cx + 15, cy + 19, 7, 5, P.runeH);
  } else {
    g.box(cx + 13, cy + 25, 10, 7, P.ironD, P.ironH, P.steel);
    g.rect(cx + 15, cy + 27, 6, 3, P.goldM);
    g.line(cx + 17, cy + 12, cx + 17, cy + 25, P.ironD);
  }
  return g.bake('#080d18');
}

// ---------- BOSS 3: MALAKOR, THE ECLIPSE SOVEREIGN (46x48 unified 4x grid) ----------
function makeMalakorFrame(pose) {
  const g = new PixelGrid(46, 48);
  const P = {
    voidD: '#100818', voidM: '#26183b', voidH: '#4b356e', voidRim: '#8064ad',
    goldD: '#854e16', goldM: '#de9d35', goldH: '#fce8a4',
    crimD: '#70141c', crimM: '#cf2b34', crimH: '#fca5a5',
    wingD: '#150d24', wingM: '#2d1e47',
  };
  let cx = 23, cy = 5;
  if (pose === 'idle1') cy = 6;
  if (pose === 'windup') { cx = 19; cy = 4; }
  if (pose === 'attack') { cx = 26; cy = 7; }
  if (pose === 'stagger') { cx = 21; cy = 11; }

  const wf = pose === 'windup' ? 4 : pose === 'attack' ? -2 : 0;
  g.line(cx - 6, cy + 15, cx - 20, cy + 7 - wf, P.wingM);
  g.line(cx - 6, cy + 17, cx - 19, cy + 14 - wf, P.wingD);
  g.line(cx - 6, cy + 19, cx - 16, cy + 22, P.wingD);
  g.rect(cx - 17, cy + 11 - wf, 11, 10, P.wingD);
  g.line(cx + 6, cy + 15, cx + 20, cy + 7 - wf, P.wingM);
  g.line(cx + 6, cy + 17, cx + 19, cy + 14 - wf, P.wingD);
  g.rect(cx + 6, cy + 11 - wf, 11, 10, P.wingD);

  g.box(cx - 6, cy + 28, 5, 14, P.voidD, P.voidM, P.voidH);
  g.box(cx + 1, cy + 28, 5, 14, P.voidD, P.voidM, P.voidH);
  g.rect(cx - 6, cy + 35, 5, 2, P.goldM);
  g.rect(cx + 1, cy + 35, 5, 2, P.goldM);

  g.box(cx - 8, cy + 12, 16, 17, P.voidD, P.voidM, P.voidH);
  g.ellipse(cx, cy + 19, 4, 4, P.goldM);
  g.ellipse(cx, cy + 19, 2.4, 2.4, P.voidD);
  g.set(cx, cy + 15, P.goldH);
  g.box(cx - 8, cy + 26, 16, 3, P.goldD, P.goldM, P.goldH);

  g.box(cx - 13, cy + 11, 7, 7, P.voidD, P.voidH, P.goldM);
  g.box(cx + 6, cy + 11, 7, 7, P.voidD, P.voidH, P.goldM);

  g.box(cx - 5, cy + 3, 10, 9, P.voidD, P.voidM, P.voidRim);
  g.rect(cx - 3, cy + 7, 7, 2, P.crimM);
  g.rect(cx, cy + 7, 2, 2, P.goldH);
  g.rect(cx - 6, cy + 1, 12, 2, P.goldM);
  g.rect(cx - 6, cy - 2, 2, 3, P.goldH);
  g.rect(cx - 1, cy - 3, 2, 4, P.goldH);
  g.rect(cx + 4, cy - 2, 2, 3, P.goldH);

  return g.bake('#0a0512');
}

// ---------- BOSS 4: DOJO CLOCKWORK AUTOMATON (38x42 unified 4x grid) ----------
function makeDojoFrame(pose) {
  const g = new PixelGrid(38, 42);
  const P = {
    oakD: '#2e1a10', oakM: '#613920', oakH: '#996038',
    brassD: '#7d4614', brassM: '#cf8c2b', brassH: '#fae29c',
    jadeD: '#0a5e4b', jadeM: '#1eb58d', jadeH: '#a6f2d8', jadeC: '#f0fff9',
  };
  let cx = 19, cy = 5;
  if (pose === 'idle1') cy = 6;
  if (pose === 'windup') { cx = 15; cy = 4; }
  if (pose === 'attack') { cx = 22; cy = 7; }
  if (pose === 'stagger') { cx = 18; cy = 10; }

  g.box(cx - 6, cy + 25, 5, 11, P.oakD, P.oakM, P.oakH);
  g.box(cx + 1, cy + 25, 5, 11, P.oakD, P.oakM, P.oakH);
  g.rect(cx - 6, cy + 30, 5, 2, P.brassM);
  g.rect(cx + 1, cy + 30, 5, 2, P.brassM);

  g.box(cx - 8, cy + 11, 16, 15, P.oakD, P.oakM, P.oakH);
  g.box(cx - 5, cy + 14, 10, 9, P.brassD, P.brassM, P.brassH);
  g.rect(cx - 2, cy + 16, 4, 5, P.jadeM);
  g.rect(cx - 1, cy + 17, 2, 3, P.jadeH);
  g.set(cx, cy + 17, P.jadeC);

  g.box(cx - 12, cy + 11, 5, 8, P.brassD, P.brassM, P.brassH);
  g.box(cx + 7, cy + 11, 5, 8, P.brassD, P.brassM, P.brassH);

  g.box(cx - 5, cy + 2, 10, 9, P.oakD, P.oakM, P.oakH);
  g.rect(cx - 4, cy + 1, 8, 2, P.brassM);
  g.line(cx - 4, cy + 1, cx - 8, cy - 2, P.brassH);
  g.line(cx + 4, cy + 1, cx + 8, cy - 2, P.brassH);
  g.rect(cx - 3, cy + 6, 6, 2, P.jadeM);
  g.rect(cx - 1, cy + 6, 3, 2, P.jadeH);

  return g.bake('#140c08');
}

// ---------- UNIFIED 4x PROPS (Lantern, Grand Sword-in-Stone Altar, Tileable Film Grain) ----------
function makeProps() {
  // Paper & Cedar Dojo Lantern (12x16 at 4x = 48x64)
  const lg = new PixelGrid(12, 16);
  lg.rect(5, 0, 2, 2, '#3b2010');
  lg.box(2, 2, 8, 2, '#2e170c', '#5c341d', '#8c5330');
  lg.box(1, 4, 10, 9, '#a65c1b', '#e8a238', '#fce49c');
  lg.rect(3, 6, 6, 5, '#fff8de');
  lg.box(2, 13, 8, 2, '#2e170c', '#5c341d', '#8c5330');
  lg.rect(5, 15, 2, 1, '#9e2626');
  const lantern = lg.bake('#140c08');

  // Grand Sword-in-Stone Altar (36x48 at unified 4x = 152x200 — ZERO mixel upscaling!)
  const sg = new PixelGrid(36, 48);
  // Mossy carved stone dais
  sg.box(2, 38, 32, 9, '#121829', '#242f47', '#4a5c80');
  sg.box(6, 31, 24, 8, '#161d30', '#2d3b59', '#5a6f96');
  sg.box(10, 25, 16, 7, '#1a2238', '#38496b', '#6d85b0');
  // Subtle rune carving on altar front
  sg.rect(17, 29, 2, 7, '#38bdf8');
  sg.rect(15, 32, 6, 1, '#7dd3fc');
  // Plunged Runic Greatsword
  sg.rect(16, 7, 4, 19, '#8fa6c7');
  sg.rect(17, 7, 2, 18, '#e3eefc');
  sg.rect(17, 9, 1, 15, '#7ef9ff');
  // Ornate golden crossguard & pommel
  sg.box(10, 5, 16, 3, '#7a4514', '#d99838', '#fae49e');
  sg.rect(16, 1, 4, 4, '#243159');
  sg.box(16, 0, 4, 2, '#7a4514', '#d99838', '#fae49e');
  const swordStone = sg.bake('#090b16');

  // Pre-baked tileable 128x128 subtle grain pattern (created ONCE at startup — zero runtime CPU pixel reads!)
  const grain = document.createElement('canvas');
  grain.width = 128;
  grain.height = 128;
  const gx = grain.getContext('2d');
  let seed = 0x51a7c3;
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      if (v > 185) {
        gx.fillStyle = 'rgba(255, 248, 232, 0.025)';
        gx.fillRect(x, y, 2, 2);
      } else if (v < 70) {
        gx.fillStyle = 'rgba(0, 0, 0, 0.035)';
        gx.fillRect(x, y, 2, 2);
      }
    }
  }

  return { lantern, swordStone, grain };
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

  return { hero, bosses, props: makeProps() };
}
