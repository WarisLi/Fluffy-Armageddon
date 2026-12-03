import { FloatingText } from '../entities/FloatingText.js';
import { GameConfig } from '../config/GameConfig.js';
import { WeaponsData } from '../config/WeaponsData.js';
import { getBossStarShardDrop } from '../config/UpgradesData.js';

/**
 * CombatSystem.js
 * Calculates all Rock-Paper-Scissors damage interactions, defenses, armor, and shield counters
 */
export class CombatSystem {
  constructor(particles, soundManager, coinMultiplier = 1.0) {
    this.particles = particles;
    this.soundManager = soundManager;
    this.coinMultiplier = coinMultiplier;
    this.tempCoinMultiplier = 1.0;
    this.tempDamageMultiplier = 1.0;
    this.floatingTexts = [];
    this.maxFloatingTexts = 65;
    this.totalKillsThisRun = 0;
    this.totalCoinsEarnedThisRun = 0;
    this.totalShardsEarnedThisRun = 0;
    this.currentWave = 1;
    this.onStarShardEarned = null;
    this.runeEffects = {};
    this.totalDamageThisRun = 0;
    this.damageByAnimal = {};
    this.supportStats = {
      cat: { bonusDamage: 0, healedHp: 0, bonusGold: 0 },
      raccoon: { ampDamage: 0, cursedEnemies: 0 }
    };
  }

  recordDamage(weaponKey, amount) {
    if (!amount || amount <= 0) return;
    const val = Math.round(amount);
    this.totalDamageThisRun += val;
    if (weaponKey) {
      this.damageByAnimal[weaponKey] = (this.damageByAnimal[weaponKey] || 0) + val;
      if (this.tempDamageMultiplier > 1.0 && weaponKey !== 'cat' && this.supportStats?.cat) {
        this.supportStats.cat.bonusDamage += Math.max(0, val - Math.round(val / this.tempDamageMultiplier));
      }
    }
  }

  setCoinMultiplier(mult) {
    this.coinMultiplier = mult;
  }

  pushFloatingText(ft) {
    if (this.floatingTexts.length >= this.maxFloatingTexts) {
      this.floatingTexts.shift();
    }
    this.floatingTexts.push(ft);
  }

  buildSpatialGrid(enemies, cellSize = 48) {
    if (!this._spatialGrid) this._spatialGrid = new Map();
    const grid = this._spatialGrid;
    // Clear existing bucket arrays in-place (zero array/string GC allocations per tick!)
    for (const bucket of grid.values()) {
      bucket.length = 0;
    }
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (!e.active) continue;
      const gx = Math.floor(e.x / cellSize) + 512;
      const gy = Math.floor(e.y / cellSize) + 512;
      const key = (gx << 12) | (gy & 4095);
      let bucket = grid.get(key);
      if (!bucket) {
        bucket = [];
        grid.set(key, bucket);
      }
      bucket.push(e);
    }
    return grid;
  }

  querySpatialGrid(grid, x, y, cellSize = 48, out = []) {
    const gx = Math.floor(x / cellSize) + 512;
    const gy = Math.floor(y / cellSize) + 512;
    for (let ox = -1; ox <= 1; ox++) {
      const kx = (gx + ox) << 12;
      for (let oy = -1; oy <= 1; oy++) {
        const bucket = grid.get(kx | ((gy + oy) & 4095));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          out.push(bucket[i]);
        }
      }
    }
    return out;
  }

  processProjectiles(projectiles, enemies, sharedGrid = null) {
    this._activeEnemiesRef = enemies;
    const grid = sharedGrid || this.buildSpatialGrid(enemies, 48);
    const candidates = [];

    for (const proj of projectiles) {
      if (!proj.active || proj.type === 'mortar') continue; // Mortars deal damage on landing

      const hitRadius = proj.radius || 7;
      if (proj.pierce) {
        // Piercing projectiles (Unicorn prism_orb, Duck pierce, Penguin mackerel)
        // When combined with Homing, allows boomerang re-hits on a lone target after a 0.18s cooldown up to maxHits!
        for (let i = 0; i < enemies.length; i++) {
          const enemy = enemies[i];
          if (!enemy.active) continue;
          const alreadyHit = proj.hitSet.has(enemy);
          if (alreadyHit) {
            if (!proj.homing) continue;
            if (proj.hitCooldownMap && proj.hitCooldownMap.has(enemy)) continue;
          }
          const dist = Math.hypot(enemy.x - proj.x, enemy.y - proj.y);
          if (dist <= enemy.radius + hitRadius) {
            proj.hitSet.add(enemy);
            proj.hitCount = (proj.hitCount || 0) + 1;
            if (proj.homing) {
              if (!proj.hitCooldownMap) proj.hitCooldownMap = new Map();
              proj.hitCooldownMap.set(enemy, 0.18);
            }
            this.applyProjectileHit(proj, enemy);
            if (proj.maxHits && proj.hitCount >= proj.maxHits) {
              proj.active = false;
              if (proj.triggerShatter) proj.triggerShatter(projectiles, this.particles);
              break;
            }
          }
        }
        continue;
      }

      candidates.length = 0;
      this.querySpatialGrid(grid, proj.x, proj.y, 48, candidates);

      for (let i = 0; i < candidates.length; i++) {
        const enemy = candidates[i];
        if (!enemy.active) continue;

        const dist = Math.hypot(enemy.x - proj.x, enemy.y - proj.y);
        if (dist <= enemy.radius + hitRadius) {
          this.applyProjectileHit(proj, enemy);
          proj.active = false;
          break; // Projectile consumed
        }
      }
    }
  }

  applyProjectileHit(proj, enemy) {
    // 1. Evasion check (Phantom Specter dodge)
    if (enemy.evasion > 0 && Math.random() < enemy.evasion) {
      this.pushFloatingText(new FloatingText(enemy.x, enemy.y - 10, 'หลบได้!', '#67e8f9', 12));
      return;
    }

    // 2. Magic Barrier absorption (uses data-driven WeaponsData[ownerKey].shieldMult!)
    const wDef = WeaponsData[proj.ownerKey] || null;
    if (enemy.shield > 0) {
      const bossbaneMult = 1 + (this.runeEffects?.bossbanePct || 0);
      const shieldMult = proj.shieldMult ?? wDef?.shieldMult ?? 0.5;
      const baseShieldDmg = Math.max(1, Math.round(proj.damage * shieldMult));
      const shieldDmg = Math.max(1, Math.round(baseShieldDmg * bossbaneMult));
      const actualShield = Math.min(enemy.shield, shieldDmg);
      enemy.shield = Math.max(0, enemy.shield - shieldDmg);
      this.recordDamage(proj.ownerKey, actualShield);
      enemy.flashTimer = 0.06;
      this.soundManager.play('shield_hit');
      this.particles.emitSparks(enemy.x, enemy.y, '#38bdf8', 4, 100);
      if (shieldMult < 0.65) {
        this.pushFloatingText(new FloatingText(enemy.x, enemy.y - 10, `${actualShield}`, '#38bdf8', 10));
      }
      return;
    }

    // 3. Flat Physical Armor reduction with Guardian armorPen + Hex Debuff damage amplification
    const rawArmor = enemy.getEffectiveArmor ? enemy.getEffectiveArmor() : (enemy.armor || 0);
    const armorPen = proj.ignoreArmor ? 1.0 : Math.max(0, Math.min(1, proj.armorPen ?? wDef?.armorPen ?? 0));
    const effArmor = Math.round(rawArmor * (1 - armorPen));
    const dmgTakenMult = enemy.getDamageTakenMultiplier ? enemy.getDamageTakenMultiplier() : 1.0;
    let finalDmg = proj.damage;
    if (effArmor > 0) {
      finalDmg = Math.max(1, finalDmg - effArmor);
      if (finalDmg <= 2) {
        this.soundManager.play('armor_clank');
        this.pushFloatingText(new FloatingText(enemy.x, enemy.y - 10, `${finalDmg}`, '#94a3b8', 8));
      }
    }
    finalDmg = Math.round(finalDmg * dmgTakenMult);
    if (enemy.isBoss) {
      const bossMultTotal = (proj.bossMult || 1.0) * (1 + (this.runeEffects?.bossbanePct || 0));
      if (bossMultTotal > 1.0) finalDmg = Math.round(finalDmg * bossMultTotal);
    }
    const critChance = this.runeEffects?.critChance || 0;
    if (critChance > 0 && Math.random() < critChance) {
      finalDmg = Math.round(finalDmg * 1.75);
      this.pushFloatingText(new FloatingText(enemy.x, enemy.y - 16, `CRIT ${finalDmg}!`, '#fde047', 11, 0.55));
    }
    const actualHp = Math.max(0, Math.min(enemy.hp, finalDmg));
    if (dmgTakenMult > 1.0 && actualHp > 0 && this.supportStats?.raccoon) {
      this.supportStats.raccoon.ampDamage += Math.max(0, actualHp - Math.round(actualHp / dmgTakenMult));
    }

    enemy.hp -= finalDmg;
    this.recordDamage(proj.ownerKey, actualHp);
    enemy.flashTimer = 0.08;
    if (proj.slowDuration > 0 && proj.slowMult < 1.0) {
      if (enemy.applySlow) enemy.applySlow(proj.slowDuration, proj.slowMult);
      else {
        enemy.slowTimer = Math.max(enemy.slowTimer || 0, proj.slowDuration);
        enemy.slowMult = Math.min(enemy.slowMult || 1.0, proj.slowMult);
      }
    }
    if (proj.knockback > 0) {
      if (enemy.applyKnockback) enemy.applyKnockback(Math.cos(proj.angle), Math.sin(proj.angle), proj.knockback);
      else if (!enemy.isBoss) {
        enemy.x += Math.cos(proj.angle) * proj.knockback;
        enemy.y += Math.sin(proj.angle) * proj.knockback;
      }
    }
    this.particles.emitSparks(enemy.x, enemy.y, proj.color, 4, 110);
    this.soundManager.play('hit');

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  applyAcidDamage(enemy, damage, ownerKey = 'capybara') {
    // Cap overlapping Capybara puddles to max 2 hits per 0.18s window per enemy (prevents boss-melting stack exploits)
    if (ownerKey === 'capybara') {
      const nowMs = performance.now();
      if (!enemy._acidWindowEnd || nowMs >= enemy._acidWindowEnd) {
        enemy._acidWindowEnd = nowMs + 180;
        enemy._acidWindowHits = 0;
      }
      if (enemy._acidWindowHits >= 2) return;
      enemy._acidWindowHits++;
    }

    // Onsen / Foxfire melts Magic Barriers using WeaponsData[ownerKey].shieldMult!
    const wDef = WeaponsData[ownerKey] || WeaponsData.capybara;
    if (enemy.shield > 0) {
      const bossbaneMult = 1 + (this.runeEffects?.bossbanePct || 0);
      const sMult = wDef?.shieldMult ?? 1.8;
      const sDmg = Math.max(1, Math.round(damage * sMult * bossbaneMult));
      const actualShield = Math.min(enemy.shield, sDmg);
      enemy.shield = Math.max(0, enemy.shield - sDmg);
      this.recordDamage(ownerKey, actualShield);
      enemy.flashTimer = 0.05;
      this.particles.emitSparks(enemy.x, enemy.y, '#4ade80', 2, 60);
      return;
    }

    // Puddle ticks respect Physical Armor reduced by Guardian armorPen
    const rawArmor = enemy.getEffectiveArmor ? enemy.getEffectiveArmor() : (enemy.armor || 0);
    const armorPen = Math.max(0, Math.min(1, wDef?.armorPen ?? 0.30));
    const effArmor = Math.round(rawArmor * (1 - armorPen));
    const dmgTakenMult = enemy.getDamageTakenMultiplier ? enemy.getDamageTakenMultiplier() : 1.0;
    const afterArmor = effArmor > 0 ? Math.max(1, damage - effArmor) : damage;
    const finalDmg = Math.max(1, Math.round(afterArmor * dmgTakenMult));
    const actualHp = Math.max(0, Math.min(enemy.hp, finalDmg));
    if (dmgTakenMult > 1.0 && actualHp > 0 && this.supportStats?.raccoon) {
      this.supportStats.raccoon.ampDamage += Math.max(0, actualHp - Math.round(actualHp / dmgTakenMult));
    }
    enemy.hp -= finalDmg;
    this.recordDamage(ownerKey, actualHp);
    enemy.flashTimer = 0.06;
    this.particles.emitSparks(enemy.x, enemy.y, '#22c55e', 2, 50);

    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
  }

  /**
   * Processes Healer Witch / Repair Node emerald healing auras on nearby allies.
   */
  processHealerAuras(enemies, dt, sharedGrid = null) {
    const grid = sharedGrid || this.buildSpatialGrid(enemies, 48);
    for (let i = 0; i < enemies.length; i++) {
      const healer = enemies[i];
      if (!healer.active || healer.stunDuration > 0 || healer.healRadius <= 0 || healer.healAmountPerSec <= 0) continue;

      const healAmount = healer.healAmountPerSec * dt;
      const rSq = healer.healRadius * healer.healRadius;
      let healedAny = false;

      // Query grid cells covering healRadius (cellSize = 48)
      const cellRange = Math.ceil(healer.healRadius / 48);
      const gx = Math.floor(healer.x / 48);
      const gy = Math.floor(healer.y / 48);

      for (let ox = -cellRange; ox <= cellRange; ox++) {
        for (let oy = -cellRange; oy <= cellRange; oy++) {
          const bucket = grid.get(`${gx + ox},${gy + oy}`);
          if (!bucket) continue;
          for (let j = 0; j < bucket.length; j++) {
            const ally = bucket[j];
            if (!ally.active || ally === healer || ally.hp >= ally.maxHp) continue;
            const dx = ally.x - healer.x;
            const dy = ally.y - healer.y;
            if (dx * dx + dy * dy <= rSq) {
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmount);
              healedAny = true;
            }
          }
        }
      }

      if (healedAny) {
        healer.repairTimer = (healer.repairTimer || 0) + dt;
        if (healer.repairTimer >= 0.45) {
          healer.repairTimer = 0;
          this.particles.emitSparks(healer.x, healer.y - 6, '#34d399', 3, 55);
        }
      }
    }
  }

  processEnemyBaseCollisions(baseCore, enemies, dt = 0.016) {
    // Track siege sectors around the crystal so armies form inner + outer rings without collapsing onto 1 pixel
    const sectorCounts = new Int16Array(20);

    for (const enemy of enemies) {
      if (!enemy.active) continue;

      const dx = enemy.x - baseCore.x;
      const dy = enemy.y - baseCore.y;
      const dist = Math.hypot(dx, dy);
      const baseContact = baseCore.radius + enemy.radius;

      if (dist <= baseContact + 34) {
        // 0. Astral Nova Orb (Phase 3 Raid Mechanic — Option A): Instant Wipe if it reaches the Crystal!
        if (enemy.isNovaOrb && dist <= baseContact + 6) {
          enemy.active = false;
          baseCore.aegisInvulnTimer = 0;
          baseCore.hp = 0;
          if (this.particles) {
            this.particles.addShockwave(baseCore.x, baseCore.y, 260, '#f43f5e', 0.85, 6);
            this.particles.addShockwave(baseCore.x, baseCore.y, 180, '#38bdf8', 0.65, 4);
            this.particles.emitExplosion(baseCore.x, baseCore.y, '#38bdf8', 48, 360);
            this.particles.emitExplosion(baseCore.x, baseCore.y, '#f43f5e', 36, 300);
          }
          if (this.soundManager) this.soundManager.play('dragon_roar');
          this.pushFloatingText(new FloatingText(baseCore.x, baseCore.y - 26, '💥 พลังงานดาราทำลายวิหาร!', '#f43f5e', 18, 1.8));
          continue;
        }

        // 1. Kamikaze Slime: explodes violently on contact with crystal!
        if (enemy.typeKey === 'kamikaze_slime' && dist <= baseContact + 2) {
          enemy.active = false;
          const effDmg = enemy.getEffectiveDamageToBase ? enemy.getEffectiveDamageToBase() : enemy.damageToBase;
          const dmgTaken = baseCore.takeDamage(effDmg, this.particles, this.soundManager);
          this.particles.emitExplosion(enemy.x, enemy.y, '#f97316', 18, 200);
          this.soundManager.play('explosion');
          this.pushFloatingText(new FloatingText(baseCore.x, baseCore.y - 20, `-${dmgTaken}`, '#ff3b68', 16, 1.0));
          continue;
        }

        // 2. Shadow Saboteur: curses 1 animal food tray and vanishes!
        if ((enemy.typeKey === 'emp_saboteur' || enemy.typeKey === 'shadow_saboteur') && dist <= baseContact + 2) {
          enemy.active = false;
          baseCore.applyEmpDisruption(enemy.empLockDuration, this.soundManager, this.floatingTexts);
          this.particles.emitExplosion(enemy.x, enemy.y, '#f43f5e', 14, 150);
          continue;
        }

        // Assign angular sector & siege ring slot around crystal perimeter
        const normAngle = ((Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2));
        const sector = Math.floor((normAngle / (Math.PI * 2)) * 20) % 20;
        const ring = enemy.isBoss ? 0 : Math.min(2, sectorCounts[sector]);
        if (!enemy.isBoss) sectorCounts[sector]++;

        const targetRingDist = baseContact + ring * (enemy.radius * 1.45);
        if (dist <= targetRingDist + 3) {
          enemy.isAttackingBase = true;
          enemy.siegeRing = ring;

          const angleToEdge = enemy.angleToBase !== undefined ? enemy.angleToBase : Math.atan2(-dy, -dx);
          enemy.x = baseCore.x - Math.cos(angleToEdge) * targetRingDist;
          enemy.y = baseCore.y - Math.sin(angleToEdge) * targetRingDist;

          // Only inner-ring (front line) enemies hit the crystal directly so massive swarms don't insta-wipe in 1 frame
          if (ring > 0 || enemy.stunDuration > 0) continue;

          enemy.attackTimer -= dt * (enemy.debuffTimer > 0 ? (enemy.debuffAttackRateMult || 1.0) : 1.0);
          if (enemy.attackTimer <= 0) {
            enemy.attackTimer = enemy.attackInterval || 1.1;
            enemy.attackLunge = 7;

            const effDmg = enemy.getEffectiveDamageToBase ? enemy.getEffectiveDamageToBase() : enemy.damageToBase;
            const dmgTaken = baseCore.takeDamage(effDmg, this.particles, this.soundManager);
            // Thorns Crystal Rune: reflects damage + crystal armor back to melee attacker!
            const thornsMult = this.runeEffects?.thornsMult || 0;
            if (thornsMult > 0 && enemy.active && dmgTaken > 0) {
              const reflectDmg = Math.max(1, Math.round(effDmg * thornsMult + baseCore.armor * 3));
              if (enemy.shield > 0) enemy.shield = Math.max(0, enemy.shield - reflectDmg);
              else enemy.hp -= reflectDmg;
              enemy.flashTimer = 0.08;
              this.particles.emitSparks(enemy.x, enemy.y, '#fb923c', 6, 130);
              if (enemy.hp <= 0) this.handleEnemyDeath(enemy);
            }
            this.particles.emitSparks(enemy.x, enemy.y, '#ff3b68', 4, 100);
            this.soundManager.play('hit');
            this.pushFloatingText(new FloatingText(
              baseCore.x + (Math.random() - 0.5) * 24,
              baseCore.y - 18 + (Math.random() - 0.5) * 12,
              `-${dmgTaken}`,
              '#ff3b68',
              enemy.isBoss ? 16 : 12,
              0.8
            ));
          }
        } else {
          enemy.isAttackingBase = false;
        }
      } else {
        enemy.isAttackingBase = false;
      }
    }
  }

  killEnemy(enemy) {
    if (!enemy.active) return;
    enemy.active = false;
    this.totalKillsThisRun++;

    // Astral Nova Orb destroyed by Guardians: Backlash Counter-Blast stuns & pulls Astral Sovereign!
    if (enemy.isNovaOrb) {
      if (this.particles) {
        this.particles.addShockwave(enemy.x, enemy.y, 120, '#fde047', 0.6, 4.5);
        this.particles.emitExplosion(enemy.x, enemy.y, '#38bdf8', 32, 260);
      }
      const boss = enemy.ownerBoss;
      if (boss && boss.active) {
        // Pull/warp boss into guardian burst range if it was hiding at outer edge
        const bdx = boss.x - GameConfig.CENTER_X;
        const bdy = boss.y - GameConfig.CENTER_Y;
        const bDist = Math.hypot(bdx, bdy);
        if (bDist > 240) {
          const ang = Math.atan2(bdy, bdx);
          boss.x = Math.max(96, Math.min(1184, GameConfig.CENTER_X + Math.cos(ang) * 215));
          boss.y = Math.max(92, Math.min(610, GameConfig.CENTER_Y + Math.sin(ang) * 165));
        }
        // Nova Orb Backlash bypasses CC Resistance so breaking the orb always rewards a full 4.5s boss stun!
        if (boss.applyStun) boss.applyStun(4.5, true);
        else boss.stunDuration = Math.max(boss.stunDuration || 0, 4.5);
        boss.applyDebuff(4.5, 0.7, 0.5, 1.5, 0.7, 0.8);
        boss.flashTimer = 0.25;
        if (this.particles) {
          this.particles.addLightning([{ x: enemy.x, y: enemy.y }, { x: boss.x, y: boss.y }], '#fde047', 0.75);
          this.particles.addShockwave(boss.x, boss.y, 105, '#fde047', 0.65, 4);
          this.particles.emitSparks(boss.x, boss.y, '#fef08a', 26, 220);
        }
        this.pushFloatingText(new FloatingText(boss.x, boss.y - 34, '⚡ สะท้อนกลับ! บอสติดสตัน!', '#fde047', 16, 1.6));
      }
      if (this.soundManager) this.soundManager.play('nova_backlash');
      return;
    }

    // If Astral Sovereign is defeated while a Nova Orb is still mid-flight, shatter the orb safely!
    if (enemy._activeNovaRef && enemy._activeNovaRef.active) {
      const orb = enemy._activeNovaRef;
      orb.active = false;
      if (this.particles) {
        this.particles.emitExplosion(orb.x, orb.y, '#38bdf8', 20, 200);
      }
    }

    // Astral Splitter: shatters into 3 fast mini Star-Mites on death!
    if (enemy.splitCount > 0 && !enemy.isSplitChild && this._activeEnemiesRef && this._activeEnemiesRef.length < 320) {
      const EnemyCtor = enemy.constructor;
      const count = enemy.splitCount;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const child = new EnemyCtor(enemy.typeKey, enemy.x + Math.cos(a) * 14, enemy.y + Math.sin(a) * 14, enemy.waveNumber || 31);
        child.isSplitChild = true;
        child.splitCount = 0;
        child.radius = 7;
        child.maxHp = Math.max(25, Math.round(enemy.maxHp * 0.28));
        child.hp = child.maxHp;
        child.shield = 0;
        child.maxShield = 0;
        child.armor = 0;
        child.baseArmor = 0;
        child.baseSpeed = Math.round(enemy.baseSpeed * 1.42);
        child.speed = child.baseSpeed;
        child.scrapValue = 0;
        child.isSummoned = true;
        child.damageToBase = Math.max(4, Math.round(enemy.damageToBase * 0.45));
        this._activeEnemiesRef.push(child);
      }
      if (this.particles) {
        this.particles.emitSparks(enemy.x, enemy.y, '#38bdf8', 12, 165);
      }
    }

    // Raccoon 'contagion' perk: spread hex debuff + poison burst to nearby enemies on death
    if (enemy.hexContagion && this._activeEnemiesRef) {
      const rSq = 95 * 95;
      const burstDmg = Math.max(10, Math.round(enemy.maxHp * 0.15));
      for (let i = 0; i < this._activeEnemiesRef.length; i++) {
        const ally = this._activeEnemiesRef[i];
        if (!ally.active || ally === enemy) continue;
        const dx = ally.x - enemy.x;
        const dy = ally.y - enemy.y;
        if (dx * dx + dy * dy <= rSq) {
          ally.hp -= burstDmg;
          ally.applyDebuff(Math.max(2.5, enemy.debuffTimer), enemy.debuffSpeedMult, enemy.debuffArmorMult, enemy.debuffDamageMult, enemy.debuffOutgoingMult, enemy.debuffAttackRateMult);
          ally.hexContagion = true;
          if (enemy.venomTimer > 0) {
            ally.venomTimer = Math.max(ally.venomTimer || 0, 2.5);
            ally.venomPct = Math.max(ally.venomPct || 0, enemy.venomPct || 0.025);
          }
        }
      }
      this.particles.emitSparks(enemy.x, enemy.y, '#a855f7', 10, 140);
    }

    // Calculate coin payout with multiplier (+ Lucky Cat temporary buff); summoned minions drop 0 coins!
    const hasGoldDrop = !enemy.isSummoned && (enemy.scrapValue || 0) > 0;
    this.particles.emitExplosion(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 40 : 14, enemy.isBoss ? 300 : 160);
    this.soundManager.play('explosion');

    if (hasGoldDrop) {
      const baseReward = Math.max(1, Math.round(enemy.scrapValue * this.coinMultiplier));
      const reward = Math.max(1, Math.round(enemy.scrapValue * this.coinMultiplier * this.tempCoinMultiplier));
      if (this.tempCoinMultiplier > 1.0 && reward > baseReward && this.supportStats?.cat) {
        this.supportStats.cat.bonusGold += (reward - baseReward);
      }
      this.totalCoinsEarnedThisRun += reward;

      // Emit juicy animated flying gold coins arcing into the Sacred Crystal!
      const coinVisualCount = enemy.isBoss ? 7 : (enemy.scrapValue >= 10 ? 3 : 2);
      this.particles.emitFlyingCoins(
        enemy.x,
        enemy.y,
        GameConfig.CENTER_X,
        GameConfig.CENTER_Y,
        coinVisualCount,
        () => {
          const now = performance.now();
          if (!this._lastChimeTime || now - this._lastChimeTime > 75) {
            this._lastChimeTime = now;
            this.soundManager.play('coin_chime');
          }
        }
      );

      this.pushFloatingText(new FloatingText(enemy.x, enemy.y, `+${reward}`, '#4eff8a', enemy.isBoss ? 16 : 12, 0.7));
    }

    // 100% Star Shard drop from Bosses!
    if (enemy.isBoss) {
      const shardDrop = getBossStarShardDrop(this.currentWave || 10);
      this.totalShardsEarnedThisRun += shardDrop;
      if (this.onStarShardEarned) this.onStarShardEarned(shardDrop);
      if (this.particles) this.particles.emitSparks(enemy.x, enemy.y - 10, '#67e8f9', 24, 240);
      this.pushFloatingText(new FloatingText(enemy.x, enemy.y - 26, `💎 +${shardDrop} ผลึกดาว!`, '#67e8f9', 16, 1.5));
    }
  }

  update(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      if (ft && typeof ft.update === 'function') {
        ft.update(dt);
        if (!ft.active) {
          this.floatingTexts.splice(i, 1);
        }
      } else {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  draw(ctx) {
    for (const ft of this.floatingTexts) {
      if (ft && typeof ft.draw === 'function') {
        ft.draw(ctx);
      }
    }
  }
}

