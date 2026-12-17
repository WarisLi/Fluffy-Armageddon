import { GameConfig } from '../config/GameConfig.js';
import { WeaponSlot } from './WeaponSlot.js';
import { FloatingText } from './FloatingText.js';

/**
 * BaseCore.js
 * The heart of the bastion defense.
 * Centered at (480, 320), holds weapon slots and takes damage when enemies breach.
 */
export class BaseCore {
  constructor(x, y, maxHp = 500, armor = 0) {
    this.x = x;
    this.y = y;
    this.radius = GameConfig.BASE_RADIUS;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.armor = armor;

    this.slots = []; // Array of active WeaponSlot instances
    this.rotation = 0;
    this.pulsePhase = 0;

    // Active team-wide buff state (e.g. Lucky Maneki Cat)
    this.teamBuffTimer = 0;
    this.teamBuffFireRateMult = 1.0;
    this.teamBuffDamageMult = 1.0;
    this.teamBuffGoldMult = 1.0;
    this.teamBuffHasteMult = 1.0;
    this.teamBuffDamageReduction = 0;
    this.catHealedHp = 0;
    this.raccoonCursedCount = 0;
    this.damageFlashTimer = 0;
    this.damageFlashDuration = 0.24;

    // Equipped Crystal Rune runtime state
    this.runeEffects = {};
    this.aegisInvulnTimer = 0;
    this._aegisUsed = false;
    this._aegisPushQueued = false;
    this._stormTimer = 3.0;

    // 4-Layer Visual Evolution state (HP, Armor, Time Magic, Equipped Runes)
    this.visualState = {
      hpLvl: 0,
      armorLvl: 0,
      speedLevel: 1,
      equippedRuneColors: []
    };
  }

  activateTeamBuff(duration, fireRateMult = 1.35, damageMult = 1.25, goldMult = 1.25, hasteMult = 1.0, damageReduction = 0) {
    this.teamBuffTimer = Math.max(this.teamBuffTimer, duration);
    this.teamBuffFireRateMult = Math.max(this.teamBuffFireRateMult, fireRateMult);
    this.teamBuffDamageMult = Math.max(this.teamBuffDamageMult, damageMult);
    this.teamBuffGoldMult = Math.max(this.teamBuffGoldMult, goldMult);
    this.teamBuffHasteMult = Math.max(this.teamBuffHasteMult, hasteMult);
    this.teamBuffDamageReduction = Math.max(this.teamBuffDamageReduction, damageReduction);
  }

  setupWeaponSlots(equippedArray, unlockedCount, perAnimalUpgrades, smartTargeting) {
    this.slots = [];
    const count = Math.min(unlockedCount, GameConfig.MAX_WEAPON_SLOTS);
    const orbitBase = this.radius + (count > 5 ? 48 : 24);

    for (let i = 0; i < count; i++) {
      const weaponKey = equippedArray[i] || 'duck';
      const animalUpgrades = (perAnimalUpgrades && perAnimalUpgrades[weaponKey]) || {};
      const slot = new WeaponSlot(i, weaponKey, animalUpgrades, smartTargeting);
      slot.updateMountPosition(this.x, this.y, orbitBase, count);
      this.slots.push(slot);
    }
  }

  takeDamage(amount, particles, soundManager) {
    // Aegis Rune invulnerability dome blocks all incoming damage
    if (this.aegisInvulnTimer > 0) {
      if (particles) particles.emitSparks(this.x, this.y, '#38bdf8', 6, 130);
      return 0;
    }
    // Golden Ward perk (-25% incoming damage during Maneki Cat blessing) + flat armor reduction
    const warded = (this.teamBuffTimer > 0 && this.teamBuffDamageReduction > 0)
      ? Math.round(amount * (1 - this.teamBuffDamageReduction))
      : amount;
    const finalDamage = Math.max(1, warded - this.armor);
    this.hp = Math.max(0, this.hp - finalDamage);
    this.damageFlashTimer = this.damageFlashDuration;

    // Aegis Emergency Barrier Rune: triggers once per run when HP drops below 35%
    const aegisDur = this.runeEffects?.aegisDuration || 0;
    if (aegisDur > 0 && !this._aegisUsed && this.hp > 0 && this.hp / this.maxHp <= 0.35) {
      this._aegisUsed = true;
      this.aegisInvulnTimer = aegisDur;
      this._aegisPushQueued = true;
      if (particles) particles.emitExplosion(this.x, this.y, '#38bdf8', 24, 240);
      if (soundManager) soundManager.play('unicorn_charge_full');
    }

    if (particles) {
      particles.emitSparks(this.x, this.y, '#ff3b68', 10, 160);
    }
    if (soundManager) {
      soundManager.play('hit');
    }

    return finalDamage;
  }

  applyEmpDisruption(duration, soundManager, floatingTexts) {
    if (this.slots.length === 0) return;
    // Pick 1 random active slot to lock (reduced by Purify Crystal Rune!)
    const purifyMult = Math.max(0.2, 1 - (this.runeEffects?.purifyPct || 0));
    const effDur = Math.max(0.3, duration * purifyMult);
    const randomIndex = Math.floor(Math.random() * this.slots.length);
    const chosenSlot = this.slots[randomIndex];
    chosenSlot.applyEmpLock(effDur);

    if (soundManager) soundManager.play('emp_shock');
    if (floatingTexts) {
      floatingTexts.push(new FloatingText(chosenSlot.x, chosenSlot.y - 18, 'โดนคำสาป!', '#e879f9', 13, 1.5));
    }
  }

  update(dt, enemies, projectiles, particles, soundManager, floatingTexts, onMortarLand, onEnemyKill, onDamage = null) {
    this.rotation += dt * 0.4;
    this.pulsePhase += dt * 2.5;
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    }
    if (this.aegisInvulnTimer > 0) {
      this.aegisInvulnTimer = Math.max(0, this.aegisInvulnTimer - dt);
    }

    // Aegis Rune knockback pulse on trigger
    if (this._aegisPushQueued) {
      this._aegisPushQueued = false;
      for (const e of enemies) {
        if (!e.active || e.isBoss) continue;
        const dx = e.x - this.x;
        const dy = e.y - this.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        if (d <= 220) {
          if (e.applyKnockback) e.applyKnockback(dx / d, dy / d, 85);
          else { e.x += (dx / d) * 85; e.y += (dy / d) * 85; }
          if (e.applyStun) e.applyStun(1.0);
          else e.stunDuration = Math.max(e.stunDuration || 0, 1.0);
        }
      }
      if (floatingTexts) {
        floatingTexts.push(new FloatingText(this.x, this.y - 34, '💠 บาเรียอมตะ!', '#38bdf8', 15, 1.4));
      }
    }

    // Storm Sentinel Rune: periodic lightning bolt from Sanctuary Crystal
    const stormInt = this.runeEffects?.stormInterval || 0;
    if (stormInt > 0 && this.hp > 0) {
      this._stormTimer -= dt;
      if (this._stormTimer <= 0) {
        let closest = null;
        let minDist = 380;
        for (const e of enemies) {
          if (!e.active) continue;
          const d = Math.hypot(e.x - this.x, e.y - this.y);
          if (d < minDist) { minDist = d; closest = e; }
        }
        if (closest) {
          this._stormTimer = stormInt;
          const sLvl = this.runeEffects?.stormLvl || 1;
          const boltDmg = Math.round((45 + sLvl * 28) * (1 + (this.currentWave || 1) * 0.22));
          if (closest.shield > 0) {
            closest.shield = Math.max(0, closest.shield - boltDmg);
          } else {
            closest.hp -= boltDmg;
          }
          if (closest.applyStun) closest.applyStun(1.0);
          else if (!closest.isBoss) closest.stunDuration = Math.max(closest.stunDuration || 0, 1.0);
          closest.flashTimer = 0.08;
          if (particles) {
            particles.addLightning([{ x1: this.x, y1: this.y - 10, x2: closest.x, y2: closest.y }], '#a855f7', 0.45);
            particles.emitSparks(closest.x, closest.y, '#c084fc', 12, 160);
          }
          if (soundManager) soundManager.play('emp_shock');
          if (closest.hp <= 0 && onEnemyKill) onEnemyKill(closest);
        } else {
          this._stormTimer = 0.6;
        }
      }
    }

    if (this.teamBuffTimer > 0) {
      this.teamBuffTimer -= dt;
      if (this.teamBuffTimer <= 0) {
        this.teamBuffFireRateMult = 1.0;
        this.teamBuffDamageMult = 1.0;
        this.teamBuffGoldMult = 1.0;
        this.teamBuffHasteMult = 1.0;
        this.teamBuffDamageReduction = 0;
      }
    }

    const runeHaste = 1 + (this.runeEffects?.hastePct || 0);
    const buffState = this.teamBuffTimer > 0
      ? { fireRateMult: this.teamBuffFireRateMult, damageMult: this.teamBuffDamageMult, hasteMult: this.teamBuffHasteMult * runeHaste }
      : { fireRateMult: 1.0, damageMult: 1.0, hasteMult: runeHaste };

    // Update each equipped weapon turret
    for (const slot of this.slots) {
      slot.update(dt, enemies, projectiles, particles, soundManager, floatingTexts, onMortarLand, onEnemyKill, this, buffState, onDamage);
    }
  }

  drawFloor(ctx, now = performance.now()) {
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));
    const hpRatio = this.hp / this.maxHp;
    const vs = this.visualState || {};
    const armorLvl = vs.armorLvl || 0;
    const speedLevel = vs.speedLevel || 1;
    const snap = (v) => Math.round(v / 2) * 2;
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.004);

    // Layer 3: Time Magic Chrono Ring (2x = golden ring, 3x = 12-tick dial, 4x = sweeping clock hands)
    const ringR = this.radius + 8;
    if (speedLevel >= 2) {
      const chronoR = ringR + 6;
      ctx.save();
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.34 + pulse * 0.22).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, chronoR, 0, Math.PI * 2);
      ctx.stroke();

      if (speedLevel >= 3) {
        const dialRot = speedLevel >= 4 ? (-Math.PI / 2 - now * 0.00055) : -Math.PI / 2;
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + dialRot;
          const isCardinal = i % 3 === 0;
          const rIn = chronoR - (isCardinal ? 5 : 3);
          const rOut = chronoR + (isCardinal ? 3 : 2);
          ctx.strokeStyle = isCardinal ? 'rgba(254, 240, 138, 0.85)' : 'rgba(251, 191, 36, 0.65)';
          ctx.lineWidth = isCardinal ? 2.5 : 1.5;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
          ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
          ctx.stroke();
        }
      }

      if (speedLevel >= 4) {
        // Sweeping glowing Chrono Hand + slower Hour Hand
        const fastAngle = now * 0.0024 - Math.PI / 2;
        const slowAngle = now * 0.00045 - Math.PI / 2;
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(fastAngle) * (chronoR - 3), Math.sin(fastAngle) * (chronoR - 3));
        ctx.stroke();

        ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(slowAngle) * (this.radius - 6), Math.sin(slowAngle) * (this.radius - 6));
        ctx.stroke();
      }
      ctx.restore();
    }

    // 1. Enchanted Outer Pixel Rune Ring & 8 Rotating Rune Stones (Unlocked at Armor Lv.15+)
    if (armorLvl >= 15) {
      const steps = 64;
      ctx.fillStyle = hpRatio > 0.3 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(239, 68, 68, 0.55)';
      for (let i = 0; i < steps; i++) {
        if (i % 4 === 3) continue;
        const a = (i / steps) * Math.PI * 2 + this.rotation;
        const px = snap(Math.cos(a) * ringR);
        const py = snap(Math.sin(a) * ringR);
        ctx.fillRect(px, py, 2, 2);
      }

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8 + this.rotation;
        const rx = snap(Math.cos(a) * ringR);
        const ry = snap(Math.sin(a) * ringR);
        ctx.fillStyle = '#0e0918';
        ctx.fillRect(rx - 4, ry - 4, 8, 8);
        ctx.fillStyle = hpRatio > 0.3 ? (i % 2 === 0 ? '#fbbf24' : '#38bdf8') : '#ef4444';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
      }
    }

    // 2. Inner 16-bit Sanctuary Stone Dais Platform (Plain stone at Lv.0-4, Ornate Gold Sanctuary at Armor Lv.5+)
    ctx.fillStyle = '#0e0918';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = armorLvl >= 5 ? '#241740' : '#322f3d';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 2, 0, Math.PI * 2);
    ctx.fill();

    // Layer 2 (Armor Lv.5+): Gold-trimmed dais rim
    if (armorLvl >= 5) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = armorLvl >= 5 ? '#34205c' : '#433f52';
    ctx.beginPath();
    ctx.arc(0, 0, this.radius - 8, 0, Math.PI * 2);
    ctx.fill();

    // Layer 2 (Armor Lv.5+): Glowing golden bastion sigils & inner golden rim dots on the dais
    if (armorLvl >= 5) {
      ctx.fillStyle = `rgba(254, 240, 138, ${(0.55 + pulse * 0.35).toFixed(2)})`;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + this.rotation * 0.25;
        const gx = snap(Math.cos(a) * (this.radius - 13));
        const gy = snap(Math.sin(a) * (this.radius - 13));
        ctx.fillRect(gx - 2, gy - 2, 4, 4);
      }

      ctx.fillStyle = hpRatio > 0.3 ? '#fbbf24' : '#ef4444';
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - this.rotation * 0.5;
        ctx.fillRect(snap(Math.cos(a) * (this.radius - 5)) - 1, snap(Math.sin(a) * (this.radius - 5)) - 1, 2, 2);
      }
    }

    // Layer 2 (Armor Lv.30+): Grand Crystalline Bastion Barrier + 4 Floating Gold-Cyan Shield Crests
    if (armorLvl >= 30) {
      const shieldR = this.radius + 4;
      ctx.save();
      // Soft glowing translucent crystalline energy band
      ctx.strokeStyle = `rgba(56, 189, 248, ${(0.22 + pulse * 0.16).toFixed(2)})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
      ctx.stroke();

      // Crisp luminous barrier rim
      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.65 + pulse * 0.28).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, shieldR, 0, Math.PI * 2);
      ctx.stroke();

      // 4 Rotating Curved Energy Barrier Arcs
      const arcRot = -this.rotation * 0.85;
      ctx.strokeStyle = `rgba(254, 240, 138, ${(0.58 + pulse * 0.28).toFixed(2)})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + arcRot;
        ctx.beginPath();
        ctx.arc(0, 0, shieldR + 2, a - 0.32, a + 0.32);
        ctx.stroke();
      }

      // 4 Chunky 3D Pixel Bastion Shield Crests orbiting the barrier
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + arcRot;
        const sx = snap(Math.cos(a) * shieldR);
        const sy = snap(Math.sin(a) * shieldR);
        // Dark pixel outline
        ctx.fillStyle = '#0b0714';
        ctx.fillRect(sx - 6, sy - 6, 12, 12);
        // Gold armor border
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(sx - 4, sy - 4, 8, 8);
        // Radiant cyan shield core
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
        // White specular glint
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx - 2, sy - 2, 2, 2);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawRuneGem(ctx, gx, gy, color) {
    const x = Math.round(gx / 2) * 2;
    const y = Math.round(gy / 2) * 2;
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = color;
    ctx.fillRect(x - 6, y - 6, 12, 12);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#0b0714';
    ctx.fillRect(x - 4, y - 4, 8, 8);
    ctx.fillStyle = color;
    ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 2, y - 2, 2, 2);
    ctx.restore();
  }

  _drawRuneOrbitPass(ctx, runeColors, orbitSpeed, cy0, frontPass) {
    if (!runeColors.length) return;
    const orbitRx = 25;
    const orbitRy = 11;
    const trailSteps = 8;
    const trailStepAngle = 0.13;

    for (let i = 0; i < runeColors.length; i++) {
      const color = runeColors[i];
      const headAngle = orbitSpeed + (i * Math.PI * 2) / runeColors.length;

      // Glowing comet light-tail segments (drawn oldest -> newest)
      for (let k = trailSteps; k >= 1; k--) {
        const ta = headAngle - k * trailStepAngle;
        const isFront = Math.sin(ta) >= 0;
        if (isFront !== frontPass) continue;

        const t = 1 - k / (trailSteps + 1); // 0.11 .. 0.89
        const tx = Math.round((Math.cos(ta) * orbitRx) / 2) * 2;
        const ty = Math.round((cy0 + Math.sin(ta) * orbitRy) / 2) * 2;
        const glowSize = k <= 3 ? 6 : 4;
        const coreSize = k <= 4 ? 2 : 0;

        ctx.save();
        ctx.globalAlpha = Number((t * 0.55).toFixed(2));
        ctx.fillStyle = color;
        ctx.fillRect(tx - glowSize / 2, ty - glowSize / 2, glowSize, glowSize);
        if (coreSize > 0) {
          ctx.globalAlpha = Number((t * 0.72).toFixed(2));
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(tx - 1, ty - 1, 2, 2);
        }
        ctx.restore();
      }

      // Rune gem head
      const headFront = Math.sin(headAngle) >= 0;
      if (headFront === frontPass) {
        const rx = Math.cos(headAngle) * orbitRx;
        const ry = cy0 + Math.sin(headAngle) * orbitRy;
        this._drawRuneGem(ctx, rx, ry, color);
      }
    }
  }

  drawCrystal(ctx, now = performance.now()) {
    ctx.save();
    ctx.translate(Math.round(this.x), Math.round(this.y));

    const hpRatio = this.hp / this.maxHp;
    const vs = this.visualState || {};
    const hpLvl = vs.hpLvl || 0;
    const armorLvl = vs.armorLvl || 0;
    const runeColors = Array.isArray(vs.equippedRuneColors) ? vs.equippedRuneColors : [];

    const bob = Math.round(Math.sin(now * 0.004) * 1.2) * 2;
    const pulse = 0.55 + 0.45 * Math.sin(now * 0.005);

    const isHealthy = hpRatio > 0.3;
    const isAscended = hpLvl >= 30 && isHealthy;
    const outline = '#0b0714';
    const hi = isHealthy ? '#ffffff' : '#ffe4e6';
    const midHi = isHealthy ? '#bae6fd' : '#fecaca';
    const primary = isHealthy ? '#38bdf8' : '#f87171';
    const midShade = isHealthy ? '#0284c7' : '#dc2626';
    const deep = isHealthy ? '#0369a1' : '#991b1b';
    const abyss = isHealthy ? '#0c4a6e' : '#7f1d1d';
    const auraColor = isHealthy ? `rgba(56, 189, 248, ${(0.18 + pulse * 0.14).toFixed(2)})` : `rgba(239, 68, 68, ${(0.22 + pulse * 0.18).toFixed(2)})`;

    // 1. 3D Stepped Octagonal Stone Pedestal (Plain neutral stone at Lv.0-4, Ornate gold-trimmed at Armor Lv.5+)
    ctx.fillStyle = outline;
    ctx.fillRect(-20, -2, 40, 14);
    ctx.fillRect(-16, -6, 32, 20);

    // Lower stone bevel (shaded)
    ctx.fillStyle = armorLvl >= 5 ? '#1e1b4b' : '#262333';
    ctx.fillRect(-18, 2, 36, 8);
    ctx.fillRect(-14, 6, 28, 6);

    // Upper stone platform (lit top face)
    ctx.fillStyle = armorLvl >= 5 ? '#312e81' : '#3a364a';
    ctx.fillRect(-18, 0, 36, 6);
    ctx.fillRect(-14, -4, 28, 12);
    ctx.fillStyle = armorLvl >= 5 ? '#4c1d95' : '#4d4860';
    ctx.fillRect(-12, -2, 24, 8);
    // Crisp top rim highlight (gold-trimmed when Armor Lv.5+)
    ctx.fillStyle = armorLvl >= 5 ? '#fbbf24' : '#635d78';
    ctx.fillRect(-12, -2, 24, 2);
    if (armorLvl >= 5) {
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-16, 4, 32, 2);
    }

    // Recessed socket + floating crystal shadow
    ctx.fillStyle = '#140c29';
    ctx.fillRect(-8, 0, 16, 4);
    if (hpLvl >= 5 || armorLvl >= 5 || !isHealthy) {
      ctx.fillStyle = auraColor;
      ctx.fillRect(-10, -1, 20, 6);
    }
    const shadowW = bob < 0 ? 10 : 14;
    ctx.fillStyle = 'rgba(7, 4, 14, 0.55)';
    ctx.fillRect(-shadowW / 2, 1, shadowW, 2);

    // 4 Corner gold filigree studs (Armor Lv.5+ only; plain stone below Lv.5)
    if (armorLvl >= 5) {
      for (const [gx, gy] of [[-16, 0], [12, 0], [-12, 6], [8, 6]]) {
        ctx.fillStyle = '#d97706';
        ctx.fillRect(gx, gy, 4, 4);
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(gx, gy, 4, 2);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    // 2. Floating 3D Multi-Faceted Sacred Crystal (2px pixel-art grid, hovers cleanly above pedestal socket)
    const cy0 = -28 + bob;
    const orbitSpeed = now * 0.0023;

    // Layer 4 (Back half of orbiting Equipped Rune Gems + Light Trails)
    this._drawRuneOrbitPass(ctx, runeColors, orbitSpeed, cy0, false);

    // Layer 1 (HP Lv.5+): Wider luminous ambient aura + rising starlight motes
    if (hpLvl >= 5) {
      const wideGrad = ctx.createRadialGradient(0, cy0, 4, 0, cy0, hpLvl >= 30 ? 38 : 26);
      wideGrad.addColorStop(0, isHealthy ? `rgba(56, 189, 248, ${(0.28 + pulse * 0.14).toFixed(2)})` : `rgba(239, 68, 68, ${(0.28 + pulse * 0.14).toFixed(2)})`);
      if (isAscended) {
        wideGrad.addColorStop(0.5, `rgba(251, 191, 36, ${(0.24 + pulse * 0.14).toFixed(2)})`);
      }
      wideGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = wideGrad;
      ctx.beginPath();
      ctx.arc(0, cy0, hpLvl >= 30 ? 38 : 26, 0, Math.PI * 2);
      ctx.fill();

      // 4 Rising pixel starlight motes
      for (let i = 0; i < 4; i++) {
        const phase = ((now * 0.0007) + i * 0.25) % 1;
        const mx = Math.round((Math.sin(i * 2.1 + now * 0.002) * 14) / 2) * 2;
        const my = Math.round((6 - phase * 48) / 2) * 2;
        const alpha = Math.sin(phase * Math.PI) * 0.85;
        ctx.fillStyle = (isAscended && i % 2 === 0)
          ? `rgba(254, 240, 138, ${alpha.toFixed(2)})`
          : `rgba(186, 230, 253, ${alpha.toFixed(2)})`;
        ctx.fillRect(mx, my, 2, 2);
      }
    }

    // Layer 1 (HP Lv.30+): Holy Cyan-Gold Radiance Halo & Sunbeam Rays around Crystal Apex
    if (isAscended) {
      const apexY = cy0 - 20;
      ctx.save();
      const rayRot = now * 0.0006;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + rayRot;
        const len = i % 2 === 0 ? 22 + pulse * 4 : 15 + pulse * 3;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(254, 240, 138, ${(0.45 + pulse * 0.28).toFixed(2)})`
          : `rgba(125, 211, 252, ${(0.40 + pulse * 0.24).toFixed(2)})`;
        ctx.lineWidth = i % 2 === 0 ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 6, apexY + Math.sin(a) * 6);
        ctx.lineTo(Math.cos(a) * len, apexY + Math.sin(a) * len);
        ctx.stroke();
      }
      // Concentric sacred gold-cyan halo ring behind apex
      ctx.strokeStyle = `rgba(251, 191, 36, ${(0.42 + pulse * 0.25).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, apexY, 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Layer 1 (HP Lv.15+): 2 Flanking Crystal Shard Satellites (gold-tipped at Lv.30+)
    if (hpLvl >= 15) {
      for (const side of [-1, 1]) {
        const sx = side * 20;
        const sy = cy0 + 2 + Math.round(Math.sin(now * 0.0045 + (side > 0 ? 1.6 : 0)) * 2) * 2;
        ctx.fillStyle = outline;
        ctx.fillRect(sx - 2, sy - 8, 4, 16);
        ctx.fillRect(sx - 4, sy - 4, 8, 8);
        ctx.fillStyle = midShade;
        ctx.fillRect(sx - 2, sy - 6, 4, 12);
        ctx.fillStyle = primary;
        ctx.fillRect(sx - 2, sy - 4, 2, 8);
        ctx.fillStyle = isAscended ? '#fef08a' : hi;
        ctx.fillRect(sx - 2, sy - 6, 2, 4);
        if (isAscended) {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(sx, sy - 4, 2, 4);
        }
      }
    }

    // Soft outer ambient glow behind crystal (only from HP Lv.5+ or critical warning)
    if (hpLvl >= 5 || !isHealthy) {
      ctx.fillStyle = auraColor;
      ctx.fillRect(-14, cy0 - 14, 28, 28);
      ctx.fillRect(-10, cy0 - 20, 20, 40);
    }

    // Crisp stepped pixel outline (diamond/obelisk silhouette; taller & winged at HP Lv.30+)
    ctx.fillStyle = outline;
    if (isAscended) {
      ctx.fillRect(-2, cy0 - 28, 4, 52);
      ctx.fillRect(-6, cy0 - 24, 12, 44);
      ctx.fillRect(-10, cy0 - 18, 20, 34);
      ctx.fillRect(-16, cy0 - 10, 32, 20);
      // Golden wing-prong outlines at sides
      ctx.fillRect(-18, cy0 - 6, 4, 10);
      ctx.fillRect(14, cy0 - 6, 4, 10);
    } else {
      ctx.fillRect(-2, cy0 - 24, 4, 48);
      ctx.fillRect(-6, cy0 - 20, 12, 40);
      ctx.fillRect(-10, cy0 - 16, 20, 32);
      ctx.fillRect(-14, cy0 - 10, 28, 20);
    }

    // Base fill (mid-right shade)
    ctx.fillStyle = midShade;
    ctx.fillRect(-2, cy0 - (isAscended ? 26 : 22), 4, isAscended ? 48 : 44);
    ctx.fillRect(-4, cy0 - (isAscended ? 22 : 18), 8, isAscended ? 40 : 36);
    ctx.fillRect(-8, cy0 - (isAscended ? 16 : 14), 16, isAscended ? 30 : 28);
    ctx.fillRect(-12, cy0 - 8, 24, 16);

    // Far-right & bottom-right deep shadow facets (3D depth)
    ctx.fillStyle = deep;
    ctx.fillRect(4, cy0 - 14, 4, 28);
    ctx.fillRect(8, cy0 - 8, 4, 16);
    ctx.fillRect(0, cy0 + 8, 6, 10);
    ctx.fillStyle = abyss;
    ctx.fillRect(6, cy0 + 2, 6, 6);
    ctx.fillRect(2, cy0 + 10, 4, 6);
    ctx.fillRect(0, cy0 + 16, 2, 6);

    // Left sunlit facets
    ctx.fillStyle = primary;
    ctx.fillRect(-12, cy0 - 8, 6, 14);
    ctx.fillRect(-8, cy0 - (isAscended ? 16 : 14), 8, isAscended ? 26 : 24);
    ctx.fillRect(-4, cy0 - (isAscended ? 22 : 18), 4, isAscended ? 32 : 28);

    // Top-left & upper-center bright bevel facets
    ctx.fillStyle = midHi;
    ctx.fillRect(-10, cy0 - 8, 4, 10);
    ctx.fillRect(-6, cy0 - (isAscended ? 16 : 14), 6, isAscended ? 20 : 18);
    ctx.fillRect(-2, cy0 - (isAscended ? 24 : 20), 4, isAscended ? 26 : 22);
    ctx.fillRect(2, cy0 - 14, 4, 8);

    // Lower-left cool bevel
    ctx.fillStyle = midShade;
    ctx.fillRect(-10, cy0 + 4, 6, 4);
    ctx.fillRect(-6, cy0 + 10, 4, 6);

    // Ascended Lv.30+ Sacred Cyan-Gold Crystal Model Details:
    // Golden filigree crown ribs, golden side wings, and radiant golden-white apex
    if (isAscended) {
      // Side golden crystal wing-prongs
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-16, cy0 - 4, 4, 6);
      ctx.fillRect(12, cy0 - 4, 4, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-16, cy0 - 6, 4, 4);
      ctx.fillRect(12, cy0 - 6, 4, 4);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-14, cy0 - 6, 2, 2);
      ctx.fillRect(12, cy0 - 6, 2, 2);

      // Golden apex spire & filigree collar
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-4, cy0 - 22, 8, 4);
      ctx.fillRect(2, cy0 - 18, 4, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2, cy0 - 26, 4, 8);
      ctx.fillRect(-6, cy0 - 16, 12, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-2, cy0 - 26, 2, 6);
      ctx.fillRect(-4, cy0 - 18, 4, 2);

      // Radiant golden heart glint at crystal core
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2, cy0 - 4, 4, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, cy0 - 2, 2, 2);
    }

    // Crisp specular ridge & sparkling core glints
    ctx.fillStyle = hi;
    ctx.fillRect(-4, cy0 - 14, 4, 12);
    ctx.fillRect(-6, cy0 - 8, 2, 6);
    ctx.fillRect(-2, cy0 - (isAscended ? 24 : 20), 2, 6);
    ctx.fillRect(2, cy0 - 6, 2, 2);

    // Layer 1 (HP Lv.30+): Radiant Cyan-Gold Crown Star at Apex
    if (isAscended) {
      const crownY = cy0 - 33;
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.38 + pulse * 0.32).toFixed(2)})`;
      ctx.fillRect(-8, crownY - 2, 16, 6);
      ctx.fillRect(-2, crownY - 6, 4, 14);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-4, crownY, 8, 2);
      ctx.fillRect(-2, crownY - 4, 4, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-2, crownY, 4, 2);
    }

    // Animated orbiting pixel energy motes (Unlocked at HP Lv.5+)
    if (hpLvl >= 5) {
      const mote1X = Math.round(Math.cos(now * 0.003) * 16);
      const mote1Y = cy0 + Math.round(Math.sin(now * 0.004) * 10);
      const mote2X = Math.round(Math.cos(now * 0.003 + Math.PI) * 16);
      const mote2Y = cy0 + Math.round(Math.sin(now * 0.004 + Math.PI) * 10);
      ctx.fillStyle = isAscended ? '#fef08a' : hi;
      ctx.fillRect(mote1X - 1, mote1Y - 1, 2, 2);
      ctx.fillStyle = midHi;
      ctx.fillRect(mote2X - 1, mote2Y - 1, 2, 2);
    }

    // Layer 4 (Front half of orbiting Equipped Rune Gems + Light Trails)
    this._drawRuneOrbitPass(ctx, runeColors, orbitSpeed, cy0, true);

    // Active Aegis Invulnerability Dome
    if (this.aegisInvulnTimer > 0) {
      const domeR = this.radius + 10;
      const domeGrad = ctx.createRadialGradient(0, -10, 6, 0, -10, domeR);
      domeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      domeGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
      domeGrad.addColorStop(1, 'rgba(186, 230, 253, 0.65)');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(0, -10, domeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -10, domeR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Minimalist frameless Crystal HP bar directly beneath the crystal socket
    // Drawn inside crystal depth-layer so foreground Guardians & QTE/Modals always render cleanly above it
    if (this.maxHp > 0) {
      const barW = 76;
      const barH = 6;
      const barX = -barW / 2;
      const barY = 26;
      const pct = Math.max(0, Math.min(1, this.hp / this.maxHp));

      ctx.fillStyle = 'rgba(12, 8, 6, 0.56)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 3);
      ctx.fill();

      if (pct > 0) {
        ctx.fillStyle = pct < 0.3 ? '#ef4444' : '#e04f4f';
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(3, barW * pct), barH, 3);
        ctx.fill();
      }

      ctx.strokeStyle = 'rgba(255, 236, 195, 0.28)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, 3);
      ctx.stroke();
    }

    ctx.restore();
  }

  draw(ctx, now = performance.now()) {
    this.drawFloor(ctx, now);
    const drawList = [{ y: this.y, kind: 'crystal' }];
    for (const slot of this.slots) {
      drawList.push({ y: slot.y, kind: 'slot', ref: slot });
    }
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.kind === 'crystal') {
        this.drawCrystal(ctx, now);
      } else {
        item.ref.draw(ctx, now);
      }
    }
  }
}

