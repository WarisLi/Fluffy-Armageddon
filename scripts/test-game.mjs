/**
 * scripts/test-game.mjs
 * Automated Functional & Regression Test Suite for Fluffy Armageddon
 * Run via: npm test
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let __now = 1000;
globalThis.performance = { now: () => __now };
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = class { set src(_) {} };
}

import { GameConfig } from '../src/config/GameConfig.js';
import { WeaponsData } from '../src/config/WeaponsData.js';
import { EnemiesData } from '../src/config/EnemiesData.js';
import {
  UpgradesData,
  GUARDIAN_PERKS,
  CRYSTAL_RUNES,
  LIMIT_BREAK_COSTS,
  getRebirthCost,
  getStatResetCost,
  getAnimalStatRefund,
  getEquippedRuneEffects,
  getUnlockedRuneSlots
} from '../src/config/UpgradesData.js';
import { BaseCore } from '../src/entities/BaseCore.js';
import { Enemy } from '../src/entities/Enemy.js';
import { Projectile } from '../src/entities/Projectile.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';
import { SaveManager } from '../src/core/SaveManager.js';
import { WaveSystem } from '../src/systems/WaveSystem.js';

const mockParticles = {
  addParticle() {}, emitSparks() {}, emitExplosion() {}, addBeam() {},
  addGroundCrack() {}, addImpactCrater() {}, addLightning() {},
  addShockwave() {}, addPortal() {}, emitFlyingCoins() {}, update() {}, clear() {}
};
const mockSound = { play() {} };

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ❌ ${name}`);
    console.error(`     ➔ ${err.message}`);
  }
}

console.log('\n🧪 FLUFFY ARMAGEDDON — FUNCTIONAL & REGRESSION TEST SUITE');
console.log('====================================================================');

// 1. Data Integrity
test('All 10 Guardians have valid armorPen (0..1), shieldMult (>0), and Perks', () => {
  const keys = Object.keys(WeaponsData);
  assert.equal(keys.length, 10, `Expected 10 guardians, got ${keys.length}`);
  for (const k of keys) {
    const w = WeaponsData[k];
    assert.ok(w.armorPen >= 0 && w.armorPen <= 1, `${k}.armorPen out of range: ${w.armorPen}`);
    assert.ok(w.shieldMult > 0, `${k}.shieldMult must be > 0`);
    assert.ok(Array.isArray(GUARDIAN_PERKS[k]) && GUARDIAN_PERKS[k].length >= 3, `${k} missing perks`);
  }
});

test('All 20 Enemies have valid HP, speed, and ccResist (0..1)', () => {
  const keys = Object.keys(EnemiesData);
  assert.equal(keys.length, 20, `Expected 20 enemies, got ${keys.length}`);
  for (const k of keys) {
    const e = EnemiesData[k];
    assert.ok(e.hp > 0 && e.speed > 0, `${k} invalid base stats`);
    const cc = e.ccResist || 0;
    assert.ok(cc >= 0 && cc <= 1, `${k}.ccResist out of range: ${cc}`);
  }
});

// 2. WaveSystem Boss Progression (W10..W90)
test('WaveSystem W50..W90 ramps boss count smoothly: 2 -> 3 -> 4 -> 5 -> 6', () => {
  const expected = {
    50: ['astral_sovereign', 'orc_warlord'],
    60: ['astral_sovereign', 'orc_warlord', 'crimson_dragon'],
    70: ['astral_sovereign', 'orc_warlord', 'crimson_dragon', 'demon_lord'],
    80: ['astral_sovereign', 'orc_warlord', 'crimson_dragon', 'demon_lord', 'demon_lord'],
    90: ['astral_sovereign', 'orc_warlord', 'crimson_dragon', 'demon_lord', 'demon_lord', 'astral_sovereign']
  };
  const ws = new WaveSystem();
  for (const [wStr, expBosses] of Object.entries(expected)) {
    ws.prepareWave(Number(wStr));
    const bosses = ws.squadQueue
      .filter(sq => EnemiesData[sq.typeKey]?.isBoss)
      .map(sq => sq.typeKey);
    assert.deepEqual(bosses, expBosses, `Wave ${wStr} boss roster mismatch`);
  }
});

// 3. Crystal Rune 3-Slot Cap
test('Crystal Runes cap strictly at 3 equipped slots (unlocked at W21, W31, W41)', () => {
  assert.equal(getUnlockedRuneSlots(20), 0);
  assert.equal(getUnlockedRuneSlots(21), 1);
  assert.equal(getUnlockedRuneSlots(31), 2);
  assert.equal(getUnlockedRuneSlots(41), 3);
  assert.equal(getUnlockedRuneSlots(99), 3);

  const fx = getEquippedRuneEffects({
    highestWave: 99,
    crystalRunes: { bossbane: 3, crit: 3, haste: 3, storm: 3, aegis: 3 },
    equippedRunes: ['bossbane', 'crit', 'haste', 'storm', 'aegis']
  });
  assert.ok(fx.bossbanePct > 0 && fx.critChance > 0 && fx.hastePct > 0, 'First 3 runes should be active');
  assert.equal(fx.stormInterval, 0, '4th rune must be ignored by 3-slot cap');
  assert.equal(fx.aegisDuration, 0, '5th rune must be ignored by 3-slot cap');
});

// 4. ArmorPen & ShieldMult Combat Rules
test('armorPen reduces effective flat armor (Shiba 100% vs Duck 35%)', () => {
  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  const golem = new Enemy('armored_golem', 800, 360, 1);
  golem.armor = 100;
  golem.shield = 0;
  golem.hp = 1000;
  golem.maxHp = 1000;

  const duckProj = new Projectile({ x: 790, y: 360, targetX: 800, targetY: 360, speed: 500, damage: 100, ownerKey: 'duck', type: 'bullet' });
  cs.applyProjectileHit(duckProj, golem);
  // Duck armorPen = 0.35 -> effArmor = 65 -> dmg = 100 - 65 = 35
  assert.equal(golem.hp, 1000 - 35, `Expected Duck to deal 35 through 100 armor (got ${1000 - golem.hp})`);
});

test('shieldMult scales Magic Barrier damage (Unicorn 150% vs Duck 55%)', () => {
  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  const mage = new Enemy('skeleton_mage', 800, 360, 1);
  mage.shield = 500;
  mage.maxShield = 500;

  const uniProj = new Projectile({ x: 790, y: 360, targetX: 800, targetY: 360, speed: 500, damage: 100, ownerKey: 'unicorn', type: 'prism_orb' });
  cs.applyProjectileHit(uniProj, mage);
  assert.equal(mage.shield, 500 - 150, `Expected Unicorn to deal 150 shield dmg (got ${500 - mage.shield})`);
});

// 5. CC Resistance & Anti-Perma-Stun
test('ccResist reduces stun duration and grants anti-perma-stun immunity on bosses', () => {
  const boss = new Enemy('astral_sovereign', 900, 360, 40);
  assert.equal(boss.ccResist, 0.80);

  const applied = boss.applyStun(1.0, false);
  assert.equal(applied, true);
  assert.ok(boss.stunDuration > 0.15 && boss.stunDuration < 0.45, `Boss stun should be shortened by 80% ccResist, got ${boss.stunDuration}`);

  // Let stun expire -> immunity window must activate
  boss.update(1.0, 640, 360);
  assert.equal(boss.stunDuration, 0);
  assert.ok(boss.stunImmuneTimer > 2.5, `Expected stun immunity cooldown after recovery, got ${boss.stunImmuneTimer}`);

  // Normal stun during immunity must be rejected
  assert.equal(boss.applyStun(1.0, false), false, 'Normal stun must be blocked during immunity window');

  // Nova Backlash stun (bypassResist=true) must ALWAYS bypass immunity & resist!
  assert.equal(boss.applyStun(4.5, true), true, 'Bypass stun must pierce immunity');
  assert.equal(boss.stunDuration, 4.5, 'Bypass stun must apply full 4.5s');
});

test('Knockback scales with ccResist (Golem 60% resist, Boss 100% immune)', () => {
  const goblin = new Enemy('goblin_swarm', 800, 360, 1);
  const golem = new Enemy('armored_golem', 800, 360, 1);
  const boss = new Enemy('orc_warlord', 800, 360, 10);

  goblin.applyKnockback(1, 0, 100);
  golem.applyKnockback(1, 0, 100);
  boss.applyKnockback(1, 0, 100);

  assert.equal(Math.round(goblin.x), 900, 'Goblin (0% resist) should move full 100px');
  assert.equal(Math.round(golem.x), 840, 'Golem (60% resist) should move 40px');
  assert.equal(Math.round(boss.x), 800, 'Boss should be 100% knockback-immune');
});

// 6. Summoned Minions Drop 0 Gold
test('Summoned minions (isSummoned=true) drop 0 gold on death', () => {
  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  const minion = new Enemy('goblin_swarm', 800, 360, 30);
  minion.isSummoned = true;
  minion.scrapValue = 0;
  cs.killEnemy(minion);
  assert.equal(cs.totalCoinsEarnedThisRun, 0, 'Summoned minion must drop 0 coins');
});

// 7. Astral Sovereign Phase 3 Nova Orb (Instant Wipe & Backlash Stun)
test('Astral Nova reaching Crystal causes Option A Instant Wipe (HP = 0)', () => {
  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  const core = new BaseCore(640, 360, 5000, 50);
  const nova = new Enemy('astral_nova', 650, 360, 40);
  cs.processEnemyBaseCollisions(core, [nova], 0.05);
  assert.equal(core.hp, 0, 'Astral Nova contact must instantly wipe Crystal HP to 0');
  assert.equal(nova.active, false);
});

test('Destroying Astral Nova triggers 4.5s Backlash Stun on Astral Sovereign', () => {
  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  const boss = new Enemy('astral_sovereign', 1050, 360, 40);
  const nova = new Enemy('astral_nova', 800, 360, 40);
  nova.ownerBoss = boss;
  boss._activeNovaRef = nova;

  cs.killEnemy(nova);
  assert.equal(boss.stunDuration, 4.5, 'Destroying Nova must stun boss for full 4.5s');
  assert.ok(Math.hypot(boss.x - GameConfig.CENTER_X, boss.y - GameConfig.CENTER_Y) <= 260, 'Backlash must pull far boss into guardian range');
});

// 8. Crimson Dragon dt-based flight stability
test('Crimson Dragon flight wave stays bounded under accelerated dt (no off-map drift)', () => {
  const dragon = new Enemy('crimson_dragon', 960, 360, 20);
  for (let i = 0; i < 400; i++) {
    dragon.update(0.05, 640, 360);
  }
  const dist = Math.hypot(dragon.x - 640, dragon.y - 360);
  assert.ok(dist < 500, `Dragon drifted too far (${Math.round(dist)}px)`);
});

// 9. Standalone HTML Build Syntax Verification
test('Built standalone HTML files (Game & Showcase) pass vm.Script syntax check', () => {
  for (const file of ['dist/index.html', 'dist/showcase.html']) {
    assert.ok(fs.existsSync(file), `Missing build file: ${file}`);
    const html = fs.readFileSync(file, 'utf8');
    const scripts = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length >= 1, `${file} has no inline script`);
    scripts.forEach((m, idx) => new vm.Script(m[1], { filename: `${file}#script${idx}` }));
  }
});

test('Boss-gated guardian unlocks & upgrade cost multiplier stay bounded', () => {
  const byId = Object.fromEntries(UpgradesData.weaponUnlocks.map(u => [u.weaponId, u]));
  assert.strictEqual(byId.penguin.reqWave, 1);
  assert.strictEqual(byId.capybara.reqWave, 11);
  assert.strictEqual(byId.cat.reqWave, 11);
  assert.strictEqual(byId.fox.reqWave, 11);
  assert.strictEqual(byId.raccoon.reqWave, 21);
  assert.strictEqual(byId.shiba.reqWave, 21);
  assert.strictEqual(byId.unicorn.reqWave, 31);
  assert.ok(byId.unicorn.cost >= 30000, 'Tier 3 Unicorn adoption cost should be >= 30,000');
  const unicornDmgLv0 = UpgradesData.animalStats.damage.costFormula(0, 'unicorn');
  assert.ok(unicornDmgLv0 < 100, `Unicorn Lv0 upgrade cost (${unicornDmgLv0}) should stay bounded and not explode with adoption price`);
});

test('Legacy save migration re-seals over-unlocked guardians and refunds coins + shards', () => {
  const legacySave = {
    highestWave: 8, // Cleared W7: Branch 1/2/3 Tier-1 allowed (penguin, hamster, monkey), Tier-2/3 must be re-sealed
    coins: 100,
    starShards: 0,
    unlockedWeapons: ['duck', 'penguin', 'capybara', 'monkey', 'unicorn'],
    equipped: ['duck', 'penguin', 'capybara', 'monkey', 'unicorn'],
    upgrades: {
      duck_damage: 3,
      penguin_damage: 2,
      capybara_damage: 2,
      unicorn_damage: 1
    },
    limitBreaks: { capybara: 1 },
    rebirths: {},
    perks: { capybara: ['some_perk'] }
  };
  const res = SaveManager.enforceGuardianGates(legacySave);
  assert.deepStrictEqual(res.sealedIds, ['capybara', 'unicorn']);
  assert.deepStrictEqual(legacySave.unlockedWeapons, ['duck', 'penguin', 'monkey']);
  assert.deepStrictEqual(legacySave.equipped, ['duck', 'penguin', 'monkey']);
  assert.strictEqual(legacySave.unlockedSlots, 3);
  assert.strictEqual(legacySave.upgrades.capybara_damage, undefined);
  assert.strictEqual(legacySave.upgrades.unicorn_damage, undefined);
  assert.strictEqual(legacySave.upgrades.penguin_damage, 2);
  assert.strictEqual(legacySave.perks.capybara, undefined);
  assert.strictEqual(legacySave.starShards, 1); // Refunded 1st limit break (1 shard)
  assert.ok(res.refundedCoins > 650 + 2600, `Should refund legacy adoption + upgrade coins (got ${res.refundedCoins})`);
  assert.strictEqual(legacySave.coins, 100 + res.refundedCoins);
});

test('Limit Break / Rebirth costs reduced & Stat Reset fee scales by Limit Break tier', () => {
  assert.deepStrictEqual(LIMIT_BREAK_COSTS, [1, 2, 4, 8]);
  assert.strictEqual(getRebirthCost(0), 16);
  assert.strictEqual(getRebirthCost(1), 32);
  assert.strictEqual(getStatResetCost(0), 100);
  assert.strictEqual(getStatResetCost(1), 500);
  assert.strictEqual(getStatResetCost(4), 10000);
  const refund = getAnimalStatRefund({ duck_damage: 3, duck_fire_rate: 2, duck_max_ammo: 0, duck_reload_speed: 0 }, 'duck');
  const expected = UpgradesData.animalStats.damage.costFormula(0, 'duck')
    + UpgradesData.animalStats.damage.costFormula(1, 'duck')
    + UpgradesData.animalStats.damage.costFormula(2, 'duck')
    + UpgradesData.animalStats.fire_rate.costFormula(0, 'duck')
    + UpgradesData.animalStats.fire_rate.costFormula(1, 'duck');
  assert.strictEqual(refund, expected);
});

test('Legacy save auto-migrates frog keys to raccoon without losing progress', () => {
  const oldSave = {
    unlockedWeapons: ['duck', 'hamster', 'cat', 'frog'],
    equipped: ['duck', 'frog', 'cat', 'hamster'],
    upgrades: { frog_damage: 6, frog_fire_rate: 4, frog_max_ammo: 3, frog_reload_speed: 2 },
    perks: { frog: ['hex_shatter', 'venom'] },
    limitBreaks: { frog: 2 },
    rebirths: { frog: 1 }
  };
  const migrated = SaveManager.migrateLegacyKeys(oldSave);
  assert.strictEqual(migrated, true);
  assert.deepStrictEqual(oldSave.unlockedWeapons, ['duck', 'hamster', 'cat', 'raccoon']);
  assert.deepStrictEqual(oldSave.equipped, ['duck', 'raccoon', 'cat', 'hamster']);
  assert.strictEqual(oldSave.upgrades.raccoon_damage, 6);
  assert.strictEqual(oldSave.upgrades.frog_damage, undefined);
  assert.deepStrictEqual(oldSave.perks.raccoon, ['hex_shatter', 'venom']);
  assert.strictEqual(oldSave.limitBreaks.raccoon, 2);
  assert.strictEqual(oldSave.rebirths.raccoon, 1);
});

console.log('====================================================================');
console.log(`📊 Result: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
