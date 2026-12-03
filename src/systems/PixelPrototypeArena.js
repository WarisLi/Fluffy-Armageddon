import { SpriteCache } from './SpriteCache.js';
import { ArenaRenderer } from './ArenaRenderer.js';
import { paintAnimalSprite, paintEnemySprite } from '../config/PixelSprites.js';
import { EnemiesData } from '../config/EnemiesData.js';
import { WeaponsData } from '../config/WeaponsData.js';

/**
 * PixelPrototypeArena.js
 * True 480x320 -> 960x640 (2x Integer-Scaled) Wizard-of-Legend Pixel Art Prototype
 * running inside Showcase so the user can inspect sprite fidelity, tilemap,
 * army formations, bright pixel spells, hit-flash, Y-sorting, and 60 FPS caching.
 */
export class PixelPrototypeArena {
  constructor(canvas, onPlaySfx = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onPlaySfx = onPlaySfx;
    this.vw = 480;
    this.vh = 320;
    this.cx = 240;
    this.cy = 160;

    // Virtual 1:1 pixel buffer (480x320) scaled crisply 2x to 960x640
    this.vCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (this.vCanvas) {
      this.vCanvas.width = this.vw;
      this.vCanvas.height = this.vh;
      this.vctx = this.vCanvas.getContext('2d');
      this.vctx.imageSmoothingEnabled = false;
    }

    // Reuse ArenaRenderer at 480x320 virtual scale (drawBackground blits 2x cleanly)
    this.arenaBg = new ArenaRenderer(960, 640, 480, 320);

    this.paused = false;
    this.autoWave = true;
    this.autoFire = false;
    this.perksEnabled = false;
    this.autoWaveTimer = 1.5;
    this._lastKillSfxAt = 0;
    this._lastCoinSfxAt = 0;

    this.enemies = [];
    this.projectiles = [];
    this.beams = [];
    this.lightnings = [];
    this.puddles = [];
    this.particles = [];
    this.coins = [];
    this.magicCircles = [];
    this.groundCracks = [];
    this.chestQte = { active: false };

    // Stats for HUD badge
    this.fps = 60;
    this.frameCounter = 0;
    this.fpsTimer = 0;
    this.kills = 0;

    this.guardians = this._createGuardians();
    this.spawnArmyWave(42);
  }

  _createGuardians() {
    const keys = ['duck', 'penguin', 'capybara', 'hamster', 'shiba', 'cat', 'raccoon', 'monkey', 'fox', 'unicorn'];
    const radius = 48;
    return keys.map((key, i) => {
      const wDef = WeaponsData[key] || {};
      const a = (i * Math.PI * 2) / keys.length - Math.PI / 2;
      return {
        key,
        x: Math.round(this.cx + Math.cos(a) * radius),
        y: Math.round(this.cy + Math.sin(a) * radius),
        facingLeft: Math.cos(a) < 0,
        cooldown: Math.max(0.38, Math.min(2.4, wDef.fireRate || wDef.cooldown || 1.2)),
        damage: wDef.damage || wDef.passiveDamage || 25,
        timer: i * 0.18
      };
    });
  }

  _getAnimalSprite(key) {
    return SpriteCache.getOrBakePixel(`proto:animal64:${key}`, 32, 4, (ctx, phase) => {
      paintAnimalSprite(ctx, key, phase);
    });
  }

  _getEnemySprite(key, bossPhase = 1) {
    const cacheKey = key === 'demon_lord' ? `proto:enemy64:${key}:p${bossPhase}` : `proto:enemy64:${key}`;
    return SpriteCache.getOrBakePixel(cacheKey, 32, 4, (ctx, phase) => {
      paintEnemySprite(ctx, key, phase, bossPhase);
    });
  }

  spawnSquad(typeKey, count, side = -1, formation = 'line') {
    const eDef = EnemiesData[typeKey] || EnemiesData.goblin_swarm;
    const isBoss = !!eDef.isBoss;
    const stats = {
      hp: isBoss ? Math.round(eDef.hp * 0.22) : Math.round(eDef.hp * 0.85),
      speed: Math.max(12, Math.round(eDef.speed * 0.62)),
      radius: Math.max(6, Math.round(eDef.radius * 0.55)),
      armor: Math.max(0, Math.round((eDef.armor || 0) * 0.6)),
      coins: Math.max(1, Math.round((eDef.scrapValue || 2) * 0.5)),
      isBoss
    };

    if (typeKey === 'risen_skeleton' || formation === 'ring') {
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        if (this.enemies.length >= 240) break;
        const a = baseAngle + (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const dist = 78 + Math.random() * 38;
        this.enemies.push({
          typeKey,
          x: this.cx + Math.cos(a) * dist,
          y: this.cy + Math.sin(a) * dist,
          hp: stats.hp,
          maxHp: stats.hp,
          speed: stats.speed,
          radius: stats.radius,
          armor: stats.armor,
          coins: stats.coins,
          isBoss: stats.isBoss,
          bossPhase: 1,
          facingLeft: Math.cos(a) > 0,
          flashTimer: 0,
          stunTimer: 0.7,
          animOffset: Math.random() * 4,
          active: true
        });
      }
      return;
    }

    const s = side >= 0 ? side : (Math.random() < 0.75 ? (Math.random() < 0.5 ? 1 : 3) : (Math.random() < 0.5 ? 0 : 2));

    // Anchor along walkable dungeon entry corridors
    let baseX = 0;
    let baseY = 0;
    let perpX = 0;
    let perpY = 0;
    let dirX = 0;
    let dirY = 0;

    if (s === 0) { // North corridor (between x=120..360)
      baseX = 140 + Math.random() * 200;
      baseY = -12;
      perpX = 1; perpY = 0; dirX = 0; dirY = -1;
    } else if (s === 1) { // East corridor (between y=60..260)
      baseX = this.vw + 12;
      baseY = 65 + Math.random() * 190;
      perpX = 0; perpY = 1; dirX = 1; dirY = 0;
    } else if (s === 2) { // South corridor
      baseX = 140 + Math.random() * 200;
      baseY = this.vh + 12;
      perpX = 1; perpY = 0; dirX = 0; dirY = 1;
    } else { // West corridor
      baseX = -12;
      baseY = 65 + Math.random() * 190;
      perpX = 0; perpY = 1; dirX = -1; dirY = 0;
    }

    const cols = Math.min(7, Math.max(3, Math.ceil(Math.sqrt(count))));
    const spacing = stats.radius * 2.1 + 3;

    for (let i = 0; i < count; i++) {
      if (this.enemies.length >= 220) break;
      const col = (i % cols) - (cols - 1) / 2;
      const row = Math.floor(i / cols);
      const wedgeOffset = formation === 'wedge' ? Math.abs(col) * spacing * 0.65 : 0;

      const ex = baseX + perpX * col * spacing + dirX * (row * spacing + wedgeOffset) + (Math.random() - 0.5) * 6;
      const ey = baseY + perpY * col * spacing + dirY * (row * spacing + wedgeOffset) + (Math.random() - 0.5) * 6;

      this.enemies.push({
        typeKey,
        x: ex,
        y: ey,
        vx: 0,
        vy: 0,
        hp: stats.hp,
        maxHp: stats.hp,
        speed: stats.speed,
        radius: stats.radius,
        armor: stats.armor,
        coins: stats.coins,
        isBoss: !!stats.isBoss,
        bossPhase: ((i % 3) + 1),
        facingLeft: ex > this.cx,
        flashTimer: 0,
        stunTimer: 0,
        frameOffset: Math.random() * 4,
        active: true
      });
    }
  }

  spawnArmyWave(totalSize = 55) {
    const goblins = Math.max(10, Math.round(totalSize * 0.48));
    const knights = Math.max(4, Math.round(totalSize * 0.22));
    const mages = Math.max(3, Math.round(totalSize * 0.14));
    const imps = Math.max(2, Math.round(totalSize * 0.1));
    const golems = Math.max(1, Math.round(totalSize * 0.06));

    this.spawnSquad('goblin_swarm', Math.ceil(goblins / 2), 1, 'line');
    this.spawnSquad('goblin_swarm', Math.floor(goblins / 2), 3, 'line');
    this.spawnSquad('shield_orc', Math.ceil(knights / 2), 1, 'wedge');
    this.spawnSquad('shield_orc', Math.floor(knights / 2), 3, 'wedge');
    this.spawnSquad('skeleton_mage', mages, 0, 'line');
    this.spawnSquad('shadow_saboteur', imps, 2, 'wedge');
    this.spawnSquad('armored_golem', golems, Math.random() > 0.5 ? 1 : 3, 'line');
  }

  _playSfx(name) {
    if (this.onPlaySfx) this.onPlaySfx(name);
  }

  spawnBossPair() {
    this._playSfx('dragon_roar');
    this.spawnSquad('crimson_dragon', 1, 1, 'line');
    this.spawnSquad('demon_lord', 1, 3, 'line');
    this.spawnSquad('imp_carrier', 2, 0, 'line');
  }

  fireUnit(key) {
    const g = this.guardians.find(item => item.key === key);
    if (!g) return;
    if (this.enemies.filter(e => e.active).length < 3) {
      this.spawnSquad('goblin_swarm', 8, 1, 'line');
      this.spawnSquad('shield_orc', 3, 3, 'wedge');
    }
    this._fireGuardian(g, true);
  }

  triggerArcaneNova() {
    this.guardians.forEach((g, idx) => {
      setTimeout(() => this.fireUnit(g.key), idx * 75);
    });
  }

  _emitPixelParticles(x, y, color, count = 6, speed = 75) {
    if (this.particles.length >= 260) return;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: i % 2 === 0 ? 2 : 1,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44
      });
    }
  }

  _damageEnemy(e, dmg, color = '#38bdf8') {
    if (!e.active) return;
    e.hp -= Math.max(1, dmg - e.armor);
    e.flashTimer = 0.08;
    this._emitPixelParticles(e.x, e.y - 3, color, 4, 65);
    if (e.hp <= 0) {
      e.active = false;
      this.kills++;
      const now = performance.now();
      if (now - this._lastKillSfxAt > 90) {
        this._lastKillSfxAt = now;
        this._playSfx('explosion');
      }
      this._emitPixelParticles(e.x, e.y - 4, color, e.isBoss ? 18 : 7, 95);
      // Spawn crisp pixel gold coins flying to central crystal
      const cCount = Math.min(e.isBoss ? 6 : 2, Math.max(0, 70 - this.coins.length));
      for (let i = 0; i < cCount; i++) {
        const a = Math.random() * Math.PI * 2;
        this.coins.push({
          x: e.x, y: e.y,
          vx: Math.cos(a) * 55, vy: Math.sin(a) * 55,
          age: 0, speed: 0
        });
      }
    }
  }

  _fireGuardian(g, playSound = false) {
    const active = this.enemies.filter(e => e.active);
    if (active.length === 0) return;

    // Pick closest enemy (or highest HP for Shiba)
    let target = active[0];
    let bestScore = -Infinity;
    for (const e of active) {
      const d = Math.hypot(e.x - g.x, e.y - g.y);
      const score = g.key === 'shiba' ? (e.hp * 2 - d * 0.2) : -d;
      if (score > bestScore) {
        bestScore = score;
        target = e;
      }
    }

    const angle = Math.atan2(target.y - g.y, target.x - g.x);
    g.facingLeft = Math.cos(angle) < 0;

    const sfxMap = {
      duck: 'duck_quack',
      penguin: 'penguin_slide',
      shiba: 'shiba_bark',
      capybara: 'capybara_splash',
      hamster: 'hamster_squeak',
      cat: 'cat_buff',
      raccoon: 'raccoon_debuff',
      monkey: 'monkey_drum',
      fox: 'fox_meteor',
      unicorn: 'unicorn_blast'
    };
    if (playSound && sfxMap[g.key]) {
      this._playSfx(sfxMap[g.key]);
    }

    if (g.key === 'duck') {
      // Sonic Horn Wave Bolt from brass megaphone bell (sprite x=+24, y=-13.4 at scale 0.5, offset y=-5)
      const dir = g.facingLeft ? -1 : 1;
      const sx = g.x + dir * 12;
      const sy = g.y - 11.5;
      const angles = this.perksEnabled ? [angle, angle + 0.16, angle - 0.16] : [angle];
      for (let i = 0; i < angles.length; i++) {
        this.projectiles.push({
          type: this.perksEnabled ? 'pierce_lance' : 'slash',
          x: sx, y: sy,
          vx: Math.cos(angles[i]) * 280, vy: Math.sin(angles[i]) * 280,
          angle: angles[i],
          damage: i === 0 ? 24 : 14,
          life: 0.9,
          pierce: this.perksEnabled ? 3 : 2,
          hitSet: new Set()
        });
      }
      this._emitPixelParticles(sx, sy, this.perksEnabled ? '#fde047' : '#38bdf8', 5, 50);
    } else if (g.key === 'penguin') {
      // Frost Snowball Burst from Penguin's outstretched hand (sprite x=+20.5, y=+2.5 at scale 0.5, offset y=-5)
      const dir = g.facingLeft ? -1 : 1;
      const hx = g.x + dir * 10.5;
      const hy = g.y - 3.8;
      g.novaCount = (g.novaCount || 0) + 1;
      const isNova = this.perksEnabled && (g.novaCount % 4 === 0);
      const count = isNova ? 18 : 9;
      const span = isNova ? Math.PI * 2 : 1.7;
      const sx = isNova ? g.x : hx;
      const sy = isNova ? g.y - 4 : hy;
      for (let i = 0; i < count; i++) {
        const pa = angle - span / 2 + (i / Math.max(1, count - (isNova ? 0 : 1))) * span + (Math.random() - 0.5) * 0.08;
        this.projectiles.push({
          type: 'ice',
          x: sx, y: sy,
          vx: Math.cos(pa) * (210 + Math.random() * 50),
          vy: Math.sin(pa) * (210 + Math.random() * 50),
          angle: pa, damage: 18, life: 0.58, pierce: 1, hitSet: new Set()
        });
      }
      if (isNova) {
        this.magicCircles.push({ x: g.x, y: g.y, r: 28, points: 6, color: '#38bdf8', accent: '#ffffff', life: 1.15, maxLife: 1.15, spin: 1.4 });
      }
      if (this.perksEnabled) {
        this.projectiles.push({
          type: 'mackerel',
          x: hx, y: hy,
          vx: Math.cos(angle) * 260, vy: Math.sin(angle) * 260,
          angle, damage: 42, life: 0.72, pierce: 3, radius: 7, hitSet: new Set()
        });
      }
      this._emitPixelParticles(hx, hy, '#bae6fd', isNova ? 16 : 8, 90);
    } else if (g.key === 'shiba') {
      if (!g.charging) {
        g.charging = true;
        g.chargeTimer = 0.42;
        g.chargeAngle = angle;
        return;
      }
      // Radiant White-Gold Piercing Beam fired directly from Shiba's open mouth
      const fireAng = g.chargeAngle ?? angle;
      const dir = Math.cos(fireAng) < 0 ? -1 : 1;
      const mx = g.x + dir * 2;
      const my = g.y - 8;
      const ex = mx + Math.cos(fireAng) * 320;
      const ey = my + Math.sin(fireAng) * 320;
      this.beams.push({ x1: mx, y1: my, x2: ex, y2: ey, life: 0.85, maxLife: 0.85, wide: this.perksEnabled });
      const l2 = (ex - mx) ** 2 + (ey - my) ** 2;
      const hitW = this.perksEnabled ? 16 : 9;
      for (const e of active) {
        let t = ((e.x - mx) * (ex - mx) + (e.y - my) * (ey - my)) / l2;
        t = Math.max(0, Math.min(1, t));
        const dist = Math.hypot(e.x - (mx + t * (ex - mx)), e.y - (my + t * (ey - my)));
        if (dist <= e.radius + hitW) {
          this._damageEnemy(e, 140, '#fde047');
        }
      }
    } else if (g.key === 'capybara') {
      // Lobbed Yuzu Onsen Ring
      const dist = Math.hypot(target.x - g.x, target.y - g.y);
      this.projectiles.push({
        type: 'yuzu',
        sx: g.x, sy: g.y - 6, tx: target.x, ty: target.y,
        x: g.x, y: g.y - 6, z: 0,
        elapsed: 0, dur: Math.max(0.25, dist / 180),
        cluster: this.perksEnabled,
        steam: this.perksEnabled
      });
    } else if (g.key === 'hamster') {
      // Jagged Chain Lightning (6 hops, or 10 hops + static burst when perks enabled)
      const hits = [target];
      let cur = target;
      const maxHops = this.perksEnabled ? 9 : 5;
      const hopRange = this.perksEnabled ? 105 : 75;
      for (let hop = 0; hop < maxHops; hop++) {
        let next = null;
        let bestD = hopRange;
        for (const cand of active) {
          if (hits.includes(cand)) continue;
          const d = Math.hypot(cand.x - cur.x, cand.y - cur.y);
          if (d < bestD) { bestD = d; next = cand; }
        }
        if (!next) break;
        hits.push(next);
        cur = next;
      }
      const pts = [{ x: g.x, y: g.y - 4 }, ...hits.map(h => ({ x: h.x, y: h.y - 4 }))];
      this.lightnings.push({ pts, life: 0.24, maxLife: 0.24, gold: this.perksEnabled });
      if (this.perksEnabled) {
        // Jagged golden-violet circular lightning aura around primary target (not a magic circle)
        const ringPts = [];
        for (let rIdx = 0; rIdx <= 12; rIdx++) {
          const ra = (rIdx / 12) * Math.PI * 2;
          const rr = 34 + (rIdx % 2 === 0 ? 4 : -4);
          ringPts.push({ x: target.x + Math.cos(ra) * rr, y: target.y + Math.sin(ra) * rr });
        }
        this.lightnings.push({ pts: ringPts, life: 0.28, maxLife: 0.28, gold: true });
      }
      for (const h of hits) {
        h.stunTimer = this.perksEnabled ? 0.85 : 0.45;
        this._damageEnemy(h, 32, '#c084fc');
      }
    } else if (g.key === 'cat') {
      // Lucky Maneki Cat: Gold coin bolt + Golden Sanctuary Magic Circle
      this.projectiles.push({
        type: 'slash',
        x: g.x, y: g.y - 4,
        vx: Math.cos(angle) * 260, vy: Math.sin(angle) * 260,
        angle, damage: 28, life: 0.9, pierce: 2, hitSet: new Set()
      });
      this.magicCircles.push({ x: this.cx, y: this.cy, r: 68, points: 8, color: '#fde047', accent: '#fbbf24', life: 1.1, maxLife: 1.1, spin: 1.5 });
      this._emitPixelParticles(g.x, g.y - 4, '#fde047', 10, 80);
    } else if (g.key === 'raccoon') {
      // Hex Witch Raccoon: AoE hex slow + Cursed Violet-Emerald Magic Circle
      this.magicCircles.push({ x: target.x, y: target.y, r: 58, points: 6, color: '#a855f7', accent: '#4ade80', life: 1.1, maxLife: 1.1, spin: -1.6 });
      this._emitPixelParticles(target.x, target.y, '#a855f7', 14, 100);
      for (const e of active) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= 68) {
          this._damageEnemy(e, 38, '#a855f7');
        }
      }
    } else if (g.key === 'monkey') {
      // Bongo Monkey: Radial drum shockwave pushback around crystal (double echo ring when perks enabled)
      this._emitPixelParticles(this.cx, this.cy, '#f97316', 18, 130);
      this.magicCircles.push({ x: this.cx, y: this.cy, r: 95, points: 8, color: '#fb923c', accent: '#fde047', life: 0.65, maxLife: 0.65, spin: 2.0 });
      if (this.perksEnabled) {
        this.magicCircles.push({ x: this.cx, y: this.cy, r: 125, points: 8, color: '#fde047', accent: '#fb7185', life: 0.80, maxLife: 0.80, spin: -2.0 });
      }
      const maxR = this.perksEnabled ? 155 : 125;
      for (const e of active) {
        const dx = e.x - this.cx;
        const dy = e.y - this.cy;
        const d = Math.hypot(dx, dy);
        if (d <= maxR) {
          this._damageEnemy(e, this.perksEnabled ? 65 : 45, '#fb923c');
          if (this.perksEnabled) e.stunTimer = Math.max(e.stunTimer || 0, 0.9);
          if (d > 1) {
            e.x += (dx / d) * (this.perksEnabled ? 26 : 18);
            e.y += (dy / d) * (this.perksEnabled ? 26 : 18);
          }
        }
      }
    } else if (g.key === 'fox') {
      // Pyro Kitsune: Magic Circle -> Starfall meteor strike + ground crater (+ 9-way spirit bolts & fire pool when perks enabled!)
      const rad = this.perksEnabled ? 74 : 58;
      this.magicCircles.push({ x: target.x, y: target.y, r: this.perksEnabled ? 46 : 34, points: 6, color: '#fb7185', accent: '#fde047', life: 0.9, maxLife: 0.9, spin: 2.2 });
      this.groundCracks.push({
        x: Math.round(target.x), y: Math.round(target.y),
        ex: Math.round(target.x + 12), ey: Math.round(target.y + 8),
        angle: 0.6, width: 22, life: 2.4, maxLife: 2.4, isCrater: true
      });
      this._emitPixelParticles(target.x, target.y, '#fb7185', 20, 140);
      this._emitPixelParticles(target.x, target.y, '#fde047', 10, 90);
      for (const e of active) {
        if (Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          this._damageEnemy(e, 95, '#fb7185');
        }
      }
      if (this.perksEnabled) {
        this.puddles.push({ x: target.x, y: target.y, r: 36, life: 3.0, maxLife: 3.0, tick: 0, foxfire: true });
        for (let i = 0; i < 9; i++) {
          const ba = (i / 9) * Math.PI * 2;
          this.projectiles.push({
            type: 'fox_bolt',
            x: target.x, y: target.y,
            vx: Math.cos(ba) * 210, vy: Math.sin(ba) * 210,
            angle: ba, damage: 36, life: 0.75, pierce: 1, hitSet: new Set()
          });
        }
      }
    } else if (g.key === 'unicorn') {
      // Prism Unicorn: Giant Charged Rainbow Prism Orb (pierces through up to 20 enemies at max charge!)
      this.projectiles.push({
        type: 'prism_orb',
        x: g.x, y: g.y - 4,
        vx: Math.cos(angle) * 195,
        vy: Math.sin(angle) * 195,
        angle, damage: 160, life: 1.8, pierce: 20, radius: 10,
        shatterOnEnd: this.perksEnabled,
        trailPerk: this.perksEnabled,
        hitSet: new Set()
      });
      this._emitPixelParticles(g.x, g.y - 4, '#f472b6', 10, 80);
    }
  }

  startUnicornCharge() {
    const g = this.guardians.find((u) => u.key === 'unicorn');
    if (!g || g.holdCharging) return;
    g.holdCharging = true;
    g.holdTime = 0;
    g.holdSoundTimer = 0;
    g.holdFullNotified = false;
    this._playSfx('unicorn_charge');
  }

  releaseUnicornCharge() {
    const g = this.guardians.find((u) => u.key === 'unicorn');
    if (!g || !g.holdCharging) return;
    const held = g.holdTime || 0;
    const maxCharge = this.perksEnabled ? 1.3 : 2.0;
    const ratio = Math.min(1.0, Math.max(0.15, held / maxCharge));
    g.holdCharging = false;
    g.holdTime = 0;

    const active = this.enemies.filter((e) => e.active);
    let target = active[0];
    if (target) {
      let bestD = Infinity;
      for (const e of active) {
        const d = Math.hypot(e.x - g.x, e.y - g.y);
        if (d < bestD) { bestD = d; target = e; }
      }
    }
    const angle = target ? Math.atan2(target.y - g.y, target.x - g.x) : 0;
    g.facingLeft = Math.cos(angle) < 0;
    const isMax = ratio >= 0.92;
    const radius = Math.round(5 + ratio * 7);
    const speed = 150 + ratio * 90;
    const damage = Math.round(65 + ratio * 220);

    this.projectiles.push({
      type: 'prism_orb',
      x: g.x, y: g.y - 4,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      angle, damage, life: 1.9,
      pierce: isMax ? 20 : 10,
      radius,
      shatterOnEnd: this.perksEnabled,
      trailPerk: this.perksEnabled,
      hitSet: new Set()
    });
    this._playSfx('unicorn_blast');
    this._emitPixelParticles(g.x, g.y - 4, '#f472b6', Math.round(8 + ratio * 12), 95);
  }

  startChestQte(seqLen = 4) {
    const len = Math.max(3, Math.min(8, seqLen));
    const sequence = Array.from({ length: len }, () => Math.floor(Math.random() * 4));
    const maxTime = Math.min(3.0, Math.max(2.0, 2.0 + (len - 3) * 0.2));
    const baseGold = Math.round(20 + len * 60);
    this.chestQte = {
      active: true,
      seqLen: len,
      stage: 'intro',
      introTimer: 1.15,
      sequence,
      stepIndex: 0,
      timeLeft: maxTime,
      maxTime,
      startedAt: 0,
      baseGold,
      wrongFlash: 0,
      resultTimer: 0,
      resultText: '',
      resultColor: '#fde047'
    };
    if (this.onPlaySfx) this.onPlaySfx('coin_chime');
  }

  handleChestQteInput(slotIndex) {
    const q = this.chestQte;
    if (!q || !q.active || q.stage !== 'sequence') return false;
    const expected = q.sequence[q.stepIndex];
    if (slotIndex === expected) {
      q.stepIndex++;
      if (this.onPlaySfx) this.onPlaySfx('coin_chime');
      if (q.stepIndex >= q.sequence.length) {
        q.stage = 'done';
        q.resultTimer = 1.65;
        q.resultText = `🎉 ปลดล็อกสำเร็จ! รับ +${q.baseGold} เหรียญทอง!`;
        q.resultColor = '#fde047';
        if (this.onPlaySfx) this.onPlaySfx('reload_complete');
      }
    } else {
      q.wrongFlash = 0.22;
      q.timeLeft = Math.max(0.15, q.timeLeft - 0.35);
      if (this.onPlaySfx) this.onPlaySfx('reload_empty');
    }
    return true;
  }

  updateChestQte(dt) {
    const q = this.chestQte;
    if (!q || !q.active) return;
    if (q.stage === 'intro') {
      q.introTimer -= dt;
      if (q.introTimer <= 0) {
        q.stage = 'sequence';
        q.startedAt = performance.now();
        if (this.onPlaySfx) this.onPlaySfx('unicorn_charge_full');
      }
      return;
    }
    if (q.stage === 'sequence' && q.startedAt && performance.now() - q.startedAt > (q.maxTime + 1.5) * 1000) {
      q.active = false;
      return;
    }

    if (q.stage === 'done') {
      q.resultTimer -= dt;
      if (q.resultTimer <= 0) q.active = false;
      return;
    }
    if (q.wrongFlash > 0) q.wrongFlash = Math.max(0, q.wrongFlash - dt);
    q.timeLeft -= dt;
    if (q.timeLeft <= 0) {
      q.resultText = '⌛ หมดเวลา! หีบสมบัติหายไปแล้ว';
      q.resultColor = '#fb7185';
      q.stage = 'done';
      q.resultTimer = 0.65;
    }
  }

  update(dt) {
    if (this.chestQte && this.chestQte.active) {
      this.updateChestQte(dt);
      return;
    }
    if (this.paused) return;

    this.frameCounter++;
    this.fpsTimer += dt;
    if (this.fpsTimer >= 0.4) {
      this.fps = Math.round(this.frameCounter / this.fpsTimer);
      this.frameCounter = 0;
      this.fpsTimer = 0;
    }

    // Continuous auto army stream if enabled
    if (this.autoWave) {
      const alive = this.enemies.length;
      if (alive < 35) {
        this.autoWaveTimer -= dt;
        if (this.autoWaveTimer <= 0) {
          this.autoWaveTimer = 2.0;
          this.spawnArmyWave(48);
        }
      }
    }

    // 1. Update Guardians (auto-fire if enabled, quiet auto SFX throttled)
    for (const g of this.guardians) {
      if (g.holdCharging) {
        const maxCharge = this.perksEnabled ? 1.3 : 2.0;
        g.holdTime = Math.min(maxCharge, (g.holdTime || 0) + dt);
        g.holdSoundTimer = (g.holdSoundTimer || 0) + dt;
        const ratio = g.holdTime / maxCharge;
        if (ratio >= 0.92 && !g.holdFullNotified) {
          g.holdFullNotified = true;
          this._playSfx('unicorn_charge_full');
        } else if (!g.holdFullNotified && g.holdSoundTimer >= 0.28) {
          g.holdSoundTimer = 0;
          this._playSfx('unicorn_charge');
        }
      } else if (g.charging) {
        g.chargeTimer -= dt;
        if (g.chargeTimer <= 0) {
          g.charging = false;
          this._fireGuardian(g, true);
        }
      } else if (this.autoFire) {
        g.timer += dt;
        if (g.timer >= g.cooldown) {
          g.timer = 0;
          this._fireGuardian(g, true);
        }
      }
    }

    // 2. Enemy Movement + Spatial Grid Separation (keeps horde spread cleanly)
    const cellSize = 20;
    const grid = new Map();
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const key = `${Math.floor(e.x / cellSize)},${Math.floor(e.y / cellSize)}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(e);
    }

    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.flashTimer > 0) e.flashTimer -= dt;
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }
      if (e.slowTimer > 0) e.slowTimer -= dt;

      const dx = this.cx - e.x;
      const dy = this.cy - e.y;
      const dist = Math.hypot(dx, dy);
      e.facingLeft = dx < 0;

      // Soft neighbor separation via spatial grid (capped checks to prevent lag/deadlock on spam)
      let sepX = 0;
      let sepY = 0;
      let checks = 0;
      const gx = Math.floor(e.x / cellSize);
      const gy = Math.floor(e.y / cellSize);
      for (let ox = -1; ox <= 1 && checks < 10; ox++) {
        for (let oy = -1; oy <= 1 && checks < 10; oy++) {
          const bucket = grid.get(`${gx + ox},${gy + oy}`);
          if (!bucket) continue;
          for (const other of bucket) {
            if (other === e) continue;
            if (++checks > 10) break;
            const sx = e.x - other.x;
            const sy = e.y - other.y;
            const minD = e.radius + other.radius + 2;
            const sd = Math.hypot(sx, sy);
            if (sd > 0.01 && sd < minD) {
              const push = (minD - sd) / minD;
              sepX += (sx / sd) * push * 28;
              sepY += (sy / sd) * push * 28;
            }
          }
        }
      }
      sepX = Math.max(-32, Math.min(32, sepX));
      sepY = Math.max(-32, Math.min(32, sepY));

      const stopDist = 36 + e.radius;
      const moveSpd = e.slowTimer > 0 ? e.speed * 0.85 : e.speed;
      if (dist > stopDist) {
        e.x += ((dx / dist) * moveSpd + sepX) * dt;
        e.y += ((dy / dist) * moveSpd + sepY) * dt;
      } else {
        // Gentle orbital wiggle on siege ring
        e.x += sepX * dt * 0.7;
        e.y += sepY * dt * 0.7;
      }
    }

    // 3. Projectiles & Collisions
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (p.type === 'yuzu') {
        p.elapsed += dt;
        const prog = Math.min(1, p.elapsed / p.dur);
        p.x = p.sx + (p.tx - p.sx) * prog;
        p.y = p.sy + (p.ty - p.sy) * prog;
        p.z = Math.sin(prog * Math.PI) * 36;
        if (prog >= 1) {
          const mainR = p.steam ? 42 : 34;
          this.puddles.push({ x: p.tx, y: p.ty, r: mainR, life: 3.6, maxLife: 3.6, tick: 0, steam: p.steam });
          if (p.cluster) {
            for (let c = 0; c < 3; c++) {
              const ca = (c * Math.PI * 2) / 3 + 0.3;
              this.puddles.push({
                x: p.tx + Math.cos(ca) * 28,
                y: p.ty + Math.sin(ca) * 24,
                r: 22, life: 2.6, maxLife: 2.6, tick: 0, steam: p.steam
              });
            }
          }
          this._emitPixelParticles(p.tx, p.ty, p.steam ? '#4ade80' : '#f97316', 10, 75);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'prism_orb') {
        p.crackDist = (p.crackDist || 0) + Math.hypot(p.vx * dt, p.vy * dt);
        if (p.crackDist >= 6) {
          p.crackDist -= 6;
          this.groundCracks.push({
            x: Math.round(p.x),
            y: Math.round(p.y),
            ex: Math.round(p.x + Math.cos(p.angle) * 8),
            ey: Math.round(p.y + Math.sin(p.angle) * 8),
            angle: p.angle,
            width: p.radius || 10,
            life: 2.2,
            maxLife: 2.2
          });
        }
      }
      if (p.life <= 0) {
        if (p.shatterOnEnd) {
          p.shatterOnEnd = false;
          for (let s = 0; s < 5; s++) {
            const sa = p.angle + (s - 2) * 0.42;
            this.projectiles.push({
              type: 'rainbow_shard',
              x: p.x, y: p.y,
              vx: Math.cos(sa) * 240, vy: Math.sin(sa) * 240,
              angle: sa, damage: 45, life: 0.65, pierce: 1, hitSet: new Set()
            });
          }
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      const gx = Math.floor(p.x / cellSize);
      const gy = Math.floor(p.y / cellSize);
      let consumed = false;
      for (let ox = -1; ox <= 1 && !consumed; ox++) {
        for (let oy = -1; oy <= 1 && !consumed; oy++) {
          const bucket = grid.get(`${gx + ox},${gy + oy}`);
          if (!bucket) continue;
          for (const e of bucket) {
            if (!e.active || p.hitSet.has(e)) continue;
            if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + (p.radius || 5)) {
              p.hitSet.add(e);
              const hitColor = p.type === 'prism_orb' ? '#f472b6' : (p.type === 'ice' ? '#bae6fd' : '#38bdf8');
              if (p.type === 'ice') e.slowTimer = Math.max(e.slowTimer || 0, 1.5);
              this._damageEnemy(e, p.damage, hitColor);
              p.pierce--;
              if (p.pierce <= 0) {
                consumed = true;
                break;
              }
            }
          }
        }
      }
      if (consumed) this.projectiles.splice(i, 1);
    }

    // 4. Onsen Puddles
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      pd.life -= dt;
      pd.tick += dt;
      if (pd.tick >= 0.25) {
        pd.tick = 0;
        for (const e of this.enemies) {
          if (e.active && Math.hypot(e.x - pd.x, e.y - pd.y) <= pd.r + e.radius) {
            e.armor = 0; // Onsen melts defenses
            this._damageEnemy(e, 22, '#38bdf8');
          }
        }
      }
      if (pd.life <= 0) this.puddles.splice(i, 1);
    }

    // 5. Beams, Lightning, Particles, Coins cleanup
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
    for (let i = this.magicCircles.length - 1; i >= 0; i--) {
      this.magicCircles[i].life -= dt;
      if (this.magicCircles[i].life <= 0) this.magicCircles.splice(i, 1);
    }
    for (let i = this.groundCracks.length - 1; i >= 0; i--) {
      this.groundCracks[i].life -= dt;
      if (this.groundCracks[i].life <= 0) this.groundCracks.splice(i, 1);
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.91;
      pt.vy *= 0.91;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.age += dt;
      if (c.age < 0.16) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
      } else {
        const dx = this.cx - c.x;
        const dy = this.cy - c.y;
        const d = Math.hypot(dx, dy);
        if (d <= 10) {
          const now = performance.now();
          if (now - this._lastCoinSfxAt > 95) {
            this._lastCoinSfxAt = now;
            this._playSfx('coin_chime');
          }
          this.coins.splice(i, 1);
          continue;
        }
        c.speed = Math.min(340, c.speed + dt * 750);
        c.x += (dx / d) * c.speed * dt;
        c.y += (dy / d) * c.speed * dt;
      }
    }

    this.enemies = this.enemies.filter(e => e.active);
  }

  _drawPixelCrystal(vctx, now) {
    const cx = this.cx;
    const cy = this.cy;
    const bob = Math.round(Math.sin(now * 0.004) * 1.5);
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.005);

    // 1. 3D Stepped Stone Pedestal + Glowing Altar Socket
    vctx.fillStyle = '#0b0714';
    vctx.fillRect(cx - 11, cy - 2, 22, 9);
    vctx.fillRect(cx - 9, cy - 4, 18, 12);

    vctx.fillStyle = '#1e1b4b';
    vctx.fillRect(cx - 10, cy + 1, 20, 5);
    vctx.fillStyle = '#312e81';
    vctx.fillRect(cx - 10, cy - 1, 20, 4);
    vctx.fillRect(cx - 8, cy - 3, 16, 8);
    vctx.fillStyle = '#4c1d95';
    vctx.fillRect(cx - 7, cy - 2, 14, 5);
    vctx.fillStyle = '#6d28d9';
    vctx.fillRect(cx - 7, cy - 2, 14, 1);

    vctx.fillStyle = `rgba(56, 189, 248, ${(0.22 + pulse * 0.16).toFixed(2)})`;
    vctx.fillRect(cx - 5, cy - 1, 10, 3);
    const shadowW = bob < 0 ? 6 : 8;
    vctx.fillStyle = 'rgba(7, 4, 14, 0.55)';
    vctx.fillRect(cx - Math.floor(shadowW / 2), cy, shadowW, 1);

    for (const [gx, gy] of [[-9, -1], [7, -1], [-7, 3], [5, 3]]) {
      vctx.fillStyle = '#fbbf24';
      vctx.fillRect(cx + gx, cy + gy, 2, 2);
      vctx.fillStyle = '#fef08a';
      vctx.fillRect(cx + gx, cy + gy, 1, 1);
    }

    // 2. Faceted 3D Floating Sacred Crystal
    const cy0 = cy - 10 + bob;
    vctx.fillStyle = `rgba(56, 189, 248, ${(0.18 + pulse * 0.14).toFixed(2)})`;
    vctx.fillRect(cx - 7, cy0 - 7, 14, 14);

    // Outline
    vctx.fillStyle = '#0b0714';
    vctx.fillRect(cx - 1, cy0 - 12, 2, 24);
    vctx.fillRect(cx - 3, cy0 - 10, 6, 20);
    vctx.fillRect(cx - 5, cy0 - 8, 10, 16);
    vctx.fillRect(cx - 7, cy0 - 5, 14, 10);

    // Mid-shade base
    vctx.fillStyle = '#0284c7';
    vctx.fillRect(cx - 1, cy0 - 11, 2, 22);
    vctx.fillRect(cx - 2, cy0 - 9, 4, 18);
    vctx.fillRect(cx - 4, cy0 - 7, 8, 14);
    vctx.fillRect(cx - 6, cy0 - 4, 12, 8);

    // Deep right & bottom-right facets
    vctx.fillStyle = '#0369a1';
    vctx.fillRect(cx + 2, cy0 - 7, 2, 14);
    vctx.fillRect(cx + 4, cy0 - 4, 2, 8);
    vctx.fillStyle = '#0c4a6e';
    vctx.fillRect(cx + 3, cy0 + 1, 3, 3);
    vctx.fillRect(cx + 1, cy0 + 5, 2, 4);

    // Left sunlit facets
    vctx.fillStyle = '#38bdf8';
    vctx.fillRect(cx - 6, cy0 - 4, 3, 7);
    vctx.fillRect(cx - 4, cy0 - 7, 4, 12);
    vctx.fillRect(cx - 2, cy0 - 9, 2, 14);

    // Bright upper-left bevel & core
    vctx.fillStyle = '#bae6fd';
    vctx.fillRect(cx - 5, cy0 - 4, 2, 5);
    vctx.fillRect(cx - 3, cy0 - 7, 3, 9);
    vctx.fillRect(cx - 1, cy0 - 10, 2, 11);

    // Specular glints + orbiting motes
    vctx.fillStyle = '#ffffff';
    vctx.fillRect(cx - 2, cy0 - 7, 2, 6);
    vctx.fillRect(cx - 1, cy0 - 10, 1, 3);
    const m1x = Math.round(Math.cos(now * 0.003) * 8);
    const m1y = Math.round(Math.sin(now * 0.004) * 5);
    vctx.fillRect(cx + m1x, cy0 + m1y, 1, 1);
  }

  _drawPixelPedestal(vctx, x, y, color) {
    vctx.fillStyle = '#0e0918';
    vctx.fillRect(x - 8, y - 2, 16, 6);
    vctx.fillStyle = '#3b2466';
    vctx.fillRect(x - 7, y - 1, 14, 4);
    vctx.fillStyle = color;
    vctx.fillRect(x - 2, y, 4, 2);
  }

  draw(now) {
    const vctx = this.vctx;
    if (!vctx) return;

    vctx.imageSmoothingEnabled = false;

    // 1. Baked 16-bit Pixel Dungeon Tilemap Background (drawn 1:1 on 480x320)
    const baked = this.arenaBg._ensureBaked();
    if (baked) {
      vctx.drawImage(baked, 0, 0);
    } else {
      vctx.fillStyle = '#141826';
      vctx.fillRect(0, 0, this.vw, this.vh);
    }

    // Live golden-emerald pixel fireflies
    const mt = now * 0.0016;
    for (const m of this.arenaBg.motes) {
      const mx = Math.round((m.x + Math.sin(mt * m.speed + m.phase) * 10 + this.vw) % this.vw);
      const my = Math.round((m.y + Math.cos(mt * m.speed * 0.8 + m.phase) * 8 + this.vh) % this.vh);
      const a = 0.25 + 0.55 * Math.abs(Math.sin(mt * 1.8 + m.phase));
      vctx.globalAlpha = a;
      vctx.fillStyle = a > 0.72 ? '#ffffff' : m.color;
      vctx.fillRect(mx, my, 1, 1);
    }
    vctx.globalAlpha = 1;

    // 2. Rainbow Prism Floor Trail (Unicorn), Onsen Pools & Magic Circles
    const rainbowBands = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
    for (const c of this.groundCracks) {
      const ratio = Math.max(0, c.life / c.maxLife);
      vctx.save();
      if (c.isCrater) {
        const heat = Math.max(0, Math.min(1, (ratio - 0.15) / 0.85));
        vctx.globalAlpha = (ratio > 0.35 ? 1 : ratio / 0.35) * 0.94;
        // Scorched blast oval
        vctx.fillStyle = 'rgba(7, 4, 14, 0.5)';
        vctx.beginPath();
        vctx.ellipse(c.x, c.y, 24, 16, 0, 0, Math.PI * 2);
        vctx.fill();

        // Zig-zag rim fractures
        vctx.strokeStyle = '#07040e';
        vctx.lineWidth = 2;
        vctx.beginPath();
        for (let k = 0; k < 7; k++) {
          const a = (k / 7) * Math.PI * 2 + c.angle;
          const m = a + ((k % 2 === 0 ? 1 : -1) * 0.22);
          vctx.moveTo(c.x + Math.cos(a) * 9, c.y + Math.sin(a) * 6);
          vctx.lineTo(c.x + Math.cos(m) * 16, c.y + Math.sin(m) * 11);
          vctx.lineTo(c.x + Math.cos(a) * 24, c.y + Math.sin(a) * 16);
        }
        vctx.stroke();
        if (heat > 0.05) {
          vctx.strokeStyle = '#fb7185';
          vctx.lineWidth = 1;
          vctx.stroke();
        }

        // 2.5D Sunken Oval Pit + Stone Rim + Molten Core
        vctx.strokeStyle = '#64748b';
        vctx.lineWidth = 2.5;
        vctx.fillStyle = '#261f38';
        vctx.beginPath();
        vctx.ellipse(c.x, c.y, 11, 7, 0, 0, Math.PI * 2);
        vctx.fill();
        vctx.stroke();

        vctx.fillStyle = '#07040e';
        vctx.beginPath();
        vctx.ellipse(c.x, c.y + 1.5, 9, 5.5, 0, 0, Math.PI * 2);
        vctx.fill();

        if (heat > 0.05) {
          vctx.fillStyle = '#fb7185';
          vctx.beginPath();
          vctx.ellipse(c.x, c.y + 1.5, 5, 3, 0, 0, Math.PI * 2);
          vctx.fill();
          vctx.fillStyle = '#fde047';
          vctx.fillRect(c.x - 1, c.y + 1, 3, 2);
        }
        vctx.restore();
        continue;
      }
      const px = -Math.sin(c.angle || 0);
      const py = Math.cos(c.angle || 0);
      const bandW = Math.max(1.5, (c.width || 10) / rainbowBands.length);
      vctx.save();
      vctx.globalAlpha = (ratio > 0.4 ? 1 : ratio / 0.4) * 0.5;
      vctx.lineWidth = bandW + 0.5;
      vctx.lineCap = 'round';
      for (let i = 0; i < rainbowBands.length; i++) {
        const off = (i - (rainbowBands.length - 1) / 2) * bandW;
        vctx.strokeStyle = rainbowBands[i];
        vctx.beginPath();
        vctx.moveTo(c.x + px * off, c.y + py * off);
        vctx.lineTo(c.ex + px * off, c.ey + py * off);
        vctx.stroke();
      }
      vctx.restore();
    }

    for (const mc of this.magicCircles) {
      const ratio = Math.max(0, mc.life / mc.maxLife);
      const rot = (1 - ratio) * mc.spin * Math.PI;
      const r = mc.r * (0.65 + (1 - ratio) * 0.35);
      vctx.save();
      vctx.translate(Math.round(mc.x), Math.round(mc.y));
      vctx.globalAlpha = ratio * 0.85;
      vctx.strokeStyle = mc.color;
      vctx.lineWidth = 1.5;
      vctx.beginPath();
      vctx.arc(0, 0, r, 0, Math.PI * 2);
      vctx.stroke();

      vctx.lineWidth = 1;
      vctx.beginPath();
      vctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      vctx.stroke();

      vctx.fillStyle = mc.accent;
      const step = (Math.PI * 2) / mc.points;
      for (let i = 0; i < mc.points; i++) {
        const ga = rot + i * step;
        vctx.fillRect(Math.cos(ga) * r - 1.5, Math.sin(ga) * r - 1.5, 3, 3);
      }

      vctx.strokeStyle = mc.accent;
      vctx.lineWidth = 1;
      const jump = mc.points >= 8 ? 3 : 2;
      vctx.beginPath();
      for (let i = 0; i < mc.points; i++) {
        const a1 = rot + i * step;
        const a2 = rot + ((i + jump) % mc.points) * step;
        vctx.moveTo(Math.cos(a1) * r * 0.82, Math.sin(a1) * r * 0.82);
        vctx.lineTo(Math.cos(a2) * r * 0.82, Math.sin(a2) * r * 0.82);
      }
      vctx.stroke();
      vctx.restore();
    }

    for (const pd of this.puddles) {
      const fade = Math.min(1, pd.life / 0.7);
      const px = Math.round(pd.x);
      const py = Math.round(pd.y);
      vctx.save();
      if (pd.foxfire) {
        const fg = vctx.createRadialGradient(px, py, pd.r * 0.1, px, py, pd.r);
        fg.addColorStop(0, `rgba(253, 224, 71, ${fade * 0.58})`);
        fg.addColorStop(0.5, `rgba(249, 115, 22, ${fade * 0.5})`);
        fg.addColorStop(1, `rgba(190, 18, 60, 0)`);
        vctx.fillStyle = fg;
        vctx.beginPath();
        vctx.arc(px, py, pd.r, 0, Math.PI * 2);
        vctx.fill();
      } else {
        // Capybara Herbal Matcha-Jade & Warm Yuzu-Gold Onsen Pool
        const og = vctx.createRadialGradient(px, py, pd.r * 0.08, px, py, pd.r);
        og.addColorStop(0.0, `rgba(254, 249, 195, ${fade * 0.65})`);
        og.addColorStop(0.38, `rgba(190, 242, 100, ${fade * 0.54})`);
        og.addColorStop(0.75, `rgba(101, 163, 13, ${fade * 0.44})`);
        og.addColorStop(1.0, `rgba(63, 98, 18, 0)`);
        vctx.fillStyle = og;
        vctx.beginPath();
        vctx.arc(px, py, pd.r, 0, Math.PI * 2);
        vctx.fill();
      }
      vctx.restore();
    }

    // 3. Collect all 2.5D entities for strict Y-Sorting (Painter's Algorithm!)
    const drawList = [];
    drawList.push({ y: this.cy, kind: 'crystal' });
    for (const g of this.guardians) {
      drawList.push({ y: g.y, kind: 'guardian', ref: g });
    }
    for (const e of this.enemies) {
      if (e.active) drawList.push({ y: e.y, kind: 'enemy', ref: e });
    }
    drawList.sort((a, b) => a.y - b.y);

    const pedColors = { duck: '#facc15', penguin: '#38bdf8', capybara: '#f97316', hamster: '#c084fc', shiba: '#fbbf24' };

    for (const item of drawList) {
      if (item.kind === 'crystal') {
        this._drawPixelCrystal(vctx, now);
      } else if (item.kind === 'guardian') {
        const g = item.ref;
        this._drawPixelPedestal(vctx, g.x, g.y, pedColors[g.key] || '#38bdf8');
        const entry = this._getAnimalSprite(g.key);
        if (entry) {
          const frameIdx = Math.floor(now * 0.006) % entry.frames.length;
          vctx.save();
          vctx.translate(g.x, g.y);
          if (g.facingLeft) vctx.scale(-1, 1);
          SpriteCache.drawPixelFrame(vctx, entry, frameIdx, false, 0, -5, 0.5);
          vctx.restore();
        }
        if (g.key === 'unicorn' && g.holdCharging) {
          const maxC = this.perksEnabled ? 1.3 : 2.0;
          const ratio = Math.min(1, (g.holdTime || 0) / maxC);
          const orbR = Math.round(3 + ratio * 6);
          const ox = g.x + (g.facingLeft ? -12 : 12);
          const oy = g.y - 6;
          vctx.save();
          vctx.strokeStyle = ratio >= 0.92 ? '#fde047' : '#f472b6';
          vctx.lineWidth = 1.5;
          vctx.beginPath();
          vctx.arc(g.x, g.y - 3, 14 + ratio * 4, 0, Math.PI * 2);
          vctx.stroke();
          vctx.fillStyle = '#e879f9';
          vctx.fillRect(ox - orbR, oy - orbR, orbR * 2, orbR * 2);
          vctx.fillStyle = '#38bdf8';
          vctx.fillRect(ox - Math.max(2, orbR - 2), oy - Math.max(2, orbR - 2), Math.max(4, (orbR - 2) * 2), Math.max(4, (orbR - 2) * 2));
          vctx.fillStyle = '#ffffff';
          vctx.fillRect(ox - 1, oy - 1, 2, 2);
          vctx.restore();
        }
      } else {
        const e = item.ref;
        const rx = Math.round(e.x);
        const ry = Math.round(e.y);
        // Ground oval pixel shadow (just like Wizard of Legend!)
        vctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        vctx.fillRect(rx - e.radius + 1, ry + 1, e.radius * 2 - 2, 3);
        if (e.slowTimer > 0) {
          vctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
          vctx.beginPath();
          vctx.ellipse(rx, ry + 2, e.radius + 2, (e.radius + 2) * 0.48, 0, 0, Math.PI * 2);
          vctx.fill();
          vctx.fillStyle = '#bae6fd';
          const ix = Math.round(rx + Math.cos(now * 0.005) * (e.radius + 2));
          const iy = Math.round(ry - 4 + Math.sin(now * 0.005) * 3);
          vctx.fillRect(ix - 1, iy - 1, 2, 3);
        }

        const entry = this._getEnemySprite(e.typeKey, e.bossPhase);
        if (entry) {
          const frameIdx = Math.floor(now * 0.008 + e.frameOffset) % entry.frames.length;
          const s = e.isBoss ? 0.85 : (e.typeKey === 'goblin_swarm' ? 0.42 : 0.5);
          vctx.save();
          vctx.translate(rx, ry);
          if (e.facingLeft) vctx.scale(-1, 1);
          SpriteCache.drawPixelFrame(vctx, entry, frameIdx, e.flashTimer > 0, 0, -4, s);
          vctx.restore();
        }

        // Compact pixel HP bar when damaged
        if (e.hp < e.maxHp) {
          const bw = Math.max(10, e.radius * 2);
          const by = ry - e.radius - 7;
          vctx.fillStyle = '#0e0918';
          vctx.fillRect(rx - bw / 2 - 1, by - 1, bw + 2, 3);
          vctx.fillStyle = e.hp > e.maxHp * 0.4 ? '#22c55e' : '#ef4444';
          vctx.fillRect(rx - bw / 2, by, Math.max(1, Math.round(bw * (e.hp / e.maxHp))), 1);
        }
      }
    }

    // 4. High-Contrast Wizard-of-Legend Bright Pixel Spell VFX!
    for (const p of this.projectiles) {
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      if (p.type === 'yuzu') {
        const ry = Math.round(p.y - p.z);
        vctx.fillStyle = 'rgba(0,0,0,0.45)';
        vctx.fillRect(px - 3, py - 1, 6, 3);
        vctx.fillStyle = '#0e0918';
        vctx.fillRect(px - 3, ry - 3, 6, 6);
        vctx.fillStyle = '#f97316';
        vctx.fillRect(px - 2, ry - 2, 4, 4);
        vctx.fillStyle = '#4ade80';
        vctx.fillRect(px - 1, ry - 4, 2, 2);
      } else if (p.type === 'ice') {
        vctx.fillStyle = '#38bdf8';
        vctx.fillRect(px - 2, py - 2, 4, 4);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px - 1, py - 1, 2, 2);
      } else if (p.type === 'prism_orb') {
        // Giant Rainbow Prism Orb
        vctx.fillStyle = '#a855f7';
        vctx.fillRect(px - 6, py - 6, 12, 12);
        vctx.fillStyle = '#f472b6';
        vctx.fillRect(px - 5, py - 5, 10, 10);
        vctx.fillStyle = '#38bdf8';
        vctx.fillRect(px - 3, py - 3, 6, 6);
        vctx.fillStyle = '#fef08a';
        vctx.fillRect(px - 2, py - 2, 4, 4);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px - 1, py - 1, 2, 2);
      } else if (p.type === 'mackerel') {
        const tx = Math.round(px - Math.cos(p.angle) * 6);
        const ty = Math.round(py - Math.sin(p.angle) * 6);
        vctx.fillStyle = '#0284c7';
        vctx.fillRect(tx - 3, ty - 2, 6, 4);
        vctx.fillStyle = '#38bdf8';
        vctx.fillRect(px - 4, py - 3, 8, 6);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px + 1, py - 1, 2, 2);
      } else if (p.type === 'pierce_lance') {
        const tx = Math.round(px - Math.cos(p.angle) * 6);
        const ty = Math.round(py - Math.sin(p.angle) * 6);
        vctx.fillStyle = '#15803d';
        vctx.fillRect(tx - 1, ty - 1, 3, 3);
        vctx.fillStyle = '#fbbf24';
        vctx.fillRect(px - 3, py - 2, 6, 4);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px - 1, py - 1, 3, 3);
      } else if (p.type === 'fox_bolt') {
        vctx.fillStyle = '#fb7185';
        vctx.fillRect(px - 2, py - 2, 5, 5);
        vctx.fillStyle = '#fde047';
        vctx.fillRect(px - 1, py - 1, 3, 3);
      } else if (p.type === 'rainbow_shard') {
        vctx.fillStyle = '#e879f9';
        vctx.fillRect(px - 2, py - 1, 5, 2);
        vctx.fillRect(px - 1, py - 2, 2, 5);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px, py, 1, 1);
      } else {
        // Blazing white/cyan wind blade slash
        const tx = Math.round(px - Math.cos(p.angle) * 6);
        const ty = Math.round(py - Math.sin(p.angle) * 6);
        vctx.fillStyle = '#38bdf8';
        vctx.fillRect(tx - 2, ty - 2, 4, 4);
        vctx.fillStyle = '#ffffff';
        vctx.fillRect(px - 2, py - 2, 4, 4);
        vctx.fillRect(Math.round((px + tx) / 2) - 1, Math.round((py + ty) / 2) - 1, 3, 3);
      }
    }

    // Shiba Pre-Fire Targeting Sightlines & Golden Piercing Beam (Pixel Crisp from Shiba's open mouth)
    for (const g of this.guardians) {
      if (!g.charging) continue;
      const prog = Math.max(0, Math.min(1, 1 - g.chargeTimer / 0.42));
      const ang = g.chargeAngle || 0;
      const dir = Math.cos(ang) < 0 ? -1 : 1;
      const mx = g.x + dir * 2;
      const my = g.y - 8;
      const ex = mx + Math.cos(ang) * 320;
      const ey = my + Math.sin(ang) * 320;
      const px = -Math.sin(ang);
      const py = Math.cos(ang);
      const spread = (1 - prog) * 10 + 1;

      vctx.save();
      vctx.setLineDash([4, 3]);
      vctx.strokeStyle = `rgba(253, 224, 71, ${0.5 + prog * 0.45})`;
      vctx.lineWidth = 1;
      vctx.beginPath();
      vctx.moveTo(mx, my);
      vctx.lineTo(ex + px * spread, ey + py * spread);
      vctx.moveTo(mx, my);
      vctx.lineTo(ex - px * spread, ey - py * spread);
      vctx.stroke();
      vctx.setLineDash([]);
      vctx.fillStyle = '#fef08a';
      vctx.beginPath();
      vctx.arc(mx, my, 1.5 + prog * 2.5, 0, Math.PI * 2);
      vctx.fill();
      vctx.restore();
    }

    for (const b of this.beams) {
      const ratio = Math.max(0, b.life / b.maxLife);
      const alpha = ratio > 0.55 ? 1.0 : Math.max(0, ratio / 0.55);
      const baseW = (b.wide ? 7.5 : 4.5) * (ratio > 0.55 ? 1.0 : 0.35 + 0.65 * (ratio / 0.55));
      const dx = b.x2 - b.x1;
      const dy = b.y2 - b.y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const stops = [
        { t: 0.0,  r: Math.max(0.8, baseW * 0.16) },
        { t: 0.12, r: Math.max(1.4, baseW * 0.58) },
        { t: 0.35, r: Math.max(2.0, baseW * 0.92) },
        { t: 1.0,  r: Math.max(2.6, baseW * 1.18) }
      ];
      const drawCone = (scale, fill) => {
        vctx.fillStyle = fill;
        vctx.beginPath();
        for (let i = 0; i < stops.length; i++) {
          const px = b.x1 + dx * stops[i].t + nx * (stops[i].r * scale);
          const py = b.y1 + dy * stops[i].t + ny * (stops[i].r * scale);
          if (i === 0) vctx.moveTo(px, py);
          else vctx.lineTo(px, py);
        }
        for (let i = stops.length - 1; i >= 0; i--) {
          const px = b.x1 + dx * stops[i].t - nx * (stops[i].r * scale);
          const py = b.y1 + dy * stops[i].t - ny * (stops[i].r * scale);
          vctx.lineTo(px, py);
        }
        vctx.closePath();
        vctx.fill();
      };
      vctx.save();
      vctx.globalAlpha = alpha;
      drawCone(1.0, '#fbbf24');
      drawCone(0.45, '#ffffff');
      vctx.fillStyle = '#ffffff';
      vctx.beginPath();
      vctx.arc(b.x1, b.y1, Math.max(1.0, baseW * 0.25), 0, Math.PI * 2);
      vctx.fill();
      vctx.restore();
    }

    // Jagged Hamster Chain Lightning
    for (const l of this.lightnings) {
      const alpha = Math.max(0, l.life / l.maxLife);
      vctx.save();
      vctx.globalAlpha = alpha;
      vctx.strokeStyle = '#c084fc';
      vctx.lineWidth = 2;
      vctx.beginPath();
      l.pts.forEach((pt, idx) => {
        if (idx === 0) vctx.moveTo(pt.x, pt.y);
        else {
          const mx = (l.pts[idx - 1].x + pt.x) / 2 + (Math.random() - 0.5) * 8;
          const my = (l.pts[idx - 1].y + pt.y) / 2 + (Math.random() - 0.5) * 8;
          vctx.lineTo(mx, my);
          vctx.lineTo(pt.x, pt.y);
        }
      });
      vctx.stroke();
      vctx.strokeStyle = '#ffffff';
      vctx.lineWidth = 1;
      vctx.stroke();
      vctx.restore();
    }

    // Pixel Sparks & Coins
    for (const pt of this.particles) {
      vctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      vctx.fillStyle = pt.color;
      vctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    vctx.globalAlpha = 1;

    for (const c of this.coins) {
      const cx = Math.round(c.x);
      const cy = Math.round(c.y);
      vctx.fillStyle = '#0e0918';
      vctx.fillRect(cx - 2, cy - 2, 4, 4);
      vctx.fillStyle = '#facc15';
      vctx.fillRect(cx - 1, cy - 1, 2, 2);
      vctx.fillStyle = '#ffffff';
      vctx.fillRect(cx - 1, cy - 1, 1, 1);
    }

    // 5. Blit crisp 480x320 pixel canvas 2x onto 960x640 display canvas (Nearest Neighbor!)
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.vCanvas, 0, 0, this.canvas.width, this.canvas.height);

    if (this.chestQte && this.chestQte.active) {
      this._drawChestQte(this.ctx, now);
    }
  }

  _drawChestQte(ctx, now) {
    const q = this.chestQte;
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const w = 520;
    const h = 186;
    const shake = q.wrongFlash > 0 ? Math.sin(now * 0.08) * 6 : 0;
    const bx = Math.round(cx - w / 2 + shake);
    const by = Math.round(cy - h / 2);
    const dirToLabel = (d) => ['↑', '↓', '←', '→'][d] || '↑';

    ctx.save();
    const drawPlaque = (px, py, pw, ph, c = 10) => {
      ctx.beginPath();
      ctx.moveTo(px + c, py);
      ctx.lineTo(px + pw - c, py);
      ctx.lineTo(px + pw, py + c);
      ctx.lineTo(px + pw, py + ph - c);
      ctx.lineTo(px + pw - c, py + ph);
      ctx.lineTo(px + c, py + ph);
      ctx.lineTo(px, py + ph - c);
      ctx.lineTo(px, py + c);
      ctx.closePath();
    };
    drawPlaque(bx + 4, by + 6, w, h, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    drawPlaque(bx, by, w, h, 12);
    ctx.fillStyle = q.wrongFlash > 0 ? '#f5c2c2' : '#efe2c6';
    ctx.fill();
    ctx.strokeStyle = '#2a1d17';
    ctx.lineWidth = 5;
    ctx.stroke();

    drawPlaque(bx + 4, by + 4, w - 8, h - 8, 9);
    ctx.strokeStyle = q.stage === 'done' ? q.resultColor : '#c89b54';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    for (const [rx, ry] of [[bx + 14, by + 14], [bx + w - 14, by + 14], [bx + 14, by + h - 14], [bx + w - 14, by + h - 14]]) {
      ctx.fillStyle = '#c89b54';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    const chX = bx + 48;
    const chY = by + 92;
    ctx.fillStyle = '#07040e';
    ctx.fillRect(chX - 24, chY - 18, 48, 38);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(chX - 22, chY - 6, 44, 24);
    ctx.fillStyle = q.stage === 'done' && q.resultColor !== '#fb7185' ? '#fde047' : '#92400e';
    ctx.fillRect(chX - 22, chY - 16, 44, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(chX - 22, chY - 6, 44, 4);
    ctx.fillRect(chX - 6, chY - 8, 12, 10);
    ctx.fillStyle = '#07040e';
    ctx.fillRect(chX - 2, chY - 4, 4, 4);

    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Kanit", sans-serif';
    ctx.fillStyle = '#8a5a00';
    ctx.fillText(`🎁 หีบสมบัติ QTE (${q.seqLen} หลัก · +${q.baseGold} เหรียญทอง)`, cx + 28, by + 28);

    if (q.stage === 'intro') {
      ctx.font = 'bold 21px "Kanit", sans-serif';
      ctx.fillStyle = '#9e2a2b';
      ctx.fillText('✨ พบหีบสมบัติ! ✨', cx + 28, by + 84);
      ctx.font = 'bold 14px "Kanit", sans-serif';
      ctx.fillStyle = '#2c1e16';
      ctx.fillText('เตรียมกดปุ่มลูกศร (↑ ↓ ← →) เพื่อปลดล็อก!', cx + 28, by + 118);
      ctx.restore();
      return;
    }

    if (q.stage === 'done') {
      ctx.font = 'bold 20px "Kanit", sans-serif';
      ctx.fillStyle = q.resultColor === '#fde047' ? '#1e5631' : '#9e2a2b';
      ctx.fillText(q.resultText, cx + 28, by + 104);
      ctx.restore();
      return;
    }

    const ratio = Math.max(0, Math.min(1, q.timeLeft / q.maxTime));
    ctx.fillStyle = '#d5bc8f';
    ctx.fillRect(bx + 24, by + h - 22, w - 48, 10);
    ctx.fillStyle = ratio > 0.35 ? '#23406e' : '#9e2a2b';
    ctx.fillRect(bx + 26, by + h - 20, Math.round((w - 52) * ratio), 6);

    ctx.font = 'bold 13px "Kanit", sans-serif';
    ctx.fillStyle = '#4a3220';
    ctx.fillText('กดปุ่มลูกศรตามลำดับให้ทันเวลา!', cx + 28, by + 54);

    const boxSize = q.sequence.length >= 7 ? 40 : 44;
    const gap = q.sequence.length >= 7 ? 7 : 10;
    const totalW = q.sequence.length * boxSize + (q.sequence.length - 1) * gap;
    const startX = Math.round(cx + 28 - totalW / 2);
    const rowY = by + 76;

    for (let i = 0; i < q.sequence.length; i++) {
      const kx = startX + i * (boxSize + gap);
      const isDone = i < q.stepIndex;
      const isCurrent = i === q.stepIndex;
      const label = dirToLabel(q.sequence[i]);
      ctx.fillStyle = isDone ? '#1e5631' : (isCurrent ? '#9e2a2b' : '#e4d1aa');
      ctx.fillRect(kx, rowY, boxSize, boxSize);
      ctx.strokeStyle = isDone ? '#143d22' : (isCurrent ? '#c89b54' : '#b59668');
      ctx.lineWidth = isCurrent ? 3 : 2;
      ctx.strokeRect(kx, rowY, boxSize, boxSize);
      ctx.font = 'bold 20px "Share Tech Mono", monospace';
      ctx.fillStyle = isDone ? '#f0fdf4' : (isCurrent ? '#fef3c7' : '#4a3220');
      ctx.fillText(isDone ? '✓' : label, kx + boxSize / 2, rowY + Math.round(boxSize * 0.68));
    }
    ctx.restore();
  }

  setBiome(index) {
    if (this.arenaBg && this.arenaBg.setBiome) {
      this.arenaBg.setBiome(index, true);
    }
  }
}

