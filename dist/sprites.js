// Ashward Masterworks 4x Pixel Art Sprite & Prop Engine (Zero Mixels)
// Unified PIXEL_SCALE = 4 on 1920x1080 (480x270 virtual pixel grid).
// Tall heroic dark-fantasy silhouettes (Blasphemous / Dead Cells / Katana ZERO proportions),
// hue-shifted indexed palettes, selective dark outlines, articulated limbs, and animated props.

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
  // Shaded plate with top-left key highlight & bottom-right hue-shifted shadow
  box(x, y, w, h, dark, mid, hi) {
    this.rect(x, y, w, h, mid);
    this.rect(x, y, w, 1, hi);
    this.rect(x, y, 1, h, hi);
    this.rect(x + w - 1, y, 1, h, dark);
    this.rect(x, y + h - 1, w, 1, dark);
  }
  // Tapered trapezoid (great for cloaks, cuirasses, gowns, horns, swords!)
  taper(cx, y0, y1, wTop, wBot, dark, mid, hi) {
    const span = Math.max(1, y1 - y0);
    for (let y = y0; y <= y1; y++) {
      const t = (y - y0) / span;
      const hw = (wTop + (wBot - wTop) * t) / 2;
      const xL = Math.round(cx - hw), xR = Math.round(cx + hw);
      for (let x = xL; x <= xR; x++) {
        let c = mid;
        if (x === xL || y === y0) c = hi;
        else if (x === xR || y === y1) c = dark;
        this.set(x, y, c);
      }
    }
  }
  // Shaded articulated limb segment between two points
  limb(x0, y0, x1, y1, thick, dark, mid, hi) {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6));
    const r = Math.max(1, Math.round(thick / 2));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = x0 + (x1 - x0) * t;
      const cy = y0 + (y1 - y0) * t;
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r + 0.35) {
            const c = (dx < 0 || dy < 0) ? hi : (dx > 0 && dy > 0) ? dark : mid;
            this.set(cx + dx, cy + dy, c);
          }
        }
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

// ---------- HERO: ASHWARD RUNESWORDSMAN (36x42 sleek heroic dark-fantasy proportions) ----------
function makeHeroFrame(pose) {
  const g = new PixelGrid(36, 42);
  const P = {
    hoodD: '#13172e', hoodM: '#243057', hoodH: '#3f548c', hoodRim: '#7ea2db',
    face: '#080b16', eye: '#74f5ff', eyeC: '#ffffff',
    scarfD: '#0f4c75', scarfM: '#1e88c2', scarfH: '#78d5f5', scarfRim: '#e0faff',
    steelD: '#384663', steelM: '#869bb8', steelH: '#dce7f5', steelRim: '#fff9eb',
    tunicD: '#161d36', tunicM: '#29365c', tunicH: '#445991',
    goldD: '#854c14', goldM: '#d99838', goldH: '#fae29c',
    bootD: '#0f1221', bootM: '#202840', bootH: '#4e6087',
    cloakD: '#0f1326', cloakM: '#1c2545', cloakH: '#314273',
  };

  let cx = 18, hipY = 26, torsoLean = 0, bob = 0;
  if (pose === 'idle1') bob = 1;
  if (pose === 'idle2') bob = 1;
  if (pose === 'run0' || pose === 'run3') { bob = 1; torsoLean = 3; }
  if (pose === 'run1' || pose === 'run4') { bob = 0; torsoLean = 3; }
  if (pose === 'run2' || pose === 'run5') { bob = 2; torsoLean = 3; }
  if (pose === 'jump') { bob = -2; torsoLean = 1; }
  if (pose === 'fall') { bob = -1; torsoLean = -1; }
  if (pose === 'slash1' || pose === 'slash_heavy' || pose === 'riposte') { bob = 2; torsoLean = 4; }
  if (pose === 'slash2') { bob = 1; torsoLean = 3; }
  if (pose === 'up_slash') { bob = -2; torsoLean = -1; }
  if (pose === 'parry') { bob = 2; torsoLean = -1; }
  if (pose === 'dash') { bob = 6; torsoLean = 7; }
  if (pose === 'pogo') { bob = 0; torsoLean = 0; }
  if (pose === 'cast') { bob = 0; torsoLean = 2; }
  if (pose === 'hurt') { bob = 2; torsoLean = -4; }

  const shY = hipY - 11 + bob;
  const shX = cx + torsoLean;
  const headX = shX + (torsoLean > 0 ? 1 : 0);
  const headY = shY - 8;

  // Flowing tattered hero battle-cloak behind body
  const capeDrag = pose === 'dash' ? -13 : pose.startsWith('run') ? -9 : pose === 'fall' ? -7 : -5;
  const capeWave = (pose === 'idle1' || pose === 'run1' || pose === 'run4') ? 1 : 0;
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const x0 = shX - 2 + i * 0.4;
    const x1 = shX + capeDrag + i * 1.4;
    const y1 = hipY + 12 - (i % 2) * 2 + capeWave;
    g.line(x0, shY + 1, x1, y1, i < 2 ? P.cloakD : i < 4 ? P.cloakM : P.cloakH);
  }
  g.taper(shX + Math.round(capeDrag * 0.45), shY + 3, hipY + 9, 6, 11, P.cloakD, P.cloakM, P.cloakH);

  // Articulated Legs & Knee-Plated Greaves (true 6-frame run cycle + planted combat stances!)
  const fY = 40;
  let lFoot = [cx - 3, fY], rFoot = [cx + 4, fY], lKnee = [cx - 2, hipY + 6], rKnee = [cx + 3, hipY + 6];
  if (pose === 'run0') { lFoot = [cx - 9, fY - 1]; lKnee = [cx - 4, hipY + 6]; rFoot = [cx + 8, fY - 2]; rKnee = [cx + 5, hipY + 5]; }
  else if (pose === 'run1') { lFoot = [cx - 5, fY]; lKnee = [cx - 3, hipY + 6]; rFoot = [cx + 5, fY - 4]; rKnee = [cx + 6, hipY + 4]; }
  else if (pose === 'run2') { lFoot = [cx - 1, fY]; lKnee = [cx, hipY + 6]; rFoot = [cx + 1, fY - 3]; rKnee = [cx + 3, hipY + 4]; }
  else if (pose === 'run3') { lFoot = [cx + 7, fY - 2]; lKnee = [cx + 5, hipY + 5]; rFoot = [cx - 9, fY - 1]; rKnee = [cx - 4, hipY + 6]; }
  else if (pose === 'run4') { lFoot = [cx + 4, fY - 4]; lKnee = [cx + 6, hipY + 4]; rFoot = [cx - 4, fY]; rKnee = [cx - 2, hipY + 6]; }
  else if (pose === 'run5') { lFoot = [cx + 1, fY - 3]; lKnee = [cx + 3, hipY + 4]; rFoot = [cx - 1, fY]; rKnee = [cx, hipY + 6]; }
  else if (pose === 'jump') { lFoot = [cx - 4, fY - 4]; lKnee = [cx - 1, hipY + 4]; rFoot = [cx + 3, fY - 6]; rKnee = [cx + 5, hipY + 3]; }
  else if (pose === 'fall') { lFoot = [cx - 5, fY - 1]; lKnee = [cx - 3, hipY + 6]; rFoot = [cx + 4, fY - 3]; rKnee = [cx + 4, hipY + 5]; }
  else if (pose === 'dash') { lFoot = [cx - 11, fY - 2]; lKnee = [cx - 5, hipY + 6]; rFoot = [cx - 2, fY - 1]; rKnee = [cx + 2, hipY + 5]; }
  else if (pose === 'slash1' || pose === 'slash_heavy' || pose === 'riposte') { lFoot = [cx - 8, fY]; lKnee = [cx - 4, hipY + 6]; rFoot = [cx + 8, fY]; rKnee = [cx + 6, hipY + 6]; }
  else if (pose === 'parry') { lFoot = [cx - 6, fY]; lKnee = [cx - 4, hipY + 6]; rFoot = [cx + 6, fY]; rKnee = [cx + 4, hipY + 6]; }

  // Back leg
  g.limb(cx - 1, hipY + bob, lKnee[0], lKnee[1], 3, P.bootD, P.bootD, P.bootM);
  g.limb(lKnee[0], lKnee[1], lFoot[0], lFoot[1], 3, P.bootD, P.bootM, P.bootH);
  g.set(lKnee[0], lKnee[1], P.steelM);
  // Front leg
  g.limb(cx + 2, hipY + bob, rKnee[0], rKnee[1], 3, P.bootD, P.bootM, P.bootH);
  g.limb(rKnee[0], rKnee[1], rFoot[0], rFoot[1], 3, P.bootD, P.bootM, P.steelM);
  g.set(rKnee[0] + 1, rKnee[1], P.steelH);

  // Tapered Armored Cuirass & Waisted Tabard
  g.taper(shX, shY, hipY + bob, 9, 6, P.tunicD, P.tunicM, P.tunicH);
  g.taper(shX, shY + 1, shY + 6, 7, 5, P.steelD, P.steelM, P.steelH);
  g.set(shX - 1, shY + 2, P.steelRim);
  // Golden belt & hanging front tabard
  g.rect(shX - 3, hipY - 2 + bob, 7, 2, P.goldD);
  g.rect(shX - 1, hipY - 2 + bob, 3, 2, P.goldH);
  g.taper(shX, hipY + bob, hipY + 6 + bob, 5, 4, P.tunicD, P.scarfD, P.tunicH);

  // Sculpted Curved Steel Pauldrons
  g.box(shX - 6, shY - 1, 5, 5, P.steelD, P.steelM, P.steelH);
  g.set(shX - 5, shY - 1, P.steelRim);
  g.box(shX + 2, shY - 1, 5, 5, P.steelD, P.steelM, P.steelH);
  g.set(shX + 3, shY - 1, P.steelRim);

  // Runic Scarf Collar
  g.rect(shX - 5, shY - 3, 11, 3, P.scarfD);
  g.rect(shX - 4, shY - 3, 9, 2, P.scarfM);
  g.rect(shX - 3, shY - 3, 5, 1, P.scarfH);
  g.set(shX - 2, shY - 3, P.scarfRim);

  // Pointed Dark-Fantasy Hooded Cowl & Luminous Visor Eye
  g.taper(headX, headY, headY + 7, 7, 9, P.hoodD, P.hoodM, P.hoodH);
  g.rect(headX - 2, headY - 1, 5, 2, P.hoodH);
  g.set(headX - 1, headY - 1, P.hoodRim);
  // Pointed cowl tail
  g.line(headX - 4, headY + 1, headX - 7, headY + 4, P.hoodD);
  g.line(headX - 3, headY + 2, headX - 6, headY + 5, P.hoodM);
  // Shadowed interior & glowing eye
  g.rect(headX, headY + 2, 5, 5, P.face);
  g.rect(headX + 2, headY + 3, 2, 2, P.eye);
  g.set(headX + 3, headY + 3, P.eyeC);

  // Front Sword-Arm & Integrated Combat Stance Blade
  if (pose === 'parry') {
    g.limb(shX + 3, shY + 2, shX + 7, shY, 3, P.steelD, P.steelM, P.steelH);
    // Raised golden-cyan katana guard!
    g.rect(shX + 7, shY - 15, 2, 18, P.goldM);
    g.rect(shX + 7, shY - 15, 1, 16, P.goldH);
    g.rect(shX + 5, shY + 2, 6, 2, P.goldD);
  } else if (pose === 'cast') {
    g.limb(shX + 3, shY + 1, shX + 10, shY - 1, 3, P.steelD, P.steelM, P.steelH);
    g.ellipse(shX + 12, shY - 1, 2.2, 2.2, P.eye);
    g.set(shX + 12, shY - 1, P.eyeC);
  } else if (pose === 'slash1' || pose === 'slash_heavy' || pose === 'riposte') {
    g.limb(shX + 3, shY + 2, shX + 9, shY + 3, 3, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'up_slash') {
    g.limb(shX + 2, shY, shX + 6, shY - 7, 3, P.steelD, P.steelM, P.steelH);
  } else if (pose === 'pogo') {
    g.limb(shX + 1, shY + 3, shX + 1, shY + 10, 3, P.steelD, P.steelM, P.steelH);
  } else {
    g.limb(shX + 2, shY + 2, shX + 5, shY + 6, 3, P.steelD, P.steelM, P.steelH);
  }

  return g.bake('#080a14');
}

// ---------- BOSS 0: VEYR, THE CINDER WARDEN (56x60 towering furnace knight) ----------
function makeVeyrFrame(pose) {
  const g = new PixelGrid(56, 60);
  const P = {
    obsD: '#170d12', obsM: '#2e1f26', obsH: '#574147', obsRim: '#8f7478',
    capeD: '#380a14', capeM: '#751622', capeH: '#c42b33',
    fireD: '#b53a14', fireM: '#f26a1b', fireH: '#fad961', fireC: '#fff9e6',
    crimM: '#e11d48', crimH: '#fda4af',
    bronzeD: '#663414', bronzeM: '#c27829', bronzeH: '#f5cc7a',
  };
  let cx = 28, cy = 8;
  if (pose === 'idle1') cy = 9;
  if (pose === 'windup') { cx = 23; cy = 6; }
  if (pose === 'cast') { cx = 26; cy = 7; }
  if (pose === 'slam') { cx = 28; cy = 11; }
  if (pose === 'crimson') { cx = 22; cy = 13; }
  if (pose === 'attack') { cx = 33; cy = 10; }
  if (pose === 'stagger') { cx = 26; cy = 14; }

  // Sweeping Tattered Crimson Banner-Cape
  g.taper(cx - 10, cy + 16, cy + 44, 10, 18, P.capeD, P.capeM, P.capeH);
  g.rect(cx - 18, cy + 40, 4, 7, P.capeD);
  g.rect(cx - 12, cy + 42, 4, 6, P.capeM);

  // Tall Articulated Obsidian Greaves (wide crouch for slam & crimson!)
  const sp = (pose === 'attack' || pose === 'crimson' || pose === 'slam') ? 10 : pose === 'stagger' ? 8 : 6;
  const footY = Math.min(58, cy + 49);
  g.limb(cx - 5, cy + 32, cx - sp - 2, footY, 6, P.obsD, P.obsM, P.obsH);
  g.limb(cx + 5, cy + 32, cx + sp + 2, footY, 6, P.obsD, P.obsM, P.obsH);
  g.box(cx - sp - 5, Math.min(52, cy + 40), 7, 3, P.bronzeD, P.bronzeM, P.bronzeH);
  g.box(cx + sp - 1, Math.min(52, cy + 40), 7, 3, P.bronzeD, P.bronzeM, P.bronzeH);

  // Broad Tapered Furnace Chestplate + Glowing Molten Ribcage
  g.taper(cx, cy + 14, cy + 34, 22, 14, P.obsD, P.obsM, P.obsH);
  g.taper(cx, cy + 17, cy + 29, 10, 7, P.fireD, P.fireM, P.fireH);
  g.rect(cx - 2, cy + 19, 4, 7, P.fireH);
  g.rect(cx - 1, cy + 20, 2, 4, P.fireC);
  for (const ry of [cy + 19, cy + 23, cy + 27]) g.rect(cx - 6, ry, 12, 1, P.obsD);
  g.box(cx - 8, cy + 31, 16, 4, P.bronzeD, P.bronzeM, P.bronzeH);

  // Jagged Horned Pauldrons
  g.taper(cx - 13, cy + 12, cy + 23, 8, 12, P.obsD, P.obsM, P.obsRim);
  g.taper(cx + 13, cy + 12, cy + 23, 8, 12, P.obsD, P.obsM, P.obsRim);
  g.rect(cx - 15, cy + 15, 6, 2, P.bronzeH);
  g.rect(cx + 9, cy + 15, 6, 2, P.bronzeH);

  // Towering Curved-Horn Greathelm + Blazing Visor
  g.taper(cx, cy + 3, cy + 14, 10, 12, P.obsD, P.obsM, P.obsRim);
  g.limb(cx - 5, cy + 6, cx - 14, cy - 2, 3, P.obsD, P.obsH, P.obsRim);
  g.limb(cx + 5, cy + 6, cx + 14, cy - 2, 3, P.obsD, P.obsH, P.obsRim);
  g.rect(cx - 3, cy + 8, 8, 2, pose === 'crimson' ? P.crimM : P.fireM);
  g.rect(cx - 1, cy + 8, 4, 2, pose === 'crimson' ? P.crimH : P.fireH);
  g.set(cx + 1, cy + 8, P.fireC);

  // Distinct Weapon/Channel Silhouettes per Attack Intent!
  if (pose === 'windup') {
    // Parryable melee: greatsword drawn diagonally back behind shoulder
    g.limb(cx - 6, cy + 18, cx - 21, cy - 4, 4, P.obsH, P.fireM, P.fireH);
  } else if (pose === 'cast') {
    // Reflectable wave cast: gauntlet thrust forward channeling fiery flare, sword low behind
    g.limb(cx + 11, cy + 18, cx + 22, cy + 16, 4, P.obsD, P.obsH, P.bronzeH);
    g.ellipse(cx + 24, cy + 16, 3.5, 3.5, P.fireM);
    g.ellipse(cx + 24, cy + 16, 2, 2, P.fireC);
    g.limb(cx - 10, cy + 26, cx - 18, cy + 40, 3, P.obsD, P.obsH, P.fireM);
  } else if (pose === 'slam') {
    // Ground Shockwave: BOTH arms + colossal blade hoisted straight vertically overhead!
    g.limb(cx - 8, cy + 14, cx - 3, cy + 1, 4, P.obsD, P.obsM, P.obsH);
    g.limb(cx + 8, cy + 14, cx + 3, cy + 1, 4, P.obsD, P.obsM, P.obsH);
    g.box(cx - 3, 0, 6, Math.max(8, cy + 2), P.fireD, P.fireM, P.fireH);
    g.rect(cx - 1, 1, 2, Math.max(6, cy), P.fireC);
  } else if (pose === 'crimson') {
    // Unparryable Crimson Charge: low bull stance, sword leveled dead horizontally forward!
    g.box(cx - 8, cy + 20, 34, 5, P.crimM, P.fireM, P.crimH);
    g.rect(cx + 10, cy + 21, 16, 2, P.fireC);
  } else if (pose === 'attack') {
    g.box(cx + 10, cy + 20, 15, 5, P.obsH, P.fireM, P.fireH);
  } else {
    g.limb(cx + 10, cy + 28, cx + 23, cy + 4, 4, P.obsH, P.fireM, P.fireH);
  }
  return g.bake('#11080c');
}

// ---------- BOSS 1: SERAPHINA, THE ASTRAL WEAVER (48x58 tall celestial sorceress) ----------
function makeSeraphinaFrame(pose) {
  const g = new PixelGrid(48, 58);
  const P = {
    plumD: '#1d0a36', plumM: '#4e1d7a', plumH: '#8e44bd', lav: '#dbb8ff',
    voidD: '#0d0e26', voidM: '#1d1c47', voidH: '#3a3880',
    goldD: '#8a5219', goldM: '#dea23c', goldH: '#fae7a2',
    crimM: '#e11d48', crimH: '#fda4af',
    eye: '#f7d6ff', eyeC: '#ffffff',
  };
  let cx = 24, cy = 7;
  if (pose === 'idle1') cy = 5;
  if (pose === 'windup') { cx = 20; cy = 6; }
  if (pose === 'cast') { cx = 24; cy = 4; }
  if (pose === 'slam') { cx = 24; cy = 9; }
  if (pose === 'crimson') { cx = 24; cy = 3; }
  if (pose === 'attack') { cx = 28; cy = 8; }
  if (pose === 'stagger') { cx = 23; cy = 14; }

  // Flowing Tapered Starlight Gown & Ethereal Train
  g.taper(cx, cy + 16, cy + 36, 14, 18, P.voidD, P.voidM, P.voidH);
  g.taper(cx, cy + 36, cy + 49, 16, 4, P.plumD, P.plumM, P.plumH);
  for (const [sx, sy] of [[-5, 24], [4, 28], [-2, 35], [3, 20], [-4, 40], [1, 43]]) {
    g.set(cx + sx, cy + sy, (sx + sy) % 2 === 0 ? P.goldH : P.lav);
  }

  // Distinct Sleeve & Channeling Silhouettes!
  if (pose === 'cast') {
    // Both sleeves swept HIGH upward + glowing astral orb forming out in front!
    g.limb(cx - 8, cy + 18, cx - 17, cy + 5, 5, P.plumD, P.plumM, P.lav);
    g.limb(cx + 8, cy + 18, cx + 18, cy + 10, 5, P.plumD, P.plumM, P.lav);
    g.ellipse(cx + 20, cy + 9, 4, 4, P.lav);
    g.ellipse(cx + 20, cy + 9, 2, 2, P.eyeC);
  } else if (pose === 'crimson') {
    // Arms flung wide horizontally summoning Starfall Pillars!
    g.limb(cx - 8, cy + 18, cx - 21, cy + 15, 4, P.plumD, P.crimM, P.crimH);
    g.limb(cx + 8, cy + 18, cx + 21, cy + 15, 4, P.plumD, P.crimM, P.crimH);
    g.ellipse(cx - 21, cy + 15, 2.5, 2.5, P.crimH);
    g.ellipse(cx + 21, cy + 15, 2.5, 2.5, P.crimH);
  } else if (pose === 'windup') {
    // Melee blink slash: spectral crescent blades drawn back behind!
    g.taper(cx - 12, cy + 12, cy + 28, 6, 9, P.plumD, P.plumM, P.lav);
    g.taper(cx + 12, cy + 15, cy + 30, 6, 9, P.plumD, P.plumM, P.lav);
    g.limb(cx - 10, cy + 18, cx - 19, cy + 3, 3, P.goldD, P.goldM, P.goldH);
  } else {
    const lift = pose === 'attack' ? 2 : 0;
    g.taper(cx - 12, cy + 17 + lift, cy + 32 + lift, 6, 9, P.plumD, P.plumM, P.lav);
    g.taper(cx + 12, cy + 17 + lift, cy + 32 + lift, 6, 9, P.plumD, P.plumM, P.lav);
  }

  // Golden Collar & Vertical Runic Sash
  g.taper(cx, cy + 14, cy + 18, 14, 10, P.goldD, P.goldM, P.goldH);
  g.rect(cx - 1, cy + 18, 2, 24, P.goldM);
  g.rect(cx, cy + 18, 1, 20, P.goldH);

  // Veiled Head & Crescent Lunar Crown
  g.taper(cx, cy + 5, cy + 14, 9, 10, P.plumD, P.plumM, P.lav);
  g.rect(cx - 2, cy + 7, 7, 6, P.voidD);
  g.rect(cx + 1, cy + 9, 2, 2, pose === 'crimson' ? P.crimH : P.eye);
  g.set(cx + 2, cy + 9, P.eyeC);
  g.line(cx - 7, cy + 1, cx - 3, cy + 5, P.goldH);
  g.line(cx + 7, cy + 1, cx + 3, cy + 5, P.goldH);
  g.rect(cx - 4, cy + 3, 8, 2, P.goldM);
  g.rect(cx - 1, cy, 2, 4, P.goldH);
  g.set(cx, cy - 1, P.eyeC);

  return g.bake('#0b071c');
}

// ---------- BOSS 2: KALDOR, THE IRON JUGGERNAUT (64x64 colossal war-golem knight) ----------
function makeKaldorFrame(pose) {
  const g = new PixelGrid(64, 64);
  const P = {
    ironD: '#0d1526', ironM: '#2b3c54', ironH: '#5d7391', steel: '#c2d3e8', rim: '#f0f7ff',
    goldD: '#7a4b15', goldM: '#cf962e', goldH: '#fae29c',
    runeD: '#0c5c94', runeM: '#33b5e8', runeH: '#ccf2ff',
    crimM: '#e11d48', crimH: '#fda4af',
  };
  let cx = 31, cy = 7;
  if (pose === 'idle1') cy = 8;
  if (pose === 'windup') { cx = 26; cy = 6; }
  if (pose === 'cast') { cx = 30; cy = 7; }
  if (pose === 'slam') { cx = 31; cy = 10; }
  if (pose === 'crimson') { cx = 26; cy = 13; }
  if (pose === 'attack') { cx = 36; cy = 9; }
  if (pose === 'stagger') { cx = 29; cy = 13; }

  // Massive Fortress Greaves
  const legH = Math.min(18, 62 - (cy + 37));
  g.box(cx - 14, cy + 37, 11, legH, P.ironD, P.ironM, P.ironH);
  g.box(cx + 3, cy + 37, 11, legH, P.ironD, P.ironM, P.ironH);
  g.box(cx - 14, Math.min(54, cy + 44), 11, 3, P.goldD, P.goldM, P.goldH);
  g.box(cx + 3, Math.min(54, cy + 44), 11, 3, P.goldD, P.goldM, P.goldH);

  // Colossal Tapered Iron Hull & Sapphire Reactor Core
  g.taper(cx, cy + 14, cy + 39, 32, 22, P.ironD, P.ironM, P.ironH);
  g.taper(cx, cy + 17, cy + 32, 18, 12, P.ironD, P.ironH, P.steel);
  g.rect(cx - 3, cy + 19, 6, 11, pose === 'crimson' ? P.crimM : P.runeD);
  g.rect(cx - 2, cy + 20, 4, 9, pose === 'crimson' ? P.crimH : P.runeM);
  g.rect(cx - 1, cy + 22, 2, 4, P.runeH);
  g.box(cx - 13, cy + 34, 26, 4, P.goldD, P.goldM, P.goldH);

  // Towering Battlement Pauldrons
  g.box(cx - 24, cy + 11, 13, 15, P.ironD, P.ironH, P.steel);
  g.set(cx - 23, cy + 11, P.rim);
  g.rect(cx - 21, cy + 15, 7, 3, pose === 'crimson' ? P.crimM : P.runeM);
  g.box(cx + 11, cy + 11, 13, 15, P.ironD, P.ironH, P.steel);
  g.set(cx + 12, cy + 11, P.rim);
  g.rect(cx + 14, cy + 15, 7, 3, pose === 'crimson' ? P.crimM : P.runeM);

  // Deep-Set Visored Fortress Helm
  g.box(cx - 7, cy + 3, 14, 12, P.ironD, P.ironH, P.steel);
  g.rect(cx - 5, cy + 8, 10, 2, pose === 'crimson' ? P.crimM : P.runeM);
  g.rect(cx - 2, cy + 8, 5, 2, pose === 'crimson' ? P.crimH : P.runeH);
  g.rect(cx - 1, cy, 2, 4, P.goldH);

  // Distinct Titanic Warhammer Poses per Attack Intent!
  if (pose === 'windup') {
    // Parryable melee hammer swing: hammer cocked behind shoulder
    g.box(cx - 26, cy - 2, 14, 10, P.ironD, P.ironH, P.steel);
    g.rect(cx - 24, cy + 1, 10, 4, P.goldM);
    g.limb(cx - 18, cy + 8, cx - 8, cy + 24, 3, P.ironD, P.ironM, P.ironH);
  } else if (pose === 'slam') {
    // Ground Shockwave / Meteor: titanic warhammer hoisted STRAIGHT OVERHEAD with both arms!
    g.limb(cx - 14, cy + 14, cx - 4, cy + 2, 4, P.ironD, P.ironM, P.ironH);
    g.limb(cx + 14, cy + 14, cx + 4, cy + 2, 4, P.ironD, P.ironM, P.ironH);
    g.box(cx - 10, 0, 20, 9, P.ironD, P.ironH, P.steel);
    g.rect(cx - 7, 2, 14, 4, P.goldH);
  } else if (pose === 'crimson') {
    // Unparryable Battering Ram: hunched low, crimson ramming shield/spikes aimed forward!
    g.box(cx + 15, cy + 14, 12, 18, P.ironD, P.crimM, P.crimH);
    g.rect(cx + 25, cy + 17, 4, 3, P.goldH);
    g.rect(cx + 25, cy + 25, 4, 3, P.goldH);
  } else if (pose === 'cast') {
    g.box(cx + 16, cy + 16, 12, 8, P.ironD, P.runeM, P.runeH);
  } else if (pose === 'attack') {
    g.box(cx + 15, cy + 21, 14, 11, P.ironD, P.ironH, P.steel);
    g.rect(cx + 17, cy + 23, 10, 6, P.runeH);
  } else {
    g.box(cx + 16, cy + 30, 13, 9, P.ironD, P.ironH, P.steel);
    g.rect(cx + 18, cy + 33, 9, 4, P.goldM);
    g.limb(cx + 21, cy + 14, cx + 21, cy + 30, 3, P.ironD, P.ironM, P.ironH);
  }
  return g.bake('#080d18');
}

// ---------- BOSS 3: MALAKOR, THE ECLIPSE SOVEREIGN (60x64 tall winged monarch) ----------
function makeMalakorFrame(pose) {
  const g = new PixelGrid(60, 64);
  const P = {
    voidD: '#100818', voidM: '#26183b', voidH: '#4b356e', voidRim: '#8064ad',
    goldD: '#854e16', goldM: '#de9d35', goldH: '#fce8a4',
    crimD: '#70141c', crimM: '#cf2b34', crimH: '#fca5a5',
    wingD: '#140c24', wingM: '#2d1e47', wingH: '#4b356e',
    arcH: '#e9d5ff',
  };
  let cx = 30, cy = 8;
  if (pose === 'idle1') cy = 9;
  if (pose === 'windup') { cx = 25; cy = 6; }
  if (pose === 'cast') { cx = 28; cy = 5; }
  if (pose === 'slam') { cx = 30; cy = 10; }
  if (pose === 'crimson') { cx = 24; cy = 13; }
  if (pose === 'attack') { cx = 35; cy = 10; }
  if (pose === 'stagger') { cx = 28; cy = 14; }

  // Sweeping Tattered Eclipse Wings (flared high on cast, tucked back on crimson!)
  const wf = (pose === 'windup' || pose === 'cast') ? 7 : pose === 'crimson' ? -6 : pose === 'attack' ? -3 : 0;
  for (const s of [-1, 1]) {
    g.limb(cx + s * 6, cy + 18, cx + s * 27, cy + 7 - wf, 4, P.wingD, P.wingM, P.wingH);
    g.limb(cx + s * 7, cy + 21, cx + s * 25, cy + 17 - wf, 3, P.wingD, P.wingM, P.wingM);
    g.limb(cx + s * 7, cy + 24, cx + s * 21, cy + 26, 3, P.wingD, P.wingD, P.wingM);
    g.taper(cx + s * 16, cy + 14 - wf, cy + 26, 12, 6, P.wingD, P.wingD, P.wingM);
  }

  // Tall Sovereign Legs
  const footY = Math.min(61, cy + 53);
  g.limb(cx - 5, cy + 34, cx - 7, footY, 5, P.voidD, P.voidM, P.voidH);
  g.limb(cx + 5, cy + 34, cx + 7, footY, 5, P.voidD, P.voidM, P.voidH);
  g.rect(cx - 9, Math.min(54, cy + 44), 5, 2, P.goldM);
  g.rect(cx + 4, Math.min(54, cy + 44), 5, 2, P.goldM);

  // Regal Tapered Armor & Solar Eclipse Chest Crest
  g.taper(cx, cy + 14, cy + 36, 18, 12, P.voidD, P.voidM, P.voidH);
  g.ellipse(cx, cy + 23, 5, 5, P.goldM);
  g.ellipse(cx, cy + 23, 3.2, 3.2, P.voidD);
  g.set(cx, cy + 18, P.goldH);
  g.box(cx - 8, cy + 33, 16, 3, P.goldD, P.goldM, P.goldH);

  // Winged Gold-Trimmed Pauldrons
  g.box(cx - 14, cy + 13, 8, 8, P.voidD, P.voidH, P.goldM);
  g.box(cx + 6, cy + 13, 8, 8, P.voidD, P.voidH, P.goldM);

  // Triple-Spired Solar Crown & Burning Visor
  g.taper(cx, cy + 4, cy + 14, 10, 11, P.voidD, P.voidM, P.voidRim);
  g.rect(cx - 3, cy + 9, 8, 2, P.crimM);
  g.rect(cx, cy + 9, 3, 2, P.goldH);
  g.rect(cx - 7, cy + 2, 14, 2, P.goldM);
  g.rect(cx - 7, cy - 3, 2, 5, P.goldH);
  g.rect(cx - 1, cy - 5, 2, 7, P.goldH);
  g.rect(cx + 5, cy - 3, 2, 5, P.goldH);

  // Sovereign Eclipse Greatsword / Spell Channel Silhouettes!
  if (pose === 'windup') {
    g.limb(cx - 8, cy + 18, cx - 22, cy - 3, 4, P.voidH, P.goldM, P.goldH);
  } else if (pose === 'cast') {
    g.limb(cx + 10, cy + 18, cx + 23, cy + 15, 4, P.voidD, P.voidH, P.goldH);
    g.ellipse(cx + 24, cy + 15, 3.5, 3.5, P.arcH);
  } else if (pose === 'slam') {
    g.box(cx - 3, 0, 6, Math.max(8, cy + 2), P.voidH, P.goldM, P.goldH);
  } else if (pose === 'crimson') {
    // Crimson Guillotine / Charge blade raised menacingly forward with red rim!
    g.limb(cx - 4, cy + 14, cx + 24, cy + 4, 5, P.crimD, P.crimM, P.crimH);
    g.limb(cx - 2, cy + 14, cx + 22, cy + 5, 2, P.goldH, P.goldH, P.goldH);
  } else if (pose === 'attack') {
    g.box(cx + 10, cy + 20, 17, 5, P.voidH, P.goldM, P.goldH);
  }

  return g.bake('#0a0512');
}

// ---------- BOSS 4: DOJO CLOCKWORK AUTOMATON (48x54 sculpted samurai mannequin) ----------
function makeDojoFrame(pose) {
  const g = new PixelGrid(48, 54);
  const P = {
    oakD: '#2e1a10', oakM: '#613920', oakH: '#996038',
    brassD: '#7d4614', brassM: '#cf8c2b', brassH: '#fae29c',
    jadeD: '#0a5e4b', jadeM: '#1eb58d', jadeH: '#a6f2d8', jadeC: '#f0fff9',
    arcM: '#a855f7', arcH: '#e9d5ff',
    crimD: '#7f1d1d', crimM: '#ef4444', crimH: '#fecaca',
  };
  let cx = 24, cy = 7;
  if (pose === 'idle1') cy = 8;
  if (pose === 'windup') { cx = 20; cy = 6; }
  if (pose === 'cast') { cx = 22; cy = 6; }
  if (pose === 'slam') { cx = 24; cy = 11; }
  if (pose === 'crimson') { cx = 19; cy = 14; }
  if (pose === 'attack') { cx = 28; cy = 9; }
  if (pose === 'stagger') { cx = 22; cy = 13; }

  // Articulated Wooden Legs with Brass Joints (wide crouch on slam & crimson!)
  const legSpread = (pose === 'crimson' || pose === 'slam' || pose === 'attack') ? 9 : 6;
  const footY = Math.min(52, cy + 45);
  g.limb(cx - 5, cy + 31, cx - legSpread, footY, 5, P.oakD, P.oakM, P.oakH);
  g.limb(cx + 5, cy + 31, cx + legSpread, footY, 5, P.oakD, P.oakM, P.oakH);
  g.rect(cx - legSpread - 2, Math.min(46, cy + 37), 5, 2, P.brassH);
  g.rect(cx + legSpread - 3, Math.min(46, cy + 37), 5, 2, P.brassH);

  // Lacquered Samurai Do-Cuirass + Exposed Clockwork Core (tints to match counter intent!)
  g.taper(cx, cy + 14, cy + 32, 18, 13, P.oakD, P.oakM, P.oakH);
  g.box(cx - 6, cy + 17, 12, 11, P.brassD, P.brassM, P.brassH);
  const coreM = pose === 'cast' ? P.arcM : pose === 'crimson' ? P.crimM : pose === 'slam' ? P.brassM : P.jadeM;
  const coreH = pose === 'cast' ? P.arcH : pose === 'crimson' ? P.crimH : pose === 'slam' ? P.brassH : P.jadeH;
  g.ellipse(cx, cy + 22, 3.5, 3.5, coreM);
  g.ellipse(cx, cy + 22, 2.0, 2.0, coreH);
  g.set(cx, cy + 21, P.jadeC);

  // Layered Samurai Sode Shoulder Guards
  g.box(cx - 14, cy + 14, 6, 10, P.brassD, P.brassM, P.brassH);
  g.box(cx + 8, cy + 14, 6, 10, P.brassD, P.brassM, P.brassH);

  // Sweeping Horned Kabuto Mask
  g.taper(cx, cy + 4, cy + 14, 11, 12, P.oakD, P.oakM, P.oakH);
  g.rect(cx - 5, cy + 3, 10, 2, P.brassM);
  g.limb(cx - 4, cy + 3, cx - 11, cy - 2, 2, P.brassD, P.brassM, P.brassH);
  g.limb(cx + 4, cy + 3, cx + 11, cy - 2, 2, P.brassD, P.brassM, P.brassH);
  g.rect(cx - 4, cy + 8, 8, 2, coreM);
  g.rect(cx - 2, cy + 8, 4, 2, coreH);

  // FOUR COMPLETELY DISTINCT COUNTER-INTENT WEAPON SILHOUETTES!
  if (pose === 'windup') {
    // 1. PARRY MELEE: Wooden katana drawn high behind shoulder!
    g.limb(cx - 6, cy + 17, cx - 18, cy - 1, 3, P.oakD, P.brassM, P.brassH);
    g.line(cx - 18, cy - 1, cx - 9, cy + 12, P.jadeC);
  } else if (pose === 'cast') {
    // 2. REFLECTABLE ORB: Brass arm extended horizontally forward channeling a swirling violet orb!
    g.limb(cx + 9, cy + 19, cx + 20, cy + 16, 4, P.oakD, P.brassM, P.brassH);
    g.ellipse(cx + 22, cy + 16, 3.5, 3.5, P.arcM);
    g.ellipse(cx + 22, cy + 16, 2, 2, P.arcH);
  } else if (pose === 'slam') {
    // 3. FLOOR SHOCKWAVE (JUMP + POGO): Both arms + heavy brass war-mallet hoisted STRAIGHT OVERHEAD!
    g.limb(cx - 9, cy + 15, cx - 3, cy + 1, 3, P.oakD, P.oakM, P.brassH);
    g.limb(cx + 9, cy + 15, cx + 3, cy + 1, 3, P.oakD, P.oakM, P.brassH);
    g.box(cx - 8, 0, 16, 8, P.oakD, P.brassM, P.brassH);
    g.rect(cx - 5, 2, 10, 3, P.jadeC);
  } else if (pose === 'crimson') {
    // 4. UNPARRYABLE CRIMSON LUNGE (DASH): Coiled low horizontal spear-charge pointing straight forward!
    g.box(cx - 6, cy + 20, 29, 4, P.crimD, P.crimM, P.crimH);
    g.rect(cx + 15, cy + 21, 8, 2, P.jadeC);
  } else if (pose === 'attack') {
    g.box(cx + 10, cy + 19, 15, 4, P.oakD, P.brassM, P.brassH);
  } else {
    // Idle wooden bokken resting neatly at hip
    g.limb(cx + 9, cy + 24, cx + 19, cy + 10, 3, P.oakD, P.oakM, P.brassH);
  }

  return g.bake('#140c08');
}

// ---------- UNIFIED 4x ARCHITECTURAL & ANIMATED PROPS ----------
function makeProps() {
  // Paper & Cedar Dojo Lantern (12x16 at 4x)
  const lg = new PixelGrid(12, 16);
  lg.rect(5, 0, 2, 2, '#3b2010');
  lg.box(2, 2, 8, 2, '#2e170c', '#5c341d', '#8c5330');
  lg.box(1, 4, 10, 9, '#a65c1b', '#e8a238', '#fce49c');
  lg.rect(3, 6, 6, 5, '#fff8de');
  lg.box(2, 13, 8, 2, '#2e170c', '#5c341d', '#8c5330');
  lg.rect(5, 15, 2, 1, '#9e2626');
  const lantern = lg.bake('#140c08');

  // Animated 3-Frame Stone/Iron Floor Brazier (18x22 at 4x = 80x96!)
  const braziers = [0, 1, 2].map((f) => {
    const bg = new PixelGrid(18, 22);
    bg.box(5, 18, 8, 3, '#141720', '#2b3242', '#525f7a');
    bg.rect(7, 13, 4, 6, '#1f2533');
    bg.taper(9, 9, 14, 14, 8, '#141720', '#2f384a', '#64748b');
    bg.rect(4, 9, 10, 2, '#8a4f16');
    const sway = f === 0 ? -1 : f === 1 ? 1 : 0;
    const h = f === 2 ? 7 : 6;
    bg.taper(9 + sway, 9 - h, 9, 2, 9, '#b53a14', '#f26a1b', '#fad961');
    bg.taper(9, 11 - h, 9, 1, 5, '#f26a1b', '#fad961', '#fff9e6');
    bg.set(9 - sway, 8 - h, '#fad961');
    return bg.bake('#090b12');
  });

  // Traditional Dojo Lacquered Katana Weapon Rack (24x20 at 4x)
  const wr = new PixelGrid(24, 20);
  wr.box(4, 4, 2, 15, '#26140c', '#522c18', '#854c2b');
  wr.box(18, 4, 2, 15, '#26140c', '#522c18', '#854c2b');
  wr.box(2, 17, 20, 2, '#26140c', '#452312', '#703d22');
  wr.rect(1, 7, 22, 2, '#1a2236'); wr.rect(2, 7, 14, 1, '#94a3b8'); wr.rect(16, 6, 2, 4, '#d99838');
  wr.rect(2, 12, 20, 2, '#1a2236'); wr.rect(3, 12, 12, 1, '#78d5f5'); wr.rect(15, 11, 2, 4, '#d99838');
  const weaponRack = wr.bake('#120a07');

  // Grand Sword-in-Stone Title Altar (40x52 at unified 4x = 168x216!)
  const sg = new PixelGrid(40, 52);
  sg.taper(20, 41, 51, 32, 38, '#101626', '#212c45', '#495b82');
  sg.taper(20, 33, 41, 22, 28, '#141b2e', '#2b3957', '#5a7099');
  sg.taper(20, 26, 33, 14, 18, '#192238', '#36476b', '#6d87b5');
  sg.rect(19, 30, 2, 9, '#38bdf8');
  sg.rect(17, 34, 6, 1, '#7dd3fc');
  sg.rect(18, 7, 4, 20, '#8ba2c4');
  sg.rect(19, 7, 2, 19, '#e6f0fc');
  sg.rect(19, 9, 1, 16, '#74f5ff');
  sg.box(11, 5, 18, 3, '#7a4514', '#d99838', '#fae49e');
  sg.rect(18, 1, 4, 4, '#243159');
  sg.box(18, 0, 4, 2, '#7a4514', '#d99838', '#fae49e');
  const swordStone = sg.bake('#090b16');

  // Shattered Obsidian Throne Silhouette for Malakor's Eclipse Throne (44x56 at 4x)
  const tg = new PixelGrid(44, 56);
  tg.taper(22, 42, 55, 34, 42, '#0c0814', '#181026', '#2d1e45');
  tg.taper(22, 14, 42, 18, 26, '#0c0814', '#160f24', '#2b1d42');
  tg.taper(14, 2, 18, 2, 7, '#0c0814', '#181026', '#3a2859');
  tg.taper(22, 0, 16, 2, 8, '#0c0814', '#1c122e', '#4b356e');
  tg.taper(30, 4, 18, 2, 7, '#0c0814', '#181026', '#3a2859');
  tg.ellipse(22, 24, 4, 4, '#7a4e16');
  tg.ellipse(22, 24, 2.5, 2.5, '#0c0814');
  const throne = tg.bake('#06040a');

  // Pre-baked tileable 128x128 subtle grain (created ONCE at startup — zero per-frame reads!)
  const grain = document.createElement('canvas');
  grain.width = 128;
  grain.height = 128;
  const gx = grain.getContext('2d');
  let seed = 0x51a7c3;
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const v = (seed >>> 24) & 255;
      if (v > 186) { gx.fillStyle = 'rgba(255, 248, 232, 0.024)'; gx.fillRect(x, y, 2, 2); }
      else if (v < 68) { gx.fillStyle = 'rgba(0, 0, 0, 0.032)'; gx.fillRect(x, y, 2, 2); }
    }
  }

  return { lantern, braziers, weaponRack, swordStone, throne, grain };
}

export function buildSpriteBank() {
  const heroPoses = [
    'idle0', 'idle1', 'idle2', 'run0', 'run1', 'run2', 'run3', 'run4', 'run5',
    'jump', 'fall', 'slash1', 'slash2', 'slash_heavy', 'up_slash', 'pogo', 'parry', 'dash', 'cast', 'riposte', 'hurt',
  ];
  const hero = {};
  for (const p of heroPoses) hero[p] = makeHeroFrame(p);

  const bossPoses = ['idle0', 'idle1', 'windup', 'cast', 'slam', 'crimson', 'attack', 'stagger'];
  const makers = [makeVeyrFrame, makeSeraphinaFrame, makeKaldorFrame, makeMalakorFrame, makeDojoFrame];
  const bosses = makers.map((fn) => {
    const map = {};
    for (const p of bossPoses) map[p] = fn(p);
    return map;
  });

  return { hero, bosses, props: makeProps() };
}
