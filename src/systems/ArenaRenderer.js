/**
 * ArenaRenderer.js
 * Bakes a Wizard-of-Legend style 16-bit Pixel Dungeon Sanctuary at 1:2 virtual resolution
 * (e.g. 480x320 drawn 2x crisp nearest-neighbor onto 960x640), featuring beveled stone
 * tiles, carved arcane floor rings, 2.5D oblique corner pillars/walls, wooden barrels,
 * crystal/ice clusters, and drifting golden-emerald pixel fireflies.
 */
const BIOME_DEFS = [
  {
    id: 'orc_cavern',
    name: 'ถ้ำโบราณสถานออร์ค',
    subtitle: 'เขตที่ 1 (เวฟ 1–10) • ถ้ำหินมอสโบราณกลางป่า',
    beamColor: '#84cc16',
    voidColor: '#0a100c',
    plazaColors: ['#29271e', '#2e2b21', '#25231b'],
    outerColors: ['#19241d', '#1d2b22', '#151f19'],
    plazaHi: '#3d3a2c',
    outerHi: '#27382d',
    mortar: '#0c140f',
    specklePlaza: '#4a5d3f',
    speckleOuter: '#2f4f38',
    ring1: '#4f5d47',
    ring1Dash: '#84cc16',
    ring2: '#444c3c',
    ring2Dash: '#fbbf24',
    ring3: '#28362c',
    ring4: '#202c24',
    runeA: '#fbbf24',
    runeB: '#38bdf8',
    wallTop: '#354236',
    wallTopHi: '#4a5c4b',
    wallFront: '#222c23',
    wallMortar: '#111712',
    wallTrim: '#4d7c3f',
    wallTrimHi: '#84cc16',
    crystal1: ['#38bdf8', '#e0f2fe'],
    crystal2: ['#84cc16', '#ecfccb'],
    moteColors: ['#bef264', '#fde047', '#6ee7b7'],
    moteRise: false
  },
  {
    id: 'lava_caldera',
    name: 'หุบเขาลาวาเพลิงมังกร',
    subtitle: 'เขตที่ 2 (เวฟ 11–20) • ปล่องภูเขาไฟเดือดพล่าน',
    beamColor: '#f97316',
    voidColor: '#140907',
    plazaColors: ['#2c1813', '#321b15', '#261410'],
    outerColors: ['#1d110e', '#221410', '#190e0b'],
    plazaHi: '#47251b',
    outerHi: '#331c16',
    mortar: '#0f0604',
    specklePlaza: '#7c2d12',
    speckleOuter: '#9a3412',
    ring1: '#7c2d12',
    ring1Dash: '#f97316',
    ring2: '#5c1d12',
    ring2Dash: '#fbbf24',
    ring3: '#3f1812',
    ring4: '#33140f',
    runeA: '#fde047',
    runeB: '#f97316',
    wallTop: '#3f221a',
    wallTopHi: '#572d22',
    wallFront: '#26130e',
    wallMortar: '#120705',
    wallTrim: '#ea580c',
    wallTrimHi: '#fde047',
    crystal1: ['#f97316', '#fef08a'],
    crystal2: ['#ef4444', '#fecaca'],
    moteColors: ['#fb923c', '#fde047', '#ef4444'],
    moteRise: true
  },
  {
    id: 'demon_citadel',
    name: 'ท้องพระโรงปราสาทจอมมาร',
    subtitle: 'เขตที่ 3 (เวฟ 21–30) • ป้อมปราการออบซิเดียนสีเลือด',
    beamColor: '#c084fc',
    voidColor: '#0e0714',
    plazaColors: ['#241533', '#2a183b', '#1f122b'],
    outerColors: ['#180e24', '#1d112b', '#140b1f'],
    plazaHi: '#3b2254',
    outerHi: '#2c1940',
    mortar: '#0a0510',
    specklePlaza: '#581c87',
    speckleOuter: '#4c1d95',
    ring1: '#6b21a8',
    ring1Dash: '#e11d48',
    ring2: '#4c1d95',
    ring2Dash: '#c89b54',
    ring3: '#3b1557',
    ring4: '#2d1042',
    runeA: '#e0b266',
    runeB: '#e11d48',
    wallTop: '#2e1a42',
    wallTopHi: '#452861',
    wallFront: '#1b0f29',
    wallMortar: '#0c0614',
    wallTrim: '#9e2a2b',
    wallTrimHi: '#e0b266',
    crystal1: ['#c084fc', '#f5d0fe'],
    crystal2: ['#e11d48', '#fecdd3'],
    moteColors: ['#c084fc', '#fb7185', '#e0b266'],
    moteRise: false
  },
  {
    id: 'astral_abyss',
    name: 'ห้วงมิติอเวจีคริสตัล',
    subtitle: 'เขตสุดท้าย (เวฟ 31+) • สมรภูมิไร้สิ้นสุดแห่งดวงดาว',
    beamColor: '#e879f9',
    voidColor: '#070818',
    plazaColors: ['#141b42', '#18214f', '#101638'],
    outerColors: ['#0c112b', '#101636', '#090d24'],
    plazaHi: '#243170',
    outerHi: '#192352',
    mortar: '#050714',
    specklePlaza: '#38bdf8',
    speckleOuter: '#6366f1',
    ring1: '#1d4ed8',
    ring1Dash: '#38bdf8',
    ring2: '#4338ca',
    ring2Dash: '#f472b6',
    ring3: '#1e2959',
    ring4: '#172047',
    runeA: '#38bdf8',
    runeB: '#f472b6',
    wallTop: '#1e2959',
    wallTopHi: '#31448c',
    wallFront: '#111838',
    wallMortar: '#06081a',
    wallTrim: '#38bdf8',
    wallTrimHi: '#f472b6',
    crystal1: ['#38bdf8', '#e0f2fe'],
    crystal2: ['#f472b6', '#fce7f3'],
    moteColors: ['#38bdf8', '#f472b6', '#ffffff'],
    moteRise: false
  }
];

export class ArenaRenderer {
  constructor(width = 960, height = 640, centerX = 480, centerY = 320) {
    this.width = width;
    this.height = height;
    this.centerX = centerX;
    this.centerY = centerY;
    this.vw = Math.ceil(width / 2);
    this.vh = Math.ceil(height / 2);
    this.vcx = Math.round(centerX / 2);
    this.vcy = Math.round(centerY / 2);
    this.bakedBiomes = new Map();
    this.biomeIndex = 0;
    this.prevBiomeIndex = 0;
    this.fadeStartTime = 0;
    this.fadeDuration = 500;

    // Fixed ambient pixel motes (colors adapt dynamically per biome)
    this.motes = [];
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: ((i * 107) % this.vw),
        y: ((i * 173) % this.vh),
        speed: 0.35 + (i % 5) * 0.16,
        phase: i * 0.85,
        colorIdx: i % 3
      });
    }
  }

  getBiomeForWave(waveNumber) {
    const w = Math.max(1, waveNumber || 1);
    return Math.min(BIOME_DEFS.length - 1, Math.floor((w - 1) / 10));
  }

  getBiomeInfo(index = this.biomeIndex) {
    return BIOME_DEFS[Math.max(0, Math.min(BIOME_DEFS.length - 1, index))] || BIOME_DEFS[0];
  }

  setBiome(index, crossfade = false) {
    const clamped = Math.max(0, Math.min(BIOME_DEFS.length - 1, index));
    if (crossfade && clamped !== this.biomeIndex) {
      this.prevBiomeIndex = this.biomeIndex;
      this.biomeIndex = clamped;
      this.fadeStartTime = performance.now();
    } else {
      this.biomeIndex = clamped;
      this.prevBiomeIndex = clamped;
      this.fadeStartTime = 0;
    }
  }

  _ensureBaked(biomeIdx = this.biomeIndex) {
    if (typeof document === 'undefined') return null;
    if (this.bakedBiomes.has(biomeIdx)) return this.bakedBiomes.get(biomeIdx);

    const b = this.getBiomeInfo(biomeIdx);
    const canvas = document.createElement('canvas');
    canvas.width = this.vw;
    canvas.height = this.vh;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    const w = this.vw;
    const h = this.vh;
    const cx = this.vcx;
    const cy = this.vcy;

    if (b.id === 'lava_caldera') {
      this._bakeLavaCaldera(ctx, w, h, cx, cy, b);
    } else if (b.id === 'demon_citadel') {
      this._bakeDemonCitadel(ctx, w, h, cx, cy, b);
    } else if (b.id === 'astral_abyss') {
      this._bakeAstralAbyss(ctx, w, h, cx, cy, b);
    } else {
      this._bakeOrcCavern(ctx, w, h, cx, cy, b);
    }

    // Soft Outer Vignette darkening for high character/spell contrast
    const vig = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.3, cx, cy, Math.max(w, h) * 0.7);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(4, 5, 10, 0.54)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    this.bakedBiomes.set(biomeIdx, canvas);
    return canvas;
  }

  _drawPixelRing(ctx, cx, cy, rad, color, dashStep = 0) {
    ctx.fillStyle = color;
    const steps = Math.max(60, Math.round(rad * 6));
    for (let i = 0; i < steps; i++) {
      if (dashStep > 0 && (i % dashStep) > dashStep * 0.65) continue;
      const a = (i / steps) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(a) * rad), Math.round(cy + Math.sin(a) * rad), 1, 1);
    }
  }

  _makeRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ── BIOME 1: ORC CAVERN (Organic Earth & Mossy Cobblestone, Natural Moss Clusters, Campfires, Barricades, Totems) ── */
  _bakeOrcCavern(ctx, w, h, cx, cy, b) {
    const rng = this._makeRng(104729);
    ctx.fillStyle = '#131c15';
    ctx.fillRect(0, 0, w, h);

    // Organic packed earth + irregular mossy cobblestone patches with wavy path edges
    const cell = 12;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const wobbleX = Math.sin(y * 0.045) * 9 + Math.cos(y * 0.09) * 4;
        const wobbleY = Math.cos(x * 0.04) * 8 + Math.sin(x * 0.085) * 4;
        const dist = Math.hypot(x + 6 - cx, y + 6 - cy);
        const isPath = Math.abs(x + 6 - (cx + wobbleX)) < 32
          || Math.abs(y + 6 - (cy + wobbleY)) < 26
          || dist + Math.sin(Math.atan2(y - cy, x - cx) * 5) * 7 < 94;

        const soilPalette = isPath ? ['#2a261c', '#2f2a20', '#242119'] : ['#162119', '#1b281e', '#131d16'];
        ctx.fillStyle = soilPalette[hash % soilPalette.length];
        ctx.fillRect(x, y, cell, cell);

        // Varied rounded cobblestones (irregular positions, sizes & shades)
        if (isPath && rng() < 0.62) {
          const ox = Math.floor(rng() * 5);
          const oy = Math.floor(rng() * 5);
          const sw = 5 + Math.floor(rng() * 6);
          const sh = 4 + Math.floor(rng() * 5);
          ctx.fillStyle = '#101511';
          ctx.fillRect(x + ox, y + oy + sh - 1, sw, 2);
          ctx.fillStyle = dist < 96 ? (rng() < 0.5 ? '#3a3629' : '#333025') : '#2e2b21';
          ctx.fillRect(x + ox, y + oy, sw, sh);
          ctx.fillStyle = '#4f4a3a';
          ctx.fillRect(x + ox + 1, y + oy, Math.max(2, sw - 2), 1);
        }
      }
    }

    // Organic asymmetrical moss patches (multi-blob clusters of varying sizes & shapes)
    for (let i = 0; i < 52; i++) {
      const mx = Math.floor(rng() * w);
      const my = Math.floor(rng() * h);
      const dist = Math.hypot(mx - cx, my - cy);
      if (dist < 62) continue; // Keep inner crystal dais clean
      const blobs = 4 + Math.floor(rng() * 8);
      for (let j = 0; j < blobs; j++) {
        const bx = mx + Math.round((rng() - 0.5) * 20);
        const by = my + Math.round((rng() - 0.5) * 16);
        const bw = 3 + Math.floor(rng() * 7);
        const bh = 2 + Math.floor(rng() * 5);
        ctx.fillStyle = '#1b3321';
        ctx.fillRect(bx - 1, by, bw + 2, bh + 1);
        ctx.fillStyle = rng() < 0.55 ? '#2f5634' : '#3d6b3c';
        ctx.fillRect(bx, by, bw, bh);
        if (rng() < 0.45) {
          ctx.fillStyle = rng() < 0.65 ? '#5b8f3d' : '#84cc16';
          ctx.fillRect(bx + Math.floor(rng() * Math.max(1, bw - 2)), by, 2, 1);
        }
      }
    }

    // Tiny scattered natural pebbles & dirt speckles
    for (let i = 0; i < 85; i++) {
      const px = Math.floor(rng() * w);
      const py = Math.floor(rng() * h);
      ctx.fillStyle = rng() < 0.5 ? '#474233' : '#1f2b22';
      ctx.fillRect(px, py, 1 + Math.floor(rng() * 2), 1 + Math.floor(rng() * 2));
    }

    // Carved ancient mossy stone circle in center
    this._drawPixelRing(ctx, cx, cy, 65, '#4c5944');
    this._drawPixelRing(ctx, cx, cy, 67, '#84cc16', 14);
    this._drawPixelRing(ctx, cx, cy, 112, '#3c4534', 10);

    // Unique Orc Cavern Props
    const drawBoulder = (bx, by, rad) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bx - rad, by + rad - 3, rad * 2 + 2, 5);
      ctx.fillStyle = '#242e26';
      ctx.fillRect(bx - rad, by - rad + 2, rad * 2, rad * 2 - 3);
      ctx.fillStyle = '#38463a';
      ctx.fillRect(bx - rad + 2, by - rad, rad * 2 - 4, rad);
      ctx.fillStyle = '#4d7c3f'; // Moss cap
      ctx.fillRect(bx - rad + 3, by - rad, rad * 2 - 6, 3);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(bx - rad + 4, by - rad, Math.max(2, rad - 3), 1);
    };

    const drawCampfire = (fx, fy) => {
      // Stone fire ring
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(fx - 9, fy - 4, 18, 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(fx - 8, fy - 3, 16, 8);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(fx - 6, fy - 2, 12, 6);
      // Crossed firewood logs
      ctx.fillStyle = '#78350f';
      ctx.fillRect(fx - 5, fy - 1, 10, 2);
      ctx.fillRect(fx - 4, fy + 1, 8, 2);
      // Warm pixel fire glow
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(fx - 4, fy - 6, 8, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(fx - 2, fy - 8, 5, 6);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(fx - 1, fy - 5, 2, 3);
    };

    const drawWoodenBarricade = (bx, by) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(bx - 12, by + 6, 26, 4);
      // Horizontal timber beam
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bx - 12, by, 24, 6);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(bx - 11, by + 1, 22, 3);
      // Sharpened stakes
      for (const sx of [-9, -3, 3, 9]) {
        ctx.fillStyle = '#92400e';
        ctx.fillRect(bx + sx, by - 5, 3, 12);
        ctx.fillStyle = '#d6d3d1';
        ctx.fillRect(bx + sx + 1, by - 7, 1, 3);
      }
    };

    const drawOrcTotem = (tx, ty) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(tx - 6, ty + 8, 12, 3);
      ctx.fillStyle = '#5c2d16';
      ctx.fillRect(tx - 2, ty - 14, 4, 24);
      ctx.fillStyle = '#9e2a2b'; // Tattered orc war banner
      ctx.fillRect(tx + 2, ty - 11, 8, 9);
      ctx.fillStyle = '#e2e8f0'; // Tiny skull emblem
      ctx.fillRect(tx - 3, ty - 16, 6, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(tx - 2, ty - 14, 1, 1);
      ctx.fillRect(tx + 1, ty - 14, 1, 1);
    };

    const drawGlowMushroom = (mx, my) => {
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(mx - 1, my, 2, 3);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(mx - 3, my - 2, 6, 3);
      ctx.fillStyle = '#bef264';
      ctx.fillRect(mx - 2, my - 2, 2, 1);
      ctx.fillRect(mx + 1, my - 1, 1, 1);
    };

    if (w >= 400 && h >= 260) {
      drawBoulder(22, 18, 13);
      drawBoulder(44, 12, 9);
      drawCampfire(54, 34);
      drawWoodenBarricade(34, 48);
      drawGlowMushroom(16, 38);
      drawGlowMushroom(23, 42);

      drawBoulder(w - 24, 18, 13);
      drawOrcTotem(w - 50, 28);
      drawWoodenBarricade(w - 42, 46);
      drawGlowMushroom(w - 20, 38);

      drawBoulder(22, h - 18, 12);
      drawOrcTotem(46, h - 22);
      drawGlowMushroom(34, h - 14);

      drawBoulder(w - 24, h - 18, 12);
      drawCampfire(w - 52, h - 26);
      drawGlowMushroom(w - 36, h - 12);
    }
  }

  /* ── BIOME 2: LAVA CALDERA (Fractured Basalt, Organic Corner Magma Pools, Branching Lava Fissures, Dragon Fossils) ── */
  _bakeLavaCaldera(ctx, w, h, cx, cy, b) {
    const rng = this._makeRng(224737);
    ctx.fillStyle = '#140907';
    ctx.fillRect(0, 0, w, h);

    // 1. Irregular volcanic basalt ground + organic wavy lava pools in 4 corners
    const cell = 8;
    for (let y = 0; y < h; y += cell) {
      for (let x = 0; x < w; x += cell) {
        const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
        const dist = Math.hypot(x + 4 - cx, y + 4 - cy);
        const shoreNoise = Math.sin(x * 0.08 + y * 0.05) * 9 + Math.cos(x * 0.04 - y * 0.09) * 6;
        const cornerDist = Math.min(
          Math.hypot(x, y),
          Math.hypot(w - x, y),
          Math.hypot(x, h - y),
          Math.hypot(w - x, h - y)
        ) + shoreNoise;

        if (cornerDist < 68) {
          ctx.fillStyle = cornerDist < 42 ? '#ea580c' : (cornerDist < 56 ? '#c2410c' : '#7c2d12');
          ctx.fillRect(x, y, cell, cell);
          if (cornerDist < 46 && rng() < 0.35) {
            ctx.fillStyle = rng() < 0.4 ? '#fde047' : '#fb923c';
            ctx.fillRect(x + Math.floor(rng() * 4), y + Math.floor(rng() * 4), 2 + Math.floor(rng() * 4), 2);
          }
          // Charred floating basalt crusts inside magma
          if (cornerDist > 26 && cornerDist < 52 && rng() < 0.09) {
            ctx.fillStyle = '#291510';
            ctx.fillRect(x + 1, y + 1, 5, 4);
          }
          continue;
        }

        const isPlaza = dist + Math.sin(x * 0.05) * 6 < 110;
        const cols = isPlaza ? ['#2c1813', '#331c16', '#24130f', '#291611'] : ['#1b100d', '#221410', '#160c0a', '#1f120e'];
        ctx.fillStyle = cols[hash % cols.length];
        ctx.fillRect(x, y, cell, cell);
      }
    }

    // 2. Jagged Dark Basalt Fracture Cracks (random-walk natural stone seams)
    for (let i = 0; i < 34; i++) {
      let fx = Math.floor(rng() * w);
      let fy = Math.floor(rng() * h);
      let angle = rng() * Math.PI * 2;
      const steps = 10 + Math.floor(rng() * 18);
      for (let s = 0; s < steps; s++) {
        const dist = Math.hypot(fx - cx, fy - cy);
        if (dist > 56 && fx > 4 && fx < w - 4 && fy > 4 && fy < h - 4) {
          ctx.fillStyle = '#0d0504';
          ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
          ctx.fillStyle = '#3b211a';
          ctx.fillRect(Math.round(fx), Math.round(fy) - 1, 1, 1);
        }
        angle += (rng() - 0.5) * 1.1;
        fx += Math.cos(angle) * 2.5;
        fy += Math.sin(angle) * 2.5;
      }
    }

    // 3. Organic Branching Glowing Magma Fissures (varied lengths, angles & forks!)
    const drawMagmaCrack = (startX, startY, initAngle, steps, canBranch) => {
      let fx = startX;
      let fy = startY;
      let angle = initAngle;
      for (let s = 0; s < steps; s++) {
        const dist = Math.hypot(fx - cx, fy - cy);
        if (dist < 70 || fx < 6 || fx > w - 6 || fy < 6 || fy > h - 6) break;
        const ix = Math.round(fx);
        const iy = Math.round(fy);
        // Dark scorched rim
        ctx.fillStyle = '#431407';
        ctx.fillRect(ix - 1, iy - 1, 4, 4);
        // Glowing orange magma vein
        ctx.fillStyle = s < steps * 0.7 ? '#ea580c' : '#9a3412';
        ctx.fillRect(ix, iy, 2, 2);
        // Occasional white-hot yellow molten hotspots
        if (rng() < 0.32) {
          ctx.fillStyle = rng() < 0.35 ? '#fef08a' : '#fb923c';
          ctx.fillRect(ix, iy, 1, 1);
        }
        // Organic fork branch
        if (canBranch && s > 4 && s < steps - 4 && rng() < 0.14) {
          const forkAngle = angle + (rng() < 0.5 ? 0.75 : -0.75);
          drawMagmaCrack(fx, fy, forkAngle, Math.max(4, Math.floor((steps - s) * 0.65)), false);
        }
        angle += (rng() - 0.5) * 0.95;
        fx += Math.cos(angle) * 2.4;
        fy += Math.sin(angle) * 2.4;
      }
    };

    for (let i = 0; i < 20; i++) {
      // Spawn fissures radiating organically from outer rock & near corners
      const side = i % 4;
      const sx = side === 0 ? 52 + rng() * 90 : side === 1 ? w - 52 - rng() * 90 : 30 + rng() * (w - 60);
      const sy = side === 2 ? 42 + rng() * 70 : side === 3 ? h - 42 - rng() * 70 : 25 + rng() * (h - 50);
      const ang = Math.atan2(cy - sy, cx - sx) + (rng() - 0.5) * 1.6;
      drawMagmaCrack(sx, sy, ang, 10 + Math.floor(rng() * 16), true);
    }

    // Scorched magma rune rings around center
    this._drawPixelRing(ctx, cx, cy, 64, '#7c2d12');
    this._drawPixelRing(ctx, cx, cy, 66, '#f97316', 10);
    this._drawPixelRing(ctx, cx, cy, 114, '#5c1d12');
    this._drawPixelRing(ctx, cx, cy, 116, '#fbbf24', 16);

    // Unique Lava Caldera Props: Dragon Ribcage Fossils, Obsidian Spires, Fire Braziers
    const drawDragonRibs = (rx, ry, flip = 1) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(rx - 14, ry + 6, 28, 4);
      for (let i = 0; i < 4; i++) {
        const bx = rx + (i - 1.5) * 7 * flip;
        ctx.fillStyle = '#a8a29e';
        ctx.fillRect(bx, ry - 8, 3, 15);
        ctx.fillStyle = '#e7e5e4';
        ctx.fillRect(bx + flip, ry - 11, 3, 5);
        ctx.fillRect(bx + 2 * flip, ry - 12, 2, 2);
      }
      // Spine bone connecting ribs
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(rx - 13, ry + 3, 26, 3);
    };

    const drawObsidianSpire = (sx, sy) => {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(sx - 6, sy + 2, 13, 4);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(sx - 5, sy - 10, 10, 13);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(sx - 3, sy - 16, 6, 18);
      ctx.fillStyle = '#f97316'; // Glowing lava vein up the spire
      ctx.fillRect(sx - 1, sy - 12, 2, 10);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 1, sy - 10, 1, 5);
    };

    const drawFireBrazier = (fx, fy) => {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(fx - 7, fy + 4, 14, 4);
      ctx.fillStyle = '#292524';
      ctx.fillRect(fx - 6, fy - 2, 12, 7);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(fx - 7, fy - 3, 14, 2);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(fx - 5, fy - 8, 10, 5);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(fx - 3, fy - 11, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(fx - 1, fy - 7, 2, 3);
    };

    if (w >= 400 && h >= 260) {
      drawObsidianSpire(78, 30);
      drawDragonRibs(96, 46, 1);
      drawFireBrazier(cx - 86, cy - 58);

      drawObsidianSpire(w - 78, 30);
      drawDragonRibs(w - 96, 46, -1);
      drawFireBrazier(cx + 86, cy - 58);

      drawObsidianSpire(78, h - 28);
      drawFireBrazier(cx - 86, cy + 58);

      drawObsidianSpire(w - 78, h - 28);
      drawFireBrazier(cx + 86, cy + 58);
    }
  }

  /* ── BIOME 3: DEMON CITADEL (Checkered Obsidian Marble, Royal Crimson Carpet, Gothic Pillars, Soul Candelabras) ── */
  _bakeDemonCitadel(ctx, w, h, cx, cy, b) {
    ctx.fillStyle = '#0e0714';
    ctx.fillRect(0, 0, w, h);

    // Polished checkerboard obsidian & amethyst marble tiles
    const tile = 16;
    for (let r = 0; r < Math.ceil(h / tile); r++) {
      for (let c = 0; c < Math.ceil(w / tile); c++) {
        const tx = c * tile;
        const ty = r * tile;
        const isDark = (r + c) % 2 === 0;
        ctx.fillStyle = isDark ? '#160d21' : '#241536';
        ctx.fillRect(tx, ty, tile, tile);
        ctx.fillStyle = isDark ? '#211430' : '#331f4a';
        ctx.fillRect(tx + 1, ty + 1, tile - 2, 1);
        ctx.fillStyle = '#0a0510';
        ctx.fillRect(tx, ty + tile - 1, tile, 1);
        ctx.fillRect(tx + tile - 1, ty, 1, tile);
      }
    }

    // Royal Crimson Carpet Cross-Aisles with Antique Gold Embroidery
    const carpetHalf = 16;
    ctx.fillStyle = '#4c0d14';
    ctx.fillRect(0, cy - carpetHalf, w, carpetHalf * 2);
    ctx.fillRect(cx - carpetHalf, 0, carpetHalf * 2, h);
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, cy - carpetHalf + 3, w, (carpetHalf - 3) * 2);
    ctx.fillRect(cx - carpetHalf + 3, 0, (carpetHalf - 3) * 2, h);
    ctx.fillStyle = '#c89b54';
    ctx.fillRect(0, cy - carpetHalf + 1, w, 1);
    ctx.fillRect(0, cy + carpetHalf - 2, w, 1);
    ctx.fillRect(cx - carpetHalf + 1, 0, 1, h);
    ctx.fillRect(cx + carpetHalf - 2, 0, 1, h);
    // Gold diamond runner motifs along the carpet
    for (let x = 16; x < w; x += 24) {
      if (Math.abs(x - cx) < 70) continue;
      ctx.fillRect(x, cy - 1, 2, 2);
    }
    for (let y = 16; y < h; y += 24) {
      if (Math.abs(y - cy) < 70) continue;
      ctx.fillRect(cx - 1, y, 2, 2);
    }

    // Ornate Citadel Throne Dais Rings
    this._drawPixelRing(ctx, cx, cy, 65, '#c89b54');
    this._drawPixelRing(ctx, cx, cy, 68, '#e11d48', 12);
    this._drawPixelRing(ctx, cx, cy, 114, '#581c87');

    // Unique Demon Citadel Props: Gothic Pillars with Crimson Banners & Violet Soul Candelabras
    const drawGothicPillar = (px, py) => {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(px - 10, py + 10, 20, 5);
      // Base pedestal
      ctx.fillStyle = '#2e1a42';
      ctx.fillRect(px - 9, py + 4, 18, 7);
      // Tall fluted column
      ctx.fillStyle = '#1b0f29';
      ctx.fillRect(px - 7, py - 20, 14, 25);
      ctx.fillStyle = '#3b2254';
      ctx.fillRect(px - 5, py - 19, 3, 23);
      ctx.fillRect(px + 2, py - 19, 3, 23);
      // Gold capital trim
      ctx.fillStyle = '#c89b54';
      ctx.fillRect(px - 9, py - 22, 18, 3);
      // Hanging crimson banner with gold crest
      ctx.fillStyle = '#9e2a2b';
      ctx.fillRect(px - 4, py - 14, 8, 14);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(px - 1, py - 10, 2, 5);
    };

    const drawSoulCandelabra = (sx, sy) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx - 6, sy + 5, 12, 3);
      ctx.fillStyle = '#c89b54';
      ctx.fillRect(sx - 4, sy + 3, 8, 2);
      ctx.fillRect(sx - 1, sy - 6, 2, 10);
      ctx.fillRect(sx - 6, sy - 6, 12, 2);
      // 3 eerie violet soul flames
      for (const ox of [-5, 0, 5]) {
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(sx + ox - 1, sy - 11, 3, 4);
        ctx.fillStyle = '#f5d0fe';
        ctx.fillRect(sx + ox, sy - 10, 1, 2);
      }
    };

    if (w >= 400 && h >= 260) {
      drawGothicPillar(46, 36);
      drawSoulCandelabra(74, 42);
      drawGothicPillar(w - 46, 36);
      drawSoulCandelabra(w - 74, 42);

      drawGothicPillar(46, h - 26);
      drawSoulCandelabra(74, h - 24);
      drawGothicPillar(w - 46, h - 26);
      drawSoulCandelabra(w - 74, h - 24);
    }
  }

  /* ── BIOME 4: ASTRAL ABYSS (Deep Starfield Space, Floating Crystal Island, Energy Bridges, Floating Runic Obelisks) ── */
  _bakeAstralAbyss(ctx, w, h, cx, cy, b) {
    // 1. Deep Cosmic Starfield & Nebula Void
    ctx.fillStyle = '#050614';
    ctx.fillRect(0, 0, w, h);

    // Soft nebula clouds in cosmic void
    const neb1 = ctx.createRadialGradient(w * 0.2, h * 0.22, 10, w * 0.2, h * 0.22, 120);
    neb1.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
    neb1.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, w, h);

    const neb2 = ctx.createRadialGradient(w * 0.82, h * 0.78, 10, w * 0.82, h * 0.78, 130);
    neb2.addColorStop(0, 'rgba(244, 114, 182, 0.2)');
    neb2.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, w, h);

    // Crisp background stars
    for (let i = 0; i < 120; i++) {
      const sx = ((i * 197 + 31) * 37) % w;
      const sy = ((i * 251 + 17) * 53) % h;
      ctx.fillStyle = i % 5 === 0 ? '#38bdf8' : (i % 7 === 0 ? '#f472b6' : '#e2e8f0');
      ctx.fillRect(sx, sy, i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }

    // 2. Glowing Astral Energy Bridges (4 cardinal walkways across the void!)
    const bridgeHalf = 22;
    ctx.fillStyle = '#111942';
    ctx.fillRect(0, cy - bridgeHalf, w, bridgeHalf * 2);
    ctx.fillRect(cx - bridgeHalf, 0, bridgeHalf * 2, h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, cy - bridgeHalf, w, 2);
    ctx.fillRect(0, cy + bridgeHalf - 2, w, 2);
    ctx.fillRect(cx - bridgeHalf, 0, 2, h);
    ctx.fillRect(cx + bridgeHalf - 2, 0, 2, h);

    // 3. Central Floating Octagonal Crystal Sanctuary Island
    const islandR = 128;
    const tile = 16;
    for (let y = 0; y < h; y += tile) {
      for (let x = 0; x < w; x += tile) {
        const dx = Math.abs(x + 8 - cx);
        const dy = Math.abs(y + 8 - cy);
        const octDist = Math.max(dx, dy, (dx + dy) * 0.72);
        if (octDist <= islandR) {
          const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0;
          ctx.fillStyle = octDist > islandR - 14 ? '#1e2b66' : (hash % 2 === 0 ? '#141c45' : '#182252');
          ctx.fillRect(x, y, tile, tile);
          ctx.fillStyle = '#2b3d8a';
          ctx.fillRect(x + 1, y + 1, tile - 2, 1);
          ctx.fillStyle = '#090d24';
          ctx.fillRect(x, y + tile - 1, tile, 1);
          ctx.fillRect(x + tile - 1, y, 1, tile);
        }
      }
    }

    // Astrolabe Constellation Rings on the floating island
    this._drawPixelRing(ctx, cx, cy, 66, '#38bdf8');
    this._drawPixelRing(ctx, cx, cy, 69, '#f472b6', 14);
    this._drawPixelRing(ctx, cx, cy, 118, '#6366f1', 10);

    // Unique Astral Props: Floating Runic Obelisks & Dimensional Rifts in the outer void
    const drawFloatingObelisk = (ox, oy) => {
      // Hover shadow far below obelisk
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.fillRect(ox - 7, oy + 12, 14, 3);
      // Floating crystal pillar
      ctx.fillStyle = '#1e2959';
      ctx.fillRect(ox - 6, oy - 16, 12, 22);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox - 4, oy - 20, 8, 4);
      ctx.fillRect(ox - 1, oy - 12, 2, 12);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(ox - 2, oy - 8, 4, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox - 1, oy - 19, 2, 2);
    };

    const drawVoidRift = (rx, ry) => {
      ctx.fillStyle = 'rgba(244, 114, 182, 0.32)';
      ctx.fillRect(rx - 10, ry - 4, 20, 8);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(rx - 7, ry - 2, 14, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 4, ry - 1, 8, 2);
    };

    if (w >= 400 && h >= 260) {
      drawFloatingObelisk(56, 44);
      drawVoidRift(104, 28);
      drawFloatingObelisk(w - 56, 44);
      drawVoidRift(w - 104, 28);

      drawFloatingObelisk(56, h - 40);
      drawVoidRift(104, h - 24);
      drawFloatingObelisk(w - 56, h - 40);
      drawVoidRift(w - 104, h - 24);
    }
  }

  drawBackground(ctx, now = 0) {
    const curBaked = this._ensureBaked(this.biomeIndex);
    const b = this.getBiomeInfo(this.biomeIndex);
    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.fadeStartTime > 0 && this.prevBiomeIndex !== this.biomeIndex) {
      const p = Math.min(1, Math.max(0, (now - this.fadeStartTime) / this.fadeDuration));
      const prevBaked = this._ensureBaked(this.prevBiomeIndex);
      if (prevBaked) ctx.drawImage(prevBaked, 0, 0, this.width, this.height);
      if (curBaked) {
        ctx.globalAlpha = p;
        ctx.drawImage(curBaked, 0, 0, this.width, this.height);
        ctx.globalAlpha = 1;
      }
      if (p >= 1) {
        this.prevBiomeIndex = this.biomeIndex;
        this.fadeStartTime = 0;
      }
    } else if (curBaked) {
      ctx.drawImage(curBaked, 0, 0, this.width, this.height);
    } else {
      ctx.fillStyle = b.voidColor;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    // Ambient Biome Motes (fireflies / rising lava embers / violet wisps / astral stars)
    const t = now * 0.0016;
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i];
      const mx = Math.round((m.x + Math.sin(t * m.speed + m.phase) * 10 + this.vw) % this.vw) * 2;
      const rawY = b.moteRise
        ? ((m.y - t * m.speed * 18) % this.vh + this.vh) % this.vh
        : (m.y + Math.cos(t * m.speed * 0.8 + m.phase) * 8 + this.vh) % this.vh;
      const my = Math.round(rawY) * 2;
      const alpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.8 + m.phase));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = b.moteColors[m.colorIdx % b.moteColors.length];
      ctx.fillRect(mx, my, 2, 2);
      if (alpha > 0.72) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(mx, my, 2, 2);
      }
    }
    ctx.restore();
  }
}
