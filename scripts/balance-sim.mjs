/**
 * scripts/balance-sim.mjs
 * Real-Engine Headless Balance Simulator for Fluffy Armageddon
 *
 * Usage:
 *   npm run sim                -> Run all 3 suites (boss, dps, campaign)
 *   npm run sim -- boss        -> Boss Gate Check (W10-W50, Base vs Perk vs Rebirth vs Runes, Pro vs Casual)
 *   npm run sim -- dps         -> 10-Guardian DPS Share & Active-Skill Value (Pro vs Casual)
 *   npm run sim -- campaign    -> Real Roguelite Economy Run W1 -> W40 (Pro vs Casual)
 */

let __simNowMs = 1000;
globalThis.performance = { now: () => __simNowMs };
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = class { set src(_) {} };
}

import { GameConfig } from '../src/config/GameConfig.js';
import { BalanceConfig } from '../src/config/BalanceConfig.js';
import { WeaponsData } from '../src/config/WeaponsData.js';
import { EnemiesData } from '../src/config/EnemiesData.js';
import {
  UpgradesData,
  GUARDIAN_PERKS,
  REBIRTH_POWER_PER_STAR,
  CRYSTAL_RUNES,
  getEquippedRuneEffects,
  getAnimalProgressionState
} from '../src/config/UpgradesData.js';
import { BaseCore } from '../src/entities/BaseCore.js';
import { Enemy } from '../src/entities/Enemy.js';
import { EnemyProjectile } from '../src/entities/EnemyProjectile.js';
import { AcidPuddle } from '../src/entities/AcidPuddle.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { WaveSystem } from '../src/systems/WaveSystem.js';

// ============================================================
// BOT PROFILES: ชิลจริงจัง (active) | ชิลกึ่งปล่อย (semi) | ปล่อย Auto (afk)
// ============================================================
const BOT_PROFILES = {
  active: {
    label: 'ชิลจริงจัง (ตั้งใจเล่นแบบคนจริง)',
    shortLabel: 'ชิลจริงจัง',
    afk: false,
    preferAutoReloadPerk: false,
    reloadReact: 0.65,
    buffDelay: 1.5,
    mashInterval: 0.85,
    aimAccuracyPx: 175,
    aimDelay: 1.2,
    holdChargeRatio: 0.85,
    holdCooldownDelay: 2.2
  },
  semi: {
    label: 'ชิลกึ่งปล่อย (กดสกิลบ้าง + ป้อนอัตโนมัติ)',
    shortLabel: 'กึ่งปล่อย',
    afk: false,
    preferAutoReloadPerk: true,
    reloadReact: 2.4,
    buffDelay: 5.5,
    mashInterval: 2.2,
    aimAccuracyPx: 230,
    aimDelay: 4.5,
    holdChargeRatio: 0.65,
    holdCooldownDelay: 6.5
  },
  afk: {
    label: 'ปล่อย Auto ล้วน (ไม่กดสกิล + ป้อนอัตโนมัติ)',
    shortLabel: 'Auto ล้วน',
    afk: true,
    preferAutoReloadPerk: true
  }
};
const BOT_KEYS = ['active', 'semi', 'afk'];

const ALL_GUARDIANS = Object.keys(WeaponsData);
const UNLOCK_ORDER = ['duck', 'penguin', 'hamster', 'monkey', 'capybara', 'cat', 'fox', 'raccoon', 'shiba', 'unicorn'];
const SQUAD_BY_WAVE = {
  10: ['duck', 'penguin', 'hamster', 'monkey'],
  20: ['duck', 'penguin', 'hamster', 'monkey', 'capybara', 'cat'],
  30: ['duck', 'penguin', 'hamster', 'monkey', 'capybara', 'cat', 'fox', 'raccoon'],
  40: UNLOCK_ORDER,
  50: UNLOCK_ORDER,
  60: UNLOCK_ORDER,
  70: UNLOCK_ORDER,
  80: UNLOCK_ORDER
};

function createMockParticles() {
  const noop = () => {};
  return {
    addParticle: noop, emitSparks: noop, emitExplosion: noop,
    addBeam: noop, addGroundCrack: noop, addImpactCrater: noop,
    addLightning: noop, addShockwave: noop, addPortal: noop,
    emitFlyingCoins: noop, update: noop, clear: noop
  };
}
const mockSound = { play: () => {} };

// ============================================================
// CORE REAL-ENGINE WAVE SIMULATOR
// ============================================================
const COMBAT_RUNES = ['bossbane', 'crit', 'haste', 'storm', 'aegis'];

function buildUniformSave({ squad, lvl, withPerks = false, respectPerkRules = false, includeAutoReload = false, rebirthStars = 0, runeCount = 0, runeLvl = 3 }) {
  const upgrades = { base_hp: lvl, base_armor: lvl };
  const perks = {};
  const rebirths = {};
  const limitBreaks = {};
  for (const wId of squad) {
    upgrades[`${wId}_damage`] = lvl;
    upgrades[`${wId}_fire_rate`] = lvl;
    upgrades[`${wId}_max_ammo`] = lvl;
    upgrades[`${wId}_reload_speed`] = lvl;
    rebirths[wId] = rebirthStars;
    // Real game grants 1 Limit Break tier (and 1 SP) every 20 total stat levels (4 stats * 5 = 20)
    limitBreaks[wId] = Math.min(4, Math.floor((lvl * 4) / 20));
  }
  const crystalRunes = {};
  const equippedRunes = [];
  for (let i = 0; i < Math.min(runeCount, COMBAT_RUNES.length); i++) {
    const rId = COMBAT_RUNES[i];
    crystalRunes[rId] = runeLvl;
    equippedRunes.push(rId);
  }
  const save = {
    highestWave: runeCount > 0 ? 50 : 1, // Unlock all rune slots when testing runes
    upgrades, perks, rebirths, limitBreaks,
    unlockedWeapons: [...squad],
    equipped: [...squad],
    crystalRunes,
    equippedRunes
  };

  for (const wId of squad) {
    const def = WeaponsData[wId];
    const isReloadType = !def?.inputType || def.inputType === 'reload';
    const baseList = (GUARDIAN_PERKS[wId] || []).map(p => p.id);
    const list = (includeAutoReload && isReloadType) ? ['auto_reload', ...baseList] : baseList;
    if (!withPerks) {
      perks[wId] = (includeAutoReload && isReloadType) ? ['auto_reload'] : [];
    } else if (respectPerkRules) {
      const sp = getAnimalProgressionState(save, wId).limitBreakTier || 0;
      perks[wId] = sp > 0 ? list.slice(0, sp) : [];
    } else {
      perks[wId] = list;
    }
  }
  return save;
}

function estimateTotalGoldCost(squad, lvl) {
  let total = 0;
  for (let i = 0; i < lvl; i++) {
    total += UpgradesData.globalStats.base_hp.costFormula(i);
    total += UpgradesData.globalStats.base_armor.costFormula(i);
  }
  for (const wId of squad) {
    for (const sk of ['damage', 'fire_rate', 'max_ammo', 'reload_speed']) {
      for (let i = 0; i < lvl; i++) {
        total += UpgradesData.animalStats[sk].costFormula(i, wId);
      }
    }
  }
  return total;
}

function createCoreFromSave(saveData, wave) {
  const hpLvl = saveData.upgrades.base_hp || 0;
  const armLvl = saveData.upgrades.base_armor || 0;
  const maxHp = UpgradesData.globalStats.base_hp.valueFormula(hpLvl);
  const armor = UpgradesData.globalStats.base_armor.valueFormula(armLvl);
  const runeFx = getEquippedRuneEffects(saveData);

  const baseCore = new BaseCore(GameConfig.CENTER_X, GameConfig.CENTER_Y, maxHp, armor);
  baseCore.currentWave = wave;
  baseCore.runeEffects = runeFx;

  const perAnimalUpgrades = {};
  for (const wId of ALL_GUARDIANS) {
    const dmgLvl = saveData.upgrades[`${wId}_damage`] || 0;
    const frLvl = saveData.upgrades[`${wId}_fire_rate`] || 0;
    const ammoLvl = saveData.upgrades[`${wId}_max_ammo`] || 0;
    const rldLvl = saveData.upgrades[`${wId}_reload_speed`] || 0;
    const rb = saveData.rebirths?.[wId] || 0;
    const rbMult = 1 + rb * REBIRTH_POWER_PER_STAR;
    perAnimalUpgrades[wId] = {
      attack_tier: dmgLvl,
      dmg_lvl: dmgLvl,
      fr_lvl: frLvl,
      ammo_lvl: ammoLvl,
      rld_lvl: rldLvl,
      rebirth_count: rb,
      perks: saveData.perks?.[wId] || [],
      damage_mult: UpgradesData.animalStats.damage.valueFormula(dmgLvl) * rbMult,
      fire_rate_mult: UpgradesData.animalStats.fire_rate.valueFormula(frLvl),
      max_ammo_mult: UpgradesData.animalStats.max_ammo.valueFormula(ammoLvl),
      reload_speed_mult: UpgradesData.animalStats.reload_speed.valueFormula(rldLvl)
    };
  }
  const squad = saveData.equipped || saveData.unlockedWeapons || ['duck'];
  baseCore.setupWeaponSlots(squad, squad.length, perAnimalUpgrades, false);
  return { baseCore, runeFx };
}

function runWaveSim(wave, saveData, botKey = 'active', maxSeconds = 160) {
  const bot = BOT_PROFILES[botKey] || BOT_PROFILES.active;
  const particles = createMockParticles();
  const { baseCore, runeFx } = createCoreFromSave(saveData, wave);
  const combatSystem = new CombatSystem(particles, mockSound, 1 + (runeFx.fortunePct || 0));
  combatSystem.currentWave = wave;
  combatSystem.runeEffects = runeFx;

  const waveSystem = new WaveSystem();
  waveSystem.prepareWave(wave);
  waveSystem.waveBreakTimer = 0;

  const enemies = [];
  const projectiles = [];
  const enemyProjectiles = [];
  const puddles = [];

  let novaLaunched = 0;
  let novaShattered = 0;
  let novaWiped = false;
  let waveCleared = false;
  waveSystem.onWaveCleared = () => { waveCleared = true; };

  const origKill = combatSystem.killEnemy.bind(combatSystem);
  combatSystem.killEnemy = (enemy) => {
    if (enemy.isNovaOrb && enemy.active) novaShattered++;
    origKill(enemy);
  };

  const handleMortarLand = (tx, ty, p) => {
    puddles.push(new AcidPuddle(tx, ty, p.puddleRadius || 54, p.puddleDuration || 4.0, p.puddleDamage || 25, p.healingSteam));
    if (p.clusterOnLand) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        puddles.push(new AcidPuddle(
          tx + Math.cos(a) * 38, ty + Math.sin(a) * 38,
          Math.round((p.puddleRadius || 54) * 0.65),
          (p.puddleDuration || 4.0) * 0.75,
          Math.round((p.puddleDamage || 25) * 0.6),
          p.healingSteam
        ));
      }
    }
  };

  const handleSpawnMinion = (type, x, y) => {
    if (enemies.length >= 260) return;
    const m = new Enemy(type, x, y, wave);
    m.scrapValue = 0;
    m.isSummoned = true;
    enemies.push(m);
  };

  const handleEnemyFireProjectile = (enemy) => {
    const baseDmg = enemy.getEffectiveDamageToBase ? enemy.getEffectiveDamageToBase() : (enemy.damageToBase || 8);
    if (enemy.typeKey === 'astral_sovereign') {
      const orbCount = enemy.astralOrbCount || (enemy.bossPhase >= 3 ? 3 : (enemy.bossPhase === 2 ? 2 : 1));
      const perpAngle = Math.atan2(baseCore.y - enemy.y, baseCore.x - enemy.x) + Math.PI / 2;
      for (let i = 0; i < orbCount; i++) {
        const offset = (i - (orbCount - 1) / 2) * 26;
        enemyProjectiles.push(new EnemyProjectile({
          x: enemy.x + Math.cos(perpAngle) * offset,
          y: enemy.y + Math.sin(perpAngle) * offset,
          targetX: baseCore.x,
          targetY: baseCore.y,
          speed: (enemy.projectileSpeed || 285) - Math.abs(i - (orbCount - 1) / 2) * 18,
          damage: Math.round(baseDmg * (orbCount === 1 ? 1.15 : 0.72)),
          color: enemy.color,
          kind: 'astral_orb',
          chillDuration: enemy.chillDuration || 2.8,
          stunDuration: i === 0 ? (enemy.stunSlotDuration || 2.2) : 0
        }));
      }
      return;
    }
    enemyProjectiles.push(new EnemyProjectile({
      x: enemy.x, y: enemy.y,
      targetX: baseCore.x, targetY: baseCore.y,
      speed: enemy.projectileSpeed || 260,
      damage: baseDmg,
      color: enemy.color,
      kind: enemy.projectileKind || 'arrow',
      chillDuration: enemy.chillDuration || 0,
      stunDuration: enemy.stunSlotDuration || 0
    }));
  };

  const handleBossEvent = (evt) => {
    if (evt?.type === 'nova_launch' && evt.boss?.active) {
      const nova = new Enemy('astral_nova', evt.boss.x, evt.boss.y, wave);
      nova.maxHp = Math.max(800, Math.round(evt.boss.maxHp * 0.16));
      nova.hp = nova.maxHp;
      nova.ownerBoss = evt.boss;
      evt.boss._activeNovaRef = nova;
      enemies.push(nova);
      novaLaunched++;
    }
  };

  const dt = 0.05;
  let simTime = 0;
  let mashTimer = 0;
  const reactTimers = new Map();

  while (simTime < maxSeconds) {
    simTime += dt;
    __simNowMs += dt * 1000;
    waveSystem.update(dt, enemies, false);

    // Bot Input Simulation (Pro vs Casual; AFK presses NOTHING and relies on auto_reload perk!)
    if (!bot.afk) {
      mashTimer -= dt;
      const hasEnemy = enemies.some(e => e.active);
      for (const slot of baseCore.slots) {
        if (slot.empLockedTimer > 0) continue;
        if (slot.inputType === 'reload') {
          if (slot.ammo === 0 && !slot.isReloading) {
            const t = (reactTimers.get(slot) ?? bot.reloadReact) - dt;
            if (t <= 0) {
              slot.triggerReload(mockSound);
              reactTimers.set(slot, bot.reloadReact);
            } else reactTimers.set(slot, t);
          }
        } else if (slot.inputType === 'buff' || slot.inputType === 'debuff') {
          if (slot.activeTimer <= 0 && slot.cooldownTimer <= 0 && hasEnemy) {
            const t = (reactTimers.get(slot) ?? bot.buffDelay) - dt;
            if (t <= 0) {
              slot.triggerPress({
                baseCore, enemies, projectiles, particles, soundManager: mockSound,
                floatingTexts: combatSystem.floatingTexts,
                onEnemyKill: (e) => combatSystem.killEnemy(e)
              });
              reactTimers.set(slot, bot.buffDelay);
            } else reactTimers.set(slot, t);
          }
        } else if (slot.inputType === 'mash') {
          if (mashTimer <= 0 && slot.cooldownTimer <= 0 && enemies.some(e => e.active && Math.hypot(e.x - baseCore.x, e.y - baseCore.y) < 280)) {
            slot.triggerPress({
              baseCore, enemies, projectiles, particles, soundManager: mockSound,
              floatingTexts: combatSystem.floatingTexts,
              onEnemyKill: (e) => combatSystem.killEnemy(e),
              onDamage: (wk, amt) => combatSystem.recordDamage(wk, amt)
            });
          }
        } else if (slot.inputType === 'aim') {
          if (slot.charges >= 1 && hasEnemy) {
            const t = (reactTimers.get(slot) ?? bot.aimDelay) - dt;
            if (t <= 0) {
              const near = enemies.some(e => e.active && Math.hypot(e.x - slot.reticleX, e.y - slot.reticleY) <= bot.aimAccuracyPx);
              if (near) {
                slot.triggerPress({
                  baseCore, enemies, projectiles, particles, soundManager: mockSound,
                  floatingTexts: combatSystem.floatingTexts,
                  onEnemyKill: (e) => combatSystem.killEnemy(e),
                  onMortarLand: handleMortarLand,
                  onDamage: (wk, amt) => combatSystem.recordDamage(wk, amt)
                });
                reactTimers.set(slot, bot.aimDelay);
              }
            } else reactTimers.set(slot, t);
          }
        } else if (slot.inputType === 'hold') {
          if (!slot.isCharging && slot.cooldownTimer <= 0 && hasEnemy) {
            const t = (reactTimers.get(slot) ?? bot.holdCooldownDelay) - dt;
            if (t <= 0) {
              slot.triggerPress({ baseCore, enemies, particles, soundManager: mockSound });
              reactTimers.set(slot, bot.holdCooldownDelay);
            } else reactTimers.set(slot, t);
          } else if (slot.isCharging && slot.chargeTime >= slot.maxChargeTime * bot.holdChargeRatio) {
            slot.triggerRelease({
              baseCore, enemies, projectiles, particles, soundManager: mockSound,
              floatingTexts: combatSystem.floatingTexts,
              onEnemyKill: (e) => combatSystem.killEnemy(e),
              onDamage: (wk, amt) => combatSystem.recordDamage(wk, amt)
            });
          }
        }
      }
      if (mashTimer <= 0) mashTimer = bot.mashInterval;
    }

    baseCore.update(
      dt, enemies, projectiles, particles, mockSound, combatSystem.floatingTexts,
      handleMortarLand,
      (e) => combatSystem.killEnemy(e),
      (wk, dmg) => combatSystem.recordDamage(wk, dmg)
    );
    combatSystem.tempCoinMultiplier = baseCore.teamBuffTimer > 0 ? baseCore.teamBuffGoldMult : 1.0;
    combatSystem.tempDamageMultiplier = baseCore.teamBuffTimer > 0 ? baseCore.teamBuffDamageMult : 1.0;

    for (const enemy of enemies) {
      if (!enemy.active) continue;
      enemy.update(dt, baseCore.x, baseCore.y, handleSpawnMinion, handleEnemyFireProjectile, handleBossEvent);
    }
    combatSystem.processHealerAuras(enemies, dt);

    for (const proj of projectiles) proj.update(dt, handleMortarLand, enemies, projectiles, particles);
    for (const ep of enemyProjectiles) ep.update(dt, baseCore, particles, mockSound, null);

    let steamCount = 0;
    for (let i = puddles.length - 1; i >= 0; i--) {
      puddles[i].update(dt, enemies, combatSystem);
      if (puddles[i].active && puddles[i].healingSteam) steamCount++;
      if (!puddles[i].active) puddles.splice(i, 1);
    }
    if (steamCount > 0 && baseCore.hp > 0 && baseCore.hp < baseCore.maxHp) {
      baseCore.hp = Math.min(baseCore.maxHp, baseCore.hp + baseCore.maxHp * Math.min(0.015, steamCount * 0.004) * dt);
    }

    if (projectiles.length > 0 && enemies.length > 0) combatSystem.processProjectiles(projectiles, enemies);
    const hadNova = enemies.some(e => e.active && e.isNovaOrb);
    const hpBefore = baseCore.hp;
    combatSystem.processEnemyBaseCollisions(baseCore, enemies, dt);
    if (hadNova && hpBefore > 0 && baseCore.hp <= 0 && !enemies.some(e => e.active && e.isNovaOrb)) {
      novaWiped = true;
    }

    for (let i = enemies.length - 1; i >= 0; i--) if (!enemies[i].active) enemies.splice(i, 1);
    for (let i = projectiles.length - 1; i >= 0; i--) if (!projectiles[i].active) projectiles.splice(i, 1);
    for (let i = enemyProjectiles.length - 1; i >= 0; i--) if (!enemyProjectiles[i].active) enemyProjectiles.splice(i, 1);

    if (baseCore.hp <= 0) {
      return {
        win: false, reason: novaWiped ? 'NOVA_WIPE' : 'HP_ZERO',
        time: simTime, hpPct: 0, goldEarned: combatSystem.totalCoinsEarnedThisRun,
        novaLaunched, novaShattered,
        dmgByAnimal: combatSystem.damageByAnimal,
        supportStats: combatSystem.supportStats
      };
    }
    if (waveCleared || waveSystem.currentWave > wave || (waveSystem.enemiesToSpawn && waveSystem.enemiesToSpawn.length === 0 && enemies.length === 0)) {
      return {
        win: true, reason: 'CLEARED',
        time: simTime, hpPct: Math.round((baseCore.hp / baseCore.maxHp) * 100),
        goldEarned: combatSystem.totalCoinsEarnedThisRun,
        novaLaunched, novaShattered,
        dmgByAnimal: combatSystem.damageByAnimal,
        supportStats: combatSystem.supportStats
      };
    }
  }
  return {
    win: false, reason: 'TIMEOUT', time: simTime,
    hpPct: Math.round((baseCore.hp / baseCore.maxHp) * 100),
    goldEarned: combatSystem.totalCoinsEarnedThisRun,
    novaLaunched, novaShattered,
    dmgByAnimal: combatSystem.damageByAnimal,
    supportStats: combatSystem.supportStats
  };
}

// ============================================================
// MODE 1: BOSS GATE CHECK (Pro vs Casual + Perk/Rebirth/Runes)
// ============================================================
function runBossSuite() {
  console.log('\n================================================================================');
  console.log('👑 MODE 1: BOSS GATE CHECK (ชิลจริงจัง vs ชิลกึ่งปล่อย vs ปล่อย Auto)');
  console.log('================================================================================');

  const testLevels = [0, 2, 4, 6, 8, 10, 12, 15, 18, 22, 26, 30, 35, 40, 45, 50, 60, 70, 80];
  const configs = [
    { name: 'Base (ไม่ Perk/ไม่ตื่นรู้/ไม่รูน)', withPerks: false, rebirthStars: 0, runeCount: 0 },
    { name: 'Perk ตามเวลจริง (ไม่ตื่นรู้/ไม่รูน)', withPerks: true, respectPerkRules: true, rebirthStars: 0, runeCount: 0 },
    { name: 'Perk + ตื่นรู้ 2★ + 3 รูน Lv3', withPerks: true, respectPerkRules: true, rebirthStars: 2, runeCount: 3, runeLvl: 3 },
    { name: 'Perk + ตื่นรู้ 5★ + 3 รูน Lv5', withPerks: true, respectPerkRules: true, rebirthStars: 5, runeCount: 3, runeLvl: 5 }
  ];

  for (const w of [10, 20, 30, 40, 50, 60, 70, 80]) {
    const squad = SQUAD_BY_WAVE[w];
    const bossKey = w === 10 ? 'orc_warlord' : (w === 20 ? 'crimson_dragon' : (w === 30 ? 'demon_lord' : 'astral_sovereign'));
    const sample = new Enemy(bossKey, 900, 360, w);
    console.log(`\n🔥 WAVE ${w}: ${EnemiesData[bossKey].name} (HP: ${sample.maxHp.toLocaleString()}, Shield: ${sample.maxShield.toLocaleString()}, Armor: ${sample.armor})`);

    for (const cfg of configs) {
      const findMin = (botKey) => {
        const useAutoPerk = !!BOT_PROFILES[botKey]?.preferAutoReloadPerk;
        for (const lvl of testLevels) {
          const save = buildUniformSave({ squad, lvl, ...cfg, includeAutoReload: useAutoPerk });
          const r = runWaveSim(w, save, botKey);
          if (r.win) return { lvl, ...r };
        }
        return null;
      };
      const act = findMin('active');
      const sem = findMin('semi');
      const afk = findMin('afk');
      const fmt = (res) => {
        if (!res) return '❌ >Lv.80';
        const ttkFlag = res.time < 18 ? '⚡' : (res.time > 85 ? '🐢' : '✅');
        return `Lv.${String(res.lvl).padEnd(2)} (${res.time.toFixed(0)}s${ttkFlag} HP:${res.hpPct}%)`;
      };
      console.log(`  • ${cfg.name.padEnd(34)} | ชิลจริงจัง: ${fmt(act).padEnd(20)} | กึ่งปล่อย: ${fmt(sem).padEnd(20)} | Auto: ${fmt(afk)}`);
    }
  }
}

// ============================================================
// MODE 2: 10-GUARDIAN DPS SHARE & ACTIVE-SKILL VALUE (Pro vs Casual)
// ============================================================
function runDpsSuite() {
  console.log('\n================================================================================');
  console.log('🐾 MODE 2: 10-GUARDIAN DPS SHARE (ชิลจริงจัง vs กึ่งปล่อย vs Auto @ Wave 40, Lv.18)');
  console.log('================================================================================');

  const runs = 3;
  const agg = { active: {}, semi: {}, afk: {} };
  const sup = { active: { catDmg: 0, raccoonAmp: 0 }, semi: { catDmg: 0, raccoonAmp: 0 }, afk: { catDmg: 0, raccoonAmp: 0 } };
  const totals = { active: 0, semi: 0, afk: 0 };

  for (const botKey of BOT_KEYS) {
    const useAutoPerk = !!BOT_PROFILES[botKey]?.preferAutoReloadPerk;
    for (let r = 0; r < runs; r++) {
      const save = buildUniformSave({ squad: UNLOCK_ORDER, lvl: 18, withPerks: true, respectPerkRules: true, includeAutoReload: useAutoPerk, rebirthStars: 1, runeCount: 0 });
      const res = runWaveSim(40, save, botKey);
      for (const [k, v] of Object.entries(res.dmgByAnimal)) {
        if (!WeaponsData[k]) continue;
        agg[botKey][k] = (agg[botKey][k] || 0) + v / runs;
        totals[botKey] += v / runs;
      }
      sup[botKey].catDmg += (res.supportStats?.cat?.bonusDamage || 0) / runs;
      sup[botKey].raccoonAmp += (res.supportStats?.raccoon?.ampDamage || 0) / runs;
    }
  }

  console.log('  ผู้พิทักษ์      | ประเภท        | ชิลจริงจัง         | ชิลกึ่งปล่อย       | ปล่อย Auto         | ผลตรวจ Guardrail');
  console.log('  ------------------------------------------------------------------------------------------------------------------');
  for (const k of UNLOCK_ORDER) {
    const def = WeaponsData[k];
    const isActive = def.inputType && def.inputType !== 'reload';
    const typeLbl = isActive ? `กดสกิล (${def.inputType})` : 'ออโต้+ป้อน';
    const actVal = agg.active[k] || 0;
    const semVal = agg.semi[k] || 0;
    const afkVal = agg.afk[k] || 0;
    const actPct = totals.active > 0 ? (actVal / totals.active) * 100 : 0;
    const semPct = totals.semi > 0 ? (semVal / totals.semi) * 100 : 0;
    const afkPct = totals.afk > 0 ? (afkVal / totals.afk) * 100 : 0;

    let note = '✅ สมดุลดี';
    if (k === 'cat') note = `✨ บัฟทีมช่วย +${Math.round(sup.active.catDmg / 1000)}k`;
    else if (k === 'raccoon') note = `🟣 คำสาปช่วย +${Math.round(sup.active.raccoonAmp / 1000)}k`;
    else if (actPct > 35) note = '⚠️ OP เกิน (>35%)';
    else if (actPct < 4) note = '⚠️ เบาเกิน (<4%)';
    else if (isActive && actPct >= 14) note = '🌟 คุ้มค่าการกดสกิล!';

    const fmtD = (v, p) => `${String(Math.round(v / 1000)).padStart(4)}k (${p.toFixed(1).padStart(4)}%)`;
    console.log(`  ${k.padEnd(14)} | ${typeLbl.padEnd(13)} | ${fmtD(actVal, actPct).padEnd(18)} | ${fmtD(semVal, semPct).padEnd(18)} | ${fmtD(afkVal, afkPct).padEnd(18)} | ${note}`);
  }
}

// ============================================================
// MODE 3: REAL ROGUELITE ECONOMY CAMPAIGN (W1 -> W40)
// ============================================================
function runCampaignForBot(botKey, maxRuns = 45) {
  const save = {
    coins: 0,
    upgrades: { base_hp: 0, base_armor: 0 },
    perks: {},
    rebirths: {},
    unlockedWeapons: ['duck'],
    equipped: ['duck'],
    ownedRunes: {},
    equippedRunes: []
  };

  const milestones = {};
  let highestWave = 1;

  // Greedy smart player shopping between runs
  const shopBetweenRuns = () => {
    let bought = true;
    while (bought) {
      bought = false;
      // 1. Unlock next available animal (respecting branch reveal, branch prereq, and Boss gate!)
      const nextAnimal = UNLOCK_ORDER.find(k => {
        if (save.unlockedWeapons.includes(k)) return false;
        const reqWave = BalanceConfig.animalBossGates?.[k] || 1;
        if (highestWave < reqWave) return false;
        const bIdx = BalanceConfig.animalBranches.findIndex(b => b.animals.includes(k));
        if (bIdx >= 0) {
          const revealWave = [2, 4, 6][bIdx] || 2;
          if (highestWave < revealWave) return false;
          const tIdx = BalanceConfig.animalBranches[bIdx].animals.indexOf(k);
          if (tIdx > 0 && !save.unlockedWeapons.includes(BalanceConfig.animalBranches[bIdx].animals[tIdx - 1])) return false;
        }
        return true;
      });
      if (nextAnimal) {
        const cost = BalanceConfig.animalUnlocks[nextAnimal] || 999999;
        if (save.coins >= cost) {
          save.coins -= cost;
          save.unlockedWeapons.push(nextAnimal);
          save.equipped.push(nextAnimal);
          bought = true;
          continue;
        }
      }
      // 2. Buy cheapest useful upgrade (crystal HP/armor or unlocked animals)
      let best = null;
      const tryOpt = (key, cost, apply) => {
        if (cost <= save.coins && (!best || cost < best.cost)) best = { key, cost, apply };
      };
      const hpLvl = save.upgrades.base_hp || 0;
      const armLvl = save.upgrades.base_armor || 0;
      tryOpt('base_hp', UpgradesData.globalStats.base_hp.costFormula(hpLvl), () => { save.upgrades.base_hp = hpLvl + 1; });
      tryOpt('base_armor', UpgradesData.globalStats.base_armor.costFormula(armLvl), () => { save.upgrades.base_armor = armLvl + 1; });

      for (const wId of save.unlockedWeapons) {
        for (const sk of ['damage', 'fire_rate', 'max_ammo', 'reload_speed']) {
          const k = `${wId}_${sk}`;
          const cur = save.upgrades[k] || 0;
          const cost = UpgradesData.animalStats[sk].costFormula(cur, wId);
          tryOpt(k, cost, () => { save.upgrades[k] = cur + 1; });
        }
      }
      if (best) {
        save.coins -= best.cost;
        best.apply();
        bought = true;
      }
    }
    // Auto-unlock limitBreakTier & equip earned perks based on real total-level rules (20/40/60/80)!
    if (!save.limitBreaks) save.limitBreaks = {};
    for (const wId of save.unlockedWeapons) {
      const tot = ['damage', 'fire_rate', 'max_ammo', 'reload_speed'].reduce((s, sk) => s + (save.upgrades[`${wId}_${sk}`] || 0), 0);
      save.limitBreaks[wId] = Math.min(4, Math.floor(tot / 20));
      const sp = getAnimalProgressionState(save, wId).limitBreakTier || 0;
      const def = WeaponsData[wId];
      const isReloadType = !def?.inputType || def.inputType === 'reload';
      const basePerks = (GUARDIAN_PERKS[wId] || []).map(p => p.id);
      const useAutoPerk = !!BOT_PROFILES[botKey]?.preferAutoReloadPerk;
      const list = (useAutoPerk && isReloadType) ? ['auto_reload', ...basePerks] : basePerks;
      save.perks[wId] = list.slice(0, sp);
    }
  };

  for (let run = 1; run <= maxRuns; run++) {
    // Each run starts at a realistic farm wave (push from highestWave-3 or 1)
    let w = Math.max(1, highestWave - 2);
    let runGold = 0;
    while (w <= 40) {
      const res = runWaveSim(w, save, botKey, 120);
      runGold += res.goldEarned;
      if (res.win) {
        if ([10, 20, 30, 40].includes(w) && !milestones[w]) {
          const avgLvl = Math.round(
            save.unlockedWeapons.reduce((s, id) => s + (save.upgrades[`${id}_damage`] || 0), 0) / save.unlockedWeapons.length
          );
          milestones[w] = { run, squad: save.unlockedWeapons.length, avgDmgLvl: avgLvl, hpLvl: save.upgrades.base_hp || 0 };
        }
        highestWave = Math.max(highestWave, w + 1);
        w++;
      } else {
        break;
      }
    }
    save.coins += runGold;
    shopBetweenRuns();
    if (milestones[40]) break;
  }

  return { highestWave, milestones, finalSquad: save.unlockedWeapons.length, finalHpLvl: save.upgrades.base_hp || 0 };
}

function runCampaignSuite() {
  console.log('\n================================================================================');
  console.log('📈 MODE 3: REAL ROGUELITE CAMPAIGN (เริ่ม W1 ทอง 0 ➔ ฟาร์มจริงซื้อสัตว์/อัปเวล/ปลด Perk)');
  console.log('================================================================================');

  for (const botKey of BOT_KEYS) {
    const res = runCampaignForBot(botKey, 45);
    console.log(`\n  🎮 ${BOT_PROFILES[botKey].label} (ไปได้สูงสุด Wave ${res.highestWave}, ปลดสัตว์ ${res.finalSquad}/10 ตัว)`);
    for (const w of [10, 20, 30, 40]) {
      const m = res.milestones[w];
      if (m) {
        console.log(`     ✅ ผ่านบอส W${w} ในรอบที่ ${String(m.run).padEnd(2)} | ทีม ${m.squad} ตัว | Avg DMG Lv.${m.avgDmgLvl} | Crystal HP Lv.${m.hpLvl}`);
      } else {
        console.log(`     ❌ ยังไม่ผ่านบอส W${w} ภายใน 45 รอบ`);
      }
    }
  }
}

// ============================================================
// MODE 4: STRICT BOSS-GATE & LEVEL-CAP BOTTLENECK AUDIT
// ============================================================
function runGateSuite() {
  console.log('\n================================================================================');
  console.log('🔒 MODE 4: STRICT BOSS-GATE & LEVEL-CAP BOTTLENECK AUDIT (เช็กแคปทีม + แคป Lv.20/LB จริง!)');
  console.log('================================================================================');

  const makeTeamSave = (animals, dmg, fr, ammo, rld, lbTier, hpLvl, armorLvl, withRunes = false) => {
    const upgrades = { base_hp: hpLvl, base_armor: armorLvl };
    const limitBreaks = {};
    const perks = {};
    for (const id of animals) {
      upgrades[`${id}_damage`] = dmg;
      upgrades[`${id}_fire_rate`] = fr;
      upgrades[`${id}_max_ammo`] = ammo;
      upgrades[`${id}_reload_speed`] = rld;
      limitBreaks[id] = lbTier;
      perks[id] = (GUARDIAN_PERKS[id] || []).slice(0, lbTier).map(p => p.id);
    }
    return {
      coins: 0,
      starShards: 0,
      unlockedWeapons: [...animals],
      equipped: [...animals],
      upgrades,
      limitBreaks,
      rebirths: {},
      perks,
      crystalRunes: withRunes ? { might: 2, haste: 2, bastion: 2 } : {},
      equippedRunes: withRunes ? ['might', 'haste', 'bastion'] : []
    };
  };

  const t1 = ['duck', 'penguin', 'hamster', 'monkey'];
  const t2 = [...t1, 'capybara', 'cat', 'fox'];
  const t3a = [...t2, 'raccoon', 'shiba'];
  const t3b = [...t3a, 'unicorn'];

  const scenarios = [
    { label: 'W10 | 4 ตัว (Tier1) | Lv.16 (4/4/4/4, LB0, 0 Perk) | HP5 Arm3', w: 10, save: makeTeamSave(t1, 4,4,4,4, 0, 5, 3) },
    { label: 'W10 | 4 ตัว (Tier1) | Lv.20 ตัน LB0 (5/5/5/5)      | HP6 Arm4', w: 10, save: makeTeamSave(t1, 5,5,5,5, 0, 6, 4) },
    { label: 'W10 | 4 ตัว (Tier1) | Lv.20 ตัน LB0 (8/5/3/4)      | HP8 Arm6', w: 10, save: makeTeamSave(t1, 8,5,3,4, 0, 8, 6) },
    { label: 'W10 | 4 ตัว (Tier1) | Lv.20 ตัน LB0 (10/6/2/2)     | HP10 Arm8', w: 10, save: makeTeamSave(t1, 10,6,2,2, 0, 10, 8) },
    null,
    { label: 'W20 | 7 ตัว (T1+T2) | Lv.20 (5/5/5/5, LB0)         | HP10 Arm8', w: 20, save: makeTeamSave(t2, 5,5,5,5, 0, 10, 8) },
    { label: 'W20 | 7 ตัว (T1+T2) | Lv.32 (8/8/8/8, LB1)         | HP12 Arm10', w: 20, save: makeTeamSave(t2, 8,8,8,8, 1, 12, 10) },
    { label: 'W20 | 7 ตัว (T1+T2) | Lv.40 ตัน LB1 (10/10/10/10)  | HP14 Arm12', w: 20, save: makeTeamSave(t2, 10,10,10,10, 1, 14, 12) },
    { label: 'W20 | 7 ตัว (T1+T2) | Lv.40 ตัน LB1 (14/10/8/8)    | HP16 Arm14', w: 20, save: makeTeamSave(t2, 14,10,8,8, 1, 16, 14) },
    null,
    { label: 'W30 | 9 ตัว (+Raccoon/Shiba) | Lv.40 (10/10/10/10, LB1)| HP18 Arm14', w: 30, save: makeTeamSave(t3a, 10,10,10,10, 1, 18, 14, true) },
    { label: 'W30 | 9 ตัว (+Raccoon/Shiba) | Lv.60 (15/15/15/15, LB2)| HP22 Arm18', w: 30, save: makeTeamSave(t3a, 15,15,15,15, 2, 22, 18, true) },
    { label: 'W30 | 9 ตัว (+Raccoon/Shiba) | Lv.80 (20/20/20/20, LB3)| HP26 Arm22', w: 30, save: makeTeamSave(t3a, 20,20,20,20, 3, 26, 22, true) },
    null,
    { label: 'W40 | 10 ตัว (+Unicorn)   | Lv.60 (15/15/15/15, LB2)| HP25 Arm20', w: 40, save: makeTeamSave(t3b, 15,15,15,15, 2, 25, 20, true) },
    { label: 'W40 | 10 ตัว (+Unicorn)   | Lv.80 (20/20/20/20, LB3)| HP30 Arm25', w: 40, save: makeTeamSave(t3b, 20,20,20,20, 3, 30, 25, true) },
    { label: 'W40 | 10 ตัว (+Unicorn)   | Lv.100(25/25/25/25, LB4)| HP35 Arm30', w: 40, save: makeTeamSave(t3b, 25,25,25,25, 4, 35, 30, true) }
  ];

  for (const sc of scenarios) {
    if (!sc) {
      console.log('  ' + '-'.repeat(110));
      continue;
    }
    const rA = runWaveSim(sc.w, sc.save, 'active', 160);
    const rS = runWaveSim(sc.w, sc.save, 'semi', 160);
    const rF = runWaveSim(sc.w, sc.save, 'afk', 160);
    const fmt = (r) => r.win ? `✅(${String(Math.round(r.hpPct)).padStart(3)}%/${Math.round(r.simTime)}s)` : `❌(HP0/${Math.round(r.simTime)}s)`;
    console.log(`  ${sc.label.padEnd(63)} | จริงจัง:${fmt(rA).padEnd(13)} | กึ่งปล่อย:${fmt(rS).padEnd(13)} | Auto:${fmt(rF)}`);
  }

  // Economy & Star Shard check
  const calcCost = (wId, d, f, a, r) => {
    let s = 0;
    const m = { damage: d, fire_rate: f, max_ammo: a, reload_speed: r };
    for (const [k, n] of Object.entries(m)) {
      for (let i = 0; i < n; i++) s += UpgradesData.animalStats[k].costFormula(i, wId);
    }
    return s;
  };
  const cT1Lv20 = t1.reduce((s, id) => s + calcCost(id, 5,5,5,5), 0);
  const cT2Lv40 = t2.reduce((s, id) => s + calcCost(id, 10,10,10,10), 0);

  let gold1_10 = 0, gold11_20 = 0, gold21_30 = 0;
  const maxSave = makeTeamSave(t3b, 25,25,25,25, 4, 40, 30, true);
  for (let w = 1; w <= 30; w++) {
    const r = runWaveSim(w, maxSave, 'active', 120);
    if (w <= 10) gold1_10 += r.goldEarned;
    else if (w <= 20) gold11_20 += r.goldEarned;
    else gold21_30 += r.goldEarned;
  }
  console.log('\n  💰 สรุปเศรษฐกิจ & เศษดาว (Economy & Star Shards):');
  console.log(`     • ทองรวม 1 รอบ W1-W10  : ${gold1_10.toLocaleString()}g | อัป 4 ตัวถึง Lv.20: ${cT1Lv20.toLocaleString()}g + ซื้อขั้น1: 1,600g | ซื้อขั้น2 (3 ตัว): 11,000g`);
  console.log(`     • ทองรวม 1 รอบ W11-W20 : ${gold11_20.toLocaleString()}g | อัป 7 ตัวถึง Lv.40: ${cT2Lv40.toLocaleString()}g | ซื้อขั้น3 (Raccoon+Shiba): 30,000g`);
  console.log(`     • ทองรวม 1 รอบ W21-W30 : ${gold21_30.toLocaleString()}g | ซื้อ Unicorn: 30,000g`);
  console.log(`     • เศษดาว LB1 (ตัวละ 2 เศษ): 7 ตัว = 14 เศษ (บอส W10 ดรอป 1 เศษ/รอบ = ต้องปราบ W10 ถึง 14 รอบ!)`);
  console.log(`     • เศษดาว LB2 (ตัวละ +4 เศษ): 9 ตัว = 36 เศษ (บอส W10+W20 = 3 เศษ/รอบ = 12 รอบ)`);
}

// ============================================================
// MODE 5: PERK IMPACT BENCHMARK (40 Perks across 10 Guardians)
// ============================================================
function runPerkSuite() {
  console.log('\n================================================================================');
  console.log('🌟 MODE 5: PERK IMPACT BENCHMARK (วัดผลจริงราย Perk vs ไม่มี Perk @ Wave 25 + Wave 30)');
  console.log('================================================================================');

  const makeBenchSave = (testAnimal, perkList) => {
    // Use a full 10-guardian Lv.15 team so support/curse perks & swarm dynamics are realistic!
    const upgrades = { base_hp: 20, base_armor: 16 };
    const perks = {};
    const limitBreaks = {};
    for (const id of ALL_GUARDIANS) {
      upgrades[`${id}_damage`] = 15;
      upgrades[`${id}_fire_rate`] = 15;
      upgrades[`${id}_max_ammo`] = 15;
      upgrades[`${id}_reload_speed`] = 15;
      limitBreaks[id] = 4;
      perks[id] = id === testAnimal ? [...perkList] : [];
    }
    return {
      coins: 0, starShards: 0,
      unlockedWeapons: [...ALL_GUARDIANS],
      equipped: [...ALL_GUARDIANS],
      upgrades, limitBreaks, rebirths: {}, perks,
      crystalRunes: {}, equippedRunes: []
    };
  };

  const avgRuns = (wId, perkList, mode = 'active', runs = 3) => {
    let dmg = 0, time = 0, hp = 0, gold = 0, wins = 0;
    for (let i = 0; i < runs; i++) {
      const r25 = runWaveSim(25, makeBenchSave(wId, perkList), mode, 120);
      const r30 = runWaveSim(30, makeBenchSave(wId, perkList), mode, 120);
      dmg += (r25.dmgByAnimal?.[wId] || 0) + (r30.dmgByAnimal?.[wId] || 0);
      time += r25.time + r30.time;
      hp += (r25.hpPct + r30.hpPct) / 2;
      gold += r25.goldEarned + r30.goldEarned;
      wins += (r25.win ? 1 : 0) + (r30.win ? 1 : 0);
    }
    return { dmg: dmg / runs, time: time / runs, hp: hp / runs, gold: gold / runs, winRate: Math.round((wins / (runs * 2)) * 100) };
  };

  for (const wId of ALL_GUARDIANS) {
    const pList = GUARDIAN_PERKS[wId] || [];
    const base = avgRuns(wId, [], 'active', 3);

    console.log(`\n  🐾 ${WeaponsData[wId].shortName} (${wId}) | Base Dmg: ${Math.round(base.dmg / 1000)}k | Avg HP: ${Math.round(base.hp)}% | Time: ${base.time.toFixed(1)}s`);
    for (const p of pList) {
      if (p.id === 'auto_reload') {
        const afk0 = runWaveSim(25, makeBenchSave(wId, []), 'afk', 120);
        const afk1 = runWaveSim(25, makeBenchSave(wId, ['auto_reload']), 'afk', 120);
        const d0 = afk0.dmgByAnimal?.[wId] || 0;
        const d1 = afk1.dmgByAnimal?.[wId] || 0;
        console.log(`     • ${p.id.padEnd(13)} (${p.name.padEnd(20)}) | AFK Dmg: ${Math.round(d0/1000)}k -> ${Math.round(d1/1000)}k (QoL สายปล่อย)`);
        continue;
      }
      const cur = avgRuns(wId, [p.id], 'active', 3);
      const dmgPct = base.dmg > 0 ? ((cur.dmg - base.dmg) / base.dmg) * 100 : 0;
      const timeDiff = cur.time - base.time;
      const hpDiff = cur.hp - base.hp;
      const goldPct = base.gold > 0 ? ((cur.gold - base.gold) / base.gold) * 100 : 0;
      const dmgStr = base.dmg > 0 ? `${dmgPct >= 0 ? '+' : ''}${dmgPct.toFixed(1)}% Dmg` : `Support/Curse`;
      console.log(`     • ${p.id.padEnd(13)} (${p.name.padEnd(22)}) | ${dmgStr.padEnd(14)} | HP: ${hpDiff >= 0 ? '+' : ''}${hpDiff.toFixed(0)}% | Time: ${timeDiff >= 0 ? '+' : ''}${timeDiff.toFixed(1)}s | Gold: ${goldPct >= 0 ? '+' : ''}${goldPct.toFixed(1)}%`);
    }
  }
}

// ============================================================
// CLI DISPATCHER
// ============================================================
const arg = (process.argv[2] || 'all').toLowerCase();
const t0 = Date.now();

if (arg === 'boss') {
  runBossSuite();
} else if (arg === 'dps') {
  runDpsSuite();
} else if (arg === 'campaign') {
  runCampaignSuite();
} else if (arg === 'gate') {
  runGateSuite();
} else if (arg === 'perks') {
  runPerkSuite();
} else {
  runBossSuite();
  runDpsSuite();
  runCampaignSuite();
}

console.log(`\n⏱️  เสร็จสิ้นใน ${((Date.now() - t0) / 1000).toFixed(2)} วินาที (รันแยกเคสได้: npm run sim -- boss | dps | campaign)\n`);
