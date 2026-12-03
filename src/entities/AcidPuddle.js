/**
 * AcidPuddle.js (OnsenPool)
 * Capybara's Boiling Yuzu Onsen Hot Spring
 * Melts Demon Lord magic shields (3x damage) and boils front shields
 */
export class AcidPuddle {
  constructor(x, y, radius = 75, duration = 4.5, damagePerSec = 36, ownerKey = 'capybara') {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.duration = duration;
    this.timeRemaining = duration;
    this.damagePerSec = damagePerSec;
    this.ownerKey = ownerKey;
    this.tickTimer = 0;
    this.active = true;

    // Steam & Floating Yuzu Oranges
    this.yuzus = [
      { rx: -15, ry: -10, r: 5, rot: 0.2 },
      { rx: 20, ry: 12, r: 6, rot: -0.4 },
      { rx: 0, ry: 18, r: 4.5, rot: 0.8 }
    ];

    this.steam = [];
    for (let i = 0; i < 5; i++) {
      this.steam.push({
        rx: (Math.random() - 0.5) * radius,
        ry: (Math.random() - 0.5) * radius,
        r: 8 + Math.random() * 8,
        speed: 15 + Math.random() * 15,
        offset: Math.random() * Math.PI * 2
      });
    }
  }

  update(dt, enemies, combatSystem) {
    this.timeRemaining -= dt;
    if (this.timeRemaining <= 0) {
      this.active = false;
      return;
    }

    this.tickTimer += dt;
    if (this.tickTimer >= 0.2) {
      const damageThisTick = this.damagePerSec * 0.2;
      this.tickTimer = 0;

      for (const enemy of enemies) {
        if (!enemy.active) continue;
        const dx = enemy.x - this.x;
        const dy = enemy.y - this.y;
        const distSq = dx * dx + dy * dy;
        const maxDist = this.radius + enemy.radius;
        if (distSq <= maxDist * maxDist) {
          combatSystem.applyAcidDamage(enemy, damageThisTick, this.ownerKey);
        }
      }
    }
  }

  static _getOnsenSprite() {
    if (AcidPuddle._onsenSprite) return AcidPuddle._onsenSprite;
    if (typeof document === 'undefined') return null;
    const size = 160;
    const half = size / 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(half, half, half * 0.06, half, half, half - 2);
    grad.addColorStop(0.0, 'rgba(254, 249, 195, 0.62)'); // Warm Yuzu-Cream Core
    grad.addColorStop(0.36, 'rgba(190, 242, 100, 0.52)'); // Luminous Matcha-Lime
    grad.addColorStop(0.72, 'rgba(101, 163, 13, 0.44)');  // Rich Herbal Jade
    grad.addColorStop(0.92, 'rgba(77, 124, 15, 0.28)');   // Deep Herbal Edge
    grad.addColorStop(1.0, 'rgba(63, 98, 18, 0)');
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(half, half, half - 2, 0, Math.PI * 2);
    gctx.fill();

    AcidPuddle._onsenSprite = c;
    return c;
  }

  static _getFoxfireSprite() {
    if (AcidPuddle._foxfireSprite) return AcidPuddle._foxfireSprite;
    if (typeof document === 'undefined') return null;
    const size = 160;
    const half = size / 2;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const grad = gctx.createRadialGradient(half, half, half * 0.08, half, half, half - 2);
    grad.addColorStop(0.0, 'rgba(253, 224, 71, 0.58)');
    grad.addColorStop(0.45, 'rgba(249, 115, 22, 0.54)');
    grad.addColorStop(0.80, 'rgba(190, 18, 60, 0.45)');
    grad.addColorStop(1.0, 'rgba(159, 18, 57, 0)');
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(half, half, half - 2, 0, Math.PI * 2);
    gctx.fill();

    AcidPuddle._foxfireSprite = c;
    return c;
  }

  draw(ctx, nowMs = performance.now()) {
    ctx.save();
    const alpha = Math.min(1.0, this.timeRemaining / 0.8) * 0.55;
    const sx = Math.round(this.x / 2) * 2;
    const sy = Math.round(this.y / 2) * 2;
    const now = nowMs * 0.003;

    if (this.ownerKey === 'fox') {
      // Kitsune Spirit Foxfire Burning Pool (cached offscreen radial glow — zero per-frame gradient!)
      const pulse = 0.88 + 0.12 * Math.sin(now * 3.5);
      const foxSprite = AcidPuddle._getFoxfireSprite();
      if (foxSprite) {
        ctx.globalAlpha = Math.min(1, alpha * 1.15 * pulse);
        ctx.drawImage(foxSprite, sx - this.radius, sy - this.radius, this.radius * 2, this.radius * 2);
        ctx.globalAlpha = 1;
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(249, 115, 22, ${(alpha * 0.5 * pulse).toFixed(3)})`;
        ctx.fill();
      }

      // Flickering 16-bit Pixel Foxfire Flame Tongues
      const flameCount = 7;
      for (let i = 0; i < flameCount; i++) {
        const a = (i / flameCount) * Math.PI * 2 + Math.sin(now * 0.8 + i) * 0.25;
        const dist = (i === 0 ? 0 : this.radius * (0.38 + (i % 2) * 0.28));
        const fx = Math.round((sx + Math.cos(a) * dist) / 2) * 2;
        const fy = Math.round((sy + Math.sin(a) * dist * 0.72) / 2) * 2;
        const flicker = Math.round((Math.sin(now * 5 + i * 1.7) * 3) / 2) * 2;

        ctx.fillStyle = '#fb7185';
        ctx.fillRect(fx - 4, fy - 8 + flicker, 8, 10);
        ctx.fillStyle = '#f97316';
        ctx.fillRect(fx - 3, fy - 6 + flicker, 6, 8);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(fx - 2, fy - 4 + flicker, 4, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(fx - 1, fy - 2 + flicker, 2, 2);
      }

      // Rising Spirit Fire Embers
      for (let i = 0; i < this.steam.length; i++) {
        const st = this.steam[i];
        const rise = Math.round(((now * 28 + st.offset * 12) % (this.radius * 0.85)) / 2) * 2;
        const ex = Math.round((sx + st.rx * 0.75) / 2) * 2;
        const ey = Math.round((sy + st.ry * 0.65 - rise) / 2) * 2;
        ctx.fillStyle = i % 2 === 0 ? `rgba(253, 224, 71, ${alpha * 1.3})` : `rgba(244, 114, 182, ${alpha * 1.3})`;
        ctx.fillRect(ex - 2, ey - 2, 4, 4);
      }

      ctx.restore();
      return;
    }

    // 1. Herbal Matcha-Jade & Warm Yuzu-Gold Onsen Hot Spring (pre-baked radial sprite — zero per-frame gradient allocation!)
    const fadeAlpha = Math.min(1.0, this.timeRemaining / 0.8);
    const pulseR = this.radius * (0.95 + 0.05 * Math.sin(now * 2.4));
    const sprite = AcidPuddle._getOnsenSprite();
    if (sprite) {
      ctx.globalAlpha = fadeAlpha;
      ctx.drawImage(sprite, sx - pulseR, sy - pulseR, pulseR * 2, pulseR * 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.beginPath();
      ctx.arc(sx, sy, pulseR, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(132, 204, 22, ${fadeAlpha * 0.48})`;
      ctx.fill();
    }

    // Single gentle expanding herbal-foam ripple ring
    const rp = (now * 0.42) % 1;
    const ripR = this.radius * (0.24 + rp * 0.66);
    ctx.beginPath();
    ctx.arc(sx, sy, ripR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(254, 249, 195, ${(fadeAlpha * (1 - rp) * 0.38).toFixed(3)})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 2. Floating 16-bit Pixel Yuzu Oranges with crisp pixel foam highlights
    for (const yz of this.yuzus) {
      const bob = Math.round((Math.sin(now + yz.rot) * 2) / 2) * 2;
      const yx = Math.round((sx + yz.rx) / 2) * 2;
      const yy = Math.round((sy + yz.ry + bob) / 2) * 2;
      ctx.fillStyle = `rgba(236, 252, 203, ${(fadeAlpha * 0.52).toFixed(2)})`;
      ctx.fillRect(yx - 8, yy + 4, 16, 2);

      ctx.fillStyle = '#3b2316';
      ctx.fillRect(yx - 6, yy - 6, 12, 12);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(yx - 4, yy - 4, 8, 8);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(yx - 4, yy - 4, 6, 6);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(yx - 2, yy - 4, 4, 4);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(yx - 2, yy - 8, 4, 4);
      ctx.fillStyle = '#84cc16';
      ctx.fillRect(yx, yy - 8, 2, 2);
    }

    // 3. Soft Warm-Ivory Onsen Steam Clouds & Simmering Bubbles (Emerald crosses if 'steam' perk is active!)
    for (let i = 0; i < this.steam.length; i++) {
      const st = this.steam[i];
      const cycle = ((now * 0.55 + st.offset) % 1);
      const steamY = Math.round((cycle * this.radius * 0.78) / 2) * 2;
      const sway = Math.round((Math.sin(now * 1.8 + st.offset * 3) * 4) / 2) * 2;
      const stx = Math.round((sx + st.rx * 0.8 + sway) / 2) * 2;
      const sty = Math.round((sy + st.ry * 0.7 - steamY) / 2) * 2;
      const stAlpha = fadeAlpha * Math.sin(cycle * Math.PI) * 0.72;

      // Warm ivory steam puff (with slight sage tint when healingSteam perk is active)
      ctx.fillStyle = this.healingSteam
        ? `rgba(187, 247, 208, ${stAlpha})`
        : `rgba(250, 248, 242, ${stAlpha})`;
      ctx.fillRect(stx - 4, sty - 4, 8, 6);
      ctx.fillStyle = `rgba(255, 254, 245, ${stAlpha * 0.8})`;
      ctx.fillRect(stx - 2, sty - 6, 4, 4);

      if (this.healingSteam && i % 2 === 0) {
        ctx.fillStyle = `rgba(134, 239, 172, ${Math.min(1, stAlpha * 1.35)})`;
        ctx.fillRect(stx - 1, sty - 8, 2, 6);
        ctx.fillRect(stx - 3, sty - 6, 6, 2);
      }
    }

    ctx.restore();
  }
}

