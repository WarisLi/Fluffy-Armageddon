import { EnemiesData } from '../config/EnemiesData.js';
import { BalanceConfig } from '../config/BalanceConfig.js';
import { SpriteCache } from '../systems/SpriteCache.js';
import { paintEnemySprite, getCustomEnemyFrameSize } from '../config/PixelSprites.js';

/**
 * Enemy.js
 * Handles all 10 enemy types and their special AI behaviors & phase shifting
 */
export class Enemy {
  constructor(typeKey, spawnX, spawnY, waveNumber = 1) {
    this.typeKey = typeKey;
    const isNova = typeKey === 'astral_nova';
    const def = isNova
      ? { name: 'ลูกพลังงานดารา', color: '#38bdf8', radius: 28, speed: 46, hp: 2200, armor: 0, shield: 0, scrapValue: 0, damageToBase: 999999, attackInterval: 1 }
      : (EnemiesData[typeKey] || EnemiesData.goblin_swarm);

    this.id = Math.random().toString(36).substr(2, 9);
    this.x = spawnX;
    this.y = spawnY;
    this.name = def.name;
    this.color = def.color;
    this.radius = def.radius;
    this.baseSpeed = def.speed;
    this.active = true;
    this.isNovaOrb = isNova;
    this.isSummoned = isNova;
    this.ownerBoss = null;

    // Endless Wave Scaling + Endgame Wall past W40 (driven centrally by BalanceConfig.enemyScaling)
    const w = Math.max(1, waveNumber);
    const sc = BalanceConfig.enemyScaling;
    const overWall = Math.max(0, w - (sc.endgameWallWave || 40));
    const wallHpMult = overWall > 0 ? Math.pow(sc.wallHpExp || 1.22, overWall) : 1;
    const wallDmgMult = overWall > 0 ? Math.pow(sc.wallDmgExp || 1.12, overWall) : 1;
    const rewardExpSteps = Math.max(0, Math.min(w, sc.rewardExpCapWave || 40) - (sc.rewardExpStartWave || 15));

    const hpScale = (1 + (w - 1) * sc.hpLinear) * Math.pow(sc.hpExp, w - 1) * wallHpMult;
    const dmgScale = (1 + (w - 1) * sc.dmgLinear) * Math.pow(sc.dmgExp, w - 1) * wallDmgMult;
    const speedScale = isNova ? 1.0 : Math.min(sc.maxSpeedMult, 1 + (w - 1) * sc.speedPerWave);
    const rewardScale = (1 + (w - 1) * sc.rewardPerWave) * Math.pow(sc.rewardExpBase || 1, rewardExpSteps);

    this.speed = Math.round(def.speed * speedScale);
    this.scrapValue = isNova ? 0 : Math.max(1, Math.round(def.scrapValue * rewardScale));
    this.damageToBase = isNova ? 999999 : (def.damageToBase > 0 ? Math.max(1, Math.round(def.damageToBase * dmgScale)) : 0);

    this.maxHp = Math.round(def.hp * hpScale);
    this.hp = this.maxHp;
    const baseWaveArmor = isNova ? 0 : (def.armor > 0
      ? Math.round(def.armor * (1 + (w - 1) * sc.armorScalePerWave))
      : (w >= sc.lateArmorStartWave ? Math.floor((w - (sc.lateArmorStartWave - 2)) * sc.lateArmorRate) : 0));
    this.armor = isNova ? 0 : (baseWaveArmor + Math.round(overWall * (sc.wallArmorPerWave || 0)));
    this.baseArmor = this.armor;
    this.maxShield = def.shield ? Math.round(def.shield * hpScale) : 0;
    this.shield = this.maxShield;

    // Special traits
    this.evasion = def.evasion || 0;
    this.hasFrontShield = !!def.hasFrontShield;
    this.isBoss = !!def.isBoss;
    this.empLockDuration = def.empLockDuration || 0;
    this.emergeDuration = def.emergeDuration || 0;
    this.emergeTimer = this.emergeDuration;

    // Continuous attack against Sanctuary Crystal
    this.isAttackingBase = false;
    this.siegeRing = 0; // 0: front attacker ring, 1+: back waiting rings
    this.attackInterval = def.attackInterval || 1.1;
    this.attackTimer = 0; // ready to attack on arrival
    this.attackLunge = 0; // visual recoil/lunge animation
    this.frameOffset = Math.random() * 4;

    // Stun, Frost Slow, Burn, Venom, CC Resistance & Hex Debuff status
    this.ccResist = Math.max(0, Math.min(1, def.ccResist || 0));
    this.stunDuration = 0;
    this.stunImmuneTimer = 0;
    this._grantStunImmunity = false;
    this.slowTimer = 0;
    this.slowMult = 1.0;
    this.burnTimer = 0;
    this.burnDps = 0;
    this.venomTimer = 0;
    this.venomPct = 0;
    this.hexContagion = false;
    this.debuffTimer = 0;
    this.debuffSpeedMult = 1.0;
    this.debuffArmorMult = 1.0;
    this.debuffDamageMult = 1.0;
    this.debuffOutgoingMult = 1.0;
    this.debuffAttackRateMult = 1.0;
    this.flashTimer = 0; // Visual damage hit flash

    // Carrier spawning timer
    this.carrierTimer = 0;
    this.standoffDistance = def.standoffDistance || 0;

    // Ranged attack, Boss club-throw & Void Blink mechanics
    this.attackRange = def.attackRange || 0;
    this.throwRange = def.throwRange || 0;
    this.throwInterval = def.throwInterval || 0;
    this.throwTimer = this.throwRange > 0 ? 1.5 : 0;
    this.projectileKind = def.projectileKind || 'arrow';
    this.projectileSpeed = def.projectileSpeed || 260;
    this.chillDuration = def.chillDuration || 0;
    this.stunSlotDuration = def.stunSlotDuration || 0;
    this.rangedTimer = this.attackRange > 0 ? 0.65 + Math.random() * 0.45 : 0;
    this.rangedEngageRange = this.attackRange > 0 ? this.attackRange + 95 : 0;
    this.rangedHoldRange = this.attackRange > 0 ? Math.max(135, Math.round(this.attackRange * 0.62)) : 0;
    this.rangedBurstShots = 2 + Math.floor(Math.random() * 2); // 2-3 shots per volley before advancing closer
    this.rangedShotsInBurst = 0;
    this.rangedAdvanceTimer = 0;
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.weavePhase = Math.random() * Math.PI * 2;
    this.blinkCooldown = def.blinkCooldown || 0;
    this.blinkTimer = this.blinkCooldown;

    // Repair aura, Split-on-Death & Mirror Shield mechanics
    this.repairTimer = 0;
    this.healRadius = def.healRadius || 0;
    this.healAmountPerSec = def.healAmountPerSec ? Math.round(def.healAmountPerSec * (1 + (w - 1) * 0.12)) : 0;
    this.splitCount = def.splitCount || 0;
    this.isSplitChild = false;
    this.mirrorReflect = def.mirrorReflect || 0;

    // Boss Phase tracking
    if (this.isBoss) {
      this.bossPhase = 1; // 1: Shield, 2: Armor, 3: Swarm
      if ((this.typeKey === 'demon_lord' || this.typeKey === 'astral_sovereign') && this.maxShield <= 0) {
        this.maxShield = Math.round(this.maxHp * 0.5);
        this.shield = this.maxShield;
      }
      this.bossSpawnTimer = 0;
      this.astralMode = 'phase1'; // 'phase1' | 'retreat_summon' | 'engage' | 'nova_charge' | 'nova_watch'
      this.astralModeTimer = 0;
      this.astralNovaCooldown = 0;
      this.astralChargeProgress = 0;
      this._activeNovaRef = null;
      this._enteredPhase2 = false;
      this._enteredPhase3 = false;
    }
  }

  applyStun(duration, bypassResist = false) {
    if (!duration || duration <= 0 || this.isNovaOrb) return false;
    if (bypassResist) {
      this.stunDuration = Math.max(this.stunDuration || 0, duration);
      this.stunImmuneTimer = 0;
      this._grantStunImmunity = false;
      return true;
    }
    if (this.stunImmuneTimer > 0) return false;
    const resist = this.ccResist || 0;
    const effDur = duration * (1 - resist * 0.80);
    if (effDur < 0.08) return false;
    this.stunDuration = Math.max(this.stunDuration || 0, effDur);
    if (resist >= 0.35) this._grantStunImmunity = true;
    return true;
  }

  applySlow(duration, slowMult = 0.7) {
    if (!duration || duration <= 0 || slowMult >= 1.0 || this.isNovaOrb) return;
    const resist = this.ccResist || 0;
    const effDur = duration * (1 - resist * 0.40);
    const effMult = 1 - (1 - slowMult) * (1 - resist * 0.60);
    if (effDur > 0.05 && effMult < 0.99) {
      this.slowTimer = Math.max(this.slowTimer || 0, effDur);
      this.slowMult = Math.min(this.slowMult || 1.0, effMult);
    }
  }

  applyKnockback(dirX, dirY, distance = 1) {
    if (this.isBoss || this.isNovaOrb || this.ccResist >= 0.95) return;
    const mult = Math.max(0, 1 - (this.ccResist || 0));
    if (mult <= 0.01) return;
    this.x += dirX * distance * mult;
    this.y += dirY * distance * mult;
  }

  applyDebuff(duration, speedMult = 0.65, armorMult = 0.5, damageTakenMult = 1.30, outgoingDamageMult = 0.65, attackRateMult = 1.0) {
    const resist = this.ccResist || 0;
    const effSpeedMult = speedMult < 1.0 ? (1 - (1 - speedMult) * (1 - resist * 0.50)) : speedMult;
    this.debuffTimer = Math.max(this.debuffTimer, duration);
    this.debuffSpeedMult = Math.min(this.debuffSpeedMult, effSpeedMult);
    this.debuffArmorMult = Math.min(this.debuffArmorMult, armorMult);
    this.debuffDamageMult = Math.max(this.debuffDamageMult, damageTakenMult);
    this.debuffOutgoingMult = Math.min(this.debuffOutgoingMult, outgoingDamageMult);
    this.debuffAttackRateMult = Math.min(this.debuffAttackRateMult, attackRateMult);
  }

  getEffectiveArmor() {
    return this.debuffTimer > 0 ? Math.round(this.armor * this.debuffArmorMult) : this.armor;
  }

  getDamageTakenMultiplier() {
    return this.debuffTimer > 0 ? this.debuffDamageMult : 1.0;
  }

  getEffectiveDamageToBase() {
    if (this.damageToBase <= 0) return 0;
    const mult = this.debuffTimer > 0 ? this.debuffOutgoingMult : 1.0;
    return Math.max(1, Math.round(this.damageToBase * mult));
  }

  update(dt, baseCenterX, baseCenterY, onSpawnMinion, onFireProjectile, onBossEvent = null) {
    if (!this.active) return;

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
    }

    if (this.debuffTimer > 0) {
      this.debuffTimer -= dt;
      if (this.debuffTimer <= 0) {
        this.debuffSpeedMult = 1.0;
        this.debuffArmorMult = 1.0;
        this.debuffDamageMult = 1.0;
        this.debuffOutgoingMult = 1.0;
        this.debuffAttackRateMult = 1.0;
        this.hexContagion = false;
      }
    }

    if (this.slowTimer > 0) {
      this.slowTimer -= dt;
      if (this.slowTimer <= 0) {
        this.slowMult = 1.0;
      }
    }

    if (this.burnTimer > 0) {
      this.burnTimer -= dt;
      this.hp -= this.burnDps * dt;
    }

    if (this.venomTimer > 0) {
      this.venomTimer -= dt;
      const pct = this.isBoss ? this.venomPct * 0.32 : this.venomPct;
      this.hp -= this.maxHp * pct * dt;
    }

    if (this.attackLunge > 0) {
      this.attackLunge = Math.max(0, this.attackLunge - dt * 25);
    }

    if (this.stunImmuneTimer > 0) {
      this.stunImmuneTimer = Math.max(0, this.stunImmuneTimer - dt);
    }

    // Handle Stun (grants anti-perma-stun immunity window after recovery for high-ccResist enemies/bosses)
    if (this.stunDuration > 0) {
      this.stunDuration -= dt;
      if (this.stunDuration <= 0) {
        this.stunDuration = 0;
        if (this._grantStunImmunity && this.ccResist >= 0.35) {
          this.stunImmuneTimer = this.ccResist * 5.0;
          this._grantStunImmunity = false;
        }
      }
      return; // Immobilized while stunned
    }

    // Handle Ground Emergence Telegraph (Risen Skeletons rising around Crystal)
    if (this.emergeTimer > 0) {
      this.emergeTimer = Math.max(0, this.emergeTimer - dt);
      this.angleToBase = Math.atan2(baseCenterY - this.y, baseCenterX - this.x);
      return;
    }

    // Direction vector towards base center
    const dx = baseCenterX - this.x;
    const dy = baseCenterY - this.y;
    const distToBase = Math.hypot(dx, dy);
    this.angleToBase = Math.atan2(dy, dx);

    const atkRate = this.debuffTimer > 0 ? this.debuffAttackRateMult : 1.0;

    // Boss Phase Check & Actions
    if (this.isBoss) {
      if (this.typeKey === 'crimson_dragon') {
        // Crimson Dragon: flies around in a smooth dt-based sin wave & breathes scorching fireballs from range!
        this.bossPhase = 1;
        this._flightTime = (this._flightTime || 0) + dt;
        this.x += Math.cos(this._flightTime * 2.0) * 90 * dt;
        this.y += Math.sin(this._flightTime * 3.0) * 90 * dt;
        if (this.throwRange > 0 && distToBase <= this.throwRange && !this.isAttackingBase) {
          this.throwTimer -= dt * atkRate;
          if (this.throwTimer <= 0) {
            this.throwTimer = this.throwInterval || 3.0;
            this.attackLunge = 8;
            if (onFireProjectile) onFireProjectile(this);
          }
        }
      } else if (this.typeKey === 'orc_warlord') {
        // Giant Orc Warlord: throws stunning spiked clubs from range while marching in!
        this.bossPhase = 1;
        if (this.throwRange > 0 && distToBase <= this.throwRange && !this.isAttackingBase) {
          this.throwTimer -= dt * atkRate;
          if (this.throwTimer <= 0) {
            this.throwTimer = this.throwInterval || 3.4;
            this.attackLunge = 7;
            if (onFireProjectile) onFireProjectile(this);
          }
        }
      } else if (this.typeKey === 'astral_sovereign') {
        // Astral Sovereign (Wave 40+): True 3-Phase Raid Boss!
        const hpPct = this.hp / this.maxHp;
        const prevPhase = this.bossPhase;
        if (hpPct > 0.66) {
          this.bossPhase = 1;
          this.armor = Math.max(12, Math.round(this.baseArmor * 0.9));
        } else if (hpPct > 0.33) {
          this.bossPhase = 2;
          this.armor = Math.max(24, Math.round(this.baseArmor * 1.35));
        } else {
          this.bossPhase = 3;
          this.armor = Math.max(12, Math.round(this.baseArmor * 0.85));
          this.speed = this.baseSpeed * 1.3;
        }

        const warpTo = (targetDist, angleShift = null) => {
          const oldX = this.x, oldY = this.y;
          const curA = Math.atan2(this.y - baseCenterY, this.x - baseCenterX);
          const nextA = angleShift !== null ? (curA + angleShift) : (curA + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.7));
          // Keep comfortably inside 1280x720 visible screen bounds
          const rawX = baseCenterX + Math.cos(nextA) * targetDist;
          const rawY = baseCenterY + Math.sin(nextA) * targetDist * 0.68;
          this.x = Math.max(68, Math.min(1212, rawX));
          this.y = Math.max(82, Math.min(620, rawY));
          this.flashTimer = 0.14;
          if (onBossEvent) onBossEvent({ type: 'rift_blink', boss: this, fromX: oldX, fromY: oldY, toX: this.x, toY: this.y });
        };

        // --- PHASE 1 (100% -> 66%): Slow march + single orb shot -> after 3 shots, brief pause -> 1 Rift Blink -> repeat ---
        if (this.bossPhase === 1) {
          this.astralOrbCount = 1;
          if (!this.astralMode || !this.astralMode.startsWith('p1_')) {
            this.astralMode = 'p1_march';
            this.astralShotCount = 0;
            this.throwTimer = 1.6;
          }

          if (this.astralMode === 'p1_march') {
            this.patternLabel = 'เดินเข้า + ยิงทีละนัด';
            if (this.throwRange > 0 && distToBase <= this.throwRange && !this.isAttackingBase) {
              this.throwTimer -= dt * atkRate;
              if (this.throwTimer <= 0) {
                this.throwTimer = 2.8;
                this.attackLunge = 8;
                if (onFireProjectile) onFireProjectile(this);
                this.astralShotCount = (this.astralShotCount || 0) + 1;
                if (this.astralShotCount >= 3) {
                  this.astralShotCount = 0;
                  this.astralMode = 'p1_reposition';
                  this.astralModeTimer = 0.75;
                }
              }
            }
          } else {
            // Brief telegraph pause before blinking to a new flank angle
            this.patternLabel = 'เตรียมวาร์ปย้ายมุม';
            this.astralModeTimer -= dt;
            if (this.astralModeTimer <= 0) {
              const targetD = Math.max(220, Math.min(310, distToBase * 0.94));
              warpTo(targetD);
              this.astralMode = 'p1_march';
              this.throwTimer = 1.8;
            }
            return;
          }
          // Pure ranged cosmic overlord: stop advancing at standoff (215px) and float/orbit instead of meleeing!
          if (distToBase <= 215) {
            const orbitSpd = 16;
            this.x += (-dy / Math.max(1, distToBase)) * orbitSpd * dt;
            this.y += (dx / Math.max(1, distToBase)) * orbitSpd * dt;
            return;
          }
        }

        // --- PHASE 2 (66% -> 33%): Alternating Pattern Loop: [Warp Out -> Summon 3 Gates] -> [Pause] -> [Warp In -> 2-Orb Volleys] ---
        else if (this.bossPhase === 2) {
          this.astralOrbCount = 2;
          if (!this._enteredPhase2 || prevPhase < 2 || !this.astralMode || !this.astralMode.startsWith('p2_')) {
            this._enteredPhase2 = true;
            this.astralMode = 'p2_summon';
            this.astralSummonLeft = 3;
            this.bossSpawnTimer = 0.9;
            warpTo(430);
            if (onBossEvent) onBossEvent({ type: 'phase2_retreat', boss: this });
          }

          if (this.astralMode === 'p2_summon') {
            // Step A: Edge hover, summon 3 Void Gates cleanly spaced 2.1s apart (NO shooting!)
            this.patternLabel = `เปิดประตูมิติ (เหลือ ${this.astralSummonLeft || 0} ชุด)`;
            this.bossSpawnTimer -= dt;
            if (this.bossSpawnTimer <= 0) {
              this.astralSummonLeft = Math.max(0, (this.astralSummonLeft || 1) - 1);
              if (onSpawnMinion) {
                const ga = Math.random() * Math.PI * 2;
                const gx = Math.max(110, Math.min(1170, baseCenterX + Math.cos(ga) * 260));
                const gy = Math.max(100, Math.min(600, baseCenterY + Math.sin(ga) * 185));
                if (onBossEvent) onBossEvent({ type: 'void_gate', boss: this, x: gx, y: gy });
                onSpawnMinion('astral_splitter', gx - 12, gy);
                onSpawnMinion('void_leech', gx + 14, gy - 10);
              }
              if (this.astralSummonLeft <= 0) {
                this.astralMode = 'p2_pause';
                this.astralModeTimer = 1.5;
              } else {
                this.bossSpawnTimer = 2.1;
              }
            }
            return;
          } else if (this.astralMode === 'p2_pause') {
            // Step B: Clean breathing gap before warping in to attack
            this.patternLabel = 'เว้นระยะเตรียมเข้าตี';
            this.astralModeTimer -= dt;
            if (this.astralModeTimer <= 0) {
              this.astralMode = 'p2_volley';
              this.astralShotsLeft = 2;
              this.throwTimer = 1.3;
              warpTo(255);
            }
            return;
          } else if (this.astralMode === 'p2_post_pause') {
            this.patternLabel = 'เตรียมถอยเปิดประตูมิติ';
            this.astralModeTimer -= dt;
            if (this.astralModeTimer <= 0) {
              this.astralMode = 'p2_summon';
              this.astralSummonLeft = 3;
              this.bossSpawnTimer = 0.9;
              warpTo(430);
            }
            return;
          } else {
            // Step C: Inside guardian firing range — slowly marches & fires 2 sets of 2-orb volleys (NO summoning!)
            this.patternLabel = `ยิงชุด 2 นัด (เหลือ ${this.astralShotsLeft || 0} ชุด)`;
            this.throwTimer -= dt * atkRate;
            if (this.throwTimer <= 0) {
              this.astralShotsLeft = Math.max(0, (this.astralShotsLeft || 1) - 1);
              this.attackLunge = 9;
              if (onFireProjectile) onFireProjectile(this);
              if (this.astralShotsLeft <= 0) {
                this.astralMode = 'p2_post_pause';
                this.astralModeTimer = 1.8;
                this.throwTimer = 2.5;
              } else {
                this.throwTimer = 2.5;
              }
            }
            if (distToBase <= 215) {
              const orbitSpd = 18;
              this.x += (-dy / Math.max(1, distToBase)) * orbitSpd * dt;
              this.y += (dx / Math.max(1, distToBase)) * orbitSpd * dt;
              return;
            }
          }
        }

        // --- PHASE 3 (< 33%): Alternating Pattern Loop: [Nova Charge -> Watch Nova] -> [Warp In -> 1 Gate + 2x 3-Orb Volleys] -> Repeat ---
        else {
          if (!this._enteredPhase3 || prevPhase < 3) {
            this._enteredPhase3 = true;
            this.shield = Math.max(this.shield, Math.round((this.maxShield || this.maxHp * 0.35) * 0.45));
            this.astralMode = 'nova_charge';
            this.astralModeTimer = 2.6;
            this.astralChargeProgress = 0;
            warpTo(445);
            if (onBossEvent) onBossEvent({ type: 'nova_charge_start', boss: this });
          }

          if (this.astralMode === 'nova_charge') {
            this.patternLabel = '⚠️ ชาร์จลูกพลังงานดารา!';
            this.astralModeTimer -= dt;
            this.astralChargeProgress = Math.min(1, 1 - Math.max(0, this.astralModeTimer) / 2.6);
            if (this.astralModeTimer <= 0) {
              this.astralMode = 'nova_watch';
              this.astralChargeProgress = 0;
              this.throwTimer = 3.2;
              this.attackLunge = 12;
              if (onBossEvent) onBossEvent({ type: 'nova_launch', boss: this });
            }
            return;
          }

          if (this.astralMode === 'nova_watch') {
            const novaAlive = !!(this._activeNovaRef && this._activeNovaRef.active);
            if (novaAlive) {
              // Keep focus on the Nova Orb: boss hovers and only fires 1 slow pressure orb every 3.4s
              this.patternLabel = 'ปล่อยลูกพลังงานดารา';
              this.astralOrbCount = 1;
              this.throwTimer -= dt * atkRate;
              if (this.throwTimer <= 0) {
                this.throwTimer = 3.4;
                this.attackLunge = 7;
                if (onFireProjectile) onFireProjectile(this);
              }
              return;
            } else {
              // Nova destroyed (after stun finishes): transition to mid-range engage cycle
              this.astralMode = 'p3_engage';
              this.astralShotsLeft = 2;
              this.throwTimer = 1.6;
              this.astralSummonedEscort = false;
              warpTo(265);
            }
          }

          if (this.astralMode === 'p3_engage') {
            // Open 1 Void Gate once at start of engage, then fire 2 sets of 3-orb spreads spaced 2.7s apart
            this.astralOrbCount = 3;
            this.patternLabel = `ยิงชุด 3 นัด (เหลือ ${this.astralShotsLeft || 0} ชุด)`;
            if (!this.astralSummonedEscort && onSpawnMinion) {
              this.astralSummonedEscort = true;
              const ga = Math.random() * Math.PI * 2;
              const gx = Math.max(110, Math.min(1170, baseCenterX + Math.cos(ga) * 255));
              const gy = Math.max(100, Math.min(600, baseCenterY + Math.sin(ga) * 180));
              if (onBossEvent) onBossEvent({ type: 'void_gate', boss: this, x: gx, y: gy });
              onSpawnMinion('astral_splitter', gx, gy);
              onSpawnMinion('void_leech', gx + 16, gy - 14);
            }
            this.throwTimer -= dt * atkRate;
            if (this.throwTimer <= 0) {
              this.astralShotsLeft = Math.max(0, (this.astralShotsLeft || 1) - 1);
              this.attackLunge = 9;
              if (onFireProjectile) onFireProjectile(this);
              if (this.astralShotsLeft <= 0) {
                this.astralMode = 'p3_cooldown';
                this.astralModeTimer = 2.4;
              } else {
                this.throwTimer = 2.7;
              }
            }
            if (distToBase <= 215) {
              const orbitSpd = 18;
              this.x += (-dy / Math.max(1, distToBase)) * orbitSpd * dt;
              this.y += (dx / Math.max(1, distToBase)) * orbitSpd * dt;
              return;
            }
          } else {
            // Brief cooldown before next Nova Charge cycle
            this.patternLabel = 'เตรียมชาร์จลูกพลังงานรอบถัดไป';
            this.astralModeTimer -= dt;
            if (this.astralModeTimer <= 0) {
              this.astralMode = 'nova_charge';
              this.astralModeTimer = 2.6;
              this.astralChargeProgress = 0;
              warpTo(445);
              if (onBossEvent) onBossEvent({ type: 'nova_charge_start', boss: this });
            }
            return;
          }
        }
      } else {
        // Demon Lord 3 Phases — Distinct Cinematic Pattern Loops!
        const hpPct = this.hp / this.maxHp;
        const prevPhase = this.bossPhase;
        if (hpPct > 0.66) {
          this.bossPhase = 1; // Void Barrier: slow march + 1 meteor every 3.4s
          this.armor = Math.max(6, Math.round(this.baseArmor * 0.7));
          this.patternLabel = 'กางบาเรีย + ยิงอุกกาบาตช้าๆ';
          if (this.throwRange > 0 && distToBase <= this.throwRange && !this.isAttackingBase) {
            this.throwTimer -= dt * atkRate;
            if (this.throwTimer <= 0) {
              this.throwTimer = this.throwInterval || 3.4;
              this.attackLunge = 8;
              if (onFireProjectile) onFireProjectile(this);
            }
          }
        } else if (hpPct > 0.33) {
          // --- PHASE 2: Fly around sanctuary summoning 3-4 Armored Golems -> Stop & Shoot Meteors -> Repeat ---
          this.bossPhase = 2;
          this.shield = 0;
          this.armor = Math.max(22, Math.round(this.baseArmor * 1.6));

          if (!this._demonEnteredP2 || prevPhase < 2 || !this.demonMode || !this.demonMode.startsWith('p2_')) {
            this._demonEnteredP2 = true;
            this.demonMode = 'p2_orbit_summon';
            this.demonGolemsLeft = 3 + (Math.random() < 0.5 ? 1 : 0); // 3-4 Armored Golems
            this.bossSpawnTimer = 0.8;
            this.demonOrbitDir = Math.random() < 0.5 ? 1 : -1;
          }

          if (this.demonMode === 'p2_orbit_summon') {
            this.patternLabel = `บินวนเรียกโกเลม (เหลือ ${this.demonGolemsLeft || 0} ตัว)`;
            // Smoothly fly into orbit radius (~295px) and circle around sanctuary
            const desiredR = 295;
            const radialErr = distToBase - desiredR;
            const nx = distToBase > 1 ? dx / distToBase : 1;
            const ny = distToBase > 1 ? dy / distToBase : 0;
            const tx = -ny * (this.demonOrbitDir || 1);
            const ty = nx * (this.demonOrbitDir || 1);
            const radialSpd = Math.max(-95, Math.min(95, radialErr * 1.6));
            const orbitSpd = 105;
            this.x = Math.max(84, Math.min(1196, this.x + (nx * radialSpd + tx * orbitSpd) * dt));
            this.y = Math.max(88, Math.min(620, this.y + (ny * radialSpd + ty * orbitSpd) * dt));

            this.bossSpawnTimer -= dt;
            if (this.bossSpawnTimer <= 0) {
              this.demonGolemsLeft = Math.max(0, (this.demonGolemsLeft || 1) - 1);
              if (onSpawnMinion) {
                if (onBossEvent) onBossEvent({ type: 'void_gate', boss: this, x: this.x, y: this.y });
                onSpawnMinion('armored_golem', this.x, this.y);
              }
              if (this.demonGolemsLeft <= 0) {
                this.demonMode = 'p2_stand_shoot';
                this.demonShotsLeft = 3;
                this.throwTimer = 1.1;
              } else {
                this.bossSpawnTimer = 1.55;
              }
            }
            return;
          } else if (this.demonMode === 'p2_stand_shoot') {
            this.patternLabel = `หยุดยืนยิงอุกกาบาต (เหลือ ${this.demonShotsLeft || 0} นัด)`;
            this.throwTimer -= dt * atkRate;
            if (this.throwTimer <= 0) {
              this.demonShotsLeft = Math.max(0, (this.demonShotsLeft || 1) - 1);
              this.attackLunge = 9;
              if (onFireProjectile) onFireProjectile(this);
              if (this.demonShotsLeft <= 0) {
                this.demonMode = 'p2_pause';
                this.demonModeTimer = 1.6;
              } else {
                this.throwTimer = 2.2;
              }
            }
            return;
          } else {
            this.patternLabel = 'เตรียมบินวนเรียกโกเลมรอบใหม่';
            this.demonModeTimer -= dt;
            if (this.demonModeTimer <= 0) {
              this.demonMode = 'p2_orbit_summon';
              this.demonGolemsLeft = 3 + (Math.random() < 0.5 ? 1 : 0);
              this.bossSpawnTimer = 0.8;
              this.demonOrbitDir = -(this.demonOrbitDir || 1);
            }
            return;
          }
        } else {
          // --- PHASE 3: Fly Backward -> Summon 5 Armored Golems + 3 Goblin Packs around arena -> Pause -> March & Siege! ---
          this.bossPhase = 3;
          this.armor = Math.max(4, Math.round(this.baseArmor * 0.5));
          this.shield = 0;
          this.speed = this.baseSpeed * 1.25;

          if (!this._demonEnteredP3 || prevPhase < 3 || !this.demonMode || !this.demonMode.startsWith('p3_')) {
            this._demonEnteredP3 = true;
            this.demonMode = 'p3_retreat';
            this.demonModeTimer = 2.2;
            this.demonGrandSummoned = false;
          }

          if (this.demonMode === 'p3_retreat') {
            this.patternLabel = 'บินถอยหลังตั้งหลัก';
            // Fly backward away from the Crystal toward outer ring (~410px)
            const awayX = distToBase > 1 ? -dx / distToBase : 1;
            const awayY = distToBase > 1 ? -dy / distToBase : 0;
            const flySpd = 165;
            this.x = Math.max(88, Math.min(1192, this.x + awayX * flySpd * dt));
            this.y = Math.max(92, Math.min(620, this.y + awayY * flySpd * dt));
            this.demonModeTimer -= dt;
            if (distToBase >= 390 || this.demonModeTimer <= 0) {
              this.demonMode = 'p3_grand_summon';
              this.demonModeTimer = 2.4;
              this.demonSummonStep = 0;
              this.bossSpawnTimer = 0.25;
            }
            return;
          } else if (this.demonMode === 'p3_grand_summon') {
            this.patternLabel = 'เปิดประตูนรกเรียกกองทัพใหญ่!';
            this.bossSpawnTimer -= dt;
            if (this.bossSpawnTimer <= 0 && onSpawnMinion) {
              if (this.demonSummonStep === 0) {
                // Wave A: 5 Armored Golems in a ring around the arena!
                this.demonSummonStep = 1;
                this.bossSpawnTimer = 1.0;
                const baseAng = Math.random() * Math.PI * 2;
                for (let g = 0; g < 5; g++) {
                  const a = baseAng + (g / 5) * Math.PI * 2;
                  const gx = Math.max(100, Math.min(1180, baseCenterX + Math.cos(a) * 310));
                  const gy = Math.max(95, Math.min(615, baseCenterY + Math.sin(a) * 215));
                  if (onBossEvent) onBossEvent({ type: 'void_gate', boss: this, x: gx, y: gy });
                  onSpawnMinion('armored_golem', gx, gy);
                }
              } else if (this.demonSummonStep === 1) {
                // Wave B: 3 Goblin Swarm packs (4 goblins each) around the arena!
                this.demonSummonStep = 2;
                this.bossSpawnTimer = 1.2;
                const baseAng = Math.random() * Math.PI * 2;
                for (let p = 0; p < 3; p++) {
                  const a = baseAng + (p / 3) * Math.PI * 2;
                  const gx = Math.max(100, Math.min(1180, baseCenterX + Math.cos(a) * 355));
                  const gy = Math.max(95, Math.min(615, baseCenterY + Math.sin(a) * 240));
                  if (onBossEvent) onBossEvent({ type: 'void_gate', boss: this, x: gx, y: gy });
                  for (let m = 0; m < 4; m++) {
                    onSpawnMinion('goblin_swarm', gx + (Math.random() - 0.5) * 32, gy + (Math.random() - 0.5) * 24);
                  }
                }
              } else {
                this.demonMode = 'p3_wait';
                this.demonModeTimer = 2.4;
              }
            }
            return;
          } else if (this.demonMode === 'p3_wait') {
            this.patternLabel = 'รอกองทัพนำหน้าก่อนบุก';
            this.demonModeTimer -= dt;
            if (this.demonModeTimer <= 0) {
              this.demonMode = 'p3_siege';
              this.throwTimer = 1.8;
            }
            return;
          } else {
            // Relentless final march into melee range while throwing meteors
            this.patternLabel = this.isAttackingBase ? 'กระหน่ำตีคริสตัล!' : 'เดินบุกเข้าตีคริสตัล';
            if (this.throwRange > 0 && distToBase <= this.throwRange && !this.isAttackingBase) {
              this.throwTimer -= dt * atkRate;
              if (this.throwTimer <= 0) {
                this.throwTimer = 2.8;
                this.attackLunge = 8;
                if (onFireProjectile) onFireProjectile(this);
              }
            }
          }
        }
      }
    }

    // Imp Carrier behavior: stops at perimeter and deploys goblins
    if (this.typeKey === 'imp_carrier') {
      this.carrierTimer += dt;
      if (this.carrierTimer >= 2.8 && onSpawnMinion) {
        this.carrierTimer = 0;
        // Deploy 3 Goblins
        onSpawnMinion('goblin_swarm', this.x - 12, this.y - 12);
        onSpawnMinion('goblin_swarm', this.x, this.y);
        onSpawnMinion('goblin_swarm', this.x + 12, this.y + 12);
      }

      if (distToBase <= this.standoffDistance) {
        const orbitSpeed = 22;
        this.x += -Math.sin(this.angleToBase) * orbitSpeed * dt;
        this.y += Math.cos(this.angleToBase) * orbitSpeed * dt;
        return;
      }
    }

    // Void Warlock Blink Teleport mechanic (Astral Sovereign uses its own phase pattern state machine above!)
    const blinkTriggerRange = (this.attackRange || this.throwRange || 295) + 80;
    if (this.blinkCooldown > 0 && this.typeKey !== 'astral_sovereign' && !this.isAttackingBase && distToBase <= blinkTriggerRange) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = this.blinkCooldown;
        const oldX = this.x, oldY = this.y;
        const shift = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.55);
        const curAngle = Math.atan2(this.y - baseCenterY, this.x - baseCenterX);
        const nextAngle = curAngle + shift;
        const targetDist = Math.max(150, Math.min(this.attackRange || 295, distToBase * 0.90));
        this.x = Math.max(68, Math.min(1212, baseCenterX + Math.cos(nextAngle) * targetDist));
        this.y = Math.max(82, Math.min(620, baseCenterY + Math.sin(nextAngle) * targetDist));
        this.flashTimer = 0.14;
        if (onBossEvent) {
          onBossEvent({ type: 'rift_blink', boss: this, fromX: oldX, fromY: oldY, toX: this.x, toY: this.y });
        }
      }
    }

    // Ranged Enemy "Shoot-and-Advance" AI (Goblin Archer, Void Warlock, Frost Catapult, Void Leech):
    // 1) Starts firing from outer engageRange (attackRange + 95) for 2-3 shots
    // 2) Cautiously advances closer for 1.6-2.4s, then fires another volley
    // 3) Once inside close holdRange (~62% of attackRange), plants feet & fires continuously!
    if (this.attackRange > 0 && distToBase <= this.rangedEngageRange) {
      if (distToBase <= this.rangedHoldRange) {
        // Final hold line: fire continuously (+ subtle light-unit strafe so archers feel alive)
        this.rangedTimer -= dt * atkRate;
        if (this.rangedTimer <= 0) {
          this.rangedTimer = this.attackInterval || 2.0;
          this.attackLunge = 5;
          if (onFireProjectile) onFireProjectile(this);
        }
        if (this.typeKey !== 'frost_catapult' && distToBase > 2) {
          const strafe = Math.sin(performance.now() * 0.0018 + this.weavePhase) * 10 * dt;
          this.x += (-dy / distToBase) * strafe;
          this.y += (dx / distToBase) * strafe;
        }
        return;
      }

      if (this.rangedAdvanceTimer > 0) {
        // Advancing closer toward holdRange (falls through to movement below)
        this.rangedAdvanceTimer = Math.max(0, this.rangedAdvanceTimer - dt);
      } else {
        // Volley phase: pause to fire 2-3 shots, then advance closer
        this.rangedTimer -= dt * atkRate;
        if (this.rangedTimer <= 0) {
          this.rangedTimer = this.attackInterval || 2.0;
          this.attackLunge = 5;
          if (onFireProjectile) onFireProjectile(this);
          this.rangedShotsInBurst++;
          if (this.rangedShotsInBurst >= this.rangedBurstShots) {
            this.rangedShotsInBurst = 0;
            this.rangedBurstShots = 2 + Math.floor(Math.random() * 2);
            this.rangedAdvanceTimer = 1.6 + Math.random() * 0.8;
            if (Math.random() < 0.45) this.strafeDir *= -1;
          }
        }
        return;
      }
    }

    // Repair Node behavior: heals nearby allies
    if (this.typeKey === 'repair_node') {
      this.repairTimer += dt;
      // Pulse animation tracked in draw
    }

    // If attacking base, do not move forward
    if (this.isAttackingBase) {
      return;
    }

    // Organic movement toward base (slowed if hex-debuffed or frost-chilled)
    if (distToBase > 2) {
      const hexSlow = this.debuffTimer > 0 ? this.debuffSpeedMult : 1.0;
      const frostSlow = this.slowTimer > 0 ? this.slowMult : 1.0;
      const advanceMult = this.rangedAdvanceTimer > 0 ? 0.78 : 1.0;
      const spd = this.speed * Math.min(hexSlow, frostSlow) * advanceMult;
      const nx = dx / distToBase;
      const ny = dy / distToBase;
      const px = -ny; // Perpendicular lateral axis
      const py = nx;

      let lateral = 0;
      if (this.rangedAdvanceTimer > 0) {
        lateral = this.strafeDir * spd * 0.24;
      } else if (this.typeKey === 'phantom_specter' || this.typeKey === 'shadow_saboteur') {
        lateral = Math.sin(performance.now() * 0.0032 + this.weavePhase) * 24;
      } else if (this.typeKey === 'goblin_swarm' || this.typeKey === 'kamikaze_slime') {
        lateral = Math.sin(performance.now() * 0.0024 + this.weavePhase) * 8;
      }

      this.x += (nx * spd + px * lateral) * dt;
      this.y += (ny * spd + py * lateral) * dt;
    }
  }

  /**
   * Soft separation from nearby spatial-grid neighbors so marching armies spread out cleanly.
   */
  applySeparation(nearbyEnemies, dt) {
    if (!this.active || this.stunDuration > 0 || this.emergeTimer > 0 || this.isBoss) return;
    let pushX = 0;
    let pushY = 0;
    let checks = 0;

    for (let i = 0; i < nearbyEnemies.length && checks < 12; i++) {
      const other = nearbyEnemies[i];
      if (other === this || !other.active) continue;
      const dx = this.x - other.x;
      const dy = this.y - other.y;
      const minD = this.radius + other.radius + 3;
      const dSq = dx * dx + dy * dy;
      if (dSq > 0.01 && dSq < minD * minD) {
        checks++;
        const d = Math.sqrt(dSq);
        const factor = (minD - d) / minD;
        pushX += (dx / d) * factor * 48;
        pushY += (dy / d) * factor * 48;
      }
    }

    if (pushX !== 0 || pushY !== 0) {
      pushX = Math.max(-55, Math.min(55, pushX));
      pushY = Math.max(-55, Math.min(55, pushY));
      const mult = this.isAttackingBase ? 0.35 : 1.0;
      this.x += pushX * dt * mult;
      this.y += pushY * dt * mult;
    }
  }

  draw(ctx, now = performance.now(), showText = true) {
    if (!this.active) return;

    let drawX = this.x;
    let drawY = this.y;
    if (this.isAttackingBase && this.attackLunge > 0) {
      drawX += Math.cos(this.angleToBase) * this.attackLunge;
      drawY += Math.sin(this.angleToBase) * this.attackLunge;
    }
    if (this.stunDuration > 0 && !this.isNovaOrb) {
      drawX += Math.sin(now * 0.048 + this.frameOffset) * 2;
    }
    const sx = Math.round(drawX / 2) * 2;
    const sy = Math.round(drawY / 2) * 2;

    ctx.save();
    ctx.translate(sx, sy);

    // Special Custom Renderer: Giant Cosmic Astral Nova Orb (Phase 3 Raid Mechanic!)
    if (this.isNovaOrb) {
      const pulse = 0.88 + 0.12 * Math.sin(now * 0.012);
      const r = this.radius * pulse;
      const isFlash = this.flashTimer > 0;

      // Ground shadow
      ctx.fillStyle = 'rgba(15, 6, 36, 0.55)';
      ctx.beginPath();
      ctx.ellipse(0, r + 10, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Danger outer pulsing halo
      const haloGrad = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.9);
      haloGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0.65)');
      haloGrad.addColorStop(0.5, 'rgba(168, 85, 247, 0.38)');
      haloGrad.addColorStop(1.0, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();

      // Two counter-rotating cosmic plasma rings
      ctx.save();
      ctx.rotate(now * 0.004);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.38, r * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-now * 0.0052 + 1.1);
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.32, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Core blazing sphere
      const coreGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 2, 0, 0, r);
      if (isFlash) {
        coreGrad.addColorStop(0.0, '#ffffff');
        coreGrad.addColorStop(0.6, '#fef08a');
        coreGrad.addColorStop(1.0, '#ffffff');
      } else {
        coreGrad.addColorStop(0.0, '#ffffff');
        coreGrad.addColorStop(0.32, '#e0f2fe');
        coreGrad.addColorStop(0.65, '#38bdf8');
        coreGrad.addColorStop(1.0, '#7c3aed');
      }
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r + 1, 0, Math.PI * 2);
      ctx.stroke();

      // Crackling arcs around the orb
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const a = now * 0.006 + (i * Math.PI) / 2;
        const x1 = Math.cos(a) * (r * 0.85);
        const y1 = Math.sin(a) * (r * 0.85);
        const xm = Math.cos(a + 0.28) * (r * 1.28);
        const ym = Math.sin(a + 0.28) * (r * 1.28);
        const x2 = Math.cos(a + 0.52) * (r * 0.95);
        const y2 = Math.sin(a + 0.52) * (r * 0.95);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(xm, ym);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      // Bold HP Bar above the Nova Orb
      const barW = 56;
      const barH = 6;
      const barY = Math.round(-(r + 18) / 2) * 2;
      ctx.fillStyle = '#0e0918';
      ctx.fillRect(-barW / 2 - 2, barY - 2, barW + 4, barH + 4);
      const hpRatio = Math.max(0, this.hp / Math.max(1, this.maxHp));
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(-barW / 2, barY, Math.max(2, Math.round((barW * hpRatio) / 2) * 2), barH);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-barW / 2, barY, Math.max(2, Math.round((barW * hpRatio) / 2) * 2), 2);

      ctx.restore();
      if (showText) this.drawStatusOverlay(ctx);
      return;
    }

    // 1. 16-bit Pixel Ground Drop Shadow (Wizard of Legend style oval shadow)
    const shW = Math.max(12, Math.round(this.radius * 1.8 / 2) * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.fillRect(-shW / 2, 2, shW, 6);

    // 2. Hex Debuff Aura & Frost Slow Ground Patch
    if (this.debuffTimer > 0) {
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 2, this.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.stunDuration > 0) {
      // Electric ground shock ring under stunned enemy
      const stunPulse = 0.7 + 0.3 * Math.sin(now * 0.025);
      ctx.fillStyle = `rgba(250, 204, 21, ${(0.18 * stunPulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 4, this.radius + 7, (this.radius + 7) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${(0.85 * stunPulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (this.slowTimer > 0) {
      // 16-bit Frost Slow Ground Patch + Orbiting Ice Crystal Shards
      ctx.fillStyle = 'rgba(56, 189, 248, 0.26)';
      ctx.beginPath();
      ctx.ellipse(0, 4, this.radius + 5, (this.radius + 5) * 0.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      for (let i = 0; i < 3; i++) {
        const a = now * 0.004 + (i * Math.PI * 2) / 3;
        const ix = Math.round((Math.cos(a) * (this.radius + 4)) / 2) * 2;
        const iy = Math.round((-6 + Math.sin(a) * 5) / 2) * 2;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(ix - 2, iy - 3, 4, 6);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(ix - 1, iy - 2, 2, 4);
      }
    }

    // 3. Healer Witch Expanding Emerald Healing Pulse
    if ((this.typeKey === 'healer_witch' || this.typeKey === 'repair_node') && this.healRadius > 0) {
      const wave = (now * 0.0009) % 1;
      ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - wave) * 0.6})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(this.radius + 4, this.healRadius * wave), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4. Phantom Specter / Ghost flicker effect
    if (this.typeKey === 'ghost_pixel' || this.typeKey === 'phantom_specter') {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(now * 0.01);
    }

    // 5. Crisp 64x64 Offscreen-Cached Pixel Sprite (with Solid-White Hit-Flash Silhouette!)
    const facingLeft = Math.cos(this.angleToBase || 0) < 0;
    const isHitFlash = this.flashTimer > 0;
    const customSize = getCustomEnemyFrameSize(this.typeKey);
    const isHiResBoss = this.isBoss && customSize >= 96;
    const spriteSize = isHiResBoss ? customSize : 64;
    const halfPx = spriteSize / 2;

    const cacheKey = (this.typeKey === 'demon_lord' || this.typeKey === 'astral_sovereign')
      ? `game:enemy${spriteSize}:${this.typeKey}:p${this.bossPhase || 1}`
      : `game:enemy${spriteSize}:${this.typeKey}`;

    const entry = SpriteCache.getOrBakePixel(cacheKey, halfPx, 4, (c, phase) => {
      paintEnemySprite(c, this.typeKey, phase, this.bossPhase || 1, spriteSize);
    });

    // Hi-res 112x112 bosses render at native 1.0x (zero stretching — 1:1 pixel density matching guardians!)
    const drawScale = isHiResBoss
      ? 1.0
      : (this.isBoss ? 1.7 : (this.isSplitChild ? 0.62 : (this.typeKey === 'crimson_dragon' ? 1.25 : (this.typeKey === 'goblin_swarm' ? 0.85 : 1.0))));
    const isEmerging = this.emergeTimer > 0 && this.emergeDuration > 0;
    const emergeProgress = isEmerging ? Math.max(0.05, Math.min(1, 1 - this.emergeTimer / this.emergeDuration)) : 1;

    if (isEmerging) {
      const pulse = 0.55 + 0.45 * Math.sin(now * 0.015);
      // Necromantic grave summoning ring & cracked earth mound
      ctx.strokeStyle = `rgba(52, 211, 153, ${0.45 + pulse * 0.4})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 6, this.radius + 7, (this.radius + 7) * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#292524';
      ctx.fillRect(-10, 4, 20, 4);
      ctx.fillStyle = '#44403c';
      ctx.fillRect(-8, 2, 16, 2);
    }

    ctx.save();
    if (isEmerging) {
      ctx.beginPath();
      ctx.rect(-36, -48, 72, 54);
      ctx.clip();
      const riseOffset = Math.round((1 - emergeProgress) * 26);
      ctx.translate(0, riseOffset);
      ctx.globalAlpha *= (0.45 + 0.55 * emergeProgress);
    }
    if (facingLeft) {
      ctx.scale(-1, 1);
    }
    if (entry) {
      const animRate = this.isBoss ? 0.006 : 0.008;
      const frameIdx = Math.floor(now * animRate + this.frameOffset) % entry.frames.length;
      SpriteCache.drawPixelFrame(ctx, entry, frameIdx, isHitFlash, 0, -8, drawScale);
    } else {
      ctx.scale(drawScale, drawScale);
      paintEnemySprite(ctx, this.typeKey, ((now * 0.006) % 4) / 4, this.bossPhase || 1);
    }
    ctx.restore();

    // 6. Luminous Arcane Magic Barrier Bubble (scales cleanly to rendered sprite size!)
    let barrierR = 0;
    if (this.shield > 0) {
      const visualHalf = (spriteSize * drawScale) * 0.5;
      barrierR = Math.max(this.radius + 10, Math.round(visualHalf * 0.94));
      const barrierY = -8;
      const pulse = 0.82 + 0.18 * Math.sin(now * 0.0045 + this.frameOffset);
      const shieldRatio = this.maxShield > 0 ? Math.max(0.3, Math.min(1, this.shield / this.maxShield)) : 1;
      const isCrimsonBoss = this.typeKey === 'demon_lord';
      const rimRgb = isCrimsonBoss ? '244, 114, 182' : (this.typeKey === 'skeleton_mage' ? '56, 189, 248' : '192, 132, 252');
      const midRgb = isCrimsonBoss ? '192, 38, 211' : (this.typeKey === 'skeleton_mage' ? '129, 140, 248' : '139, 92, 246');

      ctx.save();
      ctx.translate(0, barrierY);

      // Fast zero-allocation translucent mana dome (avoids per-frame createRadialGradient shader churn on 30+ shielded mobs!)
      ctx.fillStyle = `rgba(${midRgb}, ${(0.16 * shieldRatio * pulse).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, barrierR, 0, Math.PI * 2);
      ctx.fill();

      // Slowly rotating inner arcane crystal energy arcs (3 sleek rounded arcs — zero dashes!)
      ctx.save();
      ctx.rotate(now * 0.0011 + this.frameOffset);
      ctx.strokeStyle = `rgba(${rimRgb}, ${(0.52 * shieldRatio * pulse).toFixed(3)})`;
      ctx.lineWidth = this.isBoss ? 2 : 1.5;
      ctx.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const sa = (k * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.arc(0, 0, barrierR - 3.5, sa, sa + Math.PI * 0.38);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp luminous outer barrier rim
      ctx.strokeStyle = `rgba(${rimRgb}, ${(0.88 * shieldRatio * pulse).toFixed(3)})`;
      ctx.lineWidth = this.isBoss ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(0, 0, barrierR, 0, Math.PI * 2);
      ctx.stroke();

      // Glossy top-left bubble specular highlight arc + tiny glint
      ctx.strokeStyle = `rgba(248, 250, 252, ${(0.7 * shieldRatio).toFixed(3)})`;
      ctx.lineWidth = this.isBoss ? 2.5 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, barrierR - 3.5, -Math.PI * 0.80, -Math.PI * 0.56);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, barrierR - 3.5, -Math.PI * 0.47, -Math.PI * 0.43);
      ctx.stroke();

      ctx.restore();
    }

    // 6.5 Astral Sovereign Phase 3 Nova Charge-Up Aura (converging beams + swelling cosmic orb)
    if (this.typeKey === 'astral_sovereign' && this.astralMode === 'nova_charge') {
      const p = Math.max(0.05, Math.min(1, this.astralChargeProgress || 0));
      const orbY = -36;
      const orbR = 6 + p * 22;

      ctx.save();
      // Converging cosmic energy lines pulling into the orb
      for (let i = 0; i < 8; i++) {
        const a = now * 0.005 + (i * Math.PI) / 4;
        const outerR = 72 - ((now * 0.14 + i * 17) % 52);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.8)' : 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * outerR, orbY + Math.sin(a) * outerR);
        ctx.lineTo(Math.cos(a) * (orbR + 3), orbY + Math.sin(a) * (orbR + 3));
        ctx.stroke();
      }
      // Swelling charge sphere
      const cg = ctx.createRadialGradient(0, orbY, 2, 0, orbY, orbR);
      cg.addColorStop(0.0, '#ffffff');
      cg.addColorStop(0.45, '#38bdf8');
      cg.addColorStop(0.85, '#a855f7');
      cg.addColorStop(1.0, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, orbY, orbR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6.6 Crisp Stun VFX (Orbiting Golden Pixel Stun Stars + Crackling Electric Yellow-Cyan Zaps)
    if (this.stunDuration > 0) {
      ctx.save();
      // 1) Crackling electric zaps across body (Hamster/Monkey electric stun feel)
      const bodyR = Math.max(12, this.radius * (this.isBoss ? 0.95 : 1.05));
      const zapSeed = Math.floor(now / 65);
      for (let z = 0; z < (this.isBoss ? 4 : 2); z++) {
        const a1 = ((zapSeed * 2.1 + z * 1.9 + this.frameOffset) % (Math.PI * 2));
        const a2 = a1 + 1.1 + ((z % 2) * 0.4);
        const x1 = Math.cos(a1) * bodyR * 0.85;
        const y1 = -8 + Math.sin(a1) * bodyR * 0.7;
        const x2 = Math.cos(a2) * bodyR * 0.85;
        const y2 = -8 + Math.sin(a2) * bodyR * 0.7;
        const mx = (x1 + x2) * 0.5 + Math.sin(zapSeed * 5 + z * 3) * 7;
        const my = (y1 + y2) * 0.5 + Math.cos(zapSeed * 4 + z * 2) * 7;

        ctx.strokeStyle = z % 2 === 0 ? '#38bdf8' : '#facc15';
        ctx.lineWidth = this.isBoss ? 3 : 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx, my);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 2) Orbiting golden 4-point pixel stun stars halo above head
      const haloY = -(this.isBoss ? this.radius + 14 : Math.max(18, this.radius + 9));
      const haloRx = this.isBoss ? 24 : Math.max(11, this.radius * 0.85);
      const haloRy = this.isBoss ? 8 : 4.5;
      const starCount = this.isBoss ? 4 : 3;

      ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, haloY, haloRx, haloRy, 0, 0, Math.PI * 2);
      ctx.stroke();

      for (let s = 0; s < starCount; s++) {
        const ang = now * 0.0075 + (s * Math.PI * 2) / starCount;
        const stX = Math.round((Math.cos(ang) * haloRx) / 2) * 2;
        const stY = Math.round((haloY + Math.sin(ang) * haloRy) / 2) * 2;
        // 4-point crisp pixel star
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(stX - 4, stY - 1, 8, 2);
        ctx.fillRect(stX - 1, stY - 4, 2, 8);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(stX - 2, stY - 2, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(stX - 1, stY - 1, 2, 2);
      }
      ctx.restore();
    }

    // 7. Crisp Pixel Health Bar
    if (this.hp < this.maxHp || this.isBoss) {
      const barW = Math.max(20, Math.round(this.radius * 2 / 2) * 2);
      const barH = this.isBoss ? 4 : 2;
      const topClearance = barrierR > 0 ? Math.max(this.radius + 16, barrierR + 14) : (this.radius + 12);
      const barY = Math.round(-topClearance / 2) * 2;

      ctx.fillStyle = '#0e0918';
      ctx.fillRect(-barW / 2 - 2, barY - 2, barW + 4, barH + 4);

      const hpRatio = Math.max(0, this.hp / this.maxHp);
      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : (hpRatio > 0.25 ? '#eab308' : '#ef4444');
      ctx.fillRect(-barW / 2, barY, Math.max(2, Math.round((barW * hpRatio) / 2) * 2), barH);
    }

    ctx.restore();

    if (showText) {
      this.drawStatusOverlay(ctx);
    }
  }

  /**
   * Renders crisp HD-resolution Boss phase badge on the 960x640 overlay layer.
   */
  drawStatusOverlay(ctx) {
    if (!this.active) return;
    if (this.isNovaOrb) {
      ctx.save();
      ctx.font = 'bold 11px "Kanit", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = '⚠️ ทำลายลูกพลังงาน!';
      const w = Math.ceil(ctx.measureText(label).width) + 12;
      const x = Math.round(this.x);
      const y = Math.round(this.y + this.radius + 14);
      ctx.fillStyle = 'rgba(69, 10, 26, 0.92)';
      ctx.fillRect(x - w / 2, y - 9, w, 18);
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x - w / 2, y - 9, w, 18);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(label, x, y + 0.5);
      ctx.restore();
      return;
    }
    if (this.typeKey !== 'demon_lord' && this.typeKey !== 'astral_sovereign') return;
    ctx.save();
    ctx.font = 'bold 11.5px "Kanit", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const isStunned = this.stunDuration > 0;
    const label = isStunned ? `⚡ STUNNED! (${this.stunDuration.toFixed(1)}s)` : `PHASE ${this.bossPhase}`;
    const w = Math.ceil(ctx.measureText(label).width) + 12;
    const x = Math.round(this.x);
    const y = Math.round(this.y + this.radius + 14);
    ctx.fillStyle = isStunned ? 'rgba(66, 32, 6, 0.94)' : 'rgba(20, 9, 38, 0.9)';
    ctx.fillRect(x - w / 2, y - 9, w, 18);
    ctx.strokeStyle = isStunned ? '#fde047' : '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - w / 2, y - 9, w, 18);
    ctx.fillStyle = isStunned ? '#fef9c3' : '#fef08a';
    ctx.fillText(label, x, y + 0.5);
    ctx.restore();
  }
}

