/**
 * EnemyProjectile.js
 * Ranged projectiles fired by Goblin Archers, Void Warlocks, and Frost Catapults
 */
export class EnemyProjectile {
  constructor(config) {
    this.x = config.x;
    this.y = config.y;
    this.targetX = config.targetX;
    this.targetY = config.targetY;
    this.speed = config.speed || 260;
    this.damage = config.damage || 8;
    this.color = config.color || '#f97316';
    this.kind = config.kind || 'arrow'; // 'arrow' | 'void_orb' | 'frost_boulder' | 'spiked_club'
    this.chillDuration = config.chillDuration || 0;
    this.stunDuration = config.stunDuration || 0;
    this.active = true;

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    this.angle = Math.atan2(dy, dx);
    this.vx = (dx / dist) * this.speed;
    this.vy = (dy / dist) * this.speed;
    this.elapsed = 0;
    this.totalTime = dist / this.speed;
  }

  update(dt, baseCore, particles, soundManager, onHitBase) {
    if (!this.active) return;
    this.elapsed += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    const distToBase = Math.hypot(this.x - baseCore.x, this.y - baseCore.y);
    if (distToBase <= baseCore.radius + 6 || this.elapsed >= this.totalTime + 0.05) {
      this.active = false;
      const dmgTaken = baseCore.takeDamage(this.damage, particles, soundManager);
      if (particles) {
        if (this.kind === 'spiked_club') {
          particles.emitExplosion(baseCore.x, baseCore.y, '#d97706', 18, 175);
          if (particles.addShockwave) particles.addShockwave(baseCore.x, baseCore.y, 58, '#fbbf24', 0.38, 3.5);
        } else if (this.kind === 'dragon_fireball') {
          particles.emitExplosion(baseCore.x, baseCore.y, '#f97316', 26, 210);
          if (particles.addShockwave) particles.addShockwave(baseCore.x, baseCore.y, 76, '#f97316', 0.45, 4);
        } else if (this.kind === 'demon_meteor') {
          particles.emitExplosion(baseCore.x, baseCore.y, '#a855f7', 28, 225);
          if (particles.addShockwave) particles.addShockwave(baseCore.x, baseCore.y, 82, '#dc2626', 0.48, 4.5);
          if (particles.addImpactCrater) {
            particles.addImpactCrater(baseCore.x, baseCore.y, 58, '#a855f7', 2.6);
          }
        } else if (this.kind === 'astral_orb') {
          particles.emitExplosion(baseCore.x, baseCore.y, '#38bdf8', 28, 225);
          if (particles.addShockwave) particles.addShockwave(baseCore.x, baseCore.y, 78, '#38bdf8', 0.46, 4);
          if (particles.addImpactCrater) {
            particles.addImpactCrater(baseCore.x, baseCore.y, 56, '#38bdf8', 2.6);
          }
        } else if (this.kind === 'void_drain') {
          particles.emitSparks(baseCore.x, baseCore.y, '#e879f9', 8, 110);
        }
      }
      const purifyMult = Math.max(0.2, 1 - (baseCore.runeEffects?.purifyPct || 0));
      if (this.chillDuration > 0 && baseCore.slots && baseCore.slots.length > 0) {
        const slot = baseCore.slots[Math.floor(Math.random() * baseCore.slots.length)];
        slot.chillTimer = Math.max(slot.chillTimer || 0, this.chillDuration * purifyMult);
      }
      if (this.stunDuration > 0 && baseCore.slots && baseCore.slots.length > 0) {
        const slot = baseCore.slots[Math.floor(Math.random() * baseCore.slots.length)];
        if (slot.applyEmpLock) slot.applyEmpLock(this.stunDuration * purifyMult);
      }
      if (onHitBase) onHitBase(dmgTaken, this);
    }
  }

  draw(ctx) {
    if (!this.active) return;
    ctx.save();
    const sx = Math.round(this.x / 2) * 2;
    const sy = Math.round(this.y / 2) * 2;

    if (this.kind === 'frost_boulder') {
      const arc = Math.sin(Math.min(1, this.elapsed / Math.max(0.1, this.totalTime)) * Math.PI) * 34;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(sx - 6, sy - 2, 12, 4);
      const ry = Math.round((this.y - arc) / 2) * 2;
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 8, ry - 8, 16, 16);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(sx - 6, ry - 6, 12, 12);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx - 4, ry - 4, 6, 6);
    } else if (this.kind === 'spiked_club') {
      // Massive Spinning Spiked Orc Warlord Club!
      ctx.translate(sx, sy);
      // Faint spin motion ring
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();

      ctx.rotate(this.elapsed * 14);
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(-17, -7, 34, 14);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-14, -4, 28, 8);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(0, -7, 14, 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(3, -11, 5, 5);
      ctx.fillRect(9, 6, 5, 5);
      ctx.fillRect(13, -3, 5, 6);
      ctx.fillRect(2, 6, 4, 4);
    } else if (this.kind === 'dragon_fireball') {
      // Giant Blazing Crimson Dragon Fireball with long comet flame tail
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);

      const tail = ctx.createLinearGradient(-48, 0, 10, 0);
      tail.addColorStop(0, 'rgba(239, 68, 68, 0)');
      tail.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
      tail.addColorStop(1, 'rgba(253, 224, 71, 0.95)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(-48, 0);
      ctx.lineTo(2, -16);
      ctx.lineTo(12, 0);
      ctx.lineTo(2, 16);
      ctx.closePath();
      ctx.fill();

      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 28);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      aura.addColorStop(0.35, 'rgba(253, 224, 71, 0.9)');
      aura.addColorStop(0.7, 'rgba(239, 68, 68, 0.55)');
      aura.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(-9, -9, 18, 18);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -3, 6, 6);
    } else if (this.kind === 'demon_meteor') {
      // Giant Demon Lord Dark Obsidian-Hellfire Curse Meteor
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);

      const tail = ctx.createLinearGradient(-50, 0, 10, 0);
      tail.addColorStop(0, 'rgba(126, 34, 206, 0)');
      tail.addColorStop(0.5, 'rgba(220, 38, 38, 0.6)');
      tail.addColorStop(1, 'rgba(168, 85, 247, 0.95)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(-50, 0);
      ctx.lineTo(0, -17);
      ctx.lineTo(10, 0);
      ctx.lineTo(0, 17);
      ctx.closePath();
      ctx.fill();

      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      aura.addColorStop(0, 'rgba(253, 224, 71, 0.9)');
      aura.addColorStop(0.4, 'rgba(239, 68, 68, 0.8)');
      aura.addColorStop(0.75, 'rgba(126, 34, 206, 0.5)');
      aura.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(this.elapsed * 9);
      ctx.fillStyle = '#090512';
      ctx.fillRect(-15, -15, 30, 30);
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(-12, -12, 24, 24);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-8, -8, 16, 16);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-4, -4, 8, 8);
    } else if (this.kind === 'astral_orb') {
      // Giant Astral Sovereign Luminous Cosmic Rift Orb
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);
      const tailGrad = ctx.createLinearGradient(-52, 0, 12, 0);
      tailGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
      tailGrad.addColorStop(0.55, 'rgba(139, 92, 246, 0.62)');
      tailGrad.addColorStop(1, 'rgba(56, 189, 248, 0.95)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(-52, 0);
      ctx.lineTo(2, -15);
      ctx.lineTo(10, 0);
      ctx.lineTo(2, 15);
      ctx.closePath();
      ctx.fill();

      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 30);
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      aura.addColorStop(0.4, 'rgba(56, 189, 248, 0.9)');
      aura.addColorStop(0.75, 'rgba(168, 85, 247, 0.5)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(this.elapsed * 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-12, -12, 24, 24);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -4, 8, 8);
    } else if (this.kind === 'void_drain') {
      // Void Leech Mana-Drain Bolt
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 6, sy - 6, 12, 12);
      ctx.fillStyle = '#d946ef';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#67e8f9';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    } else if (this.kind === 'void_orb') {
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(sx - 6, sy - 6, 12, 12);
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(sx - 4, sy - 4, 8, 8);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(sx - 2, sy - 2, 4, 4);
    } else {
      // Flaming arrow
      ctx.translate(sx, sy);
      ctx.rotate(this.angle);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-10, -2, 14, 4);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(2, -4, 6, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(4, -2, 4, 4);
    }
    ctx.restore();
  }
}
