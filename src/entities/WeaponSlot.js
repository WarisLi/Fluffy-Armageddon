import { WeaponsData } from '../config/WeaponsData.js';
import { GameConfig } from '../config/GameConfig.js';
import { getCatBuffStats, getRaccoonDebuffStats } from '../config/UpgradesData.js';
import { Projectile } from './Projectile.js';
import { FloatingText } from './FloatingText.js';
import { SpriteCache } from '../systems/SpriteCache.js';
import { paintAnimalSprite } from '../config/PixelSprites.js';

/**
 * WeaponSlot.js
 * Represents a guardian mounted on the bastion turret ring.
 * Supports 6 input mechanics: reload, buff, debuff, mash, aim (moving reticle), and hold (charge & release).
 */
export class WeaponSlot {
  constructor(slotIndex, weaponKey, upgrades = {}, smartTargetingActive = false) {
    this.slotIndex = slotIndex;
    this.weaponKey = weaponKey;
    this.upgrades = upgrades;
    this.smartTargetingActive = smartTargetingActive;

    this.def = WeaponsData[weaponKey] || WeaponsData.duck;
    this.inputType = this.def.inputType || 'reload';

    // Upgraded stats
    const ammoMultiplier = upgrades.max_ammo_mult || 1.0;
    const reloadSpeedMultiplier = upgrades.reload_speed_mult || 1.0;
    const fireRateMultiplier = upgrades.fire_rate_mult || 1.0;
    this.attackTier = upgrades.attack_tier || 0;
    this.damageMult = upgrades.damage_mult || 1.0;
    this.dmgLvl = upgrades.dmg_lvl || 0;
    this.frLvl = upgrades.fr_lvl || 0;
    this.ammoLvl = upgrades.ammo_lvl || 0;
    this.rldLvl = upgrades.rld_lvl || 0;
    this.rebirthCount = upgrades.rebirth_count || 0;
    this.perks = new Set(Array.isArray(upgrades.perks) ? upgrades.perks : []);

    this.maxAmmo = Math.max(1, Math.round(this.def.baseAmmo * ammoMultiplier));
    this.ammo = this.maxAmmo;
    this.reloadDuration = Math.max(0.4, this.def.baseReloadTime * reloadSpeedMultiplier);
    this.fireRate = Math.max(0.08, this.def.fireRate * fireRateMultiplier);

    this.isReloading = false;
    this.reloadTimer = 0;
    this.autoReloadDelayTimer = 0;
    this.fireTimer = 0;
    this.empLockedTimer = 0;
    this.chillTimer = 0;

    // Tactical Input State (buff / debuff / mash / aim / hold)
    this.activeTimer = 0;
    this.cooldownTimer = 0;
    this.hype = 0; // 0..100 for 'mash'
    this.shockwaveRings = [];
    this.shockwaveFxRadius = Math.min(310, (this.def.shockwaveRadius || 190) + this.rldLvl * 12);

    this.maxCharges = Math.min(8, (this.def.baseAmmo || 3) + this.ammoLvl);
    this.charges = this.maxCharges;
    this.chargeRechargeTime = Math.max(1.2, (this.def.baseReloadTime || 4.2) * reloadSpeedMultiplier);
    this.chargeRechargeTimer = 0;
    this.reticlePhase = Math.random() * Math.PI * 2;
    this.reticleX = GameConfig.CENTER_X;
    this.reticleY = GameConfig.CENTER_Y;
    this.pendingMeteors = [];

    this.isCharging = false;
    this.chargeTime = 0;
    const baseMaxCharge = this.def.maxChargeTime || 2.0;
    this.maxChargeTime = this.hasPerk('quick') ? Math.max(0.6, baseMaxCharge * 0.55) : baseMaxCharge;
    this.holdCooldown = Math.max(2.8, (this.def.cooldown || 8.5) * reloadSpeedMultiplier);

    // Shiba Beam pre-fire sightline charge delay
    this.beamCharging = false;
    this.beamChargeTimer = 0;
    this.beamChargeDuration = 0.45;

    // Magic circle burst timer for Cat buff & Raccoon debuff
    this.magicPulseTimer = 0;
    this.magicPulseDuration = 0.7;

    this.target = null;
    this.angle = 0; // Turret rotation angle
    this.mountAngle = 0; // Fixed mounting angle around the base
    this.x = 0; // World position of the turret
    this.y = 0;
  }

  hasPerk(perkId) {
    return this.perks && this.perks.has(perkId);
  }

  getEffectiveRange() {
    if (this.def.type === 'shockwave') return this.shockwaveFxRadius;
    return this.def.range || 300;
  }

  drawRangeIndicator(ctx, baseCore = null) {
    // Pure support (Cat) and pure curse (Raccoon) affect the whole team/arena and do not fire ranged attacks
    if (this.inputType === 'buff' || this.inputType === 'debuff') return;
    const cx = baseCore ? baseCore.x : GameConfig.CENTER_X;
    const cy = baseCore ? baseCore.y : GameConfig.CENTER_Y;
    const r = this.getEffectiveRange();
    const color = this.def.color || '#38bdf8';

    ctx.save();
    // Translucent range fill
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dashed range ring (clean visual only — no px label clutter)
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  updateMountPosition(baseCenterX, baseCenterY, baseRadius, totalSlots) {
    // Distribute slots evenly around the perimeter of the base core
    this.mountAngle = (this.slotIndex * (Math.PI * 2)) / Math.max(1, totalSlots) - Math.PI / 2;
    this.x = baseCenterX + Math.cos(this.mountAngle) * (baseRadius + 10);
    this.y = baseCenterY + Math.sin(this.mountAngle) * (baseRadius + 10);
  }

  triggerReload(soundManager) {
    if (this.empLockedTimer > 0) return false;
    if (this.isReloading) return false;
    if (this.ammo >= this.maxAmmo) return false;

    this.isReloading = true;
    this.reloadTimer = 0;
    this.autoReloadDelayTimer = 0;
    if (soundManager) soundManager.play('reload_start');
    return true;
  }

  /**
   * Unified key/click press handler for all 6 guardian input types.
   */
  triggerPress(ctx = {}) {
    if (this.empLockedTimer > 0) return false;
    const {
      baseCore = null,
      enemies = [],
      projectiles = [],
      particles = null,
      soundManager = null,
      floatingTexts = null,
      onEnemyKill = null
    } = ctx;

    if (this.inputType === 'reload') {
      return this.triggerReload(soundManager);
    }

    if (this.inputType === 'buff') {
      if (this.activeTimer > 0 || this.cooldownTimer > 0) return false;
      const s = getCatBuffStats(this.dmgLvl, this.frLvl, this.ammoLvl, this.rldLvl);
      const goldMult = this.hasPerk('jackpot') ? 1.40 : 1.0;
      const hasteMult = this.hasPerk('haste') ? 1.35 : 1.0;
      const wardReduction = this.hasPerk('ward') ? 0.25 : 0;

      this.activeTimer = s.duration;
      this.cooldownTimer = s.cooldown;
      this.magicPulseTimer = this.magicPulseDuration;
      const rbBonus = this.rebirthCount * 0.12;
      if (baseCore && baseCore.activateTeamBuff) {
        baseCore.activateTeamBuff(s.duration, s.fireRateMult + rbBonus, s.damageMult + rbBonus, goldMult, hasteMult, wardReduction);
      }
      if (this.hasPerk('renewal') && baseCore && baseCore.hp > 0) {
        const beforeHp = baseCore.hp;
        baseCore.hp = Math.min(baseCore.maxHp, baseCore.hp + baseCore.maxHp * 0.08);
        baseCore.catHealedHp = (baseCore.catHealedHp || 0) + Math.max(0, baseCore.hp - beforeHp);
        if (particles) particles.emitSparks(baseCore.x, baseCore.y, '#4ade80', 16, 200);
      }
      if (soundManager) soundManager.play(this.def.sound || 'cat_buff');
      if (particles) particles.emitSparks(this.x, this.y, '#fde047', 18, 170);
      if (floatingTexts) {
        floatingTexts.push(new FloatingText(this.x, this.y - 22, 'พรแมวกวัก! ✨', '#fde047', 14, 1.3));
      }
      return true;
    }

    if (this.inputType === 'debuff') {
      if (this.activeTimer > 0 || this.cooldownTimer > 0) return false;
      const s = getRaccoonDebuffStats(this.dmgLvl, this.frLvl, this.ammoLvl, this.rldLvl);
      const hasShatter = this.hasPerk('hex_shatter');
      const hasContagion = this.hasPerk('contagion');
      const hasVenom = this.hasPerk('venom');
      const hasSeal = this.hasPerk('hex_seal');
      const speedMult = hasShatter ? 0.60 : 1.0;
      const armorMult = hasShatter ? 0.50 : 1.0;
      const attackRateMult = hasSeal ? 0.70 : 1.0;

      const rbDebuffBonus = this.rebirthCount * 0.12;
      let cursedCount = 0;
      for (const enemy of enemies) {
        if (enemy.active && enemy.applyDebuff) {
          enemy.applyDebuff(s.duration, speedMult, armorMult, s.damageTakenMult + rbDebuffBonus, s.outgoingDamageMult, attackRateMult);
          cursedCount++;
          if (hasContagion) enemy.hexContagion = true;
          if (hasVenom) {
            enemy.venomTimer = Math.max(enemy.venomTimer || 0, s.duration);
            enemy.venomPct = Math.max(enemy.venomPct || 0, 0.025);
          }
          if (hasSeal) {
            if (enemy.applyStun ? enemy.applyStun(0.8) : (!enemy.isBoss && (enemy.stunDuration = Math.max(enemy.stunDuration || 0, 0.8)))) {
              if (particles) particles.emitSparks(enemy.x, enemy.y, '#c084fc', 4, 80);
            }
          }
        }
      }
      if (baseCore && cursedCount > 0) {
        baseCore.raccoonCursedCount = (baseCore.raccoonCursedCount || 0) + cursedCount;
      }
      this.activeTimer = s.duration;
      this.cooldownTimer = s.cooldown;
      this.magicPulseTimer = this.magicPulseDuration;
      if (soundManager) soundManager.play(this.def.sound || 'raccoon_debuff');
      if (particles) particles.emitSparks(this.x, this.y, '#a855f7', 20, 180);
      if (floatingTexts) {
        floatingTexts.push(new FloatingText(this.x, this.y - 22, 'คำสาปหมู่! 🔮', '#c084fc', 14, 1.3));
      }
      return true;
    }

    if (this.inputType === 'mash') {
      if (this.cooldownTimer > 0) return false;
      const baseGain = this.def.hypePerPress || 16;
      const gain = this.hasPerk('fever') ? Math.round(baseGain * 1.5) : baseGain;
      this.hype = Math.min(100, this.hype + gain);
      if (soundManager) soundManager.play(this.def.sound || 'monkey_drum');
      if (particles) particles.emitSparks(this.x, this.y, '#f97316', 5, 110);

      const onDamage = ctx.onDamage || null;
      if (this.hype >= 100) {
        // MEGA OVERDRIVE SHOCKWAVE + KNOCKBACK (resets hype to rhythm floor or 0 + 5s cooldown!)
        const kb = this.hasPerk('warcry') ? 66 : 44;
        const odMult = this.hasPerk('warcry') ? 2.5 : 1.85;
        this._emitShockwave(baseCore, enemies, particles, onEnemyKill, odMult, kb, this.hasPerk('warcry') ? 1.0 : 0, 1.0, onDamage);
        if (this.hasPerk('echo')) {
          this._emitShockwave(baseCore, enemies, particles, onEnemyKill, this.hasPerk('warcry') ? 1.25 : 0.95, kb * 0.4, 0, 1.25, onDamage);
        }
        this.hype = this.hasPerk('rhythm') ? 25 : 0;
        this.cooldownTimer = this.def.overdriveCooldown || 5.0;
        if (floatingTexts) {
          floatingTexts.push(new FloatingText(this.x, this.y - 22, '🥁 OVERDRIVE!!', '#fef08a', 14, 1.0));
        }
      }
      return true;
    }

    if (this.inputType === 'aim') {
      if (this.charges < 1) return false;
      this.charges -= 1;

      const tx = this.reticleX;
      const ty = this.reticleY;
      const baseRadius = Math.min(165, (this.def.meteorRadius || 95) + this.frLvl * 8);
      const radius = this.hasPerk('gravity') ? Math.round(baseRadius * 1.25) : baseRadius;
      const pullRadius = radius * 1.4;
      const pullStrength = this.hasPerk('gravity') ? 0.68 : 0.48;
      const buffMult = baseCore && baseCore.teamBuffTimer > 0 ? baseCore.teamBuffDamageMult : 1.0;
      const burstDmg = Math.round(this.def.damage * this.damageMult * buffMult);
      const boltDmg = Math.round(burstDmg * 0.45);

      if (particles) {
        particles.emitSparks(this.x, this.y - 8, '#f472b6', 10, 120);
        particles.emitSparks(tx, ty, '#fde047', 10, 90);
      }

      this.pendingMeteors.push({
        tx,
        ty,
        elapsed: 0,
        duration: 0.42,
        radius,
        pullRadius,
        pullStrength,
        burstDmg,
        boltDmg,
        hasFoxfire: this.hasPerk('foxfire'),
        isSeeking: this.hasPerk('seeking'),
        hasAftershock: this.hasPerk('aftershock'),
        isAftershock: false,
        onMortarLand: ctx.onMortarLand || null,
        onDamage: ctx.onDamage || null
      });
      return true;
    }

    if (this.inputType === 'hold') {
      if (this.cooldownTimer > 0) return false;
      if (!this.isCharging) {
        this.isCharging = true;
        this.chargeTime = 0;
        this._fullChargeNotified = false;
        this._chargeSoundTimer = 0;
        if (soundManager) soundManager.play('unicorn_charge');
      }
      return true;
    }

    return false;
  }

  /**
   * Handles key/pointer release (used by Hold-to-Charge Prism Unicorn).
   */
  triggerRelease(ctx = {}) {
    if (this.inputType !== 'hold' || !this.isCharging) return false;
    const {
      baseCore = null,
      enemies = [],
      projectiles = [],
      particles = null,
      soundManager = null,
      floatingTexts = null
    } = ctx;

    const held = this.chargeTime;
    this.isCharging = false;
    this.chargeTime = 0;

    if (held < (this.def.minChargeTime || 0.25)) {
      return false;
    }

    const ratio = Math.min(1.0, held / this.maxChargeTime);
    const buffMult = baseCore && baseCore.teamBuffTimer > 0 ? baseCore.teamBuffDamageMult : 1.0;
    const maxMult = (this.def.maxDamageMult || 3.8) + this.frLvl * 0.5;
    const scaledDamage = Math.round(this.def.damage * (1 + ratio * (maxMult - 1)) * this.damageMult * buffMult);

    // Aim toward nearest active enemy (or current angle if none)
    const target = this._findBestTarget(enemies);
    if (target) {
      this.angle = Math.atan2(target.y - this.y, target.x - this.x);
    }

    const sizeScale = Math.min(2.2, 1 + this.ammoLvl * 0.12);
    const orbRadius = Math.round((12 + ratio * 34) * sizeScale);

    if (soundManager) soundManager.play(this.def.sound || 'unicorn_blast');
    if (particles) {
      particles.emitSparks(this.x, this.y, '#e879f9', Math.round(14 + ratio * 24), 240);
    }

    // Launch Giant Piercing Rainbow Star-Orb!
    const hasTrail = this.hasPerk('trail');
    const hasPrismPierce = this.hasPerk('prism_pierce');
    const isMaxCharge = ratio >= 0.92;
    projectiles.push(new Projectile({
      type: 'prism_orb',
      x: this.x,
      y: this.y,
      angle: this.angle,
      speed: 520 + ratio * 180,
      damage: scaledDamage,
      size: orbRadius,
      color: '#e879f9',
      ownerKey: this.weaponKey,
      maxRange: (this.def.range || 540) + 55,
      pierce: true,
      maxHits: (isMaxCharge ? 20 : 10) + this.ammoLvl * 2,
      ignoreArmor: true,
      shieldMult: hasPrismPierce ? 2.0 : 1.0,
      bossMult: hasPrismPierce ? 1.35 : 1.0,
      knockback: (10 + ratio * 22) * (hasTrail ? 1.5 : 1.0),
      slowDuration: hasTrail ? 2.5 : 0,
      slowMult: hasTrail ? 0.65 : 1.0,
      shatterOnEnd: this.hasPerk('shatter')
    }));
    this.cooldownTimer = this.holdCooldown || this.def.cooldown || 8.5;

    if (floatingTexts && ratio >= 0.85) {
      floatingTexts.push(new FloatingText(this.x, this.y - 24, '🌈 MAX ORB!!', '#f0abfc', 15, 1.0));
    }
    return true;
  }

  _emitShockwave(baseCore, enemies, particles, onEnemyKill, damageScale = 1.0, knockback = 18, stunDur = 0, radiusScale = 1.0, onDamage = null) {
    const cx = baseCore ? baseCore.x : this.x;
    const cy = baseCore ? baseCore.y : this.y;
    const radius = Math.round(Math.min(310, (this.def.shockwaveRadius || 190) + this.rldLvl * 12) * radiusScale);
    const buffMult = baseCore && baseCore.teamBuffTimer > 0 ? baseCore.teamBuffDamageMult : 1.0;
    const dmg = Math.round(this.def.damage * this.damageMult * damageScale * buffMult);

    const isEcho = radiusScale > 1.0;
    const isOverdrive = damageScale >= 1.7;
    if (!isEcho) {
      this.shockwaveFxRadius = radius;
    }
    const maxTimer = isEcho ? 0.78 : (isOverdrive ? 0.72 : 0.62);
    this._drumBeatCounter = (this._drumBeatCounter || 0) + 1;
    this.shockwaveRings.push({
      timer: maxTimer,
      maxTimer,
      radius,
      isEcho,
      isOverdrive,
      spinDir: isEcho ? -1 : (this._drumBeatCounter % 2 === 0 ? 1 : -1),
      seedAngle: (this._drumBeatCounter * 0.85) % (Math.PI * 2)
    });
    if (this.shockwaveRings.length > 6) {
      this.shockwaveRings.shift();
    }
    if (particles) {
      const sparkColor = isOverdrive && this.hasPerk('warcry')
        ? '#38bdf8'
        : (isEcho ? '#fde047' : (this.hasPerk('fever') ? '#ef4444' : '#fb923c'));
      particles.emitSparks(cx, cy, sparkColor, isOverdrive ? 26 : 16, isOverdrive ? 260 : 210);
    }

    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dx = enemy.x - cx;
      const dy = enemy.y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist <= radius + enemy.radius) {
        const rawArmor = enemy.getEffectiveArmor ? enemy.getEffectiveArmor() : (enemy.armor || 0);
        const effArmor = Math.round(rawArmor * (1 - (this.def.armorPen || 0)));
        const taken = enemy.getDamageTakenMultiplier ? enemy.getDamageTakenMultiplier() : 1.0;
        if (enemy.shield > 0) {
          const sHit = Math.max(1, Math.round(dmg * (this.def.shieldMult || 1.0)));
          const actualS = Math.min(enemy.shield, sHit);
          enemy.shield = Math.max(0, enemy.shield - sHit);
          if (onDamage) onDamage(this.weaponKey, actualS);
        } else {
          const dealt = Math.round(Math.max(1, dmg - effArmor) * taken);
          const actualDealt = Math.max(0, Math.min(enemy.hp, dealt));
          enemy.hp -= dealt;
          if (onDamage) onDamage(this.weaponKey, actualDealt);
        }
        if (enemy.flashTimer !== undefined) enemy.flashTimer = 0.08;
        if (stunDur > 0) {
          if (enemy.applyStun) enemy.applyStun(stunDur);
          else if (!enemy.isBoss) enemy.stunDuration = Math.max(enemy.stunDuration || 0, stunDur);
        }

        if (dist > 1 && knockback > 0) {
          if (enemy.applyKnockback) enemy.applyKnockback(dx / dist, dy / dist, knockback);
          else if (!enemy.isBoss) {
            enemy.x += (dx / dist) * knockback;
            enemy.y += (dy / dist) * knockback;
          }
        }
        if (enemy.hp <= 0) {
          if (onEnemyKill) onEnemyKill(enemy);
          else enemy.active = false;
        }
      }
    }
  }

  applyEmpLock(duration) {
    this.empLockedTimer = duration;
    this.isReloading = false;
    this.isCharging = false;
    this.chargeTime = 0;
  }

  update(dt, enemies, projectiles, particles, soundManager, floatingTexts, onMortarLand, onEnemyKill, baseCore = null, buffState = null, onDamage = null) {
    // 1. EMP lock countdown
    if (this.empLockedTimer > 0) {
      this.empLockedTimer -= dt;
      return; // Cannot fire or use active skill while EMP locked
    }

    if (this.chillTimer > 0) {
      this.chillTimer = Math.max(0, this.chillTimer - dt);
    }
    if (this.novaWhirlwindTimer > 0) {
      this.novaWhirlwindTimer = Math.max(0, this.novaWhirlwindTimer - dt);
    }

    const chillMult = this.chillTimer > 0 ? 0.6 : 1.0;
    const fireRateBuff = (buffState ? buffState.fireRateMult : 1.0) * chillMult;
    const damageBuff = buffState ? buffState.damageMult : 1.0;
    const hasteMult = (buffState && buffState.hasteMult ? buffState.hasteMult : 1.0) * chillMult;

    if (this.shockwaveRings.length > 0) {
      for (let i = this.shockwaveRings.length - 1; i >= 0; i--) {
        this.shockwaveRings[i].timer -= dt;
        if (this.shockwaveRings[i].timer <= 0) {
          this.shockwaveRings.splice(i, 1);
        }
      }
    }
    if (this.staticFieldFx && this.staticFieldFx.timer > 0) {
      this.staticFieldFx.timer = Math.max(0, this.staticFieldFx.timer - dt);
    }

    // 2. Reload countdown (Classic Reload animals + 3x-delay Auto-Reload Perk)
    if (this.inputType === 'reload' && this.isReloading) {
      this.reloadTimer += dt * hasteMult;
      if (this.reloadTimer >= this.reloadDuration) {
        this.isReloading = false;
        this.ammo = this.maxAmmo;
        this.autoReloadDelayTimer = 0;
        if (soundManager) soundManager.play('reload_complete');
      }
      return; // Cannot fire while reloading
    }

    if (this.inputType === 'reload' && this.ammo === 0 && !this.isReloading && this.hasPerk('auto_reload')) {
      const autoDelay = this.reloadDuration * 3;
      this.autoReloadDelayTimer += dt * hasteMult;
      if (this.autoReloadDelayTimer >= autoDelay) {
        this.triggerReload(soundManager);
      }
      return;
    }

    // 3. Special input type timers
    if (this.inputType === 'buff' || this.inputType === 'debuff') {
      if (this.magicPulseTimer > 0) {
        this.magicPulseTimer = Math.max(0, this.magicPulseTimer - dt);
      }
      if (this.activeTimer > 0) {
        this.activeTimer = Math.max(0, this.activeTimer - dt);
        this._auraSoundTimer = (this._auraSoundTimer || 0) + dt;
        if (this._auraSoundTimer >= 0.45) {
          this._auraSoundTimer = 0;
          if (soundManager) {
            soundManager.play(this.inputType === 'buff' ? 'cat_buff_aura' : 'raccoon_debuff_aura');
          }
        }
      } else if (this.cooldownTimer > 0) {
        this._auraSoundTimer = 0;
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt * hasteMult);
      }
      if (this.inputType === 'buff' && this.activeTimer > 0 && this.hasPerk('renewal') && baseCore && baseCore.hp > 0 && baseCore.hp < baseCore.maxHp) {
        const healPerSec = baseCore.maxHp * 0.018;
        const beforeHp = baseCore.hp;
        baseCore.hp = Math.min(baseCore.maxHp, baseCore.hp + healPerSec * dt);
        baseCore.catHealedHp = (baseCore.catHealedHp || 0) + Math.max(0, baseCore.hp - beforeHp);
      }
      return; // Pure Support / Curse: no passive bullet auto-fire
    } else if (this.inputType === 'mash') {
      if (this.cooldownTimer > 0) {
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt * hasteMult);
      }
      const hypeDecayMult = 1 / (1 + this.ammoLvl * 0.18);
      const decayRate = (this.def.hypeDecayPerSec || 18) * hypeDecayMult * (this.hasPerk('fever') ? 0.5 : 1.0);
      const minHype = this.hasPerk('rhythm') ? 25 : 0;
      this.hype = Math.max(minHype, this.hype - decayRate * dt);
      this.fireTimer -= dt * (1 + (this.hype / 100) * 2.2) * fireRateBuff;
      if (this.fireTimer <= 0) {
        this.fireTimer = this.fireRate;
        if (enemies.some((e) => e.active)) {
          this._emitShockwave(baseCore, enemies, particles, onEnemyKill, 0.48 + (this.hype / 100) * 1.15, 4 + (this.hype / 100) * 10, 0, 1.0, onDamage);
          if (this.hasPerk('echo')) {
            this._emitShockwave(baseCore, enemies, particles, onEnemyKill, 0.34 + (this.hype / 100) * 0.65, 3, 0, 1.25, onDamage);
          }
          if (soundManager && this.hype > 15) soundManager.play('monkey_drum');
        }
      }
      return;
    } else if (this.inputType === 'aim') {
      // Smart Kitsune Reticle: smoothly tracks active enemy clusters (with gentle sway) instead of wandering empty corners!
      this.reticlePhase += dt * 1.6;
      let goalX = GameConfig.CENTER_X + Math.cos(this.reticlePhase * 0.6) * 160;
      let goalY = GameConfig.CENTER_Y + Math.sin(this.reticlePhase * 0.6) * 130;

      const focusEnemy = this._findBestTarget(enemies) || enemies.find((e) => e.active);
      if (focusEnemy) {
        goalX = focusEnemy.x + Math.cos(this.reticlePhase) * 20;
        goalY = focusEnemy.y + Math.sin(this.reticlePhase * 1.3) * 16;
      }

      const blend = Math.min(1, dt * 4.5);
      this.reticleX += (goalX - this.reticleX) * blend;
      this.reticleY += (goalY - this.reticleY) * blend;

      if (this.charges < this.maxCharges) {
        this.chargeRechargeTimer += dt * hasteMult;
        if (this.chargeRechargeTimer >= this.chargeRechargeTime) {
          this.chargeRechargeTimer -= this.chargeRechargeTime;
          this.charges++;
        }
      }

      // Process falling Kitsune Meteors & detonate on ground impact
      for (let i = this.pendingMeteors.length - 1; i >= 0; i--) {
        const m = this.pendingMeteors[i];
        m.elapsed += dt;
        if (m.elapsed >= m.duration) {
          this.pendingMeteors.splice(i, 1);
          if (soundManager) soundManager.play(this.def.sound || 'fox_meteor');
          if (particles) {
            particles.emitExplosion(m.tx, m.ty, '#fb7185', 28, 220);
            particles.emitSparks(m.tx, m.ty, '#fde047', 18, 200);
            if (particles.addImpactCrater) {
              particles.addImpactCrater(m.tx, m.ty, Math.round(m.radius * 0.85), '#fb7185', 2.8);
            }
          }

          for (const enemy of enemies) {
            if (!enemy.active) continue;
            const dx = m.tx - enemy.x;
            const dy = m.ty - enemy.y;
            const dist = Math.hypot(dx, dy);

            if (dist <= m.pullRadius && !enemy.isBoss && dist > 6) {
              enemy.x += dx * m.pullStrength;
              enemy.y += dy * m.pullStrength;
            }

            if (dist <= m.radius + enemy.radius) {
              let actualDealt = 0;
              if (enemy.shield > 0) {
                const dealt = Math.round(m.burstDmg * 1.4);
                actualDealt = Math.min(enemy.shield, dealt);
                enemy.shield = Math.max(0, enemy.shield - dealt);
              } else {
                const effArmor = enemy.getEffectiveArmor ? enemy.getEffectiveArmor() : enemy.armor;
                const taken = enemy.getDamageTakenMultiplier ? enemy.getDamageTakenMultiplier() : 1.0;
                const dealt = Math.round(Math.max(1, m.burstDmg - effArmor * 0.35) * taken);
                actualDealt = Math.max(0, Math.min(enemy.hp, dealt));
                enemy.hp -= dealt;
              }
              if (m.onDamage) m.onDamage(this.weaponKey, actualDealt);
              else if (onDamage) onDamage(this.weaponKey, actualDealt);
              if (enemy.applyStun) enemy.applyStun(0.45);
              else if (!enemy.isBoss) enemy.stunDuration = Math.max(enemy.stunDuration || 0, 0.45);
              if (enemy.flashTimer !== undefined) enemy.flashTimer = 0.08;
              if (enemy.hp <= 0) {
                if (onEnemyKill) onEnemyKill(enemy);
                else enemy.active = false;
              }
            }
          }

          if (m.hasFoxfire && (m.onMortarLand || onMortarLand)) {
            const landFn = m.onMortarLand || onMortarLand;
            landFn(m.tx, m.ty, {
              ownerKey: this.weaponKey,
              puddleRadius: Math.round(m.radius * 0.85),
              puddleDuration: 3.0,
              puddleDamage: Math.max(12, Math.round(m.burstDmg * 0.28))
            });
          }

          if (!m.isAftershock) {
            for (let t = 0; t < 9; t++) {
              const angle = (t * Math.PI * 2) / 9;
              projectiles.push(new Projectile({
                type: 'bullet',
                x: m.tx,
                y: m.ty,
                angle,
                speed: 500,
                damage: m.boltDmg,
                size: 10,
                color: t % 2 === 0 ? '#fb7185' : '#fde047',
                ownerKey: this.weaponKey,
                maxRange: Math.max(260, m.radius * 2.1),
                pierce: true,
                maxHits: 2,
                homing: m.isSeeking
              }));
            }
          }

          if (!m.isAftershock && m.hasAftershock) {
            this.pendingMeteors.push({
              ...m,
              elapsed: 0,
              duration: 0.45,
              burstDmg: Math.max(1, Math.round(m.burstDmg * 0.55)),
              boltDmg: 0,
              hasFoxfire: false,
              hasAftershock: false,
              isAftershock: true
            });
          }

          if (floatingTexts) {
            floatingTexts.push(new FloatingText(m.tx, m.ty - 14, m.isAftershock ? '🌋 ระเบิดซ้อน!' : '🦊 อุกกาบาต!', '#f472b6', 14, 0.9));
          }
        }
      }
    } else if (this.inputType === 'hold') {
      if (this.cooldownTimer > 0) {
        this.cooldownTimer = Math.max(0, this.cooldownTimer - dt * hasteMult);
      }
      if (this.isCharging) {
        this.chargeTime = Math.min(this.maxChargeTime, this.chargeTime + dt);
        this._chargeSparkTimer = (this._chargeSparkTimer || 0) + dt;
        this._chargeSoundTimer = (this._chargeSoundTimer || 0) + dt;
        const chargeRatio = this.maxChargeTime > 0 ? this.chargeTime / this.maxChargeTime : 0;

        if (chargeRatio >= 0.92 && !this._fullChargeNotified) {
          this._fullChargeNotified = true;
          if (soundManager) soundManager.play('unicorn_charge_full');
        } else if (!this._fullChargeNotified && this._chargeSoundTimer >= 0.28) {
          this._chargeSoundTimer = 0;
          if (soundManager) soundManager.play('unicorn_charge');
        }

        if (particles && this._chargeSparkTimer >= 0.085) {
          this._chargeSparkTimer = 0;
          const colors = ['#f472b6', '#38bdf8', '#fde047', '#c084fc'];
          particles.emitSparks(this.x, this.y - 6, colors[Math.floor(Math.random() * colors.length)], 3, 95);
        }
      }
      const target = this._findBestTarget(enemies);
      if (target) {
        this.target = target;
        this.angle = Math.atan2(target.y - this.y, target.x - this.x);
      }
      return; // Unicorn fires only on release!
    }

    // 4. Fire rate timer (scaled by team buff)
    this.fireTimer -= dt * fireRateBuff;

    // 5. Auto-Aim Targeting (closest enemy)
    this.target = this._findBestTarget(enemies);
    if (this.target) {
      const dx = this.target.x - this.x;
      const dy = this.target.y - this.y;
      this.angle = Math.atan2(dy, dx);

      // 6. Auto-Fire when ready & ammo available (passive shots for buff/debuff/aim use passiveDamage)
      const canFireAmmo = this.inputType === 'reload' ? this.ammo > 0 : true;
      if (this.def.type === 'beam') {
        if (this.beamCharging) {
          this.beamChargeTimer -= dt * Math.min(1.6, Math.max(1.0, fireRateBuff * 0.75));
          if (this.beamChargeTimer <= 0) {
            this.beamCharging = false;
            this._executeShot(enemies, projectiles, particles, soundManager, onMortarLand, onEnemyKill, damageBuff, onDamage);
            if (this.inputType === 'reload') {
              this.ammo--;
              if (this.ammo === 0) {
                if (soundManager) soundManager.play('reload_empty');
                if (floatingTexts) {
                  floatingTexts.push(new FloatingText(this.x, this.y - 12, 'หิวแล้ว!', '#ff3b68', 13, 0.8));
                }
              }
            }
            this.fireTimer = Math.max(0.2, this.fireRate - (this._adrenalineBonus || 0));
            this._adrenalineBonus = 0;
          }
        } else if (this.fireTimer <= 0 && canFireAmmo) {
          this.beamCharging = true;
          this.beamChargeTimer = this.beamChargeDuration;
        }
      } else if (this.fireTimer <= 0 && canFireAmmo) {
        this._executeShot(enemies, projectiles, particles, soundManager, onMortarLand, onEnemyKill, damageBuff, onDamage);
        if (this.inputType === 'reload') {
          this.ammo--;
          // If empty, notify player
          if (this.ammo === 0) {
            if (soundManager) soundManager.play('reload_empty');
            if (floatingTexts) {
              floatingTexts.push(new FloatingText(this.x, this.y - 12, 'หิวแล้ว!', '#ff3b68', 13, 0.8));
            }
          }
        }
        this.fireTimer = this.fireRate;
      }
    } else if (this.beamCharging) {
      // Finish or hold charge if target disappeared mid-charge
      this.beamChargeTimer -= dt;
      if (this.beamChargeTimer <= 0) {
        this.beamCharging = false;
      }
    }
  }

  _findBestTarget(enemies) {
    let bestTarget = null;
    let bestScore = -Infinity;
    const originX = GameConfig.CENTER_X;
    const originY = GameConfig.CENTER_Y;

    for (const enemy of enemies) {
      if (!enemy.active) continue;
      const dx = enemy.x - originX;
      const dy = enemy.y - originY;
      const dist = Math.hypot(dx, dy);

      if (dist > this.def.range) continue;

      let score = 1000 - dist; // Closer enemies have higher priority

      // Smart Targeting: huge priority boost for countered enemy types
      if (this.smartTargetingActive && this.def.counters) {
        const countersKey = enemy.isBoss ? `boss_phase${enemy.bossPhase}` : enemy.typeKey;
        if (this.def.counters.includes(countersKey) || this.def.counters.includes(enemy.typeKey)) {
          score += 2500; // Strongly prioritize the tactical counter
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestTarget = enemy;
      }
    }

    return bestTarget;
  }

  _executeShot(enemies, projectiles, particles, soundManager, onMortarLand, onEnemyKill, damageBuff = 1.0, onDamage = null) {
    if (soundManager && this.inputType === 'reload') soundManager.play(this.def.sound);

    const baseDmg = this.def.passiveDamage !== undefined ? this.def.passiveDamage : this.def.damage;
    const scaledDamage = Math.round(baseDmg * this.damageMult * damageBuff);

    const visualTier = Math.min(8, this.attackTier);

    if (this.def.type === 'spread') {
      // Penguin Blizzard: 180-degree cone (or 360-degree Nova every 4th shot if 'nova' perk is unlocked!)
      this.novaShotCount = (this.novaShotCount || 0) + 1;
      const isNova = this.hasPerk('nova') && (this.novaShotCount % 4 === 0);
      if (isNova) {
        this.novaWhirlwindTimer = 1.15;
        if (particles) particles.emitSparks(this.x, this.y, '#bae6fd', 18, 175);
      }
      const spreadSpan = isNova ? Math.PI * 2 : this.def.spreadAngle;
      const pelletCount = this.def.pellets * (isNova ? 2 : 1);
      const halfSpread = spreadSpan / 2;
      const hasFrost = this.hasPerk('frost');
      const dir = Math.cos(this.angle) < 0 ? -1 : 1;
      const targetDist = this.target ? Math.hypot(this.target.x - this.x, this.target.y - this.y) : 999;
      const muzzleScale = Math.min(1, Math.max(0, (targetDist - 14) / 22));
      const handX = this.x + dir * 21 * muzzleScale;
      const handY = this.y - 7.5;
      const spawnX = isNova ? this.x : handX;
      const spawnY = isNova ? this.y - 8 : handY;
      const aimAngle = (!isNova && this.target)
        ? Math.atan2(this.target.y - spawnY, this.target.x - spawnX)
        : this.angle;

      for (let i = 0; i < pelletCount; i++) {
        const pelletAngle = aimAngle - halfSpread + (i / Math.max(1, pelletCount - (isNova ? 0 : 1))) * spreadSpan + (Math.random() - 0.5) * 0.12;
        projectiles.push(new Projectile({
          type: 'spread',
          x: spawnX,
          y: spawnY,
          angle: pelletAngle,
          speed: this.def.bulletSpeed * (0.85 + Math.random() * 0.3),
          damage: scaledDamage,
          size: 4 + visualTier * 1.0,
          color: this.def.color,
          ownerKey: this.weaponKey,
          maxRange: this.def.range + 55,
          slowDuration: hasFrost ? 2.2 : 1.5,
          slowMult: hasFrost ? 0.65 : 0.85
        }));
      }
      // Penguin 'mackerel' perk: giant piercing frozen fish in center
      if (this.hasPerk('mackerel')) {
        projectiles.push(new Projectile({
          type: 'spread',
          x: handX,
          y: handY,
          angle: this.target ? Math.atan2(this.target.y - handY, this.target.x - handX) : this.angle,
          speed: this.def.bulletSpeed * 1.15,
          damage: Math.round(scaledDamage * 2.2),
          size: 11,
          color: '#38bdf8',
          ownerKey: this.weaponKey,
          isMackerel: true,
          maxRange: this.def.range + 80,
          pierce: true,
          maxHits: 3,
          knockback: 26,
          slowDuration: hasFrost ? 2.5 : 0,
          slowMult: hasFrost ? 0.65 : 1.0
        }));
      }
      particles.emitSparks(handX, handY, '#38bdf8', 12 + visualTier * 2, 160);

    } else if (this.def.type === 'beam') {
      // Shiba Doge Beam: Massive golden holy beam fired directly from Shiba's open mouth (true muzzle-to-target angle!)
      const dir = Math.cos(this.angle) < 0 ? -1 : 1;
      const mouthX = this.x + dir * 4;
      const mouthY = this.y - 16;
      const beamAngle = this.target
        ? Math.atan2(this.target.y - mouthY, this.target.x - mouthX)
        : this.angle;
      const beamEndDist = this.def.range + 55;
      const endX = mouthX + Math.cos(beamAngle) * beamEndDist;
      const endY = mouthY + Math.sin(beamAngle) * beamEndDist;
      const baseWidth = 10;
      const beamWidth = this.hasPerk('wide_beam') ? Math.round(baseWidth * 2.2) : baseWidth;
      const wideDmgMult = this.hasPerk('wide_beam') ? 1.15 : 1.0;
      const hasBurn = this.hasPerk('solar_burn');
      const hasAdrenaline = this.hasPerk('adrenaline');
      let beamKills = 0;
      let hitBoss = false;

      if (this.hasPerk('wide_beam')) {
        particles.addBeam(mouthX, mouthY, endX, endY, '#f97316', beamWidth + 10, 0.55, true);
      }
      particles.addBeam(mouthX, mouthY, endX, endY, '#fbbf24', beamWidth, 0.85, true);
      particles.emitSparks(mouthX, mouthY, '#f59e0b', 16 + visualTier * 2, 200);

      // Hit-scan along beam line against all intersecting enemies
      for (const enemy of enemies) {
        if (!enemy.active) continue;
        const distToLine = this._pointToLineDistance(enemy.x, enemy.y, mouthX, mouthY, endX, endY);
        if (distToLine <= enemy.radius + beamWidth + 5) {
          const takenMult = enemy.getDamageTakenMultiplier ? enemy.getDamageTakenMultiplier() : 1.0;
          const beamDmg = Math.round(scaledDamage * wideDmgMult * takenMult);
          const beforeTotal = Math.max(0, enemy.shield) + Math.max(0, enemy.hp);
          let dealtTotal = beamDmg;
          if (enemy.shield > 0) {
            const shieldDmg = Math.max(1, Math.round(beamDmg * (this.def.shieldMult || 0.40)));
            const absorbed = Math.min(enemy.shield, shieldDmg);
            enemy.shield -= absorbed;
            dealtTotal = absorbed;
          } else {
            const rawArmor = enemy.getEffectiveArmor ? enemy.getEffectiveArmor() : (enemy.armor || 0);
            const effArmor = Math.round(rawArmor * (1 - (this.def.armorPen ?? 1.0)));
            const finalBeam = Math.max(1, beamDmg - effArmor);
            enemy.hp -= finalBeam;
            dealtTotal = finalBeam;
          }
          if (onDamage) onDamage(this.weaponKey, Math.min(beforeTotal, dealtTotal));
          if (enemy.isBoss) hitBoss = true;
          if (hasBurn) {
            enemy.burnTimer = Math.max(enemy.burnTimer || 0, 3.0);
            enemy.burnDps = Math.max(enemy.burnDps || 0, Math.round(beamDmg * 0.30));
          }
          if (enemy.flashTimer !== undefined) enemy.flashTimer = 0.08;
          particles.emitSparks(enemy.x, enemy.y, '#fbbf24', 10, 180);
          if (enemy.hp <= 0) {
            beamKills++;
            if (onEnemyKill) onEnemyKill(enemy);
            else enemy.active = false;
          }
        }
      }
      if (hasAdrenaline && (beamKills > 0 || hitBoss)) {
        const stacks = beamKills + (hitBoss ? 1 : 0);
        this._adrenalineBonus = Math.min(this.fireRate * 0.55, stacks * 0.35);
      } else {
        this._adrenalineBonus = 0;
      }

    } else if (this.def.type === 'mortar') {
      // Capybara: Lob Giant Yuzu Orange creating Boiling Onsen Hot Spring
      const basePuddleR = this.def.puddleRadius;
      const puddleR = this.hasPerk('wide') ? Math.round(basePuddleR * 1.4) : basePuddleR;
      const puddleDur = this.def.puddleDuration + (this.hasPerk('wide') ? 1.5 : 0);
      projectiles.push(new Projectile({
        type: 'mortar',
        x: this.x,
        y: this.y,
        targetX: this.target.x + (Math.random() - 0.5) * 15,
        targetY: this.target.y + (Math.random() - 0.5) * 15,
        speed: this.def.shellSpeed,
        damage: scaledDamage,
        size: 7 + visualTier * 1.5,
        color: this.def.color,
        ownerKey: this.weaponKey,
        puddleDamage: Math.round(this.def.puddleDamage * this.damageMult),
        puddleRadius: puddleR,
        puddleDuration: puddleDur,
        clusterOnLand: this.hasPerk('cluster'),
        healingSteam: this.hasPerk('steam')
      }));
      particles.emitSparks(this.x, this.y, '#f97316', 8 + visualTier * 2, 110);

    } else if (this.def.type === 'lightning') {
      // Thunder Hamster: Chain electric shocks
      const hitList = [this.target];
      const maxChain = this.def.chainCount + (this.hasPerk('overload') ? 4 : 0);
      const chainRange = this.def.chainRange * (this.hasPerk('overload') ? 1.4 : 1.0);
      this._chainTesla(this.target, enemies, maxChain - 1, hitList, chainRange);

      const stunChance = this.hasPerk('paralysis') ? 0.90 : this.def.stunChance;
      const stunDur = this.def.stunDuration + (this.hasPerk('paralysis') ? 0.45 : 0);

      // Static Field perk: extra AoE zap around first target
      if (this.hasPerk('static') && this.target) {
        const staticDmg = Math.round(scaledDamage * 0.55);
        for (const other of enemies) {
          if (!other.active || other === this.target) continue;
          if (Math.hypot(other.x - this.target.x, other.y - this.target.y) <= 85) {
            const sDmg = Math.max(1, staticDmg - other.armor);
            const actualSDmg = Math.max(0, Math.min(other.hp, sDmg));
            other.hp -= sDmg;
            if (onDamage) onDamage(this.weaponKey, actualSDmg);
            if (other.hp <= 0) {
              if (onEnemyKill) onEnemyKill(other);
              else other.active = false;
            }
          }
        }
        particles.emitSparks(this.target.x, this.target.y, '#fde047', 12, 160);
        this.staticFieldFx = { x: this.target.x, y: this.target.y, timer: 0.32 };
      }

      const segments = [{ x: this.x, y: this.y }];
      for (const hit of hitList) {
        if (!hit.active) continue;
        segments.push({ x: hit.x, y: hit.y });
        if (hit.shield > 0) {
          const sHit = Math.max(1, Math.round(scaledDamage * (this.def.shieldMult || 2.5)));
          const actualSHit = Math.min(hit.shield, sHit);
          hit.shield = Math.max(0, hit.shield - sHit);
          if (onDamage) onDamage(this.weaponKey, actualSHit);
        } else {
          const rawArmor = hit.getEffectiveArmor ? hit.getEffectiveArmor() : (hit.armor || 0);
          const effArmor = Math.round(rawArmor * (1 - (this.def.armorPen || 0.20)));
          const hDmg = Math.max(1, scaledDamage - effArmor);
          const actualHDmg = Math.max(0, Math.min(hit.hp, hDmg));
          hit.hp -= hDmg;
          if (onDamage) onDamage(this.weaponKey, actualHDmg);
        }
        if (hit.flashTimer !== undefined) hit.flashTimer = 0.08;

        if (Math.random() < stunChance) {
          if (hit.applyStun) hit.applyStun(stunDur);
          else hit.stunDuration = Math.max(hit.stunDuration || 0, stunDur);
        }

        particles.emitSparks(hit.x, hit.y, '#a855f7', 7 + this.attackTier * 2, 130);
        if (hit.hp <= 0) {
          if (onEnemyKill) onEnemyKill(hit);
          else hit.active = false;
        }
      }
      particles.addLightning(segments, '#a855f7', 0.42);
      if (this.hasPerk('overload')) {
        particles.addLightning(segments, '#fde047', 0.28);
      }

    } else {
      // Duck Sonic Horn & Passive Shots: Controlled by Perks (Split / Homing / Pierce)!
      const bubbleSize = 4.5 + this.attackTier * 1.5;
      const isHoming = this.weaponKey === 'duck' && this.hasPerk('homing');
      const isPierce = this.weaponKey === 'duck' && this.hasPerk('pierce');
      const isSplit = this.weaponKey === 'duck' && this.hasPerk('split');
      const dir = Math.cos(this.angle) < 0 ? -1 : 1;
      // Align Duck projectile spawn right at the brass megaphone bell opening, pulling back if target is point-blank
      const targetDist = this.target ? Math.hypot(this.target.x - this.x, this.target.y - this.y) : 999;
      const muzzleScale = Math.min(1, Math.max(0, (targetDist - 16) / 26));
      const spawnX = this.weaponKey === 'duck' ? this.x + dir * 24 * muzzleScale : this.x;
      const spawnY = this.weaponKey === 'duck' ? this.y - 8 - 15 * muzzleScale : this.y - 8;
      const aimAngle = this.target
        ? Math.atan2(this.target.y - spawnY, this.target.x - spawnX)
        : this.angle;

      projectiles.push(new Projectile({
        type: 'bullet',
        x: spawnX,
        y: spawnY,
        angle: aimAngle + (Math.random() - 0.5) * 0.04,
        speed: this.def.bulletSpeed,
        damage: scaledDamage,
        size: bubbleSize,
        color: this.def.color,
        ownerKey: this.weaponKey,
        maxRange: this.def.range + (isHoming ? 160 : 55),
        homing: isHoming,
        pierce: isPierce,
        maxHits: isPierce ? 3 : 1
      }));

      // Duck Split Shot Perk (unlocked via Skill Point!)
      if (isSplit) {
        for (const offset of [0.16, -0.16]) {
          projectiles.push(new Projectile({
            type: 'bullet',
            x: spawnX,
            y: spawnY,
            angle: aimAngle + offset,
            speed: this.def.bulletSpeed * 0.95,
            damage: Math.round(scaledDamage * 0.5),
            size: bubbleSize * 0.8,
            color: this.def.color,
            ownerKey: this.weaponKey,
            maxRange: this.def.range + (isHoming ? 160 : 55),
            homing: isHoming,
            pierce: isPierce,
            maxHits: isPierce ? 3 : 1
          }));
        }
      }

      particles.emitSparks(spawnX, spawnY, this.weaponKey === 'duck' ? '#fde047' : '#38bdf8', 3 + this.attackTier * 2, 90);
    }
  }

  _chainTesla(current, enemies, remainingHops, hitList, maxRange = this.def.chainRange) {
    if (remainingHops <= 0) return;
    let closest = null;
    let closestDist = maxRange;

    for (const other of enemies) {
      if (!other.active || hitList.includes(other)) continue;
      const d = Math.hypot(other.x - current.x, other.y - current.y);
      if (d < closestDist) {
        closestDist = d;
        closest = other;
      }
    }

    if (closest) {
      hitList.push(closest);
      this._chainTesla(closest, enemies, remainingHops - 1, hitList);
    }
  }

  _pointToLineDistance(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  /**
   * Draws all ground-plane magic circles, shockwave rings, ready-auras, and target runes
   * strictly UNDERNEATH all guardians, crystal, and enemies so magic never overlaps sprites.
   */
  drawGroundEffects(ctx, now = performance.now(), originX = GameConfig.CENTER_X, originY = GameConfig.CENTER_Y) {
    const sx = Math.round(this.x / 2) * 2;
    const sy = Math.round(this.y / 2) * 2;

    // 1. Subtle pulsing ready-aura under guardian's feet when an active skill is ready
    if (this.empLockedTimer <= 0) {
      const isSkillReady = (
        ((this.inputType === 'buff' || this.inputType === 'debuff') && this.activeTimer <= 0 && this.cooldownTimer <= 0) ||
        (this.inputType === 'aim' && this.charges > 0) ||
        (this.inputType === 'hold' && this.cooldownTimer <= 0 && !this.isCharging)
      );
      if (isSkillReady) {
        this._drawReadyAura(ctx, Math.round(this.x), Math.round(this.y) + 12, now, this.def.color || '#fbbf24');
      }
    }

    // 2. Monkey Spiral Shockwave & Echo ground rings (swirling sonic vortex that evolves visually with Perks!)
    if (this.inputType === 'mash' && this.hasPerk('rhythm') && this.hype >= 22) {
      // Subtle persistent rhythmic drum-spiral halo around the crystal when Rhythm perk keeps Hype flowing
      ctx.save();
      const rot = now * 0.0022;
      const haloR = 54 + Math.sin(now * 0.008) * 3;
      const haloColor = this.hasPerk('fever') ? 'rgba(249, 115, 22, 0.18)' : 'rgba(253, 186, 116, 0.16)';
      ctx.strokeStyle = haloColor;
      ctx.lineWidth = 2;
      for (let arm = 0; arm < 3; arm++) {
        const startA = rot + (arm * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(originX, originY, haloR, startA, startA + 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.shockwaveRings.length > 0) {
      const hasFever = this.hasPerk('fever');
      const hasWarcry = this.hasPerk('warcry');
      const hasRhythm = this.hasPerk('rhythm');
      const cx = originX;
      const cy = originY;

      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.shockwaveRings.length; i++) {
        const ring = this.shockwaveRings[i];
        const prog = Math.min(1, Math.max(0, 1 - ring.timer / ring.maxTimer));
        // Smooth ease-out expansion so the wave bursts fast from the drum and sweeps cleanly to full range
        const eased = 1 - Math.pow(1 - prog, 2.1);
        const alpha = Math.max(0, 1 - Math.pow(prog, 1.35));
        const r = Math.max(22, ring.radius * eased);
        const spin = ring.seedAngle + prog * 3.4 * (ring.spinDir || 1);

        // Choose color palette based on unlocked Perks & wave type
        let glowRgb = '251, 146, 60';    // Base Taiko Orange
        let coreRgb = '253, 186, 116';
        let accentRgb = '254, 243, 199';

        if (ring.isOverdrive && hasWarcry) {
          // Warcry Overdrive: Thunderous Cyan-Gold Tempest
          glowRgb = '56, 189, 248';
          coreRgb = '253, 224, 71';
          accentRgb = '224, 242, 254';
        } else if (ring.isEcho) {
          // Echo Perk: Counter-rotating Golden-Violet Harmonic Spiral
          glowRgb = hasFever ? '192, 132, 252' : '250, 204, 21';
          coreRgb = hasFever ? '253, 224, 71' : '254, 240, 138';
          accentRgb = '245, 208, 254';
        } else if (hasFever && hasRhythm) {
          // Fever + Rhythm: Blazing Crimson-Gold War Drum
          glowRgb = '239, 68, 68';
          coreRgb = '251, 191, 36';
          accentRgb = '254, 240, 138';
        } else if (hasFever) {
          // Fever Perk: Fiery Crimson-Orange Flame Spiral
          glowRgb = '239, 68, 68';
          coreRgb = '251, 146, 60';
          accentRgb = '254, 215, 170';
        } else if (hasRhythm) {
          // Rhythm Perk: Resonant Amber-Gold Spiral
          glowRgb = '245, 158, 11';
          coreRgb = '253, 224, 71';
          accentRgb = '255, 251, 235';
        }

        // 1) Swirling Spiral Wave Arms (Archimedean spiral ribbons sweeping outward)
        const armCount = ring.isOverdrive ? 6 : (hasRhythm ? 5 : (hasFever ? 4 : 3));
        const spiralSpan = ring.isEcho ? 1.55 : 1.35; // radians per arm sweep
        const steps = 12;

        // Soft outer spiral glow ribbon (subtle translucency so floor & enemies stay crystal-clear)
        ctx.strokeStyle = `rgba(${glowRgb}, ${(alpha * (ring.isOverdrive ? 0.22 : (ring.isEcho ? 0.12 : 0.14))).toFixed(3)})`;
        ctx.lineWidth = ring.isOverdrive ? 8 : (ring.isEcho ? 5.5 : 6);
        for (let arm = 0; arm < armCount; arm++) {
          const baseA = spin + (arm * Math.PI * 2) / armCount;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const u = s / steps; // 0 = inner tail, 1 = outer leading crest
            const rr = Math.max(14, r * (0.48 + 0.52 * u));
            const aa = baseA - (1 - u) * spiralSpan * (ring.spinDir || 1);
            const px = cx + Math.cos(aa) * rr;
            const py = cy + Math.sin(aa) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // Crisp translucent spiral core ribbon
        ctx.strokeStyle = `rgba(${coreRgb}, ${(alpha * (ring.isOverdrive ? 0.65 : (ring.isEcho ? 0.38 : 0.45))).toFixed(3)})`;
        ctx.lineWidth = ring.isOverdrive ? 2.8 : (ring.isEcho ? 1.8 : 2.1);
        for (let arm = 0; arm < armCount; arm++) {
          const baseA = spin + (arm * Math.PI * 2) / armCount;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const rr = Math.max(14, r * (0.54 + 0.46 * u));
            const aa = baseA - (1 - u) * spiralSpan * (ring.spinDir || 1);
            const px = cx + Math.cos(aa) * rr;
            const py = cy + Math.sin(aa) * rr;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        // 2) Wavy Sonic Leading Crest (shows exact damage boundary cleanly without clutter)
        const waveLobes = ring.isOverdrive && hasWarcry ? 12 : (ring.isEcho ? 8 : 6);
        const waveAmp = (ring.isOverdrive ? 7 : 4.5) * (1 - prog * 0.45);
        const crestPts = 40;
        ctx.strokeStyle = `rgba(${accentRgb}, ${(alpha * (ring.isOverdrive ? 0.52 : (ring.isEcho ? 0.26 : 0.32))).toFixed(3)})`;
        ctx.lineWidth = ring.isOverdrive ? 2.0 : 1.3;
        ctx.beginPath();
        for (let k = 0; k <= crestPts; k++) {
          const theta = (k / crestPts) * Math.PI * 2;
          const wobble = Math.sin(theta * waveLobes - spin * 2) * waveAmp;
          const rr = Math.max(18, r + wobble);
          const px = cx + Math.cos(theta) * rr;
          const py = cy + Math.sin(theta) * rr;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Hamster Static Field ground lightning ring
    if (this.staticFieldFx && this.staticFieldFx.timer > 0) {
      ctx.save();
      const prog = 1 - this.staticFieldFx.timer / 0.32;
      const alpha = Math.max(0, 1 - prog);
      const r = Math.max(14, 85 * prog);
      const pts = 16;
      const jitterSeed = Math.floor(now * 0.04);

      ctx.strokeStyle = `rgba(168, 85, 247, ${(alpha * 0.85).toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const j = Math.sin(i * 4.7 + jitterSeed) * 6;
        const px = this.staticFieldFx.x + Math.cos(a) * (r + j);
        const py = this.staticFieldFx.y + Math.sin(a) * (r + j);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.strokeStyle = `rgba(253, 224, 71, ${(alpha * 0.95).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const j = Math.cos(i * 5.3 + jitterSeed * 1.3) * 5;
        const px = this.staticFieldFx.x + Math.cos(a) * (r + j);
        const py = this.staticFieldFx.y + Math.sin(a) * (r + j);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Penguin 'nova' perk: Spinning 360° Blizzard Whirlwind Aura (sleek swirling wind ribbons — zero dashes!)
    if (this.novaWhirlwindTimer > 0) {
      const nProg = 1 - this.novaWhirlwindTimer / 1.15;
      const spinA = now * 0.0055;
      const r1 = 22 + nProg * 42;
      const r2 = 14 + nProg * 28;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.pow(1 - nProg, 1.25) * 0.88);
      ctx.lineCap = 'round';
      // 3 outer icy wind-ribbon arcs
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const start = spinA + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(sx, sy, r1, start, start + Math.PI * 0.42);
        ctx.stroke();
      }
      // 3 counter-rotating inner snow-gust arcs
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const start = -spinA * 1.35 + (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(sx, sy, r2, start, start + Math.PI * 0.38);
        ctx.stroke();
      }

      for (let i = 0; i < 6; i++) {
        const a = spinA + (i * Math.PI) / 3;
        const fx = Math.round((sx + Math.cos(a) * r1) / 2) * 2;
        const fy = Math.round((sy + Math.sin(a) * r1) / 2) * 2;
        ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#bae6fd';
        ctx.fillRect(fx - 2, fy - 2, 4, 4);
      }
      ctx.restore();
    }

    // 5. Magic Circle Activation Burst (Cat Golden Blessing / Raccoon Cursed Hex Wave)
    if (this.magicPulseTimer > 0 && (this.inputType === 'buff' || this.inputType === 'debuff')) {
      const pProg = 1 - this.magicPulseTimer / this.magicPulseDuration;
      const isBuff = this.inputType === 'buff';
      const maxR = isBuff ? 175 : 360;
      const cx = originX;
      const cy = originY;
      this._drawMagicCircle(
        ctx, cx, cy,
        28 + maxR * pProg,
        isBuff ? 8 : 6,
        pProg * (isBuff ? 1.8 : -1.8),
        isBuff ? '#fde047' : '#a855f7',
        isBuff ? '#fbbf24' : '#4ade80',
        (1 - pProg) * 0.85
      );
    }

    // 6. Persistent Buff / Debuff Magic Circles on dungeon floor
    if (this.activeTimer > 0 && (this.inputType === 'buff' || this.inputType === 'debuff')) {
      const isBuff = this.inputType === 'buff';
      const rot = now * (isBuff ? 0.0012 : -0.0014);
      const pulseAlpha = 0.65 + 0.25 * Math.sin(now * 0.008);

      if (isBuff) {
        this._drawMagicCircle(ctx, originX, originY, 126, 8, rot, '#fde047', '#fbbf24', pulseAlpha * 0.55);
        this._drawMagicCircle(ctx, sx, sy, 26, 4, -rot * 2.2, '#fde047', '#ffffff', pulseAlpha * 0.9);
      } else {
        this._drawMagicCircle(ctx, sx, sy, 28, 6, rot * 2.0, '#a855f7', '#4ade80', pulseAlpha * 0.92);
        this._drawMagicCircle(ctx, originX, originY, 240, 6, -rot * 0.8, '#a855f7', '#c084fc', pulseAlpha * 0.35);
      }
    } else if (this.activeTimer > 0) {
      ctx.save();
      ctx.strokeStyle = this.inputType === 'buff' ? '#fde047' : '#a855f7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 20 + Math.sin(now * 0.015) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Unicorn rotating prism magic circle on floor while charging
    if (this.inputType === 'hold' && this.isCharging) {
      const ratio = Math.min(1.0, this.chargeTime / this.maxChargeTime);
      const spin = now * (0.005 + ratio * 0.008);
      this._drawMagicCircle(ctx, sx, sy, 26 + ratio * 8, 6, spin, '#f472b6', '#38bdf8', 0.45 + ratio * 0.45);
    }

    // 8. Pyro Kitsune roaming target magic circle & meteor landing runes on floor
    if (this.inputType === 'aim' && this.empLockedTimer <= 0) {
      const rx = Math.round(this.reticleX / 2) * 2;
      const ry = Math.round(this.reticleY / 2) * 2;
      const ready = this.charges >= 1;
      const baseRadius = Math.min(165, (this.def.meteorRadius || 95) + this.frLvl * 8);
      const aoeRadius = this.hasPerk('gravity') ? Math.round(baseRadius * 1.25) : baseRadius;

      this._drawMagicCircle(
        ctx, rx, ry, Math.min(34, Math.round(aoeRadius * 0.34)), 6, now * 0.0012,
        ready ? '#fb7185' : '#94a3b8',
        ready ? '#fde047' : '#64748b',
        ready ? 0.34 : 0.16
      );

      // Soft glowing spirit-fire AoE aura + 6 orbiting foxfire wisps (zero dashes!)
      ctx.save();
      const foxGrad = ctx.createRadialGradient(rx, ry, aoeRadius * 0.45, rx, ry, aoeRadius);
      foxGrad.addColorStop(0.0, 'rgba(251, 113, 133, 0)');
      foxGrad.addColorStop(0.82, ready ? 'rgba(251, 113, 133, 0.07)' : 'rgba(148, 163, 184, 0.04)');
      foxGrad.addColorStop(1.0, ready ? 'rgba(253, 224, 71, 0.16)' : 'rgba(148, 163, 184, 0.09)');
      ctx.fillStyle = foxGrad;
      ctx.beginPath();
      ctx.arc(rx, ry, aoeRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = ready ? 'rgba(251, 113, 133, 0.28)' : 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx, ry, aoeRadius, 0, Math.PI * 2);
      ctx.stroke();

      const wispSpin = now * 0.0014;
      for (let i = 0; i < 6; i++) {
        const wa = wispSpin + (i * Math.PI) / 3;
        const wx = Math.round((rx + Math.cos(wa) * aoeRadius) / 2) * 2;
        const wy = Math.round((ry + Math.sin(wa) * aoeRadius) / 2) * 2;
        ctx.fillStyle = ready ? (i % 2 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(251, 113, 133, 0.72)') : 'rgba(148, 163, 184, 0.32)';
        ctx.fillRect(wx - 2, wy - 2, 4, 4);
      }
      ctx.restore();

      for (const m of this.pendingMeteors) {
        const prog = Math.min(1, m.elapsed / m.duration);
        const circleR = Math.round(m.radius * (1.10 - prog * 0.10));
        this._drawMagicCircle(
          ctx, m.tx, m.ty, circleR, 6, now * 0.006 + prog * 3,
          '#fde047', '#fb7185', 0.55 + prog * 0.45
        );
      }
    }
  }

  draw(ctx, now = performance.now(), showText = true) {
    const sx = Math.round(this.x / 2) * 2;
    const sy = Math.round(this.y / 2) * 2;

    ctx.save();
    ctx.translate(sx, sy);

    // 1. Beveled 16-bit Pixel Rune Pedestal (upgraded aura & star pips per Rebirth Star!)
    const rb = this.rebirthCount || 0;
    if (rb > 0) {
      const auraCol = rb >= 4 ? 'rgba(103, 232, 249, 0.34)' : (rb === 3 ? 'rgba(192, 132, 252, 0.32)' : (rb === 2 ? 'rgba(253, 224, 71, 0.28)' : 'rgba(226, 232, 240, 0.22)'));
      ctx.fillStyle = auraCol;
      ctx.beginPath();
      ctx.ellipse(0, 3, 20, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#0e0918';
    ctx.fillRect(-16, -4, 32, 12);
    ctx.fillStyle = rb >= 3 ? '#4c1d95' : (rb === 2 ? '#78350f' : '#261742');
    ctx.fillRect(-14, -2, 28, 8);
    ctx.fillStyle = rb >= 4 ? '#38bdf8' : (rb >= 2 ? '#fbbf24' : (rb === 1 ? '#cbd5e1' : '#3b2466'));
    ctx.fillRect(-12, -2, 24, 4);
    ctx.fillStyle = this.def.color;
    ctx.fillRect(-4, 0, 8, 4);
    if (rb > 0) {
      const pips = Math.min(5, rb);
      const startX = -((pips - 1) * 6) / 2;
      ctx.fillStyle = rb >= 4 ? '#67e8f9' : '#fde047';
      for (let p = 0; p < pips; p++) {
        ctx.fillRect(Math.round(startX + p * 6) - 2, 6, 4, 2);
      }
    }

    // 2. Crisp 64x64 Offscreen Cached Guardian Sprite (4 frames, flips left/right)
    const facingLeft = Math.cos(this.angle) < 0;
    const animSpeed = (this.isReloading || this.fireTimer > 0) ? 0.012 : 0.006;
    const entry = SpriteCache.getOrBakePixel(`game:animal64:${this.weaponKey}`, 32, 4, (c, phase) => {
      paintAnimalSprite(c, this.weaponKey, phase);
    });

    ctx.save();
    if (facingLeft) {
      ctx.scale(-1, 1);
    }
    if (entry) {
      const frameIdx = Math.floor(now * animSpeed) % entry.frames.length;
      SpriteCache.drawPixelFrame(ctx, entry, frameIdx, false, 0, -10, 1);
    } else {
      ctx.translate(0, -10);
      paintAnimalSprite(ctx, this.weaponKey, ((now * animSpeed) % 4) / 4);
    }
    ctx.restore();

    ctx.restore();

    // Foreground aiming/charging visuals (ground magic circles are rendered earlier in drawGroundEffects!)
    if (this.beamCharging && this.beamChargeDuration > 0) {
      const prog = Math.max(0, Math.min(1, 1 - this.beamChargeTimer / this.beamChargeDuration));
      const range = this.def.range || 380;
      const dir = Math.cos(this.angle) < 0 ? -1 : 1;
      const mouthX = this.x + dir * 4;
      const mouthY = this.y - 16;
      const sightAngle = (this.target && this.target.active)
        ? Math.atan2(this.target.y - mouthY, this.target.x - mouthX)
        : this.angle;
      const ex = mouthX + Math.cos(sightAngle) * range;
      const ey = mouthY + Math.sin(sightAngle) * range;
      const perpX = -Math.sin(sightAngle);
      const perpY = Math.cos(sightAngle);
      const spread = (1 - prog) * 14 + 1;

      ctx.save();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.45 + prog * 0.5})`;
      // Converging left & right targeting sightlines from Shiba's open mouth
      ctx.beginPath();
      ctx.moveTo(mouthX, mouthY);
      ctx.lineTo(ex + perpX * spread, ey + perpY * spread);
      ctx.moveTo(mouthX, mouthY);
      ctx.lineTo(ex - perpX * spread, ey - perpY * spread);
      ctx.stroke();

      // Center lock-on dashed laser guide
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.35 + prog * 0.6})`;
      ctx.lineWidth = 1 + prog * 1.5;
      ctx.beginPath();
      ctx.moveTo(mouthX, mouthY);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Charge core glow right inside Shiba's open mouth
      ctx.setLineDash([]);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(mouthX, mouthY, 3 + prog * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (this.inputType === 'hold' && this.isCharging) {
      const ratio = Math.min(1.0, this.chargeTime / this.maxChargeTime);
      const orbR = Math.round((6 + ratio * 16) / 2) * 2;
      const ox = sx + Math.cos(this.angle) * (18 + orbR * 0.45);
      const oy = sy + Math.sin(this.angle) * (18 + orbR * 0.45) - 4;
      const spin = now * (0.005 + ratio * 0.008);

      ctx.save();
      // Inward converging rainbow prism energy rays pulling into the orb
      const rayColors = ['#f472b6', '#38bdf8', '#fde047', '#c084fc', '#4ade80', '#ffffff'];
      for (let i = 0; i < 6; i++) {
        const a = spin * 1.4 + (i * Math.PI) / 3;
        const outerR = orbR + 14 + (1 - ((now * 0.004 + i * 0.16) % 1)) * 18;
        const innerR = orbR + 2;
        ctx.strokeStyle = rayColors[i];
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.55 + ratio * 0.4;
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * outerR, oy + Math.sin(a) * outerR);
        ctx.lineTo(ox + Math.cos(a) * innerR, oy + Math.sin(a) * innerR);
        ctx.stroke();
      }

      // Soft outer iridescent rainbow aura while charging
      ctx.globalAlpha = 1;
      const cHalo = ctx.createRadialGradient(ox, oy, orbR * 0.3, ox, oy, orbR * 1.85);
      cHalo.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
      cHalo.addColorStop(0.45, 'rgba(244, 114, 182, 0.45)');
      cHalo.addColorStop(0.75, 'rgba(56, 189, 248, 0.25)');
      cHalo.addColorStop(1.0, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = cHalo;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR * 1.85, 0, Math.PI * 2);
      ctx.fill();

      // Smooth rotating Rainbow Gradient Charging Orb
      const cgx = Math.cos(spin) * orbR;
      const cgy = Math.sin(spin) * orbR;
      const cGrad = ctx.createLinearGradient(ox - cgx, oy - cgy, ox + cgx, oy + cgy);
      cGrad.addColorStop(0.0, '#ff6b9d');
      cGrad.addColorStop(0.25, '#fde047');
      cGrad.addColorStop(0.55, '#4ade80');
      cGrad.addColorStop(0.80, '#38bdf8');
      cGrad.addColorStop(1.0, '#c084fc');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(ox, oy, orbR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(3, orbR * 0.52), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ox, oy, Math.max(2, orbR * 0.35), 0, Math.PI * 2);
      ctx.fill();

      // Full-charge pulsing halo
      if (ratio >= 0.9) {
        const pulseR = orbR + 6 + Math.sin(now * 0.025) * 4;
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox, oy, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.inputType === 'reload' && this.isReloading) {
      ctx.save();
      const progress = Math.min(1.0, this.reloadTimer / this.reloadDuration);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 18, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (this.inputType === 'reload' && this.ammo === 0) {
      ctx.save();
      const pulse = 0.5 + 0.5 * Math.sin(now * 0.015);
      ctx.strokeStyle = `rgba(255, 59, 104, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 19, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (this.empLockedTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx - 16, sy - 18, 32, 32);
      ctx.restore();
    }

    if (showText) {
      this.drawStatusOverlay(ctx, now);
    }
  }

  /**
   * Draws falling flaming meteors from the sky for 'aim' guardians (Pyro Kitsune).
   * Ground-plane target magic circles are drawn earlier in drawGroundEffects() under all entities.
   */
  drawReticle(ctx, now = performance.now()) {
    if (this.inputType !== 'aim' || this.empLockedTimer > 0) return;

    // Active Meteor Casts: Falling Flaming Meteor streaking down from sky!
    for (const m of this.pendingMeteors) {
      const prog = Math.min(1, m.elapsed / m.duration);

      // Meteor streaking down from sky toward (m.tx, m.ty)
      const startX = m.tx - 95;
      const startY = m.ty - 270;
      const mx = startX + (m.tx - startX) * (prog * prog);
      const my = startY + (m.ty - startY) * (prog * prog);

      ctx.save();
      // Fiery comet tail
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.65)';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mx - 22, my - 64);
      ctx.lineTo(mx, my);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(mx - 14, my - 40);
      ctx.lineTo(mx, my);
      ctx.stroke();

      // Pixel Meteor Rock & Glowing Core
      ctx.fillStyle = '#fb7185';
      ctx.fillRect(Math.round(mx) - 10, Math.round(my) - 10, 20, 20);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(mx) - 6, Math.round(my) - 6, 12, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(Math.round(mx) - 3, Math.round(my) - 3, 6, 6);
      ctx.restore();
    }
  }

  /**
   * Draws overhead text alerts ONLY when player action is urgently needed (e.g. hungry / EMP locked).
   * Ground ready-auras are drawn earlier in drawGroundEffects() underneath the guardian's feet.
   */
  drawStatusOverlay(ctx, now = performance.now()) {
    const sx = Math.round(this.x);
    const sy = Math.round(this.y);
    const keyNum = this.slotIndex === 9 ? 0 : (this.slotIndex || 0) + 1;

    if (this.empLockedTimer > 0) {
      this._drawPillLabel(ctx, sx, sy - 30, 'โดนสาป!', '#4c0519', '#f43f5e', '#fecdd3');
      return;
    }

    // Essential overhead alert ONLY when a reload guardian is hungry (0 ammo)
    if (this.inputType === 'reload' && !this.isReloading && this.ammo === 0) {
      const bob = Math.sin(now * 0.012) * 1.5;
      this._drawPillLabel(ctx, sx, sy - 30 + bob, `หิว! [${keyNum}]`, '#3b1010', '#e0b266', '#fff8eb');
    }
  }

  static _getReadyGlowSprite() {
    if (WeaponSlot._readyGlowSprite) return WeaponSlot._readyGlowSprite;
    if (typeof document === 'undefined') return null;
    const w = 64;
    const h = 32;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const gctx = c.getContext('2d');
    gctx.save();
    gctx.translate(w / 2, h / 2);
    gctx.scale(1, 0.5);
    const grad = gctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    grad.addColorStop(0, 'rgba(253, 224, 71, 0.34)');
    grad.addColorStop(0.65, 'rgba(251, 191, 36, 0.13)');
    grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    gctx.fillStyle = grad;
    gctx.beginPath();
    gctx.arc(0, 0, 30, 0, Math.PI * 2);
    gctx.fill();
    gctx.restore();
    WeaponSlot._readyGlowSprite = c;
    return c;
  }

  _drawReadyAura(ctx, cx, cy, now, color) {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.006);
    const rx = 20 + pulse * 4;
    const ry = 9 + pulse * 2;
    ctx.save();
    // Soft warm glow under feet (pre-baked sprite — zero per-frame gradient allocation!)
    const glow = WeaponSlot._getReadyGlowSprite();
    if (glow) {
      const gw = (rx + 4) * 2;
      const gh = (ry + 3) * 2;
      ctx.drawImage(glow, Math.round(cx - gw / 2), Math.round(cy - gh / 2), Math.round(gw), Math.round(gh));
    }

    // Crisp pulsing golden/themed aura ring
    ctx.globalAlpha = 0.45 + pulse * 0.45;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 2 tiny orbiting light sparkles rising gently
    const t = now * 0.003;
    ctx.fillStyle = '#fffbeb';
    for (let i = 0; i < 2; i++) {
      const a = t + i * Math.PI;
      const px = Math.round(cx + Math.cos(a) * (rx - 2));
      const py = Math.round(cy + Math.sin(a) * (ry - 1) - (pulse * 6 + i * 3));
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    ctx.restore();
  }

  _drawMagicCircle(ctx, cx, cy, radius, points, rot, primaryColor, accentColor, alpha = 0.8) {
    if (alpha <= 0.02 || radius <= 4) return;
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.globalAlpha = alpha;

    // Double concentric solid Grimoire ring + orbiting rune diamond gems (zero dashes!)
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = accentColor;
    for (let i = 0; i < points; i++) {
      const ga = rot + (i * Math.PI * 2) / points;
      const gx = Math.cos(ga) * radius;
      const gy = Math.sin(ga) * radius;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(ga + Math.PI / 4);
      ctx.fillRect(-2.5, -2.5, 5, 5);
      ctx.restore();
    }

    // Inscribed geometric star polygon (2 overlapping polygons)
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    const step = (Math.PI * 2) / points;
    const jump = points >= 8 ? 3 : 2;
    ctx.beginPath();
    for (let i = 0; i < points; i++) {
      const a1 = rot + i * step;
      const a2 = rot + ((i + jump) % points) * step;
      ctx.moveTo(Math.cos(a1) * radius * 0.84, Math.sin(a1) * radius * 0.84);
      ctx.lineTo(Math.cos(a2) * radius * 0.84, Math.sin(a2) * radius * 0.84);
    }
    ctx.stroke();

    // Orbiting 16-bit pixel rune nodes
    ctx.fillStyle = accentColor;
    for (let i = 0; i < points; i++) {
      const a = rot + i * step;
      const rx = Math.round(Math.cos(a) * radius);
      const ry = Math.round(Math.sin(a) * radius);
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
    }

    ctx.restore();
  }

  _drawPillLabel(ctx, x, y, text, bgColor, borderColor, textColor) {
    ctx.save();
    ctx.font = 'bold 12px "Kanit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = Math.ceil(ctx.measureText(text).width) + 12;
    const h = 19;
    const rx = Math.round(x - w / 2);
    const ry = Math.round(y - h / 2);

    ctx.fillStyle = bgColor;
    ctx.fillRect(rx, ry, w, h);
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(rx, ry, w, h);

    ctx.fillStyle = textColor;
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }
}

