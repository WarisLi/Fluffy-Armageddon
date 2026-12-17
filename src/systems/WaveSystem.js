import { Enemy } from '../entities/Enemy.js';
import { GameConfig } from '../config/GameConfig.js';
import { BalanceConfig } from '../config/BalanceConfig.js';

/**
 * WaveSystem.js
 * Controls wave pacing, army formations, and Boss encounters (driven by BalanceConfig)
 */
export class WaveSystem {
  constructor(soundManager, onWaveStart, onBossWarning, onWaveClear = null) {
    this.soundManager = soundManager;
    this.onWaveStart = onWaveStart;
    this.onBossWarning = onBossWarning;
    this.onWaveClear = onWaveClear;

    this.currentWave = 1;
    this.isWaveActive = false;
    this.squadQueue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 2.4;
    this.intermissionTimer = 0;
    this.isIntermission = false;
    this.waveElapsed = 0;
    this.expectedWaveDuration = 10;
    this.maxActiveEnemies = BalanceConfig.waveSpawning.maxActiveEnemies;
  }

  startNewGame() {
    this.currentWave = 1;
    this.isWaveActive = false;
    this.isIntermission = false;
    this.prepareWave(this.currentWave);
  }

  prepareWave(waveNumber) {
    const ws = BalanceConfig.waveSpawning;
    this.currentWave = waveNumber;
    this.isWaveActive = true;
    this.isIntermission = false;
    this.squadQueue = [];

    const isBossWave = (waveNumber % 10 === 0);
    const isSpecialWave = !isBossWave && (waveNumber % 10 === 5);

    if (isBossWave) {
      if (this.onBossWarning) this.onBossWarning(waveNumber);
      if (this.soundManager) {
        this.soundManager.play('boss_warning');
        if (this.soundManager.setBgmMode) this.soundManager.setBgmMode('boss');
      }
      this._generateBossWave(waveNumber);
    } else if (isSpecialWave) {
      const theme = this._generateSpecialFiveWave(waveNumber);
      if (this.onWaveStart) this.onWaveStart(waveNumber, theme);
      if (this.soundManager && this.soundManager.setBgmMode) this.soundManager.setBgmMode('battle');
    } else {
      if (this.onWaveStart) this.onWaveStart(waveNumber, null);
      if (this.soundManager && this.soundManager.setBgmMode) this.soundManager.setBgmMode('battle');
      this._generateStandardWave(waveNumber);
    }

    // Time between incoming marching squads
    this.spawnInterval = Math.max(ws.minSquadInterval, ws.squadIntervalBase - waveNumber * ws.squadIntervalStep);
    this.spawnTimer = this.spawnInterval * 0.85; // First squad enters promptly!

    // Estimate wave pacing duration for steady time-based HUD progress (pauses near next wave until cleared)
    let estSpawnSec = 0;
    for (let i = 0; i < this.squadQueue.length; i++) {
      const sq = this.squadQueue[i];
      estSpawnSec += (sq.count <= 2)
        ? Math.min(0.32, this.spawnInterval * 0.25)
        : this.spawnInterval;
    }
    this.waveElapsed = 0;
    this.expectedWaveDuration = Math.max(4.5, estSpawnSec + (isBossWave ? 12.0 : 5.0));
  }

  /**
   * Returns 0..1 steady time-based progress within the current wave.
   * Glides smoothly up to 0.86 (just before the next wave node) and holds there
   * until all enemies are defeated, then advances to 1.0 (next wave).
   */
  getWaveProgress() {
    if (this.isIntermission) return 1;
    const dur = Math.max(1, this.expectedWaveDuration || 10);
    return Math.max(0, Math.min(0.86, this.waveElapsed / dur));
  }

  _enqueueSquad(typeKey, count, formation = 'line', side = -1, escortType = null, escortCount = 0) {
    this.squadQueue.push({ typeKey, count, formation, side, escortType, escortCount });
  }

  _enqueueMixedSpawns(typeKey, totalCount, maxSquadSize, trickleRatio = 0.45) {
    let trickleLeft = Math.round(totalCount * trickleRatio);
    let squadLeft = totalCount - trickleLeft;
    const sidePattern = [0, 1, 2, 3, 1, 3, 0, 2];
    let patIdx = Math.floor(Math.random() * sidePattern.length);

    while (squadLeft > 0) {
      const n = Math.min(squadLeft, maxSquadSize);
      const side = sidePattern[patIdx % sidePattern.length];
      const form = (patIdx % 2 === 0) ? 'line' : 'wedge';
      this._enqueueSquad(typeKey, n, form, side);
      squadLeft -= n;
      patIdx++;
    }

    while (trickleLeft > 0) {
      const n = trickleLeft >= 2 && Math.random() < 0.45 ? 2 : 1;
      this._enqueueSquad(typeKey, n, 'line', -1);
      trickleLeft -= n;
    }
  }

  _generateSpecialFiveWave(w) {
    const themes = [
      {
        typeKey: 'phantom_specter',
        title: 'ฝูงวิญญาณหลบหลีก! 👻',
        sub: 'ศัตรูทั้งเวฟเป็นวิญญาณหลบหลีก เตรียมอาวุธวงกว้างหรือสโลว์รับมือ!',
        baseCount: 28,
        perCycle: 14,
        squadSize: 6
      },
      {
        typeKey: 'skeleton_mage',
        title: 'กองทัพโครงกระดูกกางบาเรีย! 💀',
        sub: 'ศัตรูทั้งเวฟเป็นจอมเวทโครงกระดูกกางบาเรียเวท!',
        baseCount: 36,
        perCycle: 16,
        squadSize: 6
      },
      {
        typeKey: 'imp_carrier',
        title: 'ฝูงอิมป์ยานแม่บุก! 🦇',
        sub: 'ศัตรูทั้งเวฟเป็นอิมป์ยานแม่ ระวังฝูงลูกสมุนทะลัก!',
        baseCount: 16,
        perCycle: 8,
        squadSize: 4
      },
      {
        typeKey: 'armored_golem',
        title: 'ขบวนโกเลมเกราะเหล็ก! 🪨',
        sub: 'ศัตรูทั้งเวฟเป็นโกเลมเกราะหนา ใช้สายเจาะเกราะหรือเวทถล่ม!',
        baseCount: 22,
        perCycle: 10,
        squadSize: 4
      },
      {
        typeKey: 'void_warlock',
        title: 'กองพันจอมเวทมิติมืด! 🔮',
        sub: 'ศัตรูทั้งเวฟเป็นจอมเวทมิติมืด ระวังการสาปและวาร์ป!',
        baseCount: 26,
        perCycle: 12,
        squadSize: 5
      },
      {
        typeKey: 'astral_splitter',
        title: 'ฝูงสไลม์ดาราแยกตัว! ✨',
        sub: 'สไลม์ผลึกดาราแตกตัวเป็น 3 ตัวเมื่อตาย เตรียมพายุหิมะและช็อกเวฟกวาดล้าง!',
        baseCount: 22,
        perCycle: 10,
        squadSize: 4
      }
    ];

    const slot = Math.floor(w / 10);
    const cycle = Math.floor(slot / themes.length);
    const theme = themes[slot % themes.length];
    let remaining = theme.baseCount + cycle * theme.perCycle;
    const trickleCount = Math.round(remaining * 0.4);
    let squadRem = remaining - trickleCount;
    const sidePattern = [0, 1, 2, 3];
    let patIdx = 0;

    while (squadRem > 0) {
      const n = Math.min(squadRem, theme.squadSize);
      const side = sidePattern[patIdx % sidePattern.length];
      const form = (patIdx % 2 === 0) ? 'wedge' : 'line';
      this._enqueueSquad(theme.typeKey, n, form, side);
      squadRem -= n;
      patIdx++;
    }

    let tRem = trickleCount;
    while (tRem > 0) {
      const n = tRem >= 2 && Math.random() < 0.45 ? 2 : 1;
      this._enqueueSquad(theme.typeKey, n, 'line', -1);
      tRem -= n;
    }

    for (let i = this.squadQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.squadQueue[i], this.squadQueue[j]] = [this.squadQueue[j], this.squadQueue[i]];
    }

    return theme;
  }

  _generateStandardWave(w) {
    const ws = BalanceConfig.waveSpawning;
    const ul = ws.unlockWaves;

    // Scaled Army Counts driven cleanly from BalanceConfig.waveSpawning
    const totalSwarm = w === 1
      ? ws.swarmWave1
      : Math.min(ws.maxSwarmPerWave, Math.round(ws.swarmBase + w * ws.swarmPerWave + Math.pow(ws.swarmExpBase, w)));
    const squadSize = Math.min(ws.maxSquadSize, ws.baseSquadSize + Math.floor(w * ws.squadSizePerWave));
    this._enqueueMixedSpawns('goblin_swarm', totalSwarm, squadSize, 0.45);

    if (w >= ul.phantom_specter) {
      const specterCount = Math.min(28, 3 + Math.floor((w - ul.phantom_specter) * 1.6));
      this._enqueueMixedSpawns('phantom_specter', specterCount, 6, 0.5);
    }

    if (w >= ul.kamikaze_slime) {
      const slimeCount = Math.min(24, 3 + Math.floor((w - ul.kamikaze_slime) * 1.4));
      this._enqueueMixedSpawns('kamikaze_slime', slimeCount, 6, 0.5);
    }

    if (ul.risen_skeleton && w >= ul.risen_skeleton) {
      const risenCount = Math.min(20, 3 + Math.floor((w - ul.risen_skeleton) * 1.0));
      this._enqueueSquad('risen_skeleton', risenCount, 'ring', -1);
    }

    if (w >= ul.shadow_saboteur) {
      const saboteurCount = Math.min(10, 1 + Math.floor((w - ul.shadow_saboteur) * 0.6));
      this._enqueueSquad('shadow_saboteur', saboteurCount, 'line', 3);
    }

    if (w >= ul.skeleton_mage) {
      const mageCount = Math.min(24, 3 + Math.floor((w - ul.skeleton_mage) * 1.4));
      this._enqueueSquad('skeleton_mage', mageCount, 'line', 1);
    }

    if (w >= ul.shield_orc) {
      const orcCount = Math.min(32, 3 + Math.floor((w - ul.shield_orc) * 2.0));
      this._enqueueSquad('shield_orc', Math.ceil(orcCount / 2), 'wedge', 1);
      this._enqueueSquad('shield_orc', Math.max(1, Math.floor(orcCount / 2)), 'wedge', 3);
    }

    if (w >= ul.armored_golem) {
      const golemCount = Math.min(16, 2 + Math.floor((w - ul.armored_golem) * 1.1));
      this._enqueueSquad('armored_golem', golemCount, 'line', w % 3 === 0 ? 0 : 1);
    }

    if (w >= ul.imp_carrier) {
      const impCount = Math.min(8, 1 + Math.floor((w - ul.imp_carrier) * 0.6));
      this._enqueueSquad('imp_carrier', impCount, 'line', w % 2 === 0 ? 3 : 1);
    }

    if (ul.goblin_archer && w >= ul.goblin_archer) {
      const archerCount = Math.min(24, 3 + Math.floor((w - ul.goblin_archer) * 1.2));
      this._enqueueSquad('goblin_archer', archerCount, 'line', w % 2 === 0 ? 1 : 3);
    }

    if (ul.void_warlock && w >= ul.void_warlock) {
      const warlockCount = Math.min(10, 1 + Math.floor((w - ul.void_warlock) * 0.6));
      this._enqueueSquad('void_warlock', warlockCount, 'line', w % 2 === 0 ? 3 : 1);
    }

    if (ul.frost_catapult && w >= ul.frost_catapult) {
      const catCount = Math.min(6, 1 + Math.floor((w - ul.frost_catapult) * 0.5));
      this._enqueueSquad('frost_catapult', catCount, 'line', 1);
    }

    // Biome 4: Astral Abyss New Enemies (Waves 31-40+)
    if (ul.astral_splitter && w >= ul.astral_splitter) {
      const splitCount = Math.min(14, 3 + Math.floor((w - ul.astral_splitter) * 1.1));
      this._enqueueMixedSpawns('astral_splitter', splitCount, 4, 0.45);
    }

    if (ul.mirror_knight && w >= ul.mirror_knight) {
      const mirrorCount = Math.min(12, 2 + Math.floor((w - ul.mirror_knight) * 0.9));
      this._enqueueSquad('mirror_knight', Math.ceil(mirrorCount / 2), 'wedge', 1);
      if (mirrorCount > 1) {
        this._enqueueSquad('mirror_knight', Math.floor(mirrorCount / 2), 'wedge', 3);
      }
    }

    if (ul.void_leech && w >= ul.void_leech) {
      const leechCount = Math.min(12, 2 + Math.floor((w - ul.void_leech) * 0.85));
      this._enqueueSquad('void_leech', leechCount, 'line', w % 2 === 0 ? 0 : 2);
    }

    // Interleave squads cleanly so Goblin vanguards lead and Specialists follow in mixed waves
    for (let i = this.squadQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.squadQueue[i], this.squadQueue[j]] = [this.squadQueue[j], this.squadQueue[i]];
    }

    // Attach Healer Witches directly inside marching squads so they actually walk with & heal allies!
    const marchingSquads = this.squadQueue.filter((sq) => sq.formation !== 'ring');
    if (w >= ul.healer_witch && marchingSquads.length > 0) {
      let witchesLeft = Math.min(12, 1 + Math.floor((w - ul.healer_witch) * 0.8));
      let idx = 0;
      while (witchesLeft > 0) {
        const sq = marchingSquads[idx % marchingSquads.length];
        sq.escortType = 'healer_witch';
        sq.escortCount = (sq.escortCount || 0) + 1;
        witchesLeft--;
        idx++;
      }
    }
  }

  _generateBossWave(w) {
    if (w === 10) {
      this._enqueueSquad('orc_warlord', 1, 'line', 1);
    } else if (w === 20) {
      this._enqueueSquad('crimson_dragon', 1, 'line', 1);
    } else if (w === 30) {
      this._enqueueSquad('demon_lord', 1, 'line', 1);
    } else if (w === 40) {
      this._enqueueSquad('astral_sovereign', 1, 'line', 1);
    } else {
      // Wave 50, 60, 70, 80, 90+: Smoothly ramps Boss Count from 2 -> 3 -> 4 -> 5 -> 6!
      const bossCount = Math.min(6, 2 + Math.floor((w - 50) / 10));
      const bossRoster = [
        'astral_sovereign',
        'orc_warlord',
        'crimson_dragon',
        'demon_lord',
        'demon_lord',
        'astral_sovereign'
      ];
      const spawnSides = [1, 3, 0, 2, 1, 3];
      for (let i = 0; i < bossCount; i++) {
        this._enqueueSquad(bossRoster[i], 1, 'line', spawnSides[i]);
      }
    }

    const goblinEscorts = Math.min(64, 16 + Math.round(w * 1.2));
    this._enqueueSquad('goblin_swarm', Math.ceil(goblinEscorts / 2), 'line', 1, 'healer_witch', 1);
    this._enqueueSquad('goblin_swarm', Math.floor(goblinEscorts / 2), 'line', 3, 'healer_witch', 1);

    if (w >= 10) {
      const archerEscorts = Math.min(8, 2 + Math.floor(w / 10));
      this._enqueueSquad('goblin_archer', archerEscorts, 'line', 3);
    }
    if (w >= 20) {
      const orcEscorts = Math.min(18, 4 + Math.round(w * 0.35));
      const mageEscorts = Math.min(12, 3 + Math.round(w * 0.25));
      this._enqueueSquad('shield_orc', orcEscorts, 'wedge', 3);
      this._enqueueSquad('skeleton_mage', mageEscorts, 'line', 1);
      this._enqueueSquad('risen_skeleton', Math.min(8, 2 + Math.floor(w / 10)), 'ring', -1);
    }
    if (w >= 30) {
      const golemEscorts = Math.min(6, Math.floor(w / 10));
      this._enqueueSquad('armored_golem', golemEscorts, 'line', 2);
    }
    if (w >= 40) {
      this._enqueueSquad('astral_splitter', Math.min(8, 2 + Math.floor(w / 10)), 'line', 1);
      this._enqueueSquad('mirror_knight', Math.min(6, 2 + Math.floor(w / 20)), 'wedge', 3);
      this._enqueueSquad('void_leech', Math.min(6, 2 + Math.floor(w / 20)), 'line', 0);
    }
  }

  update(dt, enemies, pauseIntermission = false) {
    if (!this.isWaveActive) return;
    if (!this.isIntermission && !pauseIntermission) {
      this.waveElapsed += dt;
    }

    // 1. Squad & Trickle Spawning Phase (with backpressure cap to guarantee 60 FPS)
    if (this.squadQueue.length > 0) {
      this.spawnTimer += dt;
      const nextSquad = this.squadQueue[0];
      const neededInterval = nextSquad.count <= 2 ? Math.min(0.32, this.spawnInterval * 0.25) : this.spawnInterval;
      if (this.spawnTimer >= neededInterval && enemies.length < this.maxActiveEnemies) {
        this.spawnTimer = 0;
        const squad = this.squadQueue.shift();
        this._spawnFormationSquad(squad, enemies);
      }
    } else {
      // 2. All squads deployed, wait until active enemies are cleared
      let livingCount = 0;
      for (let i = 0; i < enemies.length; i++) {
        if (enemies[i].active) { livingCount++; break; }
      }
      if (livingCount === 0 && !this.isIntermission) {
        this.isIntermission = true;
        this.intermissionTimer = 1.6;
        if (this.soundManager) {
          this.soundManager.play('wave_clear');
          if (this.soundManager.setBgmMode) this.soundManager.setBgmMode('battle');
        }
        if (this.onWaveClear) {
          this.onWaveClear(this.currentWave);
        }
      }
    }

    // 3. Intermission countdown to next wave (paused while Bonus Chest QTE is active)
    if (this.isIntermission && !pauseIntermission) {
      this.intermissionTimer -= dt;
      if (this.intermissionTimer <= 0) {
        this.prepareWave(this.currentWave + 1);
      }
    }
  }

  _spawnFormationSquad(squad, enemies) {
    // Special Ring Spawn: Risen Skeletons slowly emerge from the ground around the Sacred Crystal
    if (squad.typeKey === 'risen_skeleton' || squad.formation === 'ring') {
      const cx = GameConfig.CENTER_X;
      const cy = GameConfig.CENTER_Y;
      const baseAngle = Math.random() * Math.PI * 2;
      for (let i = 0; i < squad.count; i++) {
        if (enemies.length >= this.maxActiveEnemies + 15) break;
        const angle = baseAngle + (i / Math.max(1, squad.count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const dist = 155 + Math.random() * 80;
        const ex = cx + Math.cos(angle) * dist;
        const ey = cy + Math.sin(angle) * dist;
        const skel = new Enemy(squad.typeKey, ex, ey, this.currentWave);
        // Stagger emergence so skeletons rise one after another around the crystal
        const stagger = (i % 4) * 0.25;
        skel.emergeDuration = (skel.emergeDuration || 1.4) + stagger;
        skel.emergeTimer = skel.emergeDuration;
        enemies.push(skel);
      }
      return;
    }

    const s = squad.side >= 0 ? squad.side : Math.floor(Math.random() * 4);
    const marginX = 24;
    const marginY = squad.count <= 2 ? 42 : 76; // Trickles can enter promptly from all edges
    let baseX = 0;
    let baseY = 0;
    let perpX = 0;
    let perpY = 0;
    let dirX = 0;
    let dirY = 0;

    // Emerge from all edges (wider spread for 1-2 enemy trickles, corridors for big squads)
    const cornerMarginX = squad.count <= 2 ? 90 : 220;
    const cornerMarginY = squad.count <= 2 ? 60 : 120;
    const spanX = Math.max(120, GameConfig.CANVAS_WIDTH - cornerMarginX * 2);
    const spanY = Math.max(120, GameConfig.CANVAS_HEIGHT - cornerMarginY * 2);

    if (s === 0) { // North corridor
      baseX = cornerMarginX + Math.random() * spanX;
      baseY = -marginY;
      perpX = 1; perpY = 0; dirX = 0; dirY = -1;
    } else if (s === 1) { // East corridor
      baseX = GameConfig.CANVAS_WIDTH + marginX;
      baseY = cornerMarginY + Math.random() * spanY;
      perpX = 0; perpY = 1; dirX = 1; dirY = 0;
    } else if (s === 2) { // South corridor
      baseX = cornerMarginX + Math.random() * spanX;
      baseY = GameConfig.CANVAS_HEIGHT + marginY;
      perpX = 1; perpY = 0; dirX = 0; dirY = 1;
    } else { // West corridor
      baseX = -marginX;
      baseY = cornerMarginY + Math.random() * spanY;
      perpX = 0; perpY = 1; dirX = -1; dirY = 0;
    }

    const cols = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(squad.count))));
    const spacing = squad.typeKey === 'goblin_swarm' ? 24 : 34;

    for (let i = 0; i < squad.count; i++) {
      if (enemies.length >= this.maxActiveEnemies + 15) break;
      const col = (i % cols) - (cols - 1) / 2;
      const row = Math.floor(i / cols);
      const wedgeShift = squad.formation === 'wedge' ? Math.abs(col) * spacing * 0.6 : 0;

      const ex = baseX + perpX * col * spacing + dirX * (row * spacing + wedgeShift);
      const ey = baseY + perpY * col * spacing + dirY * (row * spacing + wedgeShift);
      enemies.push(new Enemy(squad.typeKey, ex, ey, this.currentWave));
    }

    // Spawn escort Healer Witches right behind the center of the squad so they march together!
    if (squad.escortType && squad.escortCount > 0) {
      const backRow = Math.ceil(squad.count / cols);
      for (let e = 0; e < squad.escortCount; e++) {
        if (enemies.length >= this.maxActiveEnemies + 15) break;
        const offsetCol = e - (squad.escortCount - 1) / 2;
        const ex = baseX + perpX * offsetCol * 32 + dirX * (backRow * spacing * 0.8 + 12);
        const ey = baseY + perpY * offsetCol * 32 + dirY * (backRow * spacing * 0.8 + 12);
        enemies.push(new Enemy(squad.escortType, ex, ey, this.currentWave));
      }
    }
  }
}

