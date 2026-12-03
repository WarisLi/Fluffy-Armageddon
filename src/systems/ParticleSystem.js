/**
 * ParticleSystem.js
 * Retro pixel particles, explosions, bullet trails and lightning arcs
 */
export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.lightningArcs = [];
    this.beams = [];
    this.flyingCoins = [];
    this.groundCracks = [];
    this.impactCraters = [];
    this.shockwaves = [];
    this.portals = [];
    this.maxParticles = 320;
    // Pre-allocated flat pool for zero-GC particles (fixed ~30KB footprint)
    this._particlePool = new Array(this.maxParticles);
    for (let i = 0; i < this.maxParticles; i++) {
      this._particlePool[i] = { x: 0, y: 0, vx: 0, vy: 0, color: '#fff', size: 3, life: 0, maxLife: 0.4, isPixel: true };
    }
    this._particleCount = 0;
    this.emitScale = 1.0; // Automatically scaled down at 3x/4x speed to prevent particle spam
    this.maxFlyingCoins = 75;
    this.maxBeams = 24;
    this.maxLightning = 24;
    this.maxGroundCracks = 90;
    this.maxImpactCraters = 24;
    this.maxShockwaves = 20;
    this.maxPortals = 16;
  }

  addPortal(x, y, radius = 40, color = '#a855f7', accent = '#38bdf8', duration = 1.8) {
    if (this.portals.length >= this.maxPortals) this.portals.shift();
    this.portals.push({
      x, y, radius, color, accent,
      duration,
      maxDuration: duration,
      spin: Math.random() * Math.PI * 2
    });
  }

  addShockwave(x, y, maxRadius = 64, color = '#38bdf8', duration = 0.45, lineWidth = 3) {
    if (this.shockwaves.length >= this.maxShockwaves) this.shockwaves.shift();
    this.shockwaves.push({
      x, y,
      maxRadius,
      color,
      duration,
      maxDuration: duration,
      lineWidth
    });
  }

  setSpeedScale(speedSteps = 1) {
    if (speedSteps >= 4) this.emitScale = 0.42;
    else if (speedSteps === 3) this.emitScale = 0.6;
    else this.emitScale = 1.0;
  }

  addParticle(x, y, vx, vy, color, size = 3, life = 0.4, isPixel = true) {
    const cap = this.emitScale < 0.7 ? Math.round(this.maxParticles * 0.65) : this.maxParticles;
    if (this._particleCount >= cap) return;
    const p = this._particlePool[this._particleCount++];
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.color = color;
    p.size = size;
    p.life = life;
    p.maxLife = life;
    p.isPixel = isPixel;
  }

  emitSparks(x, y, color = '#ffdf4a', count = 6, speed = 120) {
    const n = this.emitScale < 1.0 ? Math.max(1, Math.round(count * this.emitScale)) : count;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + 0.7 * Math.random()) * speed;
      this.addParticle(
        x, y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        color,
        2 + Math.random() * 2,
        0.25 + Math.random() * 0.25
      );
    }
  }

  emitExplosion(x, y, color = '#ff3b68', count = 18, radius = 220) {
    const n = this.emitScale < 1.0 ? Math.max(2, Math.round(count * this.emitScale)) : count;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.2 + 0.8 * Math.random()) * radius;
      const pColor = Math.random() > 0.4 ? color : (Math.random() > 0.5 ? '#ffdf4a' : '#ffffff');
      this.addParticle(
        x, y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        pColor,
        3 + Math.random() * 3,
        0.35 + Math.random() * 0.35
      );
    }
  }

  addBeam(x1, y1, x2, y2, color = '#45f3ff', width = 5, duration = 0.22, tapered = false) {
    if (this.beams.length >= this.maxBeams) this.beams.shift();
    this.beams.push({
      x1, y1, x2, y2, color, width, duration, maxDuration: duration, tapered
    });
  }

  addGroundCrack(x, y, angle, size = 24, duration = 2.4) {
    if (this.groundCracks.length >= this.maxGroundCracks) {
      this.groundCracks.shift();
    }
    const width = Number.isFinite(size) && size > 0 ? size : 24;
    const len = 18;
    this.groundCracks.push({
      x: Math.round(x / 2) * 2,
      y: Math.round(y / 2) * 2,
      ex: Math.round((x + Math.cos(angle) * len) / 2) * 2,
      ey: Math.round((y + Math.sin(angle) * len) / 2) * 2,
      angle,
      width,
      sparkX: Math.round((x + (Math.random() - 0.5) * width) / 2) * 2,
      sparkY: Math.round((y + (Math.random() - 0.5) * width) / 2) * 2,
      duration,
      maxDuration: duration
    });
  }

  addImpactCrater(x, y, radius = 56, glowColor = '#fb7185', duration = 3.2) {
    if (this.impactCraters.length >= this.maxImpactCraters) {
      this.impactCraters.shift();
    }
    const cx = Math.round(x / 2) * 2;
    const cy = Math.round(y / 2) * 2;
    const aspectY = 0.66; // 3/4 top-down dungeon perspective foreshortening

    // 1. Irregular 12-point jagged crater rim polygon
    const rimPts = [];
    const rimCount = 12;
    for (let i = 0; i < rimCount; i++) {
      const a = (i / rimCount) * Math.PI * 2;
      const rJitter = radius * (0.46 + (Math.sin(i * 2.7) * 0.06) + (Math.random() - 0.5) * 0.08);
      rimPts.push({
        x: Math.round((cx + Math.cos(a) * rJitter) / 2) * 2,
        y: Math.round((cy + Math.sin(a) * rJitter * aspectY) / 2) * 2
      });
    }

    // 2. Branching zig-zag fractures radiating from the crater rim (not center-spokes!)
    const cracks = [];
    const crackCount = 8;
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < crackCount; i++) {
      const a0 = baseAngle + (i / crackCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.28;
      const r0 = radius * (0.38 + Math.random() * 0.1);
      const r1 = radius * (0.62 + Math.random() * 0.12);
      const r2 = radius * (0.86 + Math.random() * 0.16);
      const r3 = radius * (1.05 + Math.random() * 0.22);
      const a1 = a0 + (Math.random() - 0.5) * 0.26;
      const a2 = a1 + (Math.random() - 0.5) * 0.34;
      const a3 = a2 + (Math.random() - 0.5) * 0.38;

      const p0 = { x: Math.round((cx + Math.cos(a0) * r0) / 2) * 2, y: Math.round((cy + Math.sin(a0) * r0 * aspectY) / 2) * 2 };
      const p1 = { x: Math.round((cx + Math.cos(a1) * r1) / 2) * 2, y: Math.round((cy + Math.sin(a1) * r1 * aspectY) / 2) * 2 };
      const p2 = { x: Math.round((cx + Math.cos(a2) * r2) / 2) * 2, y: Math.round((cy + Math.sin(a2) * r2 * aspectY) / 2) * 2 };
      const p3 = { x: Math.round((cx + Math.cos(a3) * r3) / 2) * 2, y: Math.round((cy + Math.sin(a3) * r3 * aspectY) / 2) * 2 };

      // Secondary Y-fork branch splitting off from p1 or p2
      const forkAng = a1 + (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.35);
      const forkR = r1 + radius * (0.28 + Math.random() * 0.18);
      const forkEnd = {
        x: Math.round((cx + Math.cos(forkAng) * forkR) / 2) * 2,
        y: Math.round((cy + Math.sin(forkAng) * forkR * aspectY) / 2) * 2
      };

      cracks.push({ p0, p1, p2, p3, forkEnd });
    }

    // 3. Ejected broken stone rubble & glowing embers around the crater lip
    const rubble = [];
    for (let i = 0; i < 10; i++) {
      const ra = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const rd = radius * (0.52 + Math.random() * 0.42);
      rubble.push({
        x: Math.round((cx + Math.cos(ra) * rd) / 2) * 2,
        y: Math.round((cy + Math.sin(ra) * rd * aspectY) / 2) * 2,
        w: Math.random() < 0.5 ? 6 : 4,
        h: 4,
        ember: i % 3 === 0
      });
    }

    this.impactCraters.push({
      x: cx,
      y: cy,
      radius,
      aspectY,
      glowColor,
      rimPts,
      cracks,
      rubble,
      duration,
      maxDuration: duration
    });
  }

  addLightning(segments, color = '#c35cff', duration = 0.42) {
    if (this.lightningArcs.length >= this.maxLightning) this.lightningArcs.shift();

    // Subdivide straight hops into jagged zigzag electric vertices + fork branches!
    const jagged = [];
    const branches = [];
    for (let i = 0; i < segments.length - 1; i++) {
      const a = segments[i];
      const b = segments[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1) continue;
      const nx = -dy / dist;
      const ny = dx / dist;
      const steps = Math.max(3, Math.min(8, Math.floor(dist / 22)));
      jagged.push({ x: a.x, y: a.y });
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const offset = (s % 2 === 0 ? 1 : -1) * (8 + Math.random() * 14);
        const px = a.x + dx * t + nx * offset;
        const py = a.y + dy * t + ny * offset;
        jagged.push({ x: px, y: py });

        // Occasional electric fork branch
        if (Math.random() < 0.35) {
          const bAngle = Math.atan2(dy, dx) + (Math.random() < 0.5 ? 0.65 : -0.65);
          const bLen = 14 + Math.random() * 18;
          branches.push([
            { x: px, y: py },
            { x: px + Math.cos(bAngle) * bLen * 0.5 + (Math.random() - 0.5) * 8, y: py + Math.sin(bAngle) * bLen * 0.5 + (Math.random() - 0.5) * 8 },
            { x: px + Math.cos(bAngle) * bLen, y: py + Math.sin(bAngle) * bLen }
          ]);
        }
      }
    }
    if (segments.length > 0) {
      jagged.push({ x: segments[segments.length - 1].x, y: segments[segments.length - 1].y });
    }

    this.lightningArcs.push({
      segments: jagged,
      branches,
      color,
      duration,
      maxDuration: duration
    });
  }

  emitFlyingCoins(startX, startY, targetX, targetY, count = 2, onArrive = null) {
    const allowed = Math.max(0, this.maxFlyingCoins - this.flyingCoins.length);
    const actualCount = Math.min(count, allowed);
    for (let i = 0; i < actualCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 90;
      this.flyingCoins.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        targetX,
        targetY,
        age: 0,
        burstDuration: 0.15 + Math.random() * 0.08,
        speed: 0,
        wobble: Math.random() * Math.PI * 2,
        onArrive
      });
    }
  }

  update(dt) {
    // Update pooled particles with O(1) Swap-and-Pop (zero splice, zero GC)
    for (let i = this._particleCount - 1; i >= 0; i--) {
      const p = this._particlePool[i];
      p.life -= dt;
      if (p.life <= 0) {
        const lastIdx = this._particleCount - 1;
        if (i !== lastIdx) {
          this._particlePool[i] = this._particlePool[lastIdx];
          this._particlePool[lastIdx] = p;
        }
        this._particleCount--;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94; // slight drag
      p.vy *= 0.94;
    }

    // Update beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.duration -= dt;
      if (b.duration <= 0) {
        this.beams.splice(i, 1);
      }
    }

    // Update lightning
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const l = this.lightningArcs[i];
      l.duration -= dt;
      if (l.duration <= 0) {
        this.lightningArcs.splice(i, 1);
      }
    }

    // Update ground cracks & impact craters (heal back to normal over time)
    for (let i = this.groundCracks.length - 1; i >= 0; i--) {
      this.groundCracks[i].duration -= dt;
      if (this.groundCracks[i].duration <= 0) {
        this.groundCracks.splice(i, 1);
      }
    }
    for (let i = this.impactCraters.length - 1; i >= 0; i--) {
      this.impactCraters[i].duration -= dt;
      if (this.impactCraters[i].duration <= 0) {
        this.impactCraters.splice(i, 1);
      }
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].duration -= dt;
      if (this.shockwaves[i].duration <= 0) {
        this.shockwaves.splice(i, 1);
      }
    }
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const pt = this.portals[i];
      pt.duration -= dt;
      pt.spin += dt * 4.5;
      if (pt.duration <= 0) {
        this.portals.splice(i, 1);
      }
    }

    // Update Flying Gold Coins
    for (let i = this.flyingCoins.length - 1; i >= 0; i--) {
      const c = this.flyingCoins[i];
      c.age += dt;
      c.wobble += dt * 14;

      if (c.age < c.burstDuration) {
        // Initial burst scattering outward
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= 0.92;
        c.vy *= 0.92;
      } else {
        // Accelerate magnetically towards Sacred Crystal
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const dist = Math.hypot(dx, dy);

        if (dist <= 22) {
          // Arrived at Crystal!
          if (c.onArrive) c.onArrive();
          this.emitSparks(c.targetX, c.targetY, '#ffd700', 3, 70);
          this.flyingCoins.splice(i, 1);
          continue;
        }

        c.speed = Math.min(820, c.speed + dt * 1600);
        c.x += (dx / dist) * c.speed * dt;
        c.y += (dy / dist) * c.speed * dt;
      }
    }
  }

  drawGroundCracks(ctx) {
    if (this.groundCracks.length === 0 && this.impactCraters.length === 0 && this.portals.length === 0) return;
    const rainbowBands = ['#f472b6', '#fde047', '#4ade80', '#38bdf8', '#c084fc'];
    ctx.save();
    // 1. Unicorn Rainbow Prism Floor Trail
    for (const c of this.groundCracks) {
      const ratio = Math.max(0, c.duration / c.maxDuration);
      const alpha = (ratio > 0.4 ? 1 : ratio / 0.4) * 0.58;
      const perpX = -Math.sin(c.angle);
      const perpY = Math.cos(c.angle);
      const halfW = Math.max(10, c.width * 0.62);
      const mx = (c.x + c.ex) * 0.5;
      const my = (c.y + c.ey) * 0.5;

      // Silky transverse Rainbow Aurora Gradient Ribbon (melts softly at edges!)
      const auroraGrad = ctx.createLinearGradient(
        mx - perpX * halfW, my - perpY * halfW,
        mx + perpX * halfW, my + perpY * halfW
      );
      auroraGrad.addColorStop(0.0, 'rgba(255, 107, 157, 0)');
      auroraGrad.addColorStop(0.14, 'rgba(255, 107, 157, 0.85)');
      auroraGrad.addColorStop(0.30, 'rgba(251, 146, 60, 0.85)');
      auroraGrad.addColorStop(0.46, 'rgba(253, 224, 71, 0.88)');
      auroraGrad.addColorStop(0.62, 'rgba(74, 222, 128, 0.85)');
      auroraGrad.addColorStop(0.78, 'rgba(56, 189, 248, 0.85)');
      auroraGrad.addColorStop(0.90, 'rgba(192, 132, 252, 0.82)');
      auroraGrad.addColorStop(1.0, 'rgba(192, 132, 252, 0)');

      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      ctx.lineWidth = halfW * 2;
      ctx.strokeStyle = auroraGrad;
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(c.ex, c.ey);
      ctx.stroke();

      // Twinkling white starlight mote on the rainbow aurora floor
      ctx.globalAlpha = Math.min(1, alpha * 1.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(c.sparkX - 1, c.sparkY - 1, 2, 2);
    }

    // 2. Kitsune Meteor Impact Craters (2.5D Sunken Pit + Cliff Wall + Branching Rim Cracks + Rubble)
    for (const cr of this.impactCraters) {
      const ratio = Math.max(0, cr.duration / cr.maxDuration);
      const alpha = ratio > 0.35 ? 0.95 : Math.max(0, ratio / 0.35) * 0.95;
      const heat = Math.max(0, Math.min(1, (ratio - 0.15) / 0.85)); // Molten glow cools over time
      const rx = cr.radius;
      const ry = cr.radius * (cr.aspectY || 0.66);

      ctx.globalAlpha = alpha;

      // A. Outer scorched blast soot oval
      ctx.fillStyle = 'rgba(7, 4, 14, 0.52)';
      ctx.beginPath();
      ctx.ellipse(cr.x, cr.y, rx * 0.95, ry * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();

      // B. Branching radial fractures (stone highlight lip + dark chasm + cooling magma vein)
      if (cr.cracks) {
        ctx.lineCap = 'square';
        // Stone edge highlight (+2px Y)
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (const c of cr.cracks) {
          ctx.moveTo(c.p0.x, c.p0.y + 2);
          ctx.lineTo(c.p1.x, c.p1.y + 2);
          ctx.lineTo(c.p2.x, c.p2.y + 2);
          ctx.lineTo(c.p3.x, c.p3.y + 2);
        }
        ctx.stroke();

        // Dark fracture chasm
        ctx.strokeStyle = '#07040e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (const c of cr.cracks) {
          ctx.moveTo(c.p0.x, c.p0.y);
          ctx.lineTo(c.p1.x, c.p1.y);
          ctx.lineTo(c.p2.x, c.p2.y);
          ctx.lineTo(c.p3.x, c.p3.y);
          ctx.moveTo(c.p1.x, c.p1.y);
          ctx.lineTo(c.forkEnd.x, c.forkEnd.y);
        }
        ctx.stroke();

        // Molten inner vein (bright near crater, fades as it cools)
        if (heat > 0.05) {
          ctx.globalAlpha = alpha * heat;
          ctx.strokeStyle = cr.glowColor;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (const c of cr.cracks) {
            ctx.moveTo(c.p0.x, c.p0.y);
            ctx.lineTo(c.p1.x, c.p1.y);
            ctx.lineTo(c.p2.x, c.p2.y);
          }
          ctx.stroke();
          ctx.globalAlpha = alpha;
        }
      }

      // C. Jagged 2.5D Crater Basin (Uplifted outer stone rim -> inner cliff wall -> deep pit floor)
      if (cr.rimPts && cr.rimPts.length > 0) {
        // Outer raised stone lip
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        cr.rimPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.stroke();

        // Inner cliff wall shadow (shifted down to create 3D sunken depth on top wall)
        ctx.fillStyle = '#261f38';
        ctx.fill();

        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#07040e';
        ctx.beginPath();
        cr.rimPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y + 5);
          else ctx.lineTo(p.x, p.y + 5);
        });
        ctx.closePath();
        ctx.fill();

        // Glowing molten magma pool at bottom of pit
        if (heat > 0.05) {
          ctx.globalAlpha = alpha * heat;
          ctx.fillStyle = cr.glowColor;
          ctx.beginPath();
          ctx.ellipse(cr.x, cr.y + 3, rx * 0.24, ry * 0.24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.ellipse(cr.x, cr.y + 3, rx * 0.12, ry * 0.12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // D. Ejected 16-bit broken stone rubble & embers around crater rim
      if (cr.rubble) {
        for (const r of cr.rubble) {
          ctx.fillStyle = '#07040e';
          ctx.fillRect(r.x - r.w / 2, r.y, r.w, r.h);
          ctx.fillStyle = '#475569';
          ctx.fillRect(r.x - r.w / 2, r.y - 2, r.w, r.h);
          ctx.fillStyle = r.ember && heat > 0.2 ? '#fde047' : '#94a3b8';
          ctx.fillRect(r.x - r.w / 2, r.y - 2, Math.max(2, r.w - 2), 2);
        }
      }
    }
    // 3. Swirling Dimensional Portals on Ground Plane (strictly UNDER characters & enemies!)
    for (const pt of this.portals) {
      const elapsed = pt.maxDuration - pt.duration;
      const openScale = Math.min(1, elapsed / 0.09);
      const closeScale = Math.min(1, pt.duration / 0.18);
      const sc = Math.max(0.05, Math.min(openScale, closeScale));
      const r = pt.radius * sc;

      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.globalAlpha = Math.min(0.95, sc * 1.1);

      const halo = ctx.createRadialGradient(0, 0, r * 0.25, 0, 0, r * 1.55);
      halo.addColorStop(0.0, 'rgba(9, 4, 24, 0.90)');
      halo.addColorStop(0.55, pt.color);
      halo.addColorStop(0.82, pt.accent);
      halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.45, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#070312';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.68, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pt.accent;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const a0 = pt.spin + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.92, r * 0.58, 0, a0, a0 + 1.15);
        ctx.stroke();
      }

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) {
        const a0 = -pt.spin * 1.3 + k * Math.PI;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.64, r * 0.40, 0, a0, a0 + 1.1);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  draw(ctx) {
    ctx.save();

    // 1. Draw Railgun / Solar Beams (supports tapered mouth-to-wide-flare cone!)
    for (const b of this.beams) {
      const ratio = Math.max(0, b.duration / b.maxDuration);
      const alpha = ratio > 0.55 ? 1.0 : Math.max(0, ratio / 0.55);
      const curWidth = b.width * (ratio > 0.55 ? 1.0 : 0.35 + 0.65 * (ratio / 0.55));
      ctx.globalAlpha = alpha;

      if (b.tapered) {
        const dx = b.x2 - b.x1;
        const dy = b.y2 - b.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        // 4-stop smooth flare: tiny at Shiba's mouth -> expanding wide downrange
        const stops = [
          { t: 0.0,  r: Math.max(1.2, curWidth * 0.16) },
          { t: 0.12, r: Math.max(2.4, curWidth * 0.58) },
          { t: 0.35, r: Math.max(3.6, curWidth * 0.92) },
          { t: 1.0,  r: Math.max(4.5, curWidth * 1.18) }
        ];
        const drawTaperPoly = (scale, fillColor) => {
          ctx.fillStyle = fillColor;
          ctx.beginPath();
          for (let i = 0; i < stops.length; i++) {
            const px = b.x1 + dx * stops[i].t + nx * (stops[i].r * scale);
            const py = b.y1 + dy * stops[i].t + ny * (stops[i].r * scale);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          for (let i = stops.length - 1; i >= 0; i--) {
            const px = b.x1 + dx * stops[i].t - nx * (stops[i].r * scale);
            const py = b.y1 + dy * stops[i].t - ny * (stops[i].r * scale);
            ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        };

        drawTaperPoly(1.0, b.color);
        drawTaperPoly(0.45, '#ffffff');

        // Compact bright muzzle flare right at Shiba's mouth
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x1, b.y1, Math.max(2.5, curWidth * 0.32), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(b.x1, b.y1, Math.max(1.4, curWidth * 0.18), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.strokeStyle = b.color;
        ctx.lineWidth = curWidth;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        // Inner white core
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, curWidth * 0.42);
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
      }
    }

    // 2. Draw Crackling Jagged Tesla Lightning Arcs
    for (const arc of this.lightningArcs) {
      const alpha = Math.max(0, arc.duration / arc.maxDuration);
      const jitter = () => (Math.random() - 0.5) * 4;

      const tracePath = (pts, useJitter) => {
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const pt = pts[i];
          const jx = useJitter && i > 0 && i < pts.length - 1 ? jitter() : 0;
          const jy = useJitter && i > 0 && i < pts.length - 1 ? jitter() : 0;
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x + jx, pt.y + jy);
        }
      };

      // Outer electric glow
      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 5.5;
      tracePath(arc.segments, false);
      ctx.stroke();

      // Main crackling bolt
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2.6;
      tracePath(arc.segments, true);
      ctx.stroke();

      // Bright yellow-white electric core
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Fork branches
      if (arc.branches && arc.branches.length > 0) {
        ctx.globalAlpha = alpha * 0.85;
        for (const br of arc.branches) {
          ctx.strokeStyle = arc.color;
          ctx.lineWidth = 1.6;
          tracePath(br, true);
          ctx.stroke();
        }
      }
    }

    // 2.5 Draw Expanding Shockwave Rings (Rift Portals, Void Gates, Nova Blasts)
    for (const sw of this.shockwaves) {
      const progress = 1 - Math.max(0, sw.duration / sw.maxDuration);
      const alpha = Math.max(0, 1 - progress);
      const r = Math.max(4, sw.maxRadius * (0.18 + 0.82 * Math.pow(progress, 0.72)));
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1.5, sw.lineWidth * (1 - progress * 0.55));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(2, r - 3), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. Draw Pooled Particles (crisp snapped square pixels)
    for (let i = 0; i < this._particleCount; i++) {
      const p = this._particlePool[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      const sz = Math.max(2, Math.round(p.size / 2) * 2);
      ctx.fillRect(Math.round(p.x / 2) * 2 - sz / 2, Math.round(p.y / 2) * 2 - sz / 2, sz, sz);
    }

    // 4. Draw Crisp 16-bit Flying Gold Coins with Pixel Spin
    for (const c of this.flyingCoins) {
      ctx.globalAlpha = 1.0;
      const w = Math.max(2, Math.round((Math.abs(Math.cos(c.wobble)) * 8) / 2) * 2);
      const cx = Math.round(c.x / 2) * 2;
      const cy = Math.round(c.y / 2) * 2;

      ctx.fillStyle = '#0e0918';
      ctx.fillRect(cx - w / 2 - 2, cy - 6, w + 4, 12);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - w / 2, cy - 4, w, 8);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - Math.max(2, w - 2) / 2, cy - 2, Math.max(2, w - 2), 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 2, cy - 4, 2, 2);
    }

    ctx.restore();
  }

  clear() {
    this._particleCount = 0;
    this.particles = [];
    this.lightningArcs = [];
    this.beams = [];
    this.flyingCoins = [];
    this.groundCracks = [];
    this.impactCraters = [];
    this.shockwaves = [];
    this.portals = [];
  }
}

