import { GameConfig } from '../config/GameConfig.js';

/**
 * Projectile.js
 * Handles moving physical projectiles: Machine Gun bullets, Flak pellets, and Mortar shells
 */
export class Projectile {
  constructor(config) {
    this.type = config.type; // 'bullet', 'spread', 'mortar'
    this.x = config.x;
    this.y = config.y;
    this.startX = config.x;
    this.startY = config.y;
    this.targetX = config.targetX || config.x;
    this.targetY = config.targetY || config.y;
    this.angle = config.angle;
    this.speed = config.speed;
    this.damage = config.damage;
    this.color = config.color || '#ffdf4a';
    this.ownerKey = config.ownerKey || null;
    this.maxRange = config.maxRange || 500;
    this.radius = config.size || 7;
    this.pierce = !!config.pierce;
    this.maxHits = config.maxHits || (this.pierce ? Infinity : 1);
    this.hitSet = this.pierce ? new Set() : null;
    this.homing = !!config.homing;
    this.slowDuration = config.slowDuration || 0;
    this.slowMult = config.slowMult || 1.0;
    this.clusterOnLand = !!config.clusterOnLand;
    this.healingSteam = !!config.healingSteam;
    this.shatterOnEnd = !!config.shatterOnEnd;
    this.ignoreArmor = !!config.ignoreArmor;
    this.armorPen = config.armorPen ?? null;
    this.shieldMult = config.shieldMult ?? null;
    this.bossMult = config.bossMult || 1.0;
    this.knockback = config.knockback || 0;
    this.isMackerel = !!config.isMackerel;
    this.active = true;

    // Direction vectors
    this.vx = Math.cos(this.angle) * this.speed;
    this.vy = Math.sin(this.angle) * this.speed;

    // Mortar specific arc calculation
    this.arcHeight = 0;
    if (this.type === 'mortar') {
      const dx = this.targetX - this.startX;
      const dy = this.targetY - this.startY;
      this.totalDist = Math.hypot(dx, dy);
      this.flightTime = Math.max(0.05, this.totalDist / (this.speed || 440));
      this.elapsedTime = 0;
      this.peakHeight = Math.min(120, this.totalDist * 0.35);
      this.puddleDamage = config.puddleDamage;
      this.puddleRadius = config.puddleRadius;
      this.puddleDuration = config.puddleDuration;
    }
  }

  update(dt, onMortarLand, enemies = null, projectiles = null, particles = null) {
    if (!this.active) return;

    if (this.type === 'mortar') {
      this.elapsedTime += dt;
      const progress = Math.min(1.0, this.elapsedTime / this.flightTime);
      this.x = this.startX + (this.targetX - this.startX) * progress;
      this.y = this.startY + (this.targetY - this.startY) * progress;

      // Arc height (parabola)
      this.arcHeight = Math.sin(progress * Math.PI) * this.peakHeight;

      if (progress >= 1.0) {
        this.active = false;
        if (onMortarLand) {
          onMortarLand(this.targetX, this.targetY, this);
        }
      }
      return;
    }

    // Homing steering (with Boomerang Re-Hit support when combined with Pierce!)
    if (this.hitCooldownMap && this.hitCooldownMap.size > 0) {
      for (const [e, cd] of this.hitCooldownMap.entries()) {
        const nextCd = cd - dt;
        if (nextCd <= 0) this.hitCooldownMap.delete(e);
        else this.hitCooldownMap.set(e, nextCd);
      }
    }

    if (this.homing && enemies && enemies.length > 0) {
      let best = null;
      let bestDistSq = 300 * 300;
      let fallback = null;
      let fallbackDistSq = 300 * 300;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.active) continue;
        const dx = e.x - this.x;
        const dy = e.y - this.y;
        const dSq = dx * dx + dy * dy;
        const alreadyHit = this.hitSet && this.hitSet.has(e);
        if (!alreadyHit) {
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            best = e;
          }
        } else if (this.pierce && (!this.hitCooldownMap || !this.hitCooldownMap.has(e))) {
          // If no fresh enemy exists (e.g. solo Boss), allow homing+pierce bullet to loop back and re-hit!
          if (dSq < fallbackDistSq) {
            fallbackDistSq = dSq;
            fallback = e;
          }
        }
      }
      const target = best || fallback;
      if (target) {
        const desired = Math.atan2(target.y - this.y, target.x - this.x);
        let diff = desired - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const maxTurn = 10.5 * dt;
        this.angle += Math.max(-maxTurn, Math.min(maxTurn, diff));
        this.vx = Math.cos(this.angle) * this.speed;
        this.vy = Math.sin(this.angle) * this.speed;
      }
    }

    // Linear projectiles (bullet, flak spread, prism_orb)
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Unicorn Prism Orb paints a glowing rainbow prism trail on the floor scaled by charge size
    if (this.type === 'prism_orb' && particles && particles.addGroundCrack) {
      this._crackDistAcc = (this._crackDistAcc || 0) + Math.hypot(this.vx * dt, this.vy * dt);
      if (this._crackDistAcc >= 12) {
        this._crackDistAcc -= 12;
        particles.addGroundCrack(this.x, this.y, this.angle, Math.max(16, (this.radius || 16) * 1.45), 2.4);
        if (Math.random() < 0.7) {
          particles.emitSparks(this.x, this.y, '#f472b6', 2, 75);
        }
      }
    }

    // Distance traveled & arena bounds check (trigger shatter right inside screen bounds so shards are always visible!)
    const traveled = Math.hypot(this.x - this.startX, this.y - this.startY);
    const hitEdge = this.shatterOnEnd
      ? (this.x <= 24 || this.x >= GameConfig.CANVAS_WIDTH - 24 || this.y <= 24 || this.y >= GameConfig.CANVAS_HEIGHT - 24)
      : (this.x < -20 || this.x > GameConfig.CANVAS_WIDTH + 20 || this.y < -20 || this.y > GameConfig.CANVAS_HEIGHT + 20);
    if (traveled >= this.maxRange || hitEdge) {
      this.active = false;
      this.triggerShatter(projectiles, particles);
    }
  }

  triggerShatter(projectiles, particles) {
    if (!this.shatterOnEnd || !projectiles) return;
    this.shatterOnEnd = false;
    const sx = Math.max(28, Math.min(GameConfig.CANVAS_WIDTH - 28, this.x));
    const sy = Math.max(28, Math.min(GameConfig.CANVAS_HEIGHT - 28, this.y));
    const shardDmg = Math.max(10, Math.round(this.damage * 0.42));
    const colors = ['#f472b6', '#38bdf8', '#fde047', '#c084fc', '#4ade80'];
    if (particles) {
      particles.emitExplosion(sx, sy, '#e879f9', 16, 175);
    }
    // 5-way 360° chunky piercing rainbow star-comets (curve into arena enemies & pierce 4 targets each!)
    for (let i = 0; i < 5; i++) {
      const a = this.angle + Math.PI + ((i - 2) * (Math.PI * 2 / 5));
      projectiles.push(new Projectile({
        type: 'bullet',
        x: sx,
        y: sy,
        angle: a,
        speed: 540,
        damage: Math.max(12, Math.round(this.damage * 0.45)),
        size: 12,
        color: colors[i % colors.length],
        ownerKey: this.ownerKey,
        maxRange: 440,
        pierce: true,
        maxHits: 4,
        ignoreArmor: true,
        shieldMult: this.shieldMult || 1.0,
        bossMult: this.bossMult || 1.0,
        homing: true
      }));
    }
  }

  draw(ctx) {
    if (!this.active) return;

    ctx.save();
    const sx = Math.round(this.x / 2) * 2;
    const sy = Math.round(this.y / 2) * 2;

    if (this.type === 'mortar') {
      // Pixel oval drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(sx - 6, sy - 2, 12, 6);

      // Airborne Pixel Yuzu Orange
      const renderY = Math.round((this.y - this.arcHeight) / 2) * 2;
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 6, renderY - 6, 12, 12);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(sx - 4, renderY - 4, 8, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 2, renderY - 4, 4, 4);

      // Green Leaf on top (with golden aura if 'cluster' perk is active)
      if (this.clusterOnLand) {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.fillRect(sx - 8, renderY - 8, 16, 16);
      }
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(sx - 2, renderY - 8, 4, 4);

    } else if (this.type === 'prism_orb') {
      // Prism Unicorn: Luminous Iridescent Rainbow Aura Orb!
      const r = Math.max(12, Math.round(this.radius / 2) * 2);
      const t = performance.now() * 0.004;

      // 1. Soft outer aurora glow halo (melts smoothly into the arena)
      const haloR = r * 1.6;
      const haloGrad = ctx.createRadialGradient(sx, sy, r * 0.55, sx, sy, haloR);
      haloGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.55)');
      haloGrad.addColorStop(0.45, 'rgba(244, 114, 182, 0.42)');
      haloGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
      haloGrad.addColorStop(1.0, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 2. Frost-crystal halo if 'trail' slow perk is active
      if (this.slowDuration > 0) {
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy, r + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 3. Rotating 6-stop smooth Rainbow Gradient Sphere
      const gx = Math.cos(t) * r;
      const gy = Math.sin(t) * r;
      const rainbowGrad = ctx.createLinearGradient(sx - gx, sy - gy, sx + gx, sy + gy);
      rainbowGrad.addColorStop(0.0, '#ff6b9d');
      rainbowGrad.addColorStop(0.20, '#fb923c');
      rainbowGrad.addColorStop(0.40, '#fde047');
      rainbowGrad.addColorStop(0.60, '#4ade80');
      rainbowGrad.addColorStop(0.80, '#38bdf8');
      rainbowGrad.addColorStop(1.0, '#c084fc');
      ctx.fillStyle = rainbowGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();

      // 4. Translucent inner prism veil + radiant white starlight core
      const coreGrad = ctx.createRadialGradient(sx - r * 0.18, sy - r * 0.18, r * 0.08, sx, sy, r * 0.85);
      coreGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
      coreGrad.addColorStop(0.42, 'rgba(254, 249, 195, 0.68)');
      coreGrad.addColorStop(0.75, 'rgba(244, 114, 182, 0.25)');
      coreGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();

      // 5. Crisp luminous rainbow rim + rotating 4-point star glint
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 0.9);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      const starR = Math.max(5, r * 0.58);
      ctx.beginPath();
      ctx.moveTo(0, -starR);
      ctx.quadraticCurveTo(starR * 0.18, -starR * 0.18, starR, 0);
      ctx.quadraticCurveTo(starR * 0.18, starR * 0.18, 0, starR);
      ctx.quadraticCurveTo(-starR * 0.18, starR * 0.18, -starR, 0);
      ctx.quadraticCurveTo(-starR * 0.18, -starR * 0.18, 0, -starR);
      ctx.fill();
      ctx.restore();
    } else if (this.type === 'spread' && this.isMackerel) {
      // Penguin 'mackerel' perk: Giant Frozen Mackerel Missile!
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(-14, -6, 24, 12);
      ctx.fillRect(-18, -8, 6, 16);
      // Fish body & tail
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-12, -4, 20, 8);
      ctx.fillRect(-16, -6, 4, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-10, -2, 18, 4);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(-4, -2, 10, 2);
      // Eye & frost glint
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(4, -2, 2, 2);
      ctx.fillRect(8, -2, 4, 4);
    } else if (this.type === 'spread') {
      // Penguin Blizzard: Crisp 16-bit Ice Crystal Shard
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 4, sy - 2, 8, 4);
      ctx.fillRect(sx - 2, sy - 4, 4, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    } else if (this.ownerKey === 'fox') {
      // Kitsune 9-Tail Blazing Spirit Fireball with fiery comet tail!
      const dx = Math.cos(this.angle);
      const dy = Math.sin(this.angle);
      const t2x = Math.round((this.x - dx * 18) / 2) * 2;
      const t2y = Math.round((this.y - dy * 18) / 2) * 2;
      const t1x = Math.round((this.x - dx * 9) / 2) * 2;
      const t1y = Math.round((this.y - dy * 9) / 2) * 2;
      ctx.fillStyle = 'rgba(190, 18, 60, 0.72)';
      ctx.fillRect(t2x - 5, t2y - 5, 10, 10);
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 8, sy - 8, 16, 16);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(t1x - 6, t1y - 6, 12, 12);
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(sx - 6, sy - 6, 12, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    } else if (this.ownerKey === 'unicorn') {
      // Unicorn 'shatter' perk: Chunky Spinning Rainbow Star-Comet!
      const t1x = Math.round((this.x - Math.cos(this.angle) * 14) / 2) * 2;
      const t1y = Math.round((this.y - Math.sin(this.angle) * 14) / 2) * 2;
      ctx.fillStyle = 'rgba(232, 121, 249, 0.55)';
      ctx.fillRect(t1x - 6, t1y - 6, 12, 12);
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 10, sy - 4, 20, 8);
      ctx.fillRect(sx - 4, sy - 10, 8, 20);
      ctx.fillRect(sx - 8, sy - 8, 16, 16);
      ctx.fillStyle = this.color || '#e879f9';
      ctx.fillRect(sx - 8, sy - 3, 16, 6);
      ctx.fillRect(sx - 3, sy - 8, 6, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sx - 5, sy - 5, 10, 10);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    } else if (this.pierce) {
      // Duck 'pierce' perk: Golden-Emerald Sonic Piercing Lance!
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(-16, -2, 8, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-10, -4, 14, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-6, -4, 14, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, -2, 10, 4);
      ctx.fillRect(8, -2, 4, 4);
    } else if (this.homing) {
      // Duck 'homing' perk: Violet Seeker Wind Bolt!
      const tx = Math.round((this.x - Math.cos(this.angle) * 10) / 2) * 2;
      const ty = Math.round((this.y - Math.sin(this.angle) * 10) / 2) * 2;
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(tx - 2, ty - 2, 4, 4);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(Math.round((sx + tx) / 4) * 2 - 4, Math.round((sy + ty) / 4) * 2 - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    } else {
      // Duck Sonic Wind Bolt (Wizard of Legend blazing cyan-white trail!)
      const tx = Math.round((this.x - Math.cos(this.angle) * 10) / 2) * 2;
      const ty = Math.round((this.y - Math.sin(this.angle) * 10) / 2) * 2;
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(tx - 2, ty - 2, 4, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(Math.round((sx + tx) / 4) * 2 - 4, Math.round((sy + ty) / 4) * 2 - 4, 8, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
    }
    ctx.restore();
  }
}

