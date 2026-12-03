import { WeaponsData } from './config/WeaponsData.js';
import { GUARDIAN_PERKS } from './config/UpgradesData.js';
import { EnemiesData } from './config/EnemiesData.js';
import { SoundManager } from './core/SoundManager.js';
import { BaseCore } from './entities/BaseCore.js';
import { WeaponSlot } from './entities/WeaponSlot.js';
import { Enemy } from './entities/Enemy.js';
import { EnemyProjectile } from './entities/EnemyProjectile.js';
import { FloatingText } from './entities/FloatingText.js';
import { AcidPuddle } from './entities/AcidPuddle.js';
import { ParticleSystem } from './systems/ParticleSystem.js';
import { CombatSystem } from './systems/CombatSystem.js';
import { SpriteCache } from './systems/SpriteCache.js';
import { paintAnimalSprite, paintEnemySprite, getCustomEnemyFrameSize } from './config/PixelSprites.js';
import { GuardianArtworks } from './config/GuardianArtworks.js';
import { EnemyArtworks } from './config/EnemyArtworks.js';

/**
 * showcase.js — Focused Interactive Test Studio (4 Tabs, 1 Active at a Time)
 * Tab 1: Boss & Enemy Lab (Real Enemy + EnemyProjectile + BaseCore + ParticleSystem)
 * Tab 2: Guardian Skill Lab (1 Guardian at a time with dynamic Perks + real WeaponSlot)
 * Tab 3: Crystal Evolution Lab (Real BaseCore with live sliders)
 * Tab 4: Balance Tuner (Wave simulator)
 */

const soundManager = new SoundManager();
let sfxEnabled = true;
let activeTab = 'boss';

function maybePlay(sfxName) {
  if (!sfxEnabled) return;
  soundManager.init();
  soundManager.play(sfxName);
}

if (typeof window !== 'undefined') {
  const unlock = () => { if (sfxEnabled) soundManager.init(); };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

// ============================================================
// TAB 1: BOSS & ENEMY LAB (1280x720 real world coordinates)
// ============================================================
const BOSS_KEYS = ['astral_sovereign', 'demon_lord', 'crimson_dragon', 'orc_warlord'];
const ENEMY_KEYS = Object.keys(EnemiesData).filter(k => !BOSS_KEYS.includes(k));

const bossLab = {
  canvas: null,
  ctx: null,
  baseCore: null,
  particles: new ParticleSystem(),
  combatSystem: null,
  enemies: [],
  enemyProjectiles: [],
  selectedKey: 'astral_sovereign',
  selectedPhase: 1,
  speedMult: 1,
  paused: false,
  subject: null,
  bannerTitle: '',
  bannerSub: '',
  bannerTimer: 0,
  wipeResetTimer: 0,
  shakeTimer: 0,
  shakeIntensity: 0
};

function blBanner(title, sub = '', duration = 2.6) {
  bossLab.bannerTitle = title;
  bossLab.bannerSub = sub;
  bossLab.bannerTimer = duration;
}

function blShake(intensity = 8, duration = 0.45) {
  bossLab.shakeIntensity = Math.max(bossLab.shakeIntensity, intensity);
  bossLab.shakeTimer = Math.max(bossLab.shakeTimer, duration);
}

function blFireProjectile(enemy) {
  if (!enemy || !enemy.active || !bossLab.baseCore) return;
  const baseDmg = enemy.getEffectiveDamageToBase ? enemy.getEffectiveDamageToBase() : enemy.damageToBase;
  if (enemy.projectileKind === 'astral_orb') {
    const orbCount = enemy.astralOrbCount || (enemy.bossPhase >= 3 ? 3 : (enemy.bossPhase === 2 ? 2 : 1));
    const perpAngle = Math.atan2(bossLab.baseCore.y - enemy.y, bossLab.baseCore.x - enemy.x) + Math.PI / 2;
    for (let i = 0; i < orbCount; i++) {
      const offset = (i - (orbCount - 1) / 2) * 26;
      bossLab.enemyProjectiles.push(new EnemyProjectile({
        x: enemy.x + Math.cos(perpAngle) * offset,
        y: enemy.y + Math.sin(perpAngle) * offset,
        targetX: bossLab.baseCore.x,
        targetY: bossLab.baseCore.y,
        speed: (enemy.projectileSpeed || 285) - Math.abs(i - (orbCount - 1) / 2) * 18,
        damage: Math.max(1, Math.round(baseDmg * (orbCount === 1 ? 1.15 : 0.72))),
        color: '#38bdf8',
        kind: 'astral_orb',
        chillDuration: enemy.chillDuration || 2.8,
        stunDuration: i === 0 ? (enemy.stunSlotDuration || 2.2) : 0
      }));
    }
    bossLab.particles.addShockwave(enemy.x, enemy.y, 52, '#38bdf8', 0.38, 3);
    bossLab.particles.emitSparks(enemy.x, enemy.y, '#38bdf8', 16, 170);
    maybePlay('astral_orb_fire');
    return;
  }
  bossLab.enemyProjectiles.push(new EnemyProjectile({
    x: enemy.x,
    y: enemy.y,
    targetX: bossLab.baseCore.x,
    targetY: bossLab.baseCore.y,
    speed: enemy.projectileSpeed || 250,
    damage: baseDmg,
    color: enemy.color,
    kind: enemy.projectileKind || 'arrow',
    chillDuration: enemy.chillDuration || 0,
    stunDuration: enemy.stunSlotDuration || 0
  }));
}

function blSpawnMinion(typeKey, x, y) {
  if (bossLab.enemies.length > 42) return;
  const wave = bossLab.subject?.waveNumber || 40;
  const m = new Enemy(typeKey, x, y, wave);
  m.scrapValue = 0;
  m.isSummoned = true;
  bossLab.enemies.push(m);
  bossLab.particles.emitSparks(x, y, '#c084fc', 8, 120);
}

function blHandleEvent(evt) {
  if (!evt) return;
  const isDemon = evt.boss?.typeKey === 'demon_lord' || evt.theme === 'demon';
  const pColor = isDemon ? '#dc2626' : '#a855f7';
  const pAccent = isDemon ? '#fb923c' : '#38bdf8';
  const pSpark = isDemon ? '#fca5a5' : '#e879f9';

  if (evt.type === 'rift_blink') {
    bossLab.particles.addPortal(evt.fromX, evt.fromY + 4, 34, isDemon ? '#991b1b' : '#9333ea', isDemon ? '#f97316' : '#c084fc', 0.36);
    bossLab.particles.addShockwave(evt.fromX, evt.fromY, 54, pColor, 0.30, 3);
    bossLab.particles.emitSparks(evt.fromX, evt.fromY, pSpark, 10, 150);
    bossLab.particles.addPortal(evt.toX, evt.toY + 4, 38, pColor, pAccent, 0.42);
    bossLab.particles.addShockwave(evt.toX, evt.toY, 62, pAccent, 0.34, 3.5);
    bossLab.particles.emitSparks(evt.toX, evt.toY, pAccent, 14, 175);
    maybePlay('rift_blink');
  } else if (evt.type === 'void_gate') {
    bossLab.particles.addPortal(evt.x, evt.y + 4, 42, pColor, pAccent, 1.35);
    bossLab.particles.addShockwave(evt.x, evt.y, 68, pColor, 0.45, 3);
    bossLab.particles.emitSparks(evt.x, evt.y, pSpark, 14, 145);
    maybePlay('void_gate');
  } else if (evt.type === 'phase2_retreat') {
    blBanner('ราชันย์มิติเปิดประตูมิติ! (PHASE 2)', 'ถอยไปขอบสมรภูมิเรียกสมุน แล้วค่อยวาร์ปกลับเข้ามา', 3.0);
    maybePlay('void_gate');
    blShake(7, 0.55);
  } else if (evt.type === 'nova_charge_start') {
    const b = evt.boss;
    if (b) {
      bossLab.particles.addShockwave(b.x, b.y, 96, '#38bdf8', 0.7, 4);
      bossLab.particles.emitSparks(b.x, b.y, '#fde047', 20, 210);
    }
    blBanner('⚠️ ราชันย์มิติกำลังชาร์จลูกพลังงานดารา! (PHASE 3)', 'คลิกที่ลูกพลังงาน หรือกดปุ่ม "ทำลายลูกพลังงาน" เพื่อสะท้อนสตันบอส!', 3.6);
    maybePlay('nova_charge');
    blShake(9, 0.85);
  } else if (evt.type === 'nova_launch') {
    const b = evt.boss;
    if (!b || !b.active) return;
    const nova = new Enemy('astral_nova', b.x, b.y, b.waveNumber || 40);
    nova.maxHp = Math.max(800, Math.round(b.maxHp * 0.16));
    nova.hp = nova.maxHp;
    nova.ownerBoss = b;
    b._activeNovaRef = nova;
    bossLab.enemies.push(nova);
    bossLab.particles.addShockwave(b.x, b.y, 115, '#f472b6', 0.65, 4.5);
    bossLab.particles.emitExplosion(b.x, b.y, '#38bdf8', 24, 240);
    maybePlay('nova_launch');
    blShake(11, 0.5);
  }
}

function blRenderDynamicActions() {
  const wrap = document.getElementById('bl-dynamic-actions');
  if (!wrap) return;
  wrap.innerHTML = '';

  const key = bossLab.selectedKey;
  const def = EnemiesData[key];
  const isAstral = key === 'astral_sovereign';
  const isDemon = key === 'demon_lord';
  const hasProjectile = !!(def?.projectileKind || def?.attackRange || def?.throwRange);
  const hasBlink = !!(def?.blinkCooldown > 0);
  const hasSummon = isAstral || isDemon || key === 'imp_carrier';

  const addBtn = (label, cls, onClick) => {
    const btn = document.createElement('button');
    btn.className = `btn ${cls}`;
    btn.textContent = label;
    btn.addEventListener('click', onClick);
    wrap.appendChild(btn);
  };

  if (hasProjectile) {
    addBtn('☄️ ยิงสกิลทันที', 'primary', () => {
      const s = bossLab.subject;
      if (!s || !s.active) return;
      s.attackLunge = 10;
      blFireProjectile(s);
    });
  }

  if (hasBlink) {
    addBtn('🌀 บังคับวาร์ป (Rift Blink)', 'primary', () => {
      const s = bossLab.subject;
      if (!s || !s.active) return;
      const oldX = s.x, oldY = s.y;
      const ang = Math.atan2(s.y - 360, s.x - 640) + 1.35;
      s.x = Math.max(110, Math.min(1170, 640 + Math.cos(ang) * 280));
      s.y = Math.max(100, Math.min(620, 360 + Math.sin(ang) * 210));
      s.flashTimer = 0.14;
      blHandleEvent({ type: 'rift_blink', boss: s, fromX: oldX, fromY: oldY, toX: s.x, toY: s.y });
      if (isAstral) blFireProjectile(s);
    });
  }

  if (hasSummon) {
    addBtn(isDemon ? '🔥 เปิดประตูนรกเรียกสมุน' : '🕳️ เปิดประตูเรียกสมุน', isDemon ? 'danger' : 'primary', () => {
      const ang = Math.random() * Math.PI * 2;
      const gx = 640 + Math.cos(ang) * 255;
      const gy = 360 + Math.sin(ang) * 180;
      blHandleEvent({ type: 'void_gate', boss: bossLab.subject, x: gx, y: gy });
      if (isAstral) {
        blSpawnMinion('void_leech', gx - 14, gy);
        blSpawnMinion('astral_splitter', gx + 14, gy + 8);
      } else {
        blSpawnMinion('goblin_swarm', gx - 12, gy);
        blSpawnMinion('goblin_swarm', gx + 12, gy + 8);
      }
    });
  }

  if (isAstral) {
    addBtn('💥 ชาร์จ & ปล่อยลูกพลังงานดารา', 'danger', () => {
      const b = bossLab.subject;
      if (!b || !b.active) return;
      b.hp = Math.round(b.maxHp * 0.25);
      b.bossPhase = 3;
      b._enteredPhase2 = true;
      b._enteredPhase3 = true;
      b.astralMode = 'nova_charge';
      b.astralModeTimer = 1.8;
      b.astralChargeProgress = 0;
      const oldX = b.x, oldY = b.y;
      const ang = Math.atan2(b.y - 360, b.x - 640);
      b.x = Math.max(110, Math.min(1170, 640 + Math.cos(ang) * 440));
      b.y = Math.max(100, Math.min(620, 360 + Math.sin(ang) * 260));
      blHandleEvent({ type: 'rift_blink', boss: b, fromX: oldX, fromY: oldY, toX: b.x, toY: b.y });
      blHandleEvent({ type: 'nova_charge_start', boss: b });
    });

    addBtn('⚡ ทำลายลูกพลังงาน ➔ สะท้อนสตันบอส!', 'gold', () => {
      let nova = bossLab.enemies.find(e => e.active && e.isNovaOrb);
      const b = bossLab.subject;
      if (!b || !b.active) return;
      if (!nova) {
        nova = new Enemy('astral_nova', (b.x + 640) * 0.5, (b.y + 360) * 0.5, 40);
        nova.ownerBoss = b;
        b._activeNovaRef = nova;
        bossLab.enemies.push(nova);
      }
      bossLab.combatSystem.killEnemy(nova);
      blShake(10, 0.5);
      blBanner('⚡ สะท้อนพลังงานสำเร็จ!', 'ราชันย์มิติติดสตัน 4.5 วินาที + เปราะบาง + ถูกดึงเข้าระยะยิง!', 3.0);
    });
  }

  addBtn('💫 ติดสตัน (4.5 วิ)', 'gold', () => {
    for (const en of bossLab.enemies) {
      if (!en.active || en.isNovaOrb) continue;
      en.stunDuration = Math.max(en.stunDuration || 0, 4.5);
      bossLab.particles.addShockwave(en.x, en.y, en.isBoss ? 88 : 42, '#fde047', 0.5, 3.5);
      bossLab.particles.emitSparks(en.x, en.y, '#fef08a', 16, 175);
    }
    maybePlay('stun_zap');
  });

  addBtn('❄️ แช่แข็ง (Slow)', '', () => {
    for (const en of bossLab.enemies) {
      if (!en.active || en.isNovaOrb) continue;
      en.slowTimer = Math.max(en.slowTimer || 0, 4.0);
      en.slowMult = 0.5;
    }
  });

  addBtn('🟣 คำสาป (Hex)', '', () => {
    for (const en of bossLab.enemies) {
      if (!en.active || en.isNovaOrb) continue;
      en.applyDebuff(4.0, 0.7, 0.5, 1.4, 0.75, 0.8);
    }
  });

  addBtn('🔄 รีเซ็ตตัวนี้', '', () => blSpawnSubject(bossLab.selectedKey, bossLab.selectedPhase));
}

function blSpawnSubject(typeKey, phase = 1) {
  bossLab.selectedKey = typeKey;
  bossLab.selectedPhase = phase;
  bossLab.enemies = [];
  bossLab.enemyProjectiles = [];
  bossLab.particles.clear();
  if (bossLab.combatSystem) bossLab.combatSystem.floatingTexts = [];
  bossLab.wipeResetTimer = 0;
  if (bossLab.baseCore) bossLab.baseCore.hp = bossLab.baseCore.maxHp;

  const waveMap = { orc_warlord: 10, crimson_dragon: 20, demon_lord: 30, astral_sovereign: 40 };
  const wave = waveMap[typeKey] || 25;
  const startX = 640 + (EnemiesData[typeKey]?.isBoss ? 320 : 380);
  const startY = 340;
  const enemy = new Enemy(typeKey, startX, startY, wave);

  const hasPhases = typeKey === 'astral_sovereign' || typeKey === 'demon_lord';
  const phasePanel = document.getElementById('boss-phase-panel');
  if (phasePanel) phasePanel.style.display = hasPhases ? 'block' : 'none';

  if (hasPhases) {
    if (phase === 1) {
      enemy.hp = enemy.maxHp;
      enemy.bossPhase = 1;
    } else if (phase === 2) {
      enemy.hp = Math.round(enemy.maxHp * 0.55);
      enemy.bossPhase = 2;
      if (typeKey === 'astral_sovereign') enemy._enteredPhase2 = false;
      if (typeKey === 'demon_lord') enemy._demonEnteredP2 = false;
    } else {
      enemy.hp = Math.round(enemy.maxHp * 0.25);
      enemy.bossPhase = 3;
      if (typeKey === 'astral_sovereign') {
        enemy._enteredPhase2 = true;
        enemy._enteredPhase3 = false;
      }
      if (typeKey === 'demon_lord') {
        enemy._demonEnteredP2 = true;
        enemy._demonEnteredP3 = false;
      }
    }
  }

  bossLab.subject = enemy;
  bossLab.enemies.push(enemy);

  const def = EnemiesData[typeKey];
  const titleEl = document.getElementById('bl-title');
  const descEl = document.getElementById('bl-desc');
  if (titleEl) titleEl.textContent = `${def?.isBoss ? '👑 ' : '👹 '}${def?.name || typeKey}`;
  if (descEl) descEl.textContent = def?.desc || '';

  // Update active button styling
  document.querySelectorAll('#boss-roster .roster-btn, #enemy-roster .roster-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.key === typeKey);
  });
  document.querySelectorAll('#boss-phase-btns .btn').forEach(b => {
    b.classList.toggle('active', Number(b.dataset.phase) === phase);
  });

  blRenderDynamicActions();
  blBanner(`${def?.name || typeKey}${hasPhases ? ` — PHASE ${phase}` : ''}`, 'กดปุ่มด้านล่างเพื่อทดสอบสกิลหรือเอฟเฟกต์ทีละอย่าง', 2.0);
}

function initBossLab() {
  bossLab.canvas = document.getElementById('boss-lab-canvas');
  if (!bossLab.canvas) return;
  bossLab.ctx = bossLab.canvas.getContext('2d');

  bossLab.baseCore = new BaseCore(640, 360, 1500, 5);
  bossLab.baseCore.visualState = {
    hpLvl: 30,
    armorLvl: 15,
    speedLevel: 2,
    equippedRuneColors: ['#fbbf24', '#38bdf8', '#c084fc']
  };
  bossLab.baseCore.setupWeaponSlots(['duck', 'penguin', 'capybara', 'hamster', 'shiba'], 5, {}, false);

  bossLab.combatSystem = new CombatSystem(bossLab.particles, { play: (n) => maybePlay(n) }, 1.0);

  // Build Boss & Enemy rosters
  const bRoster = document.getElementById('boss-roster');
  const eRoster = document.getElementById('enemy-roster');
  BOSS_KEYS.forEach(k => {
    const btn = document.createElement('button');
    btn.className = 'roster-btn boss-tag';
    btn.dataset.key = k;
    btn.textContent = `👑 ${EnemiesData[k].name}`;
    btn.addEventListener('click', () => blSpawnSubject(k, 1));
    bRoster?.appendChild(btn);
  });
  ENEMY_KEYS.forEach(k => {
    const btn = document.createElement('button');
    btn.className = 'roster-btn';
    btn.dataset.key = k;
    btn.textContent = EnemiesData[k].name;
    btn.addEventListener('click', () => blSpawnSubject(k, 1));
    eRoster?.appendChild(btn);
  });

  // Phase buttons
  document.querySelectorAll('#boss-phase-btns .btn').forEach(btn => {
    btn.addEventListener('click', () => {
      blSpawnSubject(bossLab.selectedKey, Number(btn.dataset.phase));
    });
  });

  // Speed & Pause
  document.querySelectorAll('.bl-speed').forEach(btn => {
    btn.addEventListener('click', () => {
      bossLab.speedMult = Number(btn.dataset.speed) || 1;
      document.querySelectorAll('.bl-speed').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  const pauseBtn = document.getElementById('btn-bl-pause');
  pauseBtn?.addEventListener('click', () => {
    bossLab.paused = !bossLab.paused;
    pauseBtn.textContent = bossLab.paused ? '▶️ เล่นต่อ' : '⏸️ หยุด';
    pauseBtn.classList.toggle('active', bossLab.paused);
  });

  // Click on Nova Orb to shatter it manually
  bossLab.canvas.addEventListener('pointerdown', (e) => {
    const rect = bossLab.canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 1280;
    const my = ((e.clientY - rect.top) / rect.height) * 720;
    for (const en of bossLab.enemies) {
      if (en.active && en.isNovaOrb && Math.hypot(en.x - mx, en.y - my) <= en.radius + 26) {
        bossLab.combatSystem.killEnemy(en);
        blShake(9, 0.45);
        return;
      }
    }
  });

  blSpawnSubject('astral_sovereign', 1);
}

function updateAndDrawBossLab(rawDt, now) {
  const ctx = bossLab.ctx;
  if (!ctx || !bossLab.baseCore) return;
  const dt = bossLab.paused ? 0 : rawDt * bossLab.speedMult;

  if (bossLab.bannerTimer > 0) bossLab.bannerTimer -= rawDt;
  if (bossLab.shakeTimer > 0) bossLab.shakeTimer -= rawDt;

  if (dt > 0) {
    if (bossLab.baseCore.hp <= 0) {
      if (bossLab.wipeResetTimer <= 0) {
        bossLab.wipeResetTimer = 2.2;
        blShake(14, 0.8);
        blBanner('💥 วิหารคริสตัลถูกทำลาย!', 'รีเซ็ตคริสตัลอัตโนมัติใน 2 วินาที...', 2.2);
      } else {
        bossLab.wipeResetTimer -= rawDt;
        if (bossLab.wipeResetTimer <= 0) bossLab.baseCore.hp = bossLab.baseCore.maxHp;
      }
    }

    for (const en of bossLab.enemies) {
      if (!en.active) continue;
      en.update(
        dt,
        bossLab.baseCore.x,
        bossLab.baseCore.y,
        (type, x, y) => blSpawnMinion(type, x, y),
        (e) => blFireProjectile(e),
        (evt) => blHandleEvent(evt)
      );
    }

    for (const ep of bossLab.enemyProjectiles) {
      ep.update(dt, bossLab.baseCore, bossLab.particles, { play: (n) => maybePlay(n) }, (dmg) => {
        bossLab.combatSystem.pushFloatingText(new FloatingText(640 + (Math.random() - 0.5) * 24, 340, `-${dmg}`, '#ff3b68', 14, 0.8));
      });
    }
    bossLab.enemyProjectiles = bossLab.enemyProjectiles.filter(p => p.active);

    bossLab.combatSystem.processEnemyBaseCollisions(bossLab.baseCore, bossLab.enemies, dt);
    bossLab.enemies = bossLab.enemies.filter(e => e.active);
    bossLab.particles.update(dt);
    bossLab.combatSystem.update(dt);
  }

  // Update Pills
  const s = bossLab.subject;
  const pEl = document.getElementById('bl-phase-pill');
  const hEl = document.getElementById('bl-hp-pill');
  const mEl = document.getElementById('bl-minions-pill');
  if (pEl) pEl.textContent = s
    ? (s.stunDuration > 0
      ? `⚡ STUN (${s.stunDuration.toFixed(1)}s)`
      : (s.isBoss ? `P${s.bossPhase || 1}${s.patternLabel ? ' • ' + s.patternLabel : ''}` : 'กำลังเดิน/โจมตี'))
    : '-';
  if (hEl) hEl.textContent = `${Math.max(0, Math.round((bossLab.baseCore.hp / bossLab.baseCore.maxHp) * 100))}%`;
  if (mEl) mEl.textContent = String(Math.max(0, bossLab.enemies.length - (s && s.active ? 1 : 0)));

  // Render
  ctx.save();
  if (bossLab.shakeTimer > 0) {
    ctx.translate((Math.random() - 0.5) * bossLab.shakeIntensity, (Math.random() - 0.5) * bossLab.shakeIntensity);
  }

  ctx.fillStyle = '#0e091a';
  ctx.fillRect(0, 0, 1280, 720);

  ctx.strokeStyle = 'rgba(139, 92, 246, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= 1280; x += 64) { ctx.moveTo(x, 0); ctx.lineTo(x, 720); }
  for (let y = 0; y <= 720; y += 64) { ctx.moveTo(0, y); ctx.lineTo(1280, y); }
  ctx.stroke();

  [215, 340, 445].forEach((r, idx) => {
    ctx.strokeStyle = idx === 2 ? 'rgba(244, 114, 182, 0.18)' : 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(640, 360, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Draw ground-plane cracks, craters & dimensional portals STRICTLY UNDER characters & enemies!
  bossLab.particles.drawGroundCracks(ctx);

  bossLab.baseCore.draw(ctx);

  const sorted = [...bossLab.enemies].sort((a, b) => a.y - b.y);
  for (const en of sorted) en.draw(ctx, now, true);
  for (const ep of bossLab.enemyProjectiles) ep.draw(ctx);
  bossLab.particles.draw(ctx);
  bossLab.combatSystem.draw(ctx);

  if (bossLab.bannerTimer > 0 && bossLab.bannerTitle) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, bossLab.bannerTimer * 1.8);
    ctx.fillStyle = 'rgba(15, 8, 30, 0.88)';
    ctx.fillRect(260, 18, 760, 60);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(260, 18, 760, 60);
    ctx.font = 'bold 19px "Kanit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef08a';
    ctx.fillText(bossLab.bannerTitle, 640, 43);
    if (bossLab.bannerSub) {
      ctx.font = '600 13.5px "Kanit", sans-serif';
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(bossLab.bannerSub, 640, 64);
    }
    ctx.restore();
  }

  ctx.restore();
}

// ============================================================
// TAB 2: GUARDIAN SKILL LAB (1 Guardian at a time, dynamic Perks)
// ============================================================
const GUARDIAN_KEYS = Object.keys(WeaponsData);

const guardianLab = {
  canvas: null,
  ctx: null,
  selectedKey: 'duck',
  selectedPerks: new Set(),
  targetMode: 'dummy',
  speedMult: 1,
  visualState: 'idle',
  autoFire: true,
  slot: null,
  baseCore: null,
  enemies: [],
  projectiles: [],
  puddles: [],
  particles: new ParticleSystem(),
  combatSystem: null,
  totalDamage: 0,
  autoSkillTimer: 0
};

function glSpawnTargets() {
  guardianLab.enemies = [];
  const mode = guardianLab.targetMode;
  const cx = 640, cy = 270;

  const makeTarget = (type, x, y, hpMult = 6) => {
    const e = new Enemy(type, x, y, 20);
    e.maxHp = Math.round(e.maxHp * hpMult);
    e.hp = e.maxHp;
    e.baseX = x;
    e.baseY = y;
    e.phaseSeed = Math.random() * 6.28;
    guardianLab.enemies.push(e);
  };

  if (mode === 'dummy') {
    makeTarget('shield_orc', cx, cy, 12);
  } else if (mode === 'swarm') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = 60 + (i % 2) * 55;
      makeTarget('goblin_swarm', cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.75, 4);
    }
  } else if (mode === 'armor') {
    makeTarget('armored_golem', cx - 60, cy - 55, 8);
    makeTarget('armored_golem', cx + 45, cy, 8);
    makeTarget('shield_orc', cx - 35, cy + 65, 8);
  } else if (mode === 'shield') {
    makeTarget('skeleton_mage', cx - 50, cy - 60, 7);
    makeTarget('void_warlock', cx + 50, cy, 7);
    makeTarget('mirror_knight', cx - 40, cy + 65, 7);
  }
}

function glSelectGuardian(key) {
  guardianLab.selectedKey = key;
  guardianLab.selectedPerks = new Set();
  guardianLab.projectiles = [];
  guardianLab.puddles = [];
  guardianLab.particles.clear();
  guardianLab.totalDamage = 0;
  if (guardianLab.combatSystem) guardianLab.combatSystem.floatingTexts = [];

  glRebuildSlot();
  glRenderPerkList();
  glSpawnTargets();

  const def = WeaponsData[key];
  const titleEl = document.getElementById('gl-title');
  const descEl = document.getElementById('gl-desc');
  if (titleEl) titleEl.textContent = `${def?.icon || '🐾'} ${def?.name || key}`;
  if (descEl) descEl.textContent = def?.desc || '';

  document.querySelectorAll('#guardian-roster .roster-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.key === key);
  });

  const uniBtn = document.getElementById('btn-gl-unicorn-hold');
  if (uniBtn) uniBtn.style.display = key === 'unicorn' ? 'inline-block' : 'none';
}

function glRebuildSlot() {
  const key = guardianLab.selectedKey;
  const perksArr = [...guardianLab.selectedPerks];
  const upgrades = {
    perks: perksArr,
    damage_mult: 2.0,
    dmg_lvl: 5,
    fr_lvl: 3,
    ammo_lvl: 3,
    rld_lvl: 3
  };
  const slot = new WeaponSlot(0, key, upgrades, false);
  slot.x = 220;
  slot.y = 270;
  slot.def = { ...slot.def, range: 780 };
  slot.perks = new Set(perksArr);
  if (slot.inputType === 'hold') {
    const baseMax = slot.def.maxChargeTime || 2.0;
    slot.maxChargeTime = slot.hasPerk('quick') ? Math.max(0.6, baseMax * 0.55) : baseMax;
  }
  guardianLab.slot = slot;
}

function glRenderPerkList() {
  const wrap = document.getElementById('guardian-perk-list');
  if (!wrap) return;
  wrap.innerHTML = '';
  const perks = GUARDIAN_PERKS[guardianLab.selectedKey] || [];
  perks.forEach(p => {
    const lbl = document.createElement('label');
    lbl.className = 'perk-item';
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.checked = guardianLab.selectedPerks.has(p.id);
    chk.addEventListener('change', () => {
      if (chk.checked) guardianLab.selectedPerks.add(p.id);
      else guardianLab.selectedPerks.delete(p.id);
      glRebuildSlot();
    });
    const txt = document.createElement('div');
    txt.innerHTML = `<b>${p.name}</b><span>${p.desc}</span>`;
    lbl.appendChild(chk);
    lbl.appendChild(txt);
    wrap.appendChild(lbl);
  });
}

function glTriggerSkillNow() {
  const slot = guardianLab.slot;
  if (!slot) return;
  const sfxProxy = { play: (n) => maybePlay(n) };
  const onMortarLand = (tx, ty, p) => {
    const pd = new AcidPuddle(tx, ty, p.puddleRadius || 54, p.puddleDuration || 4.0, p.puddleDamage || 25, p.ownerKey || 'capybara');
    pd.healingSteam = !!p.healingSteam;
    guardianLab.puddles.push(pd);
    guardianLab.particles.emitExplosion(tx, ty, '#fb923c', 16, 140);
    maybePlay('explosion');
  };
  const onKill = (e) => guardianLab.combatSystem.killEnemy(e);
  const onDmg = (wKey, amt) => { guardianLab.totalDamage += Math.round(amt || 0); };

  if (slot.inputType === 'reload') {
    slot.ammo = slot.maxAmmo;
    slot.isReloading = false;
    slot.fireTimer = 0;
    slot.update(0.05, guardianLab.enemies, guardianLab.projectiles, guardianLab.particles, sfxProxy, guardianLab.combatSystem.floatingTexts, onMortarLand, onKill, guardianLab.baseCore, null, onDmg);
  } else if (slot.inputType === 'hold') {
    slot.cooldownTimer = 0;
    slot.isCharging = true;
    slot.chargeTime = slot.maxChargeTime;
    slot.triggerRelease({
      baseCore: guardianLab.baseCore,
      enemies: guardianLab.enemies,
      projectiles: guardianLab.projectiles,
      particles: guardianLab.particles,
      soundManager: sfxProxy,
      floatingTexts: guardianLab.combatSystem.floatingTexts,
      onEnemyKill: onKill
    });
  } else {
    slot.activeTimer = 0;
    slot.cooldownTimer = 0;
    if (slot.inputType === 'aim') {
      slot.charges = Math.max(1, slot.maxCharges || 1);
      const t = guardianLab.enemies.find(e => e.active);
      slot.reticleX = t ? t.x : 640;
      slot.reticleY = t ? t.y : 270;
    }
    if (slot.inputType === 'mash') {
      slot.hype = 100;
    }
    slot.triggerPress({
      baseCore: guardianLab.baseCore,
      enemies: guardianLab.enemies,
      projectiles: guardianLab.projectiles,
      particles: guardianLab.particles,
      soundManager: sfxProxy,
      floatingTexts: guardianLab.combatSystem.floatingTexts,
      onEnemyKill: onKill,
      onMortarLand
    });
  }
}

function initGuardianLab() {
  guardianLab.canvas = document.getElementById('guardian-lab-canvas');
  if (!guardianLab.canvas) return;
  guardianLab.ctx = guardianLab.canvas.getContext('2d');

  guardianLab.baseCore = new BaseCore(220, 270, 2000, 10);

  guardianLab.combatSystem = new CombatSystem(guardianLab.particles, { play: (n) => maybePlay(n) }, 1.0);
  const origRecord = guardianLab.combatSystem.recordDamage.bind(guardianLab.combatSystem);
  guardianLab.combatSystem.recordDamage = (wKey, amt) => {
    origRecord(wKey, amt);
    guardianLab.totalDamage += Math.round(amt || 0);
  };

  // Build 10-guardian roster
  const roster = document.getElementById('guardian-roster');
  GUARDIAN_KEYS.forEach(k => {
    const def = WeaponsData[k];
    const btn = document.createElement('button');
    btn.className = 'roster-btn';
    btn.dataset.key = k;
    btn.textContent = `${def.icon || '🐾'} ${def.name.split(' ')[0]}`;
    btn.title = def.name;
    btn.addEventListener('click', () => glSelectGuardian(k));
    roster?.appendChild(btn);
  });

  // Target mode buttons
  document.querySelectorAll('.gl-target').forEach(btn => {
    btn.addEventListener('click', () => {
      guardianLab.targetMode = btn.dataset.target;
      document.querySelectorAll('.gl-target').forEach(b => b.classList.toggle('active', b === btn));
      glSpawnTargets();
    });
  });

  // Speed & State buttons
  document.querySelectorAll('.gl-speed').forEach(btn => {
    btn.addEventListener('click', () => {
      guardianLab.speedMult = Number(btn.dataset.speed) || 1;
      document.querySelectorAll('.gl-speed').forEach(b => b.classList.toggle('active', b === btn));
    });
  });
  document.querySelectorAll('.gl-state').forEach(btn => {
    btn.addEventListener('click', () => {
      guardianLab.visualState = btn.dataset.state;
      document.querySelectorAll('.gl-state').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('chk-gl-autofire')?.addEventListener('change', (e) => {
    guardianLab.autoFire = !!e.target.checked;
  });
  document.getElementById('btn-gl-fire')?.addEventListener('click', glTriggerSkillNow);
  document.getElementById('btn-gl-respawn')?.addEventListener('click', () => {
    guardianLab.totalDamage = 0;
    guardianLab.projectiles = [];
    guardianLab.puddles = [];
    glSpawnTargets();
  });

  // Unicorn Hold-to-Charge button
  const uniBtn = document.getElementById('btn-gl-unicorn-hold');
  if (uniBtn) {
    uniBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!guardianLab.slot || guardianLab.slot.inputType !== 'hold') return;
      guardianLab.slot.cooldownTimer = 0;
      guardianLab.slot.triggerPress({
        baseCore: guardianLab.baseCore,
        enemies: guardianLab.enemies,
        particles: guardianLab.particles,
        soundManager: { play: (n) => maybePlay(n) }
      });
    });
    const rel = () => {
      if (!guardianLab.slot || !guardianLab.slot.isCharging) return;
      guardianLab.slot.triggerRelease({
        baseCore: guardianLab.baseCore,
        enemies: guardianLab.enemies,
        projectiles: guardianLab.projectiles,
        particles: guardianLab.particles,
        soundManager: { play: (n) => maybePlay(n) },
        floatingTexts: guardianLab.combatSystem.floatingTexts,
        onEnemyKill: (en) => guardianLab.combatSystem.killEnemy(en)
      });
    };
    uniBtn.addEventListener('pointerup', rel);
    uniBtn.addEventListener('pointerleave', rel);
  }

  // Click canvas to spawn a fresh enemy right where clicked
  guardianLab.canvas.addEventListener('pointerdown', (e) => {
    const rect = guardianLab.canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * 960;
    const my = ((e.clientY - rect.top) / rect.height) * 540;
    const en = new Enemy('shield_orc', mx, my, 18);
    en.maxHp *= 5;
    en.hp = en.maxHp;
    en.baseX = mx;
    en.baseY = my;
    en.phaseSeed = Math.random() * 6.28;
    guardianLab.enemies.push(en);
  });

  glSelectGuardian('duck');
}

function updateAndDrawGuardianLab(rawDt, now) {
  const ctx = guardianLab.ctx;
  if (!ctx || !guardianLab.slot) return;
  const dt = rawDt * guardianLab.speedMult;
  const slot = guardianLab.slot;

  // Respawn targets automatically if all defeated
  if (!guardianLab.enemies.some(e => e.active)) {
    glSpawnTargets();
  }

  // Gentle target bobbing & status timers
  for (const e of guardianLab.enemies) {
    if (!e.active) continue;
    if (e.flashTimer > 0) e.flashTimer -= dt;
    if (e.slowTimer > 0) e.slowTimer -= dt;
    if (e.debuffTimer > 0) e.debuffTimer -= dt;
    if (e.stunDuration > 0) {
      e.stunDuration -= dt;
    } else {
      const t = now * 0.002 + (e.phaseSeed || 0);
      e.x = (e.baseX ?? e.x) + Math.sin(t) * 14;
      e.y = (e.baseY ?? e.y) + Math.cos(t * 0.85) * 10;
    }
    e.angleToBase = Math.atan2(slot.y - e.y, slot.x - e.x);
  }

  // Apply chosen visual state override
  if (guardianLab.visualState === 'reloading') {
    slot.isReloading = true;
    slot.reloadTimer = Math.max(0.2, slot.reloadDuration * 0.5);
    slot.empLockedTimer = 0;
  } else if (guardianLab.visualState === 'hungry') {
    slot.isReloading = false;
    slot.ammo = 0;
    slot.empLockedTimer = 0;
  } else if (guardianLab.visualState === 'silenced') {
    slot.empLockedTimer = 1.5;
  } else {
    slot.empLockedTimer = 0;
    if (slot.inputType === 'reload' && slot.ammo <= 0 && !slot.isReloading) {
      slot.ammo = slot.maxAmmo;
    }
  }

  const sfxProxy = { play: (n) => maybePlay(n) };
  const onMortarLand = (tx, ty, p) => {
    const pd = new AcidPuddle(tx, ty, p.puddleRadius || 54, p.puddleDuration || 4.0, p.puddleDamage || 25, p.ownerKey || 'capybara');
    pd.healingSteam = !!p.healingSteam;
    guardianLab.puddles.push(pd);
    guardianLab.particles.emitExplosion(tx, ty, '#fb923c', 16, 140);
    maybePlay('explosion');
  };
  const onKill = (e) => guardianLab.combatSystem.killEnemy(e);
  const onDmg = (wKey, amt) => { guardianLab.totalDamage += Math.round(amt || 0); };

  if (guardianLab.visualState === 'idle') {
    if (guardianLab.autoFire) {
      if (slot.inputType === 'reload') {
        slot.update(dt, guardianLab.enemies, guardianLab.projectiles, guardianLab.particles, sfxProxy, guardianLab.combatSystem.floatingTexts, onMortarLand, onKill, guardianLab.baseCore, null, onDmg);
      } else {
        slot.update(dt, guardianLab.enemies, guardianLab.projectiles, guardianLab.particles, sfxProxy, guardianLab.combatSystem.floatingTexts, onMortarLand, onKill, guardianLab.baseCore, null, onDmg);
        guardianLab.autoSkillTimer -= dt;
        if (guardianLab.autoSkillTimer <= 0 && !slot.isCharging) {
          guardianLab.autoSkillTimer = slot.inputType === 'mash' ? 0.55 : 2.2;
          glTriggerSkillNow();
        }
      }
    } else if (slot.isCharging) {
      slot.update(dt, guardianLab.enemies, guardianLab.projectiles, guardianLab.particles, sfxProxy, guardianLab.combatSystem.floatingTexts, onMortarLand, onKill, guardianLab.baseCore, null, onDmg);
    }
  }

  for (const p of guardianLab.projectiles) {
    p.update(dt, onMortarLand, guardianLab.enemies, guardianLab.projectiles, guardianLab.particles);
  }
  for (let i = guardianLab.puddles.length - 1; i >= 0; i--) {
    guardianLab.puddles[i].update(dt, guardianLab.enemies, guardianLab.combatSystem);
    if (!guardianLab.puddles[i].active) guardianLab.puddles.splice(i, 1);
  }

  guardianLab.combatSystem.processProjectiles(guardianLab.projectiles, guardianLab.enemies);
  guardianLab.projectiles = guardianLab.projectiles.filter(p => p.active);
  guardianLab.enemies = guardianLab.enemies.filter(e => e.active);
  guardianLab.particles.update(dt);
  guardianLab.combatSystem.update(dt);

  // Update pills
  const dmgEl = document.getElementById('gl-dmg-pill');
  const enEl = document.getElementById('gl-enemies-pill');
  if (dmgEl) dmgEl.textContent = guardianLab.totalDamage.toLocaleString();
  if (enEl) enEl.textContent = String(guardianLab.enemies.length);

  // Render
  ctx.fillStyle = '#0e091a';
  ctx.fillRect(0, 0, 960, 540);
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.11)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= 960; x += 48) { ctx.moveTo(x, 0); ctx.lineTo(x, 540); }
  for (let y = 0; y <= 540; y += 48) { ctx.moveTo(0, y); ctx.lineTo(960, y); }
  ctx.stroke();

  // Pedestal ring under guardian
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(slot.x, slot.y, 44, 0, Math.PI * 2);
  ctx.stroke();

  // Ground-plane VFX strictly underneath characters & enemies!
  guardianLab.particles.drawGroundCracks(ctx);
  if (slot.drawGroundEffects) {
    slot.drawGroundEffects(ctx, now, slot.x, slot.y);
  }
  for (const pd of guardianLab.puddles) pd.draw(ctx);
  for (const en of guardianLab.enemies) en.draw(ctx, now, true);
  slot.draw(ctx, now);
  for (const p of guardianLab.projectiles) p.draw(ctx);
  guardianLab.particles.draw(ctx);
  guardianLab.combatSystem.draw(ctx);
}

// ============================================================
// TAB 3: CRYSTAL EVOLUTION LAB (Dynamic Real BaseCore Sliders)
// ============================================================
const RUNE_SAMPLE_COLORS = ['#fbbf24', '#38bdf8', '#f472b6', '#4ade80', '#c084fc'];

const crystalLab = {
  canvas: null,
  ctx: null,
  baseCore: null,
  hpLvl: 0,
  armorLvl: 0,
  speedLevel: 1,
  runeCount: 0,
  hpPct: 100,
  slotCount: 5
};

function clSyncCore() {
  const weapons = GUARDIAN_KEYS.slice(0, crystalLab.slotCount);
  const core = new BaseCore(480, 285, 1000, crystalLab.armorLvl);
  core.hp = Math.round(core.maxHp * (crystalLab.hpPct / 100));
  core.visualState = {
    hpLvl: crystalLab.hpLvl,
    armorLvl: crystalLab.armorLvl,
    speedLevel: crystalLab.speedLevel,
    equippedRuneColors: RUNE_SAMPLE_COLORS.slice(0, crystalLab.runeCount)
  };
  if (weapons.length > 0) {
    core.setupWeaponSlots(weapons, weapons.length, {}, false);
  }
  crystalLab.baseCore = core;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('cl-hp-lvl-val', String(crystalLab.hpLvl));
  setTxt('cl-armor-lvl-val', String(crystalLab.armorLvl));
  setTxt('cl-speed-val', `${crystalLab.speedLevel}×`);
  setTxt('cl-runes-val', String(crystalLab.runeCount));
  setTxt('cl-hp-pct-val', `${crystalLab.hpPct}%`);
  setTxt('cl-slots-val', String(crystalLab.slotCount));
}

function initCrystalLab() {
  crystalLab.canvas = document.getElementById('crystal-lab-canvas');
  if (!crystalLab.canvas) return;
  crystalLab.ctx = crystalLab.canvas.getContext('2d');

  const bindRange = (id, prop) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', () => {
      crystalLab[prop] = Number(el.value);
      clSyncCore();
    });
  };
  bindRange('cl-hp-lvl', 'hpLvl');
  bindRange('cl-armor-lvl', 'armorLvl');
  bindRange('cl-speed', 'speedLevel');
  bindRange('cl-runes', 'runeCount');
  bindRange('cl-hp-pct', 'hpPct');
  bindRange('cl-slots', 'slotCount');

  const applyPreset = (hpLvl, armorLvl, speedLevel, runeCount, hpPct, slotCount) => {
    Object.assign(crystalLab, { hpLvl, armorLvl, speedLevel, runeCount, hpPct, slotCount });
    document.getElementById('cl-hp-lvl').value = hpLvl;
    document.getElementById('cl-armor-lvl').value = armorLvl;
    document.getElementById('cl-speed').value = speedLevel;
    document.getElementById('cl-runes').value = runeCount;
    document.getElementById('cl-hp-pct').value = hpPct;
    document.getElementById('cl-slots').value = slotCount;
    clSyncCore();
  };

  document.getElementById('btn-cl-lv0')?.addEventListener('click', () => applyPreset(0, 0, 1, 0, 100, 0));
  document.getElementById('btn-cl-mid')?.addEventListener('click', () => applyPreset(15, 15, 3, 3, 100, 5));
  document.getElementById('btn-cl-max')?.addEventListener('click', () => applyPreset(30, 30, 4, 3, 100, 10));
  document.getElementById('btn-cl-crit')?.addEventListener('click', () => applyPreset(15, 15, 2, 2, 20, 5));

  clSyncCore();
}

function updateAndDrawCrystalLab(now) {
  const ctx = crystalLab.ctx;
  if (!ctx || !crystalLab.baseCore) return;
  ctx.fillStyle = '#0e091a';
  ctx.fillRect(0, 0, 960, 540);

  // Subtle marble sanctuary halo
  const bg = ctx.createRadialGradient(480, 285, 24, 480, 285, 250);
  bg.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
  bg.addColorStop(0.6, 'rgba(139, 92, 246, 0.08)');
  bg.addColorStop(1, 'rgba(14, 9, 26, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 960, 540);

  ctx.save();
  ctx.translate(480, 285);
  ctx.scale(1.55, 1.55);
  ctx.translate(-480, -285);
  crystalLab.baseCore.draw(ctx);
  ctx.restore();
}

// ============================================================
// TAB 4: ARTWORK & PIXEL GALLERY (Side-by-side Watercolor + Live Pixel)
// ============================================================
const gallery = {
  filter: 'all',
  zoom: 1.5,
  hitFlash: false,
  items: []
};

function initGallery() {
  const grid = document.getElementById('gallery-grid');
  if (!grid) return;

  const entries = [
    ...GUARDIAN_KEYS.map(k => ({
      kind: 'guardian',
      key: k,
      name: WeaponsData[k]?.name || k,
      badge: 'ผู้พิทักษ์',
      art: GuardianArtworks?.[k] || null
    })),
    ...BOSS_KEYS.map(k => ({
      kind: 'boss',
      key: k,
      name: EnemiesData[k]?.name || k,
      badge: 'บอส',
      art: EnemyArtworks?.[k] || null
    })),
    ...ENEMY_KEYS.map(k => ({
      kind: 'enemy',
      key: k,
      name: EnemiesData[k]?.name || k,
      badge: 'ศัตรู',
      art: EnemyArtworks?.[k] || null
    }))
  ];

  grid.innerHTML = '';
  gallery.items = [];

  entries.forEach(item => {
    const card = document.createElement('div');
    card.className = `gal-card${item.kind === 'boss' ? ' is-boss' : ''}`;
    card.dataset.kind = item.kind;

    const artHtml = item.art
      ? `<img src="${item.art}" alt="${item.name}" loading="lazy" />`
      : `<span style="font-size:11px;color:#64748b;">ยังไม่มีภาพวาด</span>`;

    card.innerHTML = `
      <div class="gal-head">
        <b>${item.name}</b>
        <span>${item.badge}</span>
      </div>
      <div class="gal-pair">
        <div class="gal-box art-box" title="คลิกเพื่อขยายดูภาพเต็ม">
          ${artHtml}
          <span class="gal-tag">ภาพวาด (คลิกขยาย)</span>
        </div>
        <div class="gal-box">
          <canvas width="140" height="200"></canvas>
          <span class="gal-tag">Pixel</span>
        </div>
      </div>
    `;

    const artBox = card.querySelector('.art-box');
    if (artBox && item.art) {
      artBox.addEventListener('click', () => {
        const lb = document.getElementById('gal-lightbox');
        const lbImg = document.getElementById('gal-lb-img');
        const lbTitle = document.getElementById('gal-lb-title');
        if (lb && lbImg && lbTitle) {
          lbTitle.textContent = `${item.name} (${item.badge})`;
          lbImg.src = item.art;
          lb.classList.add('open');
        }
      });
    }

    const canvas = card.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    grid.appendChild(card);
    gallery.items.push({ ...item, card, canvas, ctx });
  });

  const applyFilter = () => {
    gallery.items.forEach(it => {
      const show = gallery.filter === 'all' || it.kind === gallery.filter;
      it.card.style.display = show ? 'flex' : 'none';
    });
  };

  document.querySelectorAll('.gal-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      gallery.filter = btn.dataset.filter;
      document.querySelectorAll('.gal-filter').forEach(b => b.classList.toggle('active', b === btn));
      applyFilter();
    });
  });

  document.querySelectorAll('.gal-zoom').forEach(btn => {
    btn.addEventListener('click', () => {
      gallery.zoom = Number(btn.dataset.zoom) || 1.5;
      document.querySelectorAll('.gal-zoom').forEach(b => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('chk-gal-flash')?.addEventListener('change', (e) => {
    gallery.hitFlash = !!e.target.checked;
  });

  document.getElementById('gal-lightbox')?.addEventListener('click', (e) => {
    e.currentTarget.classList.remove('open');
  });
}

function updateAndDrawGallery(now) {
  const isFlash = gallery.hitFlash && Math.sin(now * 0.015) > 0;
  for (const it of gallery.items) {
    if (it.card.style.display === 'none') continue;
    const { ctx, canvas, kind, key } = it;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const enemySz = kind === 'guardian' ? 64 : (getCustomEnemyFrameSize(key) || 64);
    const entry = kind === 'guardian'
      ? SpriteCache.getOrBakePixel(`gal:animal64:${key}`, 32, 4, (c, ph) => paintAnimalSprite(c, key, ph))
      : SpriteCache.getOrBakePixel(`gal:enemy${enemySz}:${key}`, enemySz / 2, 4, (c, ph) => paintEnemySprite(c, key, ph, 1, enemySz));

    if (entry) {
      const frameIdx = Math.floor(now * 0.006) % entry.frames.length;
      const baseScale = enemySz >= 96 ? (86 / enemySz) : 1.0;
      const scale = baseScale * gallery.zoom;
      ctx.save();
      ctx.translate(canvas.width / 2, canvas.height / 2 + 4);
      SpriteCache.drawPixelFrame(ctx, entry, frameIdx, isFlash, 0, 0, scale);
      ctx.restore();
    }
  }
}

// ============================================================
// MAIN LOOP (Renders ONLY the active tab!)
// ============================================================
let lastTime = performance.now();
function animate(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  try {
    if (activeTab === 'boss') {
      updateAndDrawBossLab(dt, now);
    } else if (activeTab === 'guardian') {
      updateAndDrawGuardianLab(dt, now);
    } else if (activeTab === 'crystal') {
      updateAndDrawCrystalLab(now);
    } else if (activeTab === 'gallery') {
      updateAndDrawGallery(now);
    }
  } catch (err) {
    console.error('Showcase render error:', err);
  }

  requestAnimationFrame(animate);
}

window.addEventListener('DOMContentLoaded', () => {
  // Bind Top Navigation Tabs
  document.querySelectorAll('#main-tabs .nav-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.tab;
      document.querySelectorAll('#main-tabs .nav-tab').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.toggle('active', p.id === `tab-${activeTab}`));
    });
  });

  document.getElementById('chk-enable-sfx')?.addEventListener('change', (e) => {
    sfxEnabled = !!e.target.checked;
  });

  initBossLab();
  initGuardianLab();
  initCrystalLab();
  initGallery();
  requestAnimationFrame(animate);
});
