// Ashward Hi-Bit 640x360 Pixel Art Renderer
// Logical arena 320x180 (fixed-point x16) scaled x2 into crisp 640x360 hi-bit pixel art.

const SCALE = 16;
const W = 640;
const H = 360;
const FLOOR_PX = 148 * 2; // 296

export const BOSS_META = [
  { name: 'VEYR, THE CINDER WARDEN', title: 'MASTER OF RHYTHM PARRY & POGO', accent: '#ff7838', glow: '#ff4818', bg: 'forge' },
  { name: 'SERAPHINA, THE ASTRAL WEAVER', title: 'MASTER OF REFLECTION & AERIAL STRIKE', accent: '#c084fc', glow: '#a855f7', bg: 'observatory' },
  { name: 'KALDOR, THE IRON JUGGERNAUT', title: 'MASTER OF ARMOR BREAK & HEAVY PUNISH', accent: '#60a5fa', glow: '#38bdf8', bg: 'bastion' },
  { name: 'MALAKOR, THE ECLIPSE SOVEREIGN', title: 'MASTER OF ALL RUNES', accent: '#fbbf24', glow: '#f59e0b', bg: 'eclipse' },
  { name: 'CLOCKWORK AUTOMATON', title: 'SANCTUARY DOJO', accent: '#34d399', glow: '#10b981', bg: 'dojo' },
];

export const DOJO_LESSONS = [
  { title: '1. FINISHER & CHARGED CLEAVE', hint1: 'Tap J x4 for Runic Finisher', hint2: 'or HOLD J (0.3s) & release!', skill: '4-Hit Combo / Charged Slash' },
  { title: '2. PARRY & FLASH COUNTER', hint1: 'Press K on the GOLD glint,', hint2: 'then tap J for Flash Counter!', skill: 'Parry (14f+6f) -> Flash Counter' },
  { title: '3. SPELL REFLECTION', hint1: 'Press K as the Arcane Orb', hint2: 'reaches you to reflect it!', skill: 'Spell Reflection' },
  { title: '4. PHASE-DASH & DASH-SLASH', hint1: 'CRIMSON (!) cannot be parried!', hint2: 'Press L to Dash through, then J!', skill: 'Phase-Dash -> Dash-Slash' },
  { title: '5. JUMP & DOWN-THRUST POGO', hint1: 'Jump (W/Space) over shockwave', hint2: 'and press S + J to bounce!', skill: 'Down-Thrust Pogo' },
  { title: '6. ARCANE ARTS & ARMOR BREAK', hint1: 'Press I (Wave), W+I (Blink),', hint2: 'or S+I (Ward) to shatter armor!', skill: 'Arcane Arts (25 Mana)' },
  { title: '7. POSTURE BREAK & RIPOSTE', hint1: 'Parry or strike to break Posture,', hint2: 'walk close & press I or J!', skill: 'Runic Riposte (+1 HP)' },
  { title: 'DOJO MASTERED — FREE SPAR', hint1: 'Try U (or K+I) at 75 Mana for', hint2: 'Ultimate, or start Boss Rush!', skill: 'All Skills Unlocked' },
];

// Bake a string-matrix pixel sprite with crisp 1px dark outline into an offscreen canvas
function bakeSprite(rows, palette, px = 2, outlineColor = '#08090f') {
  const rh = rows.length;
  const rw = rows[0].length;
  const grid = Array.from({ length: rh + 2 }, () => Array(rw + 2).fill(null));
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const ch = rows[y][x];
      if (ch !== '.' && ch !== ' ' && palette[ch]) {
        grid[y + 1][x + 1] = palette[ch];
      }
    }
  }
  const c = document.createElement('canvas');
  c.width = (rw + 2) * px;
  c.height = (rh + 2) * px;
  const g = c.getContext('2d');
  // 1px outline pass
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  g.fillStyle = outlineColor;
  for (let y = 0; y < rh + 2; y++) {
    for (let x = 0; x < rw + 2; x++) {
      if (grid[y][x]) continue;
      for (const [dx, dy] of dirs) {
        const ny = y + dy, nx = x + dx;
        if (ny >= 0 && ny < rh + 2 && nx >= 0 && nx < rw + 2 && grid[ny][nx]) {
          g.fillRect(x * px, y * px, px, px);
          break;
        }
      }
    }
  }
  // Fill pass
  for (let y = 0; y < rh + 2; y++) {
    for (let x = 0; x < rw + 2; x++) {
      if (grid[y][x]) {
        g.fillStyle = grid[y][x];
        g.fillRect(x * px, y * px, px, px);
      }
    }
  }
  return c;
}

// Hand-crafted Hi-Bit Pixel Art Sprites
function buildSpriteAtlas() {
  const heroPal = {
    h: '#1f2942', // hood dark
    H: '#32446e', // hood highlight
    f: '#0e1320', // shadowed face
    e: '#67f6ff', // glowing cyan eye
    s: '#0ea5e9', // scarf cyan
    S: '#7dd3fc', // scarf bright
    a: '#94a3b8', // silver pauldron
    A: '#e2e8f0', // silver highlight
    c: '#263352', // tunic
    C: '#3c4f7c', // tunic trim
    g: '#fbbf24', // gold buckle
    b: '#181e2e', // boots
    B: '#475569', // boot rim
  };
  const heroIdle = bakeSprite([
    '......HHHH......',
    '.....HHHHhh.....',
    '....HHhhhHhh....',
    '....Hhhffehh....',
    '....Hhhfffhh....',
    '...sSSssssSS....',
    '..sS.AAaaAA.....',
    '....AaCCgCaA....',
    '....aaCCCCaa....',
    '....hCCCCCCc....',
    '....hhcCCchh....',
    '....hhcCCchh....',
    '....hhc..chh....',
    '.....bb..bb.....',
    '.....Bb..Bb.....',
    '.....bb..bb.....',
  ], heroPal, 2);

  const heroRun1 = bakeSprite([
    '.......HHHH.....',
    '......HHHHhh....',
    '.....HHhhhHhh...',
    '.....Hhhffehh...',
    '....sSSsssfff...',
    '..ssSS.AAaaAA...',
    '.sS...AaCCgCa...',
    '.....aaCCCCa....',
    '.....hCCCCCC....',
    '....hhcCCch.....',
    '....h.c..c......',
    '.....bb...Bb....',
    '....Bb.....bb...',
    '....bb..........',
    '................',
    '................',
  ], heroPal, 2);

  const heroRun2 = bakeSprite([
    '.......HHHH.....',
    '......HHHHhh....',
    '.....HHhhhHhh...',
    '.....Hhhffehh...',
    '....sSSsssfff...',
    '...sSS.AAaaAA...',
    '..s...AaCCgCa...',
    '.....aaCCCCa....',
    '.....hCCCCCC....',
    '.....hcCCch.....',
    '......c..c......',
    '......bb.bb.....',
    '......Bb.Bb.....',
    '.....bb...bb....',
    '................',
    '................',
  ], heroPal, 2);

  const heroAir = bakeSprite([
    '......HHHH......',
    '.....HHHHhh.....',
    '....HHhhhHhh....',
    '....Hhhffehh....',
    '...sSSssssff....',
    '..sS..AAaaAA....',
    '.....AaCCgCaA...',
    '....hhCCCCaa....',
    '...hhhCCCCc.....',
    '....hhc..ch.....',
    '.....Bb...Bb....',
    '.....bb...bb....',
    '................',
    '................',
    '................',
    '................',
  ], heroPal, 2);

  // Boss 0: Veyr, Cinder Warden
  const veyrPal = {
    k: '#1c1917', // obsidian dark
    K: '#3a322d', // armor mid
    m: '#574c45', // armor edge
    r: '#7f1d1d', // crimson mantle
    R: '#dc2626', // mantle bright
    f: '#ff6a1a', // furnace orange
    F: '#fde047', // molten core
    g: '#d97706', // bronze trim
  };
  const veyrSprite = bakeSprite([
    '....K......K....',
    '...KKk....kKK...',
    '...KKkkKKkkKK...',
    '....kkKKKKkk....',
    '....kKffFfKk....',
    '....kkKKKKkk....',
    '..rRmgKKKKgmRr..',
    '.rRRmKKffKKmRRr.',
    '.rRmmKkfFfKmmRr.',
    '.rr.mKKffKKm.rr.',
    '.rr.kKKKKKKk.rr.',
    '.r..kKggKggk..r.',
    '....kKK..KKk....',
    '....kKK..KKk....',
    '....mKk..kKm....',
    '....kkk..kkk....',
    '...kkkk..kkkk...',
    '................',
  ], veyrPal, 2.5);

  // Boss 1: Seraphina, Astral Weaver
  const seraPal = {
    p: '#3b0764', // deep plum
    P: '#7e22ce', // amethyst
    l: '#c084fc', // lavender highlight
    g: '#f59e0b', // gold crown
    G: '#fef08a', // starlight
    e: '#f0abfc', // glowing eyes
    s: '#1e1b4b', // starry cloak
    S: '#312e81',
  };
  const seraSprite = bakeSprite([
    '......gGGg......',
    '.....gGppGg.....',
    '....llppppPl....',
    '....lppGGppl....',
    '....ppeppepp....',
    '.....ppPPpp.....',
    '...lPPgGGgPPl...',
    '..lPPPsGGsPPPl..',
    '..sSPPsPPsPPSs..',
    '..ssSPpPPpPSss..',
    '..ssSPppppPSss..',
    '...sSPpGGpPSs...',
    '...ssSppppSss...',
    '....sSp..pSs....',
    '....sS....Ss....',
    '.....s....s.....',
    '................',
    '................',
  ], seraPal, 2.4);

  // Boss 2: Kaldor, Iron Juggernaut
  const kalPal = {
    i: '#1e293b', // iron dark
    I: '#475569', // iron mid
    s: '#94a3b8', // steel highlight
    S: '#e2e8f0', // bright edge
    b: '#0284c7', // rune blue
    B: '#38bdf8', // rune bright
    g: '#ca8a04', // gold trim
    G: '#facc15',
  };
  const kalSprite = bakeSprite([
    '......sSSs......',
    '.....sIIIIs.....',
    '....sIIBBIIs....',
    '....sIIIIIIs....',
    '..sSSgIIIIgSSs..',
    '.sIIIgIBBIgIIIs.',
    '.sIIIgIBBIgIIIs.',
    '.sIIigIIIIgiIIs.',
    '.iIIiiIIIIiiIIi.',
    '..iiIgGggGgIii..',
    '..iiIIIIIIIIii..',
    '...iIII..IIIi...',
    '...iIII..IIIi...',
    '...sIIi..iIIs...',
    '...iIIi..iIIi...',
    '..iiIIi..iIIii..',
    '..iiii....iiii..',
    '................',
  ], kalPal, 2.7);

  // Boss 3: Malakor, Eclipse Sovereign
  const malPal = {
    v: '#0f0c18', // void dark
    V: '#271e3d', // armor violet-black
    m: '#4c3b6e', // mid armor
    g: '#d97706', // eclipse gold
    G: '#fde047', // solar bright
    r: '#dc2626', // eclipse crimson
    R: '#f87171',
    w: '#1c152b', // wing dark
  };
  const malSprite = bakeSprite([
    '....G..GG..G....',
    '....gGgGGgGg....',
    '.....gVVVVg.....',
    '....vVrGGrrv....',
    '....vVVVVVVv....',
    '..wWGgVVVVgGWw..',
    '.wwWmVVGGVVmWww.',
    '.wwVmVVRrVVmVww.',
    '.w.vmVVGGVVmv.w.',
    '....mVVVVVVm....',
    '....vVgGGgVv....',
    '...vvVVVVVVvv...',
    '...vVV.VV.VVv...',
    '...vVV....VVv...',
    '...gVv....vVg...',
    '...vvv....vvv...',
    '..vvvv....vvvv..',
    '................',
  ], malPal, 2.6);

  // Boss 4: Dojo Clockwork Automaton
  const dojoPal = {
    w: '#5c3a21', // oak wood
    W: '#8b5a2b', // wood light
    b: '#b45309', // brass dark
    B: '#f59e0b', // brass bright
    G: '#fef08a', // gold shine
    j: '#10b981', // jade core
    J: '#6ee7b7', // jade glow
    k: '#1c1917',
  };
  const dojoSprite = bakeSprite([
    '.....B....B.....',
    '....BBwWWwBB....',
    '....bWWWWWWb....',
    '....bWJJJJWb....',
    '....bWWWWWWb....',
    '...bBGbbbbGBb...',
    '..bWWbBjjBbWWb..',
    '..bWWbBjJBbWWb..',
    '..bWWbBjjBbWWb..',
    '...bbWWBBWWbb...',
    '....bWWWWWWb....',
    '....bWbbbbWb....',
    '....kWW..WWk....',
    '....bWW..WWb....',
    '....bkk..kkb....',
    '...kkkk..kkkk...',
    '................',
    '................',
  ], dojoPal, 2.4);

  return {
    hero: { idle: heroIdle, run1: heroRun1, run2: heroRun2, air: heroAir },
    bosses: [veyrSprite, seraSprite, kalSprite, malSprite, dojoSprite],
  };
}

export class AshwardRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = W;
    this.canvas.height = H;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.atlas = buildSpriteAtlas();
    this.showHitboxes = false;
    this.ambient = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % W,
      y: (i * 61) % (FLOOR_PX - 8),
      vx: ((i % 5) - 2) * 0.25,
      vy: -0.2 - (i % 4) * 0.15,
      s: 1 + (i % 3),
      p: i * 0.7,
    }));
  }

  render(snap, slowMo = false) {
    const ctx = this.ctx;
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

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    const bossPhase = snap[69];

    ctx.save();
    if (shake > 0) {
      const sx = Math.round((Math.random() - 0.5) * shake * 2.2);
      const sy = Math.round((Math.random() - 0.5) * shake * 2.2);
      ctx.translate(sx, sy);
    }

    // 1. Multi-layer atmospheric background
    this._drawArena(ctx, bossIdx, tick, bossPhase);

    // 2. Telegraphs behind characters (Blink runes, Pillar seals, Meteor rings)
    this._drawTelegraphs(ctx, snap, tick);

    // 3. Motion ghosts
    const gc = snap[90];
    for (let i = 0; i < gc; i++) {
      const b = 416 + i * 5;
      const gx = (snap[b] / SCALE) * 2;
      const gy = (snap[b + 1] / SCALE) * 2;
      const gf = snap[b + 2];
      const gl = snap[b + 3];
      const isBoss = snap[b + 4];
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, gl / 18);
      ctx.translate(gx, gy);
      ctx.scale(gf, 1);
      const spr = isBoss ? this.atlas.bosses[bossIdx] : this.atlas.hero.air;
      ctx.filter = isBoss ? 'brightness(1.3) hue-rotate(240deg)' : 'brightness(1.8) saturate(2)';
      ctx.drawImage(spr, -spr.width / 2, -spr.height);
      ctx.restore();
    }

    // 4. Boss entity
    this._drawBoss(ctx, snap, bossIdx, tick);

    // 5. Hero entity + dynamic sword & slash ribbons + Aegis Ward + Parry dome
    this._drawPlayer(ctx, snap, tick);

    // 6. Projectiles
    this._drawProjectiles(ctx, snap, tick);

    // 7. Particle VFX
    this._drawVfx(ctx, snap);

    // 8. Optional Dojo Hitbox / Hurtbox Overlay
    if (this.showHitboxes) {
      this._drawHitboxes(ctx, snap);
    }

    // 9. Floating combat numbers & tags
    this._drawDmgNums(ctx, snap);

    // 10. Screen impact flashes & vignette
    if (flashTimer > 0) {
      const a = Math.min(0.42, flashTimer / 18);
      const colors = {
        1: `rgba(255, 224, 102, ${a})`,
        2: `rgba(255, 255, 255, ${a * 1.1})`,
        3: `rgba(239, 68, 68, ${a})`,
        4: `rgba(168, 85, 247, ${a})`,
        5: `rgba(220, 38, 38, ${a * 0.55})`,
        6: `rgba(96, 165, 250, ${a * 1.1})`,
        7: `rgba(56, 189, 248, ${a * 0.65})`,
      };
      if (colors[flashType]) {
        ctx.fillStyle = colors[flashType];
        ctx.fillRect(-16, -16, W + 32, H + 32);
      }
    }
    ctx.restore();

    // Subtle cinematic vignette
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,5,12,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    // 11. Crisp Diegetic HUD
    this._drawHud(ctx, snap, meta, slowMo, {
      bossIdx, tick, totalParries, parryStreak, tutStep, tutProg, tutGoal, tutBanner, dojoBeh, fbKind, fbTimer, fbDelta, comboDmg, comboHits
    });

    // 12. Mode Overlays (Intro, Boss Clear, Victory, Game Over)
    if (mode === 2) {
      this._drawBanner(ctx, meta.name, meta.title, meta.accent, Math.min(1, modeTimer / 14));
    } else if (mode === 3) {
      this._drawBanner(ctx, 'VANQUISHED', rushMode === 1 && bossIdx < 3 ? 'PREPARING NEXT CHALLENGER (+3 HP)' : 'TRIAL COMPLETE', '#fbbf24', 1);
    } else if (mode === 4) {
      this._drawResultScreen(ctx, true, rank, totalParries, maxStreak, dmgTaken, rushMode);
    } else if (mode === 5) {
      this._drawResultScreen(ctx, false, rank, totalParries, maxStreak, dmgTaken, rushMode);
    }
  }

  _drawArena(ctx, bossIdx, tick, phase) {
    const p2 = phase >= 2;
    // Sky gradient per arena
    const g = ctx.createLinearGradient(0, 0, 0, FLOOR_PX);
    if (bossIdx === 4) {
      // Dojo: warm lantern timber sanctuary
      g.addColorStop(0, '#161210');
      g.addColorStop(0.6, '#231b16');
      g.addColorStop(1, '#312319');
    } else if (bossIdx === 0) {
      // Veyr Forge
      g.addColorStop(0, p2 ? '#240908' : '#14090a');
      g.addColorStop(0.65, p2 ? '#42120b' : '#2a100c');
      g.addColorStop(1, p2 ? '#6b200d' : '#43190f');
    } else if (bossIdx === 1) {
      // Seraphina Observatory
      g.addColorStop(0, '#07071a');
      g.addColorStop(0.6, p2 ? '#1f103b' : '#140e2e');
      g.addColorStop(1, p2 ? '#361659' : '#221747');
    } else if (bossIdx === 2) {
      // Kaldor Storm Bastion
      g.addColorStop(0, '#070c14');
      g.addColorStop(0.65, p2 ? '#102438' : '#0f1b2b');
      g.addColorStop(1, '#1a2a3d');
    } else {
      // Malakor Eclipse Throne
      g.addColorStop(0, '#090612');
      g.addColorStop(0.55, p2 ? '#2b0d1f' : '#1a0c21');
      g.addColorStop(1, p2 ? '#4d141c' : '#2d1222');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, FLOOR_PX);

    // Arena-specific architectural background layer
    if (bossIdx === 4) {
      // DOJO: Shoji screens, warm lanterns, wooden pillars, calligraphy banner
      for (let x = 44; x < W - 44; x += 112) {
        ctx.fillStyle = 'rgba(255, 198, 120, 0.08)';
        ctx.fillRect(x, 48, 84, FLOOR_PX - 62);
        ctx.strokeStyle = '#3d2b1f';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, 48, 84, FLOOR_PX - 62);
        for (let gy = 84; gy < FLOOR_PX - 20; gy += 34) {
          ctx.fillStyle = '#3d2b1f';
          ctx.fillRect(x, gy, 84, 2);
        }
        ctx.fillRect(x + 41, 48, 2, FLOOR_PX - 62);
      }
      // Hanging warm lanterns
      for (const lx of [128, 320, 512]) {
        const pulse = 0.85 + Math.sin(tick * 0.05 + lx) * 0.15;
        const lg = ctx.createRadialGradient(lx, 74, 4, lx, 74, 68 * pulse);
        lg.addColorStop(0, 'rgba(255, 200, 100, 0.28)');
        lg.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx.fillStyle = lg;
        ctx.fillRect(lx - 75, 0, 150, 160);
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(lx - 1, 0, 2, 58);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(lx - 7, 58, 14, 22);
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(lx - 4, 62, 8, 14);
      }
      // Center scroll
      ctx.fillStyle = '#451a1a';
      ctx.fillRect(300, 96, 40, 88);
      ctx.strokeStyle = '#b45309';
      ctx.lineWidth = 2;
      ctx.strokeRect(300, 96, 40, 88);
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('剣', 320, 134);
      ctx.fillText('道', 320, 162);
    } else if (bossIdx === 0) {
      // VEYR: Lava falls + obsidian gothic arches + hanging chains
      for (const lx of [120, 320, 520]) {
        const lg = ctx.createLinearGradient(lx - 14, 60, lx + 14, FLOOR_PX);
        lg.addColorStop(0, '#ff4500');
        lg.addColorStop(0.5, '#ff8811');
        lg.addColorStop(1, '#fde047');
        ctx.fillStyle = lg;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(lx - 14, 70, 28, FLOOR_PX - 70);
        ctx.globalAlpha = 0.55;
        const offset = (tick * 2) % 24;
        for (let y = 70 + offset; y < FLOOR_PX; y += 24) {
          ctx.fillRect(lx - 8, y, 16, 10);
        }
        ctx.globalAlpha = 1;
      }
      // Basalt pillars
      ctx.fillStyle = '#140c0d';
      for (const px of [36, 186, 418, 568]) {
        ctx.fillRect(px, 0, 36, FLOOR_PX);
        ctx.fillStyle = '#2d1817';
        ctx.fillRect(px + 2, 0, 4, FLOOR_PX);
        ctx.fillStyle = '#140c0d';
      }
      // Hanging chains
      ctx.strokeStyle = '#332222';
      ctx.lineWidth = 2;
      for (const cx of [90, 260, 390, 550]) {
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, 130 + (cx % 40));
        ctx.stroke();
      }
    } else if (bossIdx === 1) {
      // SERAPHINA: Rotating golden astrolabe + starfield + marble columns
      ctx.fillStyle = '#e9d5ff';
      for (let i = 0; i < 45; i++) {
        const sx = (i * 137) % W;
        const sy = (i * 73) % (FLOOR_PX - 60);
        const tw = (Math.sin(tick * 0.05 + i) + 1) * 0.45 + 0.15;
        ctx.globalAlpha = tw;
        ctx.fillRect(sx, sy, (i % 3 === 0) ? 2 : 1, (i % 3 === 0) ? 2 : 1);
      }
      ctx.globalAlpha = 1;
      // Rotating astrolabe rings
      ctx.save();
      ctx.translate(W / 2, 132);
      ctx.strokeStyle = p2 ? 'rgba(216, 180, 254, 0.35)' : 'rgba(250, 204, 21, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.rotate(tick * 0.006);
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 68, Math.sin(a) * 68);
        ctx.lineTo(Math.cos(a) * 92, Math.sin(a) * 92);
        ctx.stroke();
      }
      ctx.restore();
      // Cracked marble pillars
      ctx.fillStyle = '#181433';
      for (const px of [44, 560]) {
        ctx.fillRect(px, 24, 34, FLOOR_PX - 24);
        ctx.fillStyle = '#312a5c';
        ctx.fillRect(px + 2, 24, 4, FLOOR_PX - 24);
        ctx.fillStyle = '#181433';
      }
    } else if (bossIdx === 2) {
      // KALDOR: Storm battlements + glowing cyan rune monoliths + rain
      if ((tick % 190) < 4) {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.fillRect(0, 0, W, FLOOR_PX);
      }
      for (const mx of [95, 245, 395, 545]) {
        ctx.fillStyle = '#111d2c';
        ctx.fillRect(mx - 22, 68, 44, FLOOR_PX - 68);
        ctx.fillStyle = '#1e324a';
        ctx.fillRect(mx - 18, 72, 6, FLOOR_PX - 72);
        // Glowing rune stripe
        const pulse = 0.45 + Math.sin(tick * 0.06 + mx) * 0.25;
        ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.fillRect(mx - 2, 100, 4, 110);
        ctx.fillRect(mx - 8, 126, 16, 3);
        ctx.fillRect(mx - 8, 162, 16, 3);
      }
      // Slanted rain streaks
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.16)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 28; i++) {
        const rx = ((i * 53 + tick * 4) % (W + 40)) - 20;
        const ry = ((i * 37 + tick * 9) % FLOOR_PX);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 6, ry + 16);
        ctx.stroke();
      }
    } else {
      // MALAKOR: Giant Solar Eclipse + shattered cathedral arches
      const ex = W / 2, ey = 122;
      const corona = ctx.createRadialGradient(ex, ey, 42, ex, ey, p2 ? 150 : 120);
      corona.addColorStop(0, p2 ? 'rgba(239, 68, 68, 0.85)' : 'rgba(251, 191, 36, 0.8)');
      corona.addColorStop(0.35, p2 ? 'rgba(185, 28, 28, 0.35)' : 'rgba(217, 119, 6, 0.3)');
      corona.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = corona;
      ctx.fillRect(ex - 160, 0, 320, FLOOR_PX);
      ctx.fillStyle = '#07050c';
      ctx.beginPath();
      ctx.arc(ex, ey, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p2 ? '#f87171' : '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(ex, ey, 45, 0, Math.PI * 2);
      ctx.stroke();
      // Shattered gothic ribs
      ctx.fillStyle = '#120b1a';
      for (const px of [30, 148, 462, 578]) {
        ctx.fillRect(px, 0, 30, FLOOR_PX);
      }
    }

    // Drifting ambient motes/embers
    for (const a of this.ambient) {
      const ax = ((a.x + tick * a.vx) % W + W) % W;
      const ay = ((a.y + tick * a.vy) % FLOOR_PX + FLOOR_PX) % FLOOR_PX;
      ctx.fillStyle = bossIdx === 0 ? 'rgba(255,140,40,0.55)'
        : bossIdx === 1 ? 'rgba(196,181,253,0.45)'
        : bossIdx === 2 ? 'rgba(125,211,252,0.4)'
        : bossIdx === 3 ? 'rgba(253,224,71,0.45)'
        : 'rgba(253,230,138,0.35)';
      ctx.fillRect(Math.round(ax), Math.round(ay), a.s, a.s);
    }

    // Arena Floor with stone/wood tiles + rim glow
    const fg = ctx.createLinearGradient(0, FLOOR_PX, 0, H);
    if (bossIdx === 4) {
      fg.addColorStop(0, '#443022');
      fg.addColorStop(0.2, '#2a1d15');
      fg.addColorStop(1, '#120c09');
    } else if (bossIdx === 0) {
      fg.addColorStop(0, '#331b18');
      fg.addColorStop(0.2, '#1e1010');
      fg.addColorStop(1, '#0c0708');
    } else if (bossIdx === 1) {
      fg.addColorStop(0, '#2a224d');
      fg.addColorStop(0.2, '#16122e');
      fg.addColorStop(1, '#090717');
    } else if (bossIdx === 2) {
      fg.addColorStop(0, '#28384c');
      fg.addColorStop(0.2, '#15202e');
      fg.addColorStop(1, '#090e17');
    } else {
      fg.addColorStop(0, '#2e1a29');
      fg.addColorStop(0.2, '#180e1a');
      fg.addColorStop(1, '#09060d');
    }
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR_PX, W, H - FLOOR_PX);

    // Crisp illuminated floor rim line & tile joints
    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    ctx.fillStyle = meta.accent;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(0, FLOOR_PX, W, 2);
    ctx.globalAlpha = 0.14;
    ctx.fillRect(0, FLOOR_PX + 2, W, 6);
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let tx = 32; tx < W; tx += 48) {
      ctx.fillRect(tx, FLOOR_PX + 2, 2, H - FLOOR_PX);
    }
  }

  _drawTelegraphs(ctx, snap, tick) {
    const tKind = snap[80];
    if (!tKind) return;
    const tx = (snap[76] / SCALE) * 2;
    const ty = (snap[77] / SCALE) * 2;
    const tx2 = (snap[78] / SCALE) * 2;
    const tx3 = (snap[79] / SCALE) * 2;
    const bState = snap[61];
    const bT = snap[62];
    const bDur = Math.max(1, snap[63]);
    const prog = Math.min(1, bT / bDur);
    const bPhase = snap[69];

    if (tKind === 1) {
      // TELE_PILLAR: Crimson sky-to-floor danger columns
      const xs = bPhase >= 2 ? [tx, tx2, tx3] : [tx, tx2];
      for (const px of xs) {
        const w = 18 + prog * 24;
        ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + prog * 0.25})`;
        ctx.fillRect(px - w / 2, 0, w, FLOOR_PX);
        ctx.strokeStyle = `rgba(254, 202, 202, ${0.5 + prog * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(px - w / 2, 0); ctx.lineTo(px - w / 2, FLOOR_PX);
        ctx.moveTo(px + w / 2, 0); ctx.lineTo(px + w / 2, FLOOR_PX);
        ctx.stroke();
        // Floor rune ring
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.ellipse(px, FLOOR_PX - 2, w * 0.7, 6, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (tKind === 2) {
      // TELE_BLINK: Rotating violet destination rune circle!
      ctx.save();
      ctx.translate(tx, ty - 28);
      ctx.rotate(tick * 0.14);
      const r = 14 + (1 - prog) * 18;
      ctx.strokeStyle = `rgba(192, 132, 252, ${0.45 + prog * 0.55})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeRect(-r * 0.55, -r * 0.55, r * 1.1, r * 1.1);
      ctx.restore();
    } else if (tKind === 3) {
      // TELE_METEOR: Kaldor target impact ring on the floor!
      const r = 20 + (1 - prog) * 44;
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.4 + prog * 0.6})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(tx, FLOOR_PX - 2, r, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(251, 146, 60, ${0.12 + prog * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(tx, FLOOR_PX - 2, 46, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      // Vertical drop beam hint
      ctx.fillStyle = `rgba(251, 191, 36, ${0.08 + prog * 0.16})`;
      ctx.fillRect(tx - 6, 0, 12, FLOOR_PX);
    }
  }

  _drawBoss(ctx, snap, bossIdx, tick) {
    const bx = (snap[56] / SCALE) * 2;
    const by = (snap[57] / SCALE) * 2;
    const facing = snap[60] || -1;
    const st = snap[61];
    const stT = snap[62];
    const stDur = Math.max(1, snap[63]);
    const phase = snap[69];
    const hurtFlash = snap[70];
    const armor = snap[81];

    if (st === 10) return; // B_VANISH

    const meta = BOSS_META[bossIdx] || BOSS_META[0];
    const spr = this.atlas.bosses[bossIdx] || this.atlas.bosses[0];

    // Ground shadow
    const shadowScale = Math.max(0.35, 1 - (FLOOR_PX - by) / 220);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(bx, FLOOR_PX + 2, 26 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Phase 2 aura glow behind boss
    if (phase >= 2 && st !== 9) {
      const aura = ctx.createRadialGradient(bx, by - 30, 6, bx, by - 30, 48);
      aura.addColorStop(0, meta.glow + '55');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.fillRect(bx - 52, by - 82, 104, 96);
    }

    ctx.save();
    let bob = Math.sin(tick * 0.08) * 1.5;
    if (bossIdx === 1) bob = Math.sin(tick * 0.1) * 4;
    if (st === 7) bob = 5; // Staggered kneel
    if (st === 9) ctx.globalAlpha = Math.max(0, 1 - stT / 60);

    ctx.translate(bx, by + bob);
    ctx.scale(facing, 1);

    // Slight pose tilt during windup / attack / stagger
    if (st === 2 || st === 3) ctx.rotate(-0.14);
    else if (st === 4 || st === 5) ctx.rotate(0.18);
    else if (st === 7) ctx.rotate(-0.22);

    if (hurtFlash > 0) ctx.filter = 'brightness(2.8) contrast(1.4)';
    ctx.drawImage(spr, -spr.width / 2, -spr.height);
    ctx.filter = 'none';

    // Boss weapon overlay (sweeping blade / hammer!)
    if (st === 4 || st === 5) {
      const isCrim = st === 5;
      ctx.strokeStyle = isCrim ? '#ef4444' : meta.accent;
      ctx.lineWidth = isCrim ? 9 : 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(8, -28, 36, -1.2, 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(8, -28, 36, -0.9, 0.6);
      ctx.stroke();
    } else if (st === 2 || st === 3) {
      // Raised weapon glow during windup
      ctx.strokeStyle = st === 3 ? '#ef4444' : '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, -28);
      ctx.lineTo(-22, -52);
      ctx.stroke();
    }

    // Runic Aegis Armor Shield barrier (Kaldor & Malakor P2 & Dojo Armor)
    if (armor > 0) {
      const pulse = 0.65 + Math.sin(tick * 0.2) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.22})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(16, -54);
      ctx.lineTo(30, -44);
      ctx.lineTo(30, -8);
      ctx.lineTo(16, 2);
      ctx.lineTo(10, -8);
      ctx.lineTo(10, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // CRYSTAL-CLEAR TIMING TELEGRAPH RINGS!
    if (st === 2) {
      // B_WINDUP_PARRY: Gold star glint + shrinking concentric timing ring!
      const prog = Math.min(1, stT / stDur);
      const gx = bx - facing * 14;
      const gy = by - 46;
      const r = Math.max(4, (1 - prog) * 34);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 + prog * 0.6})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.stroke();
      // 4-point star glint
      const sl = 8 + prog * 14;
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx - sl, gy); ctx.lineTo(gx + sl, gy);
      ctx.moveTo(gx, gy - sl); ctx.lineTo(gx, gy + sl);
      ctx.stroke();
    } else if (st === 3) {
      // B_WINDUP_CRIMSON: Piercing crimson perilous diamond + '!' sigil!
      const prog = Math.min(1, stT / stDur);
      const gx = bx;
      const gy = by - 68;
      const pulse = 1 + Math.sin(tick * 0.5) * 0.14;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(14, 0); ctx.lineTo(0, 14); ctx.lineTo(-14, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, 1);
      ctx.restore();
      // Shrinking crimson warning ring
      ctx.strokeStyle = `rgba(239, 68, 68, ${0.5 + prog * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(bx, by - 30, Math.max(8, (1 - prog) * 44), 0, Math.PI * 2);
      ctx.stroke();
    } else if (st === 7) {
      // STAGGERED: Pulsing golden RIPOSTE prompt!
      const pulse = 0.7 + Math.sin(tick * 0.25) * 0.3;
      ctx.fillStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[I / J] RIPOSTE!', bx, by - 66);
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by - 26, 20 + Math.sin(tick * 0.25) * 4, 0, Math.PI * 2);
      ctx.stroke();
    } else if (st === 11 && armor > 0) {
      // B_GUARD: helpful subtle badge!
      ctx.fillStyle = '#7dd3fc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ARMOR — HOLD J / ART', bx, by - 66);
    }
  }

  _drawPlayer(ctx, snap, tick) {
    const px = (snap[32] / SCALE) * 2;
    const py = (snap[33] / SCALE) * 2;
    const facing = snap[36] || 1;
    const st = snap[37];
    const stT = snap[38];
    const invul = snap[43];
    const chargeT = snap[47];
    const counterWin = snap[48];
    const wardTimer = snap[49];

    // Ground shadow
    const sh = Math.max(0.3, 1 - (FLOOR_PX - py) / 200);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, FLOOR_PX + 2, 16 * sh, 4.5 * sh, 0, 0, Math.PI * 2);
    ctx.fill();

    // Flowing dynamic scarf behind hero
    ctx.save();
    ctx.strokeStyle = counterWin > 0 ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(px - facing * 4, py - 24);
    const wave1 = Math.sin(tick * 0.24) * 5;
    const wave2 = Math.cos(tick * 0.24) * 7;
    ctx.quadraticCurveTo(px - facing * 16, py - 24 + wave1, px - facing * 26, py - 18 + wave2);
    ctx.stroke();
    ctx.restore();

    // Choose sprite frame
    let spr = this.atlas.hero.idle;
    if (st === 1) spr = (Math.floor(tick / 6) % 2 === 0) ? this.atlas.hero.run1 : this.atlas.hero.run2;
    else if (st === 2 || st === 3 || st === 9 || st === 10) spr = this.atlas.hero.air;

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(facing, 1);

    // Invulnerability blink (only when hurt, not dash)
    if (invul > 0 && st !== 17 && st !== 21 && st !== 22 && Math.floor(tick / 3) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }
    if (st === 17) {
      // Dash stretch
      ctx.scale(1.22, 0.85);
    } else if (st === 10) {
      // Pogo dive pose
      ctx.rotate(0.28);
    } else if (st === 23) {
      ctx.rotate(-0.25);
      ctx.filter = 'brightness(2) sepia(1) hue-rotate(-50deg)';
    }

    ctx.drawImage(spr, -spr.width / 2, -spr.height);
    ctx.filter = 'none';

    // Dynamic Runic Sword & Sweeping Curved Blade Ribbons!
    this._drawHeroWeapon(ctx, st, stT, chargeT, counterWin, tick);

    ctx.restore();

    // Charge Aura Glow (Hold Slash)
    if (chargeT >= 6) {
      const ready = chargeT >= 18;
      const r = ready ? 26 + Math.sin(tick * 0.45) * 4 : 14 + chargeT * 0.6;
      ctx.strokeStyle = ready ? '#fde047' : '#38bdf8';
      ctx.lineWidth = ready ? 3 : 2;
      ctx.beginPath();
      ctx.arc(px, py - 18, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Flash Counter Ready Glint!
    if (counterWin > 0) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${Math.min(1, counterWin / 10)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(px, py - 18, 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Aegis Ward Hex Barrier!
    if (wardTimer > 0) {
      ctx.save();
      ctx.translate(px, py - 18);
      ctx.rotate(tick * 0.04);
      const pulse = 0.55 + Math.sin(tick * 0.2) * 0.2;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.16})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * 24;
        const hy = Math.sin(a) * 24;
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Parry Stance Runic Arc!
    if (st === 14 || st === 15) {
      const isPerfect = st === 14;
      ctx.save();
      ctx.translate(px + facing * 12, py - 18);
      ctx.strokeStyle = isPerfect ? '#fde047' : 'rgba(251, 146, 60, 0.7)';
      ctx.lineWidth = isPerfect ? 5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, facing > 0 ? -1.1 : Math.PI - 1.1, facing > 0 ? 1.1 : Math.PI + 1.1);
      ctx.stroke();
      if (isPerfect) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, facing > 0 ? -0.8 : Math.PI - 0.8, facing > 0 ? 0.8 : Math.PI + 0.8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawHeroWeapon(ctx, st, stT, chargeT, counterWin, tick) {
    // Active blade ribbons for all 10 attack states + Blink/Riposte/Ult
    if (st >= 4 && st <= 13) {
      const isGold = st === 7 || st === 12 || st === 13;
      const col = isGold ? '#fde047' : st === 11 ? '#a855f7' : '#38bdf8';
      const inner = '#ffffff';
      ctx.lineCap = 'round';
      if (st === 8) {
        // P_UP_SLASH: huge vertical sky-cleave arc!
        ctx.strokeStyle = col;
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(4, -26, 38, -2.5, -0.4);
        ctx.stroke();
        ctx.strokeStyle = inner;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(4, -26, 38, -2.2, -0.6);
        ctx.stroke();
      } else if (st === 10) {
        // P_POGO: downward energized spear-blade!
        ctx.strokeStyle = '#67f6ff';
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(0, 28);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(0, 30);
        ctx.stroke();
      } else {
        // Sweeping horizontal / diagonal crescent ribbon
        const rad = st === 13 || st === 12 ? 48 : st === 7 || st === 11 ? 42 : 34;
        const flip = st === 5 ? -1 : 1;
        ctx.strokeStyle = col;
        ctx.lineWidth = isGold ? 12 : 8;
        ctx.beginPath();
        ctx.arc(6, -18, rad, -1.1 * flip, 0.9 * flip, flip < 0);
        ctx.stroke();
        ctx.strokeStyle = inner;
        ctx.lineWidth = isGold ? 4 : 2.5;
        ctx.beginPath();
        ctx.arc(6, -18, rad, -0.85 * flip, 0.65 * flip, flip < 0);
        ctx.stroke();
      }
      return;
    }

    if (st === 19 || st === 21 || st === 22) {
      // Blink Strike / Ultimate / Riposte X-slash flash!
      ctx.strokeStyle = st === 19 ? '#c084fc' : '#fde047';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(-26, -42); ctx.lineTo(36, 4);
      ctx.moveTo(36, -42); ctx.lineTo(-26, 4);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-22, -38); ctx.lineTo(32, 0);
      ctx.moveTo(32, -38); ctx.lineTo(-22, 0);
      ctx.stroke();
      return;
    }

    // Idle / Run / Parry / Jump held Runic Blade
    const bladeCol = chargeT >= 18 || counterWin > 0 ? '#fde047' : '#67f6ff';
    ctx.strokeStyle = '#08090f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (st === 14 || st === 15) {
      ctx.moveTo(8, -8); ctx.lineTo(14, -36);
    } else {
      ctx.moveTo(4, -14); ctx.lineTo(-14, -28 + Math.sin(tick * 0.15) * 2);
    }
    ctx.stroke();
    ctx.strokeStyle = bladeCol;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  _drawProjectiles(ctx, snap, tick) {
    const pc = snap[88];
    for (let i = 0; i < pc; i++) {
      const b = 96 + i * 8;
      const kind = snap[b];
      const owner = snap[b + 1];
      const x = (snap[b + 2] / SCALE) * 2;
      const y = (snap[b + 3] / SCALE) * 2;
      const vx = snap[b + 4];
      const r = (snap[b + 6] / SCALE) * 2;
      const flags = snap[b + 7];
      const parryable = (flags & 1) !== 0;

      ctx.save();
      if (kind === 7) {
        // PROJ_CRIMSON_PILLAR
        const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
        g.addColorStop(0, 'rgba(220,38,38,0)');
        g.addColorStop(0.5, '#ef4444');
        g.addColorStop(1, 'rgba(220,38,38,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 1.4, 0, r * 2.8, FLOOR_PX);
        ctx.fillStyle = '#fecaca';
        ctx.fillRect(x - r * 0.35, 0, r * 0.7, FLOOR_PX);
      } else if (kind === 2) {
        // PROJ_SHOCKWAVE (pogoable low ground wave!)
        const dir = vx >= 0 ? 1 : -1;
        ctx.fillStyle = '#ff6a1a';
        ctx.beginPath();
        ctx.moveTo(x - dir * r, FLOOR_PX);
        ctx.quadraticCurveTo(x, FLOOR_PX - r * 1.7, x + dir * r, FLOOR_PX);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Subtle upward chevron hint showing it's POGO-able!
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(x - 2, FLOOR_PX - r * 1.2, 4, 4);
      } else if (kind === 1 || kind === 8 || kind === 3 || kind === 5) {
        // Crescent Waves (Player cyan/gold, Veyr cinder, Malakor void)
        const dir = vx >= 0 ? 1 : -1;
        const col = kind === 1 ? '#38bdf8' : kind === 8 ? '#fde047' : kind === 3 ? '#fb923c' : '#c084fc';
        ctx.translate(x, y);
        ctx.scale(dir, 1);
        ctx.strokeStyle = col;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.arc(-6, 0, r * 1.15, -1.05, 1.05);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(-4, 0, r * 1.15, -0.8, 0.8);
        ctx.stroke();
        if (parryable) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // Orbs & Star Spears (0=Arcane Orb, 4=Star Spear, 6=Reflected Orb, 9=Shatter Orb)
        const col = kind === 6 ? '#fde047' : kind === 9 ? '#38bdf8' : kind === 4 ? '#f472b6' : '#c084fc';
        const glow = ctx.createRadialGradient(x, y, 2, x, y, r * 1.8);
        glow.addColorStop(0, '#ffffff');
        glow.addColorStop(0.45, col);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (parryable) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r * (1.1 + Math.sin(tick * 0.35) * 0.15), 0, Math.PI * 2);
          ctx.stroke();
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
      const x = (snap[b + 1] / SCALE) * 2;
      const y = (snap[b + 2] / SCALE) * 2;
      const vx = snap[b + 3];
      const vy = snap[b + 4];
      const life = snap[b + 5];
      ctx.save();
      ctx.globalAlpha = Math.min(1, life / 14);
      ctx.strokeStyle = palette[kind] || '#ffffff';
      ctx.fillStyle = palette[kind] || '#ffffff';
      if (kind === 0 || kind === 7 || kind === 10) {
        // Directional metallic spark streak
        ctx.lineWidth = kind === 7 ? 3.5 : 2.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - vx * 0.25, y - vy * 0.25);
        ctx.stroke();
      } else if (kind === 11 || kind === 6) {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, (16 - life) * 1.4), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        const s = kind === 8 ? 5 : 4;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
      ctx.restore();
    }
  }

  _drawHitboxes(ctx, snap) {
    // Player Hurtbox (green)
    const px = (snap[32] / SCALE) * 2;
    const py = (snap[33] / SCALE) * 2;
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px - 14, py - 44, 28, 44);
    // Player Active Hitbox (cyan)
    if (snap[53] > 0 && snap[54] > 0) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.strokeStyle = '#38bdf8';
      ctx.fillRect((snap[51] / SCALE) * 2, (snap[52] / SCALE) * 2, (snap[53] / SCALE) * 2, (snap[54] / SCALE) * 2);
      ctx.strokeRect((snap[51] / SCALE) * 2, (snap[52] / SCALE) * 2, (snap[53] / SCALE) * 2, (snap[54] / SCALE) * 2);
    }
    // Boss Active Hitbox (gold = parryable, red = crimson)
    if (snap[71] > 0 && snap[74] > 0) {
      const crim = snap[71] === 2;
      ctx.fillStyle = crim ? 'rgba(239,68,68,0.28)' : 'rgba(250,204,21,0.28)';
      ctx.strokeStyle = crim ? '#ef4444' : '#facc15';
      ctx.fillRect((snap[72] / SCALE) * 2, (snap[73] / SCALE) * 2, (snap[74] / SCALE) * 2, (snap[75] / SCALE) * 2);
      ctx.strokeRect((snap[72] / SCALE) * 2, (snap[73] / SCALE) * 2, (snap[74] / SCALE) * 2, (snap[75] / SCALE) * 2);
    }
  }

  _drawDmgNums(ctx, snap) {
    const dc = snap[91];
    ctx.textAlign = 'center';
    for (let i = 0; i < dc; i++) {
      const b = 464 + i * 5;
      const x = (snap[b] / SCALE) * 2;
      const y = (snap[b + 1] / SCALE) * 2;
      const val = snap[b + 2];
      const kind = snap[b + 3];
      const life = snap[b + 4];
      ctx.save();
      ctx.globalAlpha = Math.min(1, life / 14);
      let txt = `${val}`;
      let col = '#e2e8f0';
      let size = 13;
      if (kind === 1) { txt = `PARRY x${val}`; col = '#fde047'; size = 14; }
      else if (kind === 2) { txt = `RIPOSTE ${val}!`; col = '#fef08a'; size = 17; }
      else if (kind === 3) { txt = `REFLECT ${val}!`; col = '#a7f3d0'; size = 15; }
      else if (kind === 4) { txt = `-1 HP`; col = '#f87171'; size = 13; }
      else if (kind === 5) { txt = `POSTURE BROKEN!`; col = '#fde047'; size = 16; }
      else if (kind === 6) { txt = `GUARD CRUSH!`; col = '#ef4444'; size = 15; }
      else if (kind === 7) { txt = `DEFLECT`; col = '#fb923c'; size = 13; }
      else if (kind === 8) { txt = `COUNTER ${val}!`; col = '#fde047'; size = 15; }
      else if (kind === 9) { txt = val > 0 ? `POGO ${val}` : `POGO!`; col = '#67e8f9'; size = 14; }
      else if (kind === 10) { txt = `SHATTER ${val}!`; col = '#7dd3fc'; size = 16; }
      else if (kind === 11) { txt = `WARD BLOCK!`; col = '#38bdf8'; size = 14; }
      else if (kind === 12) { txt = `${val}!`; col = '#bae6fd'; size = 15; }
      ctx.font = `900 ${size}px monospace`;
      ctx.fillStyle = '#090a12';
      ctx.fillText(txt, x + 1.5, y + 1.5);
      ctx.fillStyle = col;
      ctx.fillText(txt, x, y);
      ctx.restore();
    }
  }

  _drawHud(ctx, snap, meta, slowMo, info) {
    const hp = snap[39], maxHp = snap[40];
    const mana = snap[41], maxMana = snap[42];
    const counterWin = snap[48];
    const wardTimer = snap[49];
    const chargeT = snap[47];
    const bossHp = snap[65], bossMaxHp = snap[66];
    const bossPosture = snap[67], bossMaxPosture = snap[68];
    const bossPhase = snap[69];
    const bossArmor = snap[81];

    // TOP-LEFT: Player Soul Pips (HP) & Runic Mana Bar
    ctx.fillStyle = 'rgba(8, 10, 18, 0.72)';
    ctx.fillRect(14, 12, 178, 52);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 12, 178, 52);

    // HP Pips (6 diamonds)
    for (let i = 0; i < maxHp; i++) {
      const px = 28 + i * 24;
      const py = 27;
      ctx.beginPath();
      ctx.moveTo(px, py - 8); ctx.lineTo(px + 8, py); ctx.lineTo(px, py + 8); ctx.lineTo(px - 8, py);
      ctx.closePath();
      ctx.fillStyle = i < hp ? '#ef4444' : '#1e293b';
      ctx.fill();
      ctx.strokeStyle = i < hp ? '#fecaca' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Mana Bar + 4 Crystal Dividers (25 mana each; >=75 glows golden for ULT!)
    const ultReady = mana >= 75;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(22, 43, 160, 12);
    const mw = (mana / Math.max(1, maxMana)) * 160;
    const mg = ctx.createLinearGradient(22, 0, 182, 0);
    mg.addColorStop(0, ultReady ? '#f59e0b' : '#0284c7');
    mg.addColorStop(1, ultReady ? '#fef08a' : '#67e8f9');
    ctx.fillStyle = mg;
    ctx.fillRect(22, 43, mw, 12);
    ctx.strokeStyle = ultReady ? '#fde047' : '#38bdf8';
    ctx.lineWidth = 1;
    ctx.strokeRect(22, 43, 160, 12);
    for (let d = 1; d < 4; d++) {
      ctx.fillStyle = '#080a12';
      ctx.fillRect(22 + d * 40, 43, 2, 12);
    }

    // Active Player Status Pills under HP/Mana
    let pillX = 14;
    const drawPill = (label, bg, fg) => {
      ctx.font = 'bold 10px monospace';
      const tw = ctx.measureText(label).width + 10;
      ctx.fillStyle = bg;
      ctx.fillRect(pillX, 68, tw, 16);
      ctx.fillStyle = fg;
      ctx.textAlign = 'left';
      ctx.fillText(label, pillX + 5, 79);
      pillX += tw + 5;
    };
    if (ultReady) drawPill('[U] ULT READY', 'rgba(245,158,11,0.85)', '#111');
    if (wardTimer > 0) drawPill(`WARD ${(wardTimer / 60).toFixed(1)}s`, 'rgba(14,165,233,0.85)', '#fff');
    if (counterWin > 0) drawPill('FLASH COUNTER [J]', 'rgba(250,204,21,0.9)', '#111');
    if (chargeT >= 18) drawPill('CHARGED!', 'rgba(253,224,71,0.9)', '#111');
    if (slowMo) drawPill('SLOW-MO 50%', 'rgba(168,85,247,0.85)', '#fff');

    // TOP-RIGHT: Parry Streak + Combo Counter + Timing Feedback Readout
    ctx.textAlign = 'right';
    if (info.parryStreak > 0) {
      ctx.font = '900 13px monospace';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`PARRY STREAK x${info.parryStreak}`, W - 16, 26);
    }
    if (info.comboHits >= 2) {
      ctx.font = '900 13px monospace';
      ctx.fillStyle = '#67e8f9';
      ctx.fillText(`${info.comboHits} HIT COMBO · ${info.comboDmg} DMG`, W - 16, 44);
    }

    // Live Timing / Skill Feedback Badge
    if (info.fbTimer > 0 && info.fbKind > 0) {
      const fbMap = {
        1: [`PERFECT PARRY!`, '#fde047'],
        2: [`LATE DEFLECT (+${info.fbDelta}f) — 0 DMG`, '#fb923c'],
        3: [`EARLY PARRY (-${info.fbDelta}f)`, '#f87171'],
        4: [`FLASH COUNTER!`, '#fef08a'],
        5: [`POGO BOUNCE!`, '#67e8f9'],
        6: [`RUNIC ARMOR SHATTERED!`, '#7dd3fc'],
        7: [`SPELL REFLECTED!`, '#a7f3d0'],
        8: [`PHASE DASH!`, '#38bdf8'],
        9: [`AEGIS WARD BLOCKED!`, '#38bdf8'],
      };
      const entry = fbMap[info.fbKind];
      if (entry) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, info.fbTimer / 12);
        ctx.font = '900 12px monospace';
        const tw = ctx.measureText(entry[0]).width + 16;
        ctx.fillStyle = 'rgba(8, 10, 18, 0.85)';
        ctx.fillRect(W - 16 - tw, 54, tw, 20);
        ctx.strokeStyle = entry[1];
        ctx.lineWidth = 1.5;
        ctx.strokeRect(W - 16 - tw, 54, tw, 20);
        ctx.fillStyle = entry[1];
        ctx.textAlign = 'right';
        ctx.fillText(entry[0], W - 24, 68);
        ctx.restore();
      }
    }

    // DOJO GUIDED LESSON BANNER (Top Center, cleanly bounded between left & right HUD)
    if (info.bossIdx === 4) {
      const lesson = DOJO_LESSONS[Math.min(7, info.tutStep)];
      const bx = 200, bw = 240, bh = 64;
      ctx.fillStyle = 'rgba(10, 12, 20, 0.88)';
      ctx.fillRect(bx, 10, bw, bh);
      ctx.strokeStyle = info.tutBanner > 0 ? '#fde047' : '#10b981';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, 10, bw, bh);
      ctx.textAlign = 'center';
      ctx.font = '900 10px monospace';
      ctx.fillStyle = info.tutBanner > 0 ? '#fde047' : '#6ee7b7';
      const titleStr = info.dojoBeh === 0 ? lesson.title : 'DOJO CUSTOM DRILL';
      ctx.fillText(titleStr, bx + bw / 2, 24);
      ctx.font = '9.5px monospace';
      ctx.fillStyle = '#e2e8f0';
      if (info.dojoBeh === 0) {
        ctx.fillText(lesson.hint1, bx + bw / 2, 38);
        ctx.fillText(lesson.hint2, bx + bw / 2, 50);
      } else {
        ctx.fillText('Practice freely with custom dummy', bx + bw / 2, 38);
        ctx.fillText('[H] Hitboxes · [T] Slow-Mo 50%', bx + bw / 2, 50);
      }
      if (info.dojoBeh === 0 && info.tutGoal > 0) {
        const progTxt = `PROGRESS: ${info.tutProg} / ${info.tutGoal}`;
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 9.5px monospace';
        ctx.fillText(progTxt, bx + bw / 2, 65);
      }
    }

    // BOTTOM BOSS BAR (HP + Posture + Armor Pips)
    const barW = 420;
    const barX = (W - barW) / 2;
    const barY = H - 46;
    ctx.fillStyle = 'rgba(8, 10, 18, 0.82)';
    ctx.fillRect(barX - 10, barY - 18, barW + 20, 52);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 10, barY - 18, barW + 20, 52);

    ctx.textAlign = 'left';
    ctx.font = '900 11px monospace';
    ctx.fillStyle = meta.accent;
    ctx.fillText(meta.name + (bossPhase >= 2 ? '  [PHASE II]' : ''), barX, barY - 5);

    if (bossArmor > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dd3fc';
      ctx.fillText(`RUNIC ARMOR x${bossArmor}`, barX + barW, barY - 5);
    } else if (info.bossIdx < 4) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(`BOSS ${info.bossIdx + 1} / 4`, barX + barW, barY - 5);
    }

    // HP Bar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(barX, barY, barW, 11);
    const hpw = (bossHp / Math.max(1, bossMaxHp)) * barW;
    const hpg = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    hpg.addColorStop(0, '#991b1b');
    hpg.addColorStop(1, meta.accent);
    ctx.fillStyle = hpg;
    ctx.fillRect(barX, barY, hpw, 11);
    // 50% Phase II notch
    if (info.bossIdx < 4) {
      ctx.fillStyle = '#090a12';
      ctx.fillRect(barX + barW / 2 - 1, barY, 2, 11);
    }

    // Posture Bar (center-out Sekiro style!)
    ctx.fillStyle = '#111827';
    ctx.fillRect(barX, barY + 15, barW, 8);
    const pRatio = bossPosture / Math.max(1, bossMaxPosture);
    const pw = pRatio * barW;
    ctx.fillStyle = pRatio >= 0.8 ? '#fef08a' : '#f59e0b';
    ctx.fillRect(barX + (barW - pw) / 2, barY + 15, pw, 8);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.strokeRect(barX, barY + 15, barW, 8);
  }

  _drawBanner(ctx, title, subtitle, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(6, 8, 15, 0.78)';
    ctx.fillRect(0, H / 2 - 44, W, 88);
    ctx.fillStyle = color;
    ctx.fillRect(0, H / 2 - 44, W, 2);
    ctx.fillRect(0, H / 2 + 42, W, 2);
    ctx.textAlign = 'center';
    ctx.font = '900 24px monospace';
    ctx.fillStyle = color;
    ctx.fillText(title, W / 2, H / 2 - 4);
    ctx.font = 'bold 12px monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(subtitle, W / 2, H / 2 + 22);
    ctx.restore();
  }

  _drawResultScreen(ctx, win, rank, parries, maxStreak, dmgTaken, rushMode) {
    ctx.fillStyle = 'rgba(6, 8, 15, 0.82)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.font = '900 32px monospace';
    ctx.fillStyle = win ? '#fde047' : '#ef4444';
    ctx.fillText(win ? (rushMode === 1 ? 'GAUNTLET CONQUERED' : 'DUEL VICTORY') : 'FALLEN IN BATTLE', W / 2, 118);

    const ranks = ['C', 'B', 'A', 'S'];
    if (win) {
      ctx.font = '900 44px monospace';
      ctx.fillStyle = rank === 3 ? '#fef08a' : '#38bdf8';
      ctx.fillText(`RANK ${ranks[rank] || 'C'}`, W / 2, 174);
    }
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`PARRIES: ${parries}   ·   BEST STREAK: x${maxStreak}   ·   HITS TAKEN: ${dmgTaken}`, W / 2, 224);
    ctx.font = 'bold 13px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('PRESS [R] TO RETRY   ·   OR PICK ANY BOSS ABOVE', W / 2, 266);
  }
}
