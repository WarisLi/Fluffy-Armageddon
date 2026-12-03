/**
 * scripts/perf-bench.mjs
 * Headless Performance & Stress Benchmark for Fluffy Armageddon
 * Simulates worst-case late-game combat (250 enemies + 3 bosses + 10 guardians + 4x speed)
 * Run via: npm run perf
 */

let __simMs = 1000;
globalThis.performance = { now: () => __simMs };
if (typeof globalThis.Image === 'undefined') {
  globalThis.Image = class { set src(_) {} };
}

import { performance as realPerf } from 'node:perf_hooks';
import { GameConfig } from '../src/config/GameConfig.js';
import { WeaponsData } from '../src/config/WeaponsData.js';
import { UpgradesData, GUARDIAN_PERKS } from '../src/config/UpgradesData.js';
import { BaseCore } from '../src/entities/BaseCore.js';
import { Enemy } from '../src/entities/Enemy.js';
import { EnemyProjectile } from '../src/entities/EnemyProjectile.js';
import { AcidPuddle } from '../src/entities/AcidPuddle.js';
import { CombatSystem } from '../src/systems/CombatSystem.js';

const mockParticles = {
  addParticle() {}, emitSparks() {}, emitExplosion() {}, addBeam() {},
  addGroundCrack() {}, addImpactCrater() {}, addLightning() {},
  addShockwave() {}, addPortal() {}, emitFlyingCoins() {}, update() {}, clear() {}
};
const mockSound = { play() {} };

function runStressBench({ frames = 240, speedSteps = 4, targetEnemies = 250 }) {
  const squad = Object.keys(WeaponsData);
  const core = new BaseCore(GameConfig.CENTER_X, GameConfig.CENTER_Y, 999999, 50);
  const perAnimal = {};
  for (const k of squad) {
    perAnimal[k] = {
      attack_tier: 15, dmg_lvl: 15, fr_lvl: 15, ammo_lvl: 15, rld_lvl: 15,
      rebirth_count: 2,
      perks: (GUARDIAN_PERKS[k] || []).map(p => p.id),
      damage_mult: UpgradesData.animalStats.damage.valueFormula(15),
      fire_rate_mult: UpgradesData.animalStats.fire_rate.valueFormula(15),
      max_ammo_mult: UpgradesData.animalStats.max_ammo.valueFormula(15),
      reload_speed_mult: UpgradesData.animalStats.reload_speed.valueFormula(15)
    };
  }
  core.setupWeaponSlots(squad, squad.length, perAnimal, false);

  const cs = new CombatSystem(mockParticles, mockSound, 1.0);
  cs.currentWave = 60;
  const enemies = [];
  const projectiles = [];
  const enemyProjectiles = [];
  const puddles = [];
  const nearby = [];

  const poolTypes = ['goblin_swarm', 'shield_orc', 'skeleton_mage', 'armored_golem', 'mirror_knight', 'astral_splitter', 'void_warlock', 'healer_witch'];

  const topUpSwarm = () => {
    while (enemies.length < targetEnemies) {
      const a = Math.random() * Math.PI * 2;
      const r = 180 + Math.random() * 290;
      const type = poolTypes[enemies.length % poolTypes.length];
      const e = new Enemy(type, 640 + Math.cos(a) * r, 360 + Math.sin(a) * r * 0.72, 60);
      e.maxHp *= 4;
      e.hp = e.maxHp;
      enemies.push(e);
    }
  };

  // Add 3 bosses (W60 Armada) + 250 swarming enemies
  enemies.push(new Enemy('astral_sovereign', 960, 360, 60));
  enemies.push(new Enemy('orc_warlord', 320, 360, 60));
  enemies.push(new Enemy('crimson_dragon', 640, 120, 60));
  topUpSwarm();

  const handleMortarLand = (tx, ty, p) => {
    if (puddles.length < 18) {
      puddles.push(new AcidPuddle(tx, ty, p.puddleRadius || 70, 3.0, p.puddleDamage || 30, 'capybara'));
    }
  };

  const frameTimes = [];
  const dt = 1 / 60;

  // Warmup 20 frames for JIT
  for (let w = 0; w < 20; w++) {
    __simMs += 16.6;
    const grid = cs.buildSpatialGrid(enemies, 48);
    for (const e of enemies) {
      if (!e.active) continue;
      nearby.length = 0;
      cs.querySpatialGrid(grid, e.x, e.y, 48, nearby);
      e.applySeparation(nearby, dt);
    }
  }

  const heapBefore = process.memoryUsage().heapUsed;

  for (let f = 0; f < frames; f++) {
    const t0 = realPerf.now();
    topUpSwarm();

    for (let s = 0; s < speedSteps; s++) {
      __simMs += dt * 1000;

      // Auto-reload guardians so projectiles stay saturated
      for (const slot of core.slots) {
        if (slot.inputType === 'reload' && slot.ammo === 0 && !slot.isReloading) {
          slot.triggerReload(mockSound);
        }
      }

      core.update(
        dt, enemies, projectiles, mockParticles, mockSound, cs.floatingTexts,
        handleMortarLand, e => cs.killEnemy(e), (wk, d) => cs.recordDamage(wk, d)
      );

      const grid = cs.buildSpatialGrid(enemies, 48);
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.active) continue;
        e.update(dt, core.x, core.y, null, (en) => {
          if (enemyProjectiles.length < 40) {
            enemyProjectiles.push(new EnemyProjectile({
              x: en.x, y: en.y, targetX: core.x, targetY: core.y,
              speed: 260, damage: 10, kind: en.projectileKind || 'arrow'
            }));
          }
        });
        nearby.length = 0;
        cs.querySpatialGrid(grid, e.x, e.y, 48, nearby);
        e.applySeparation(nearby, dt);
      }
      cs.processHealerAuras(enemies, dt, grid);

      for (let i = 0; i < projectiles.length; i++) {
        projectiles[i].update(dt, handleMortarLand, enemies, projectiles, mockParticles);
      }
      for (let i = 0; i < enemyProjectiles.length; i++) {
        enemyProjectiles[i].update(dt, core, mockParticles, mockSound, null);
      }
      for (let i = puddles.length - 1; i >= 0; i--) {
        puddles[i].update(dt, enemies, cs);
        if (!puddles[i].active) puddles.splice(i, 1);
      }

      if (projectiles.length > 0) cs.processProjectiles(projectiles, enemies, grid);
      cs.processEnemyBaseCollisions(core, enemies, dt);

      // In-place compaction matching Game.js
      const compact = (arr) => {
        let w = 0;
        for (let i = 0; i < arr.length; i++) if (arr[i].active) arr[w++] = arr[i];
        arr.length = w;
      };
      compact(enemies);
      compact(projectiles);
      compact(enemyProjectiles);
      cs.update(dt);
    }

    frameTimes.push(realPerf.now() - t0);
  }

  const heapAfter = process.memoryUsage().heapUsed;
  const sorted = [...frameTimes].sort((a, b) => a - b);
  const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length;
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  const p99 = sorted[Math.floor(sorted.length * 0.99)];
  const max = sorted[sorted.length - 1];
  const heapDeltaMb = (heapAfter - heapBefore) / (1024 * 1024);

  return { avg, p95, p99, max, heapDeltaMb, activeProj: projectiles.length, activePuddles: puddles.length };
}

console.log('\n⚡ FLUFFY ARMAGEDDON — PERFORMANCE & STRESS BENCHMARK');
console.log('====================================================================');
console.log('Scenario: 250 active enemies + 3 Bosses + 10 Guardians @ 4× Speed (240 frames)\n');

const res = runStressBench({ frames: 240, speedSteps: 4, targetEnemies: 250 });

const avgOk = res.avg < 5.0;
const p99Ok = res.p99 < 14.0;
const memOk = res.heapDeltaMb < 25.0;

console.log(`  • Avg Simulation Time : ${res.avg.toFixed(2)} ms/frame  ${avgOk ? '✅ PASS (< 5.0 ms)' : '⚠️ WARN (>= 5.0 ms)'}`);
console.log(`  • P95 Frame Time      : ${res.p95.toFixed(2)} ms/frame`);
console.log(`  • P99 Spike Time      : ${res.p99.toFixed(2)} ms/frame  ${p99Ok ? '✅ PASS (< 14.0 ms)' : '⚠️ WARN (>= 14.0 ms)'}`);
console.log(`  • Max Spike           : ${res.max.toFixed(2)} ms/frame`);
console.log(`  • Heap Delta (240f)   : ${res.heapDeltaMb >= 0 ? '+' : ''}${res.heapDeltaMb.toFixed(2)} MB     ${memOk ? '✅ PASS (< 25 MB)' : '⚠️ WARN (High GC/Leak)'}`);
console.log(`  • Frame Budget Left   : ${Math.max(0, 16.67 - res.avg).toFixed(2)} ms remaining for Canvas 2D draw @ 60 FPS`);
console.log('====================================================================\n');

if (!avgOk || !p99Ok) {
  console.error('❌ Performance budget exceeded! Check hot loops.');
  process.exit(1);
}
