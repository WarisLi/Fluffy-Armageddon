import { GameConfig } from '../config/GameConfig.js';
import { UpgradesData, REBIRTH_POWER_PER_STAR, getEquippedRuneEffects, getCrystalMilestoneLevel, getCrystalVisualState } from '../config/UpgradesData.js';
import { WeaponsData } from '../config/WeaponsData.js';
import { EnemiesData } from '../config/EnemiesData.js';
import { paintEnemySprite, getCustomEnemyFrameSize } from '../config/PixelSprites.js';
import { SpriteCache } from '../systems/SpriteCache.js';
import { SaveManager } from './SaveManager.js';
import { SoundManager } from './SoundManager.js';
import { InputManager } from './InputManager.js';
import { BaseCore } from '../entities/BaseCore.js';
import { Enemy } from '../entities/Enemy.js';
import { EnemyProjectile } from '../entities/EnemyProjectile.js';
import { AcidPuddle } from '../entities/AcidPuddle.js';
import { FloatingText } from '../entities/FloatingText.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { WaveSystem } from '../systems/WaveSystem.js';
import { ArenaRenderer } from '../systems/ArenaRenderer.js';
import { HUD } from '../ui/HUD.js';
import { ShopView } from '../ui/ShopView.js';
import { GameOverModal } from '../ui/GameOverModal.js';
import { svgIcon } from '../ui/Icons.js';

/**
 * Game.js
 * Master orchestrator for Fluffy Armageddon (640x360 x2 -> 1280x720 Widescreen Pixel-Art Bastion)
 */
export class Game {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.canvas.width = GameConfig.CANVAS_WIDTH;
    this.canvas.height = GameConfig.CANVAS_HEIGHT;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;

    // 640x360 Virtual Pixel Buffer scaled 2x cleanly onto 1280x720
    this.vCanvas = document.createElement('canvas');
    this.vCanvas.width = Math.floor(GameConfig.CANVAS_WIDTH / 2);
    this.vCanvas.height = Math.floor(GameConfig.CANVAS_HEIGHT / 2);
    this.vctx = this.vCanvas.getContext('2d');
    this.vctx.imageSmoothingEnabled = false;

    // Load persistent save data
    this.saveData = SaveManager.load();
    this._seenSet = new Set(this.saveData.seenEnemies || []);

    // Core Managers
    this.soundManager = new SoundManager();
    this.particles = new ParticleSystem();
    this.combatSystem = new CombatSystem(this.particles, this.soundManager);
    this.arenaRenderer = new ArenaRenderer(
      GameConfig.CANVAS_WIDTH,
      GameConfig.CANVAS_HEIGHT,
      GameConfig.CENTER_X,
      GameConfig.CENTER_Y
    );

    // Systems
    this.waveSystem = new WaveSystem(
      this.soundManager,
      (w, specialTheme = null) => {
        if (w > 1 && this.baseCore && this.baseCore.hp > 0 && this.baseCore.runeEffects?.vitalPct > 0) {
          const healAmt = Math.round(this.baseCore.maxHp * this.baseCore.runeEffects.vitalPct);
          const before = this.baseCore.hp;
          this.baseCore.hp = Math.min(this.baseCore.maxHp, this.baseCore.hp + healAmt);
          const actualHeal = Math.round(this.baseCore.hp - before);
          if (actualHeal > 0 && this.combatSystem) {
            this.combatSystem.pushFloatingText(new FloatingText(this.baseCore.x, this.baseCore.y - 30, `+${actualHeal} HP`, '#4ade80', 14, 1.1));
          }
        }
        if (specialTheme) {
          this.hud.showAnnouncement(`เวฟพิเศษที่ ${w}: ${specialTheme.title}`, specialTheme.sub, true);
        } else {
          this.hud.showAnnouncement(`เวฟที่ ${w}`, 'ปกป้องคริสตัลศักดิ์สิทธิ์!', false);
        }
      },
      (w) => {
        let title = `เวฟที่ ${w}: จอมมารแห่งความมืดปรากฏกาย!`;
        let sub = 'กองทัพความมืดรวมพลัง เตรียมป้อนอาหารสัตว์ผู้พิทักษ์!';
        let cine = `⚠️ จอมมารแห่งความมืดตื่นขึ้นแล้ว! ⚠️`;
        if (w === 10) {
          title = 'เวฟที่ 10: ออร์คนักรบยักษ์ปรากฏตัว!';
          sub = 'จอมทัพออร์คเขวี้ยงกระบองหนามระยะไกลและสตันสัตว์ผู้พิทักษ์!';
          cine = '⚠️ ออร์คนักรบยักษ์ปรากฏตัว! ⚠️';
        } else if (w === 20) {
          title = 'เวฟที่ 20: มังกรแดงเพลิงปรากฏตัว!';
          sub = 'มังกรไฟเพลิงพิโรธ กำลังบินถล่มวิหารศักดิ์สิทธิ์!';
          cine = '⚠️ มังกรแดงเพลิงปรากฏตัว! ⚠️';
        } else if (w === 40 || w >= 50) {
          title = `เวฟที่ ${w}: ราชันย์มิติปรากฏกาย!`;
          sub = 'เจ้าแห่งห้วงมิติดวงดาวเปิดประตูมิติและวาร์ปถล่มคริสตัล!';
          cine = '✨ ราชันย์มิติตื่นขึ้นแล้ว! ✨';
        }
        this.hud.showAnnouncement(title, sub, true);
        this.hud.showBossCinematic(cine, sub);
        this.soundManager.play('dragon_roar');
        this.triggerScreenShake(14, 1.2);
      },
      (clearedWave) => {
        this.startChestQte(clearedWave);
        if (this.arenaRenderer) {
          const nextBiome = this.arenaRenderer.getBiomeForWave(clearedWave + 1);
          if (nextBiome !== this.arenaRenderer.biomeIndex) {
            this.startBiomeWarp(nextBiome);
          }
        }
      }
    );
    this.chestQte = { active: false };
    this.isTouchPrimary = typeof window !== 'undefined' && (
      (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      'ontouchstart' in window
    );
    this._qteSwipe = null;

    // UI Modules
    this.hud = new HUD(
      (slotIdx) => this.handleSlotDown(slotIdx),
      (slotIdx) => this.handleSlotUp(slotIdx),
      (slotIdx, dir) => this.handleSwapSlot(slotIdx, dir),
      (slotIdx) => { this.hudHoverSlot = slotIdx; }
    );
    this.hudHoverSlot = -1;
    this.canvasHoverSlot = -1;
    this.shopView = new ShopView(
      this.saveData,
      () => this.applySaveDataToGame(),
      () => this._diveIntoBattle(document.getElementById('shop-modal')),
      this.soundManager,
      () => this._closeGrimoireToTitle()
    );
    this.gameOverModal = new GameOverModal(
      () => this._openGrimoireFromBattle(),
      () => this.startNewRun()
    );

    // Input Manager (Keys 1-9 & 0 for 10 Guardian slots, Space for Pause, F/Tab for Speed)
    this.inputManager = new InputManager(
      (slotIdx) => this.handleSlotDown(slotIdx),
      () => this.togglePause(),
      (slotIdx) => this.handleSlotUp(slotIdx),
      () => this.toggleGameSpeed(),
      (dirIdx) => this.handleChestQteInput(dirIdx)
    );

    // Game state entities
    this.baseCore = null;
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.puddles = [];

    // Screen Shake effect
    this.screenShakeTime = 0;
    this.screenShakeIntensity = 0;

    // Loop & Timing
    this.state = 'TITLE'; // 'TITLE', 'BATTLE', 'PAUSED', 'GAMEOVER', 'SHOP'
    this.gameSpeed = 1;
    this.lastTime = performance.now();

    this.init();
  }

  init() {
    this.inputManager.init();

    // Hovering an animal directly on the arena canvas reveals its attack range
    if (this.canvas) {
      this.canvas.addEventListener('mousemove', (e) => {
        if ((this.state !== 'BATTLE' && this.state !== 'PAUSED') || !this.baseCore) {
          this.canvasHoverSlot = -1;
          return;
        }
        const rect = this.canvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * GameConfig.CANVAS_WIDTH;
        const my = ((e.clientY - rect.top) / rect.height) * GameConfig.CANVAS_HEIGHT;
        let found = -1;
        let bestDist = 30;
        for (let i = 0; i < this.baseCore.slots.length; i++) {
          const slot = this.baseCore.slots[i];
          const d = Math.hypot(mx - slot.x, my - slot.y);
          if (d < bestDist) {
            bestDist = d;
            found = i;
          }
        }
        this.canvasHoverSlot = found;
      });
      this.canvas.addEventListener('mouseleave', () => {
        this.canvasHoverSlot = -1;
      });
    }

    // Unlock Web Audio & start BGM on first user interaction anywhere; also recover suspended iOS AudioContext
    const unlockAudioOnce = () => {
      this.soundManager.init();
      window.removeEventListener('pointerdown', unlockAudioOnce);
      window.removeEventListener('keydown', unlockAudioOnce);
    };
    window.addEventListener('pointerdown', unlockAudioOnce, { passive: true });
    window.addEventListener('keydown', unlockAudioOnce, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (e && e.pointerType === 'touch') {
        this.isTouchPrimary = true;
      }
      if (this.soundManager && this.soundManager.resumeIfNeeded) {
        this.soundManager.resumeIfNeeded();
      }
    }, { passive: true });

    // Auto-pause battle when app/tab goes backgrounded (phone call / app switch) & resume audio on return
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseFromSystem();
      } else if (this.soundManager && this.soundManager.resumeIfNeeded) {
        this.soundManager.resumeIfNeeded();
      }
    });

    // Swipe-to-unlock controller for Bonus Chest QTE on touch/mobile devices (1 swipe = 1 direction)
    this._initQteSwipeListeners();

    // UI Buttons & Independent BGM / SFX Volume Sliders (inside Settings Popover)
    const btnHudMenu = document.getElementById('btn-hud-menu');
    const hudMenuPopover = document.getElementById('hud-menu-popover');
    const closeHudMenu = () => {
      if (hudMenuPopover && !hudMenuPopover.classList.contains('hidden')) {
        hudMenuPopover.classList.add('hidden');
        if (btnHudMenu) {
          btnHudMenu.setAttribute('aria-expanded', 'false');
          btnHudMenu.classList.remove('active');
        }
      }
    };
    if (btnHudMenu && hudMenuPopover) {
      btnHudMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = !hudMenuPopover.classList.contains('hidden');
        if (isOpen) {
          closeHudMenu();
        } else {
          hudMenuPopover.classList.remove('hidden');
          btnHudMenu.setAttribute('aria-expanded', 'true');
          btnHudMenu.classList.add('active');
        }
      });
      hudMenuPopover.addEventListener('click', (e) => e.stopPropagation());
      document.addEventListener('click', () => closeHudMenu());
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeHudMenu();
      });
    }

    const btnBgm = document.getElementById('btn-bgm-toggle');
    if (btnBgm) {
      const renderBgmBtn = (on) => {
        btnBgm.innerHTML = `${svgIcon('music', 13)} ${on ? 'เพลง' : 'ปิด'}`;
        btnBgm.classList.toggle('is-muted', !on);
      };
      renderBgmBtn(this.soundManager.bgmEnabled);
      btnBgm.addEventListener('click', () => {
        renderBgmBtn(this.soundManager.toggleBgm());
      });
    }

    const bgmSlider = document.getElementById('bgm-vol-slider');
    if (bgmSlider) {
      bgmSlider.value = String(Math.round(this.soundManager.bgmVolume * 100));
      bgmSlider.addEventListener('input', () => {
        this.soundManager.init();
        this.soundManager.setBgmVolume(Number(bgmSlider.value) / 100);
      });
    }

    const btnAudio = document.getElementById('btn-audio-toggle');
    if (btnAudio) {
      const renderSfxBtn = (on) => {
        btnAudio.innerHTML = `${svgIcon(on ? 'speaker' : 'speakerOff', 13)} ${on ? 'เสียง' : 'ปิด'}`;
        btnAudio.classList.toggle('is-muted', !on);
      };
      renderSfxBtn(this.soundManager.enabled);
      btnAudio.addEventListener('click', () => {
        renderSfxBtn(this.soundManager.toggle());
      });
    }

    const sfxSlider = document.getElementById('sfx-vol-slider');
    if (sfxSlider) {
      sfxSlider.value = String(Math.round(this.soundManager.sfxVolume * 100));
      sfxSlider.addEventListener('input', () => {
        this.soundManager.init();
        this.soundManager.setSfxVolume(Number(sfxSlider.value) / 100);
      });
    }

    const btnSpeed = document.getElementById('btn-speed-toggle');
    if (btnSpeed) {
      btnSpeed.addEventListener('click', () => this.toggleGameSpeed());
    }

    const btnPause = document.getElementById('btn-pause-toggle');
    if (btnPause) {
      btnPause.addEventListener('click', () => this.togglePause());
    }

    const btnSurrender = document.getElementById('btn-surrender');
    if (btnSurrender) {
      btnSurrender.addEventListener('click', () => {
        closeHudMenu();
        this.handleSurrender();
      });
    }

    const btnStart = document.getElementById('btn-start-game');
    if (btnStart) {
      btnStart.addEventListener('click', () => {
        this.soundManager.init();
        this._diveIntoBattle(document.getElementById('start-modal'));
      });
    }

    const btnContinue = document.getElementById('btn-continue-game');
    if (btnContinue) {
      btnContinue.addEventListener('click', () => {
        this.soundManager.init();
        this._openGrimoireFromTitle();
      });
    }

    const btnTitleShop = document.getElementById('btn-title-shop');
    if (btnTitleShop) {
      btnTitleShop.addEventListener('click', () => {
        this.soundManager.init();
        this._openGrimoireFromTitle();
      });
    }

    const btnNewGame = document.getElementById('btn-new-game');
    if (btnNewGame) {
      btnNewGame.addEventListener('click', () => {
        const confirmed = confirm(
          '🔄 คุณแน่ใจหรือไม่ว่าต้องการล้างข้อมูลเซฟทั้งหมดและเริ่มต้นเล่นใหม่จากศูนย์?\n' +
          '(เหรียญทอง สัตว์ที่รับเลี้ยง และการอัปเกรดทั้งหมดจะถูกรีเซ็ต)'
        );
        if (!confirmed) return;

        this.saveData = SaveManager.reset();
        this.shopView.saveData = this.saveData;
        this.shopView.selectedAnimal = 'duck';
        this.shopView.activeTab = 'squad';
        if (this.waveSystem) {
          this.waveSystem.currentWave = 1;
          this.waveSystem.isWaveActive = false;
          this.waveSystem.squadQueue = [];
        }
        this.applySaveDataToGame();

        this.soundManager.init();
        this._diveIntoBattle(document.getElementById('start-modal'));
      });
    }

    this.updateTitleScreen();

    // Background execution support: keep simulating battle when tab/window is hidden
    this._setupBackgroundExecution();

    // Start Animation Loop
    requestAnimationFrame(() => this.loop());
  }

  _openGrimoireFromTitle() {
    if (this._isTransitioning) return;
    const startModal = document.getElementById('start-modal');
    const shopModal = document.getElementById('shop-modal');
    this.state = 'SHOP';
    this.shopView.saveData = this.saveData;
    this.shopView.show();

    if (!startModal) return;
    this._isTransitioning = true;
    if (shopModal) {
      shopModal.classList.remove('is-being-opened');
      void shopModal.offsetWidth;
      shopModal.classList.add('is-being-opened');
    }
    startModal.classList.remove('is-opening-book');
    void startModal.offsetWidth;
    startModal.classList.add('is-opening-book');

    setTimeout(() => {
      startModal.classList.add('hidden');
      startModal.classList.remove('is-opening-book');
      if (shopModal) shopModal.classList.remove('is-being-opened');
      this._isTransitioning = false;
    }, 740);
  }

  _closeGrimoireToTitle() {
    if (this._isTransitioning) return;
    if (this.state === 'BATTLE' || this.state === 'PAUSED') {
      this.shopView.hide();
      return;
    }
    const startModal = document.getElementById('start-modal');
    const shopModal = document.getElementById('shop-modal');
    this.state = 'TITLE';
    this.updateTitleScreen();

    if (!startModal || !shopModal) {
      this.shopView.hide();
      if (startModal) startModal.classList.remove('hidden');
      return;
    }

    this._isTransitioning = true;
    this.shopView._stopCrystalPreview();
    startModal.classList.remove('hidden', 'is-opening-book', 'is-closing-book');
    shopModal.classList.remove('is-being-opened', 'is-being-closed');
    void startModal.offsetWidth;
    startModal.classList.add('is-closing-book');
    shopModal.classList.add('is-being-closed');

    setTimeout(() => {
      this.shopView.hide();
      shopModal.classList.remove('is-being-closed');
      startModal.classList.remove('is-closing-book');
      this._isTransitioning = false;
    }, 700);
  }

  _openGrimoireFromBattle() {
    if (this._isTransitioning) return;
    const shopModal = document.getElementById('shop-modal');
    this.state = 'SHOP';
    this.shopView.saveData = this.saveData;
    this.shopView.show();

    if (!shopModal) return;
    this._isTransitioning = true;
    shopModal.classList.remove('is-being-opened', 'is-being-closed', 'is-returning-from-battle');
    void shopModal.offsetWidth;
    shopModal.classList.add('is-returning-from-battle');

    setTimeout(() => {
      shopModal.classList.remove('is-returning-from-battle');
      this._isTransitioning = false;
    }, 560);
  }

  _diveIntoBattle(sourceModal) {
    if (this._isTransitioning) return;
    this._isTransitioning = true;

    if (sourceModal) {
      sourceModal.classList.add('is-diving-battle');
    }

    setTimeout(() => {
      if (sourceModal) {
        sourceModal.classList.add('hidden');
        sourceModal.classList.remove('is-diving-battle');
      }
      this.startNewRun();
      this._isTransitioning = false;
    }, 280);
  }

  _setupBackgroundExecution() {
    this._bgWorker = null;
    this._bgInterval = null;

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._startBackgroundTicker();
      } else {
        this._runBackgroundTick();
        this._stopBackgroundTicker();
      }
    });

    window.addEventListener('blur', () => {
      if (document.hidden) this._startBackgroundTicker();
    });
  }

  _startBackgroundTicker() {
    if (this._bgWorker || this._bgInterval) return;
    // Try inline Blob Web Worker first (not throttled to 1s in most browsers)
    try {
      const blob = new Blob(['setInterval(() => postMessage(0), 50);'], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.onmessage = () => this._runBackgroundTick();
      worker.onerror = () => {
        try { worker.terminate(); } catch (_) {}
        this._bgWorker = null;
        if (!this._bgInterval && document.hidden) {
          this._bgInterval = setInterval(() => this._runBackgroundTick(), 100);
        }
      };
      this._bgWorker = worker;
      this._bgWorkerUrl = url;
    } catch (_) {
      this._bgInterval = setInterval(() => this._runBackgroundTick(), 100);
    }
  }

  _stopBackgroundTicker() {
    if (this._bgWorker) {
      try { this._bgWorker.terminate(); } catch (_) {}
      this._bgWorker = null;
    }
    if (this._bgWorkerUrl) {
      try { URL.revokeObjectURL(this._bgWorkerUrl); } catch (_) {}
      this._bgWorkerUrl = null;
    }
    if (this._bgInterval) {
      clearInterval(this._bgInterval);
      this._bgInterval = null;
    }
  }

  _runBackgroundTick() {
    const now = performance.now();
    let remaining = Math.min(30, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    if (this.state !== 'BATTLE' || remaining <= 0) return;

    const FIXED_STEP = 1 / 30;
    try {
      while (remaining > 0.0005 && this.state === 'BATTLE') {
        const step = Math.min(FIXED_STEP, remaining);
        this._stepBattle(step);
        remaining -= step;
      }
    } catch (err) {
      console.error('Background game loop error:', err);
    }
  }

  _stepBattle(dt) {
    // Cinematic Warp-In Sequence runs at 1x speed before Wave 1 starts
    if (this.introWarp && this.introWarp.active) {
      this._updateIntroWarp(dt);
      return;
    }

    const unlockedSpeed = this.saveData.speedLevel || 1;
    const curWave = this.waveSystem ? this.waveSystem.currentWave : 1;
    const highest = this.saveData.highestWave || 1;
    const canFast = unlockedSpeed > 1 && curWave < highest;
    const steps = canFast ? Math.min(this.gameSpeed, unlockedSpeed) : 1;
    if (this.particles && this.particles.setSpeedScale) {
      this.particles.setSpeedScale(steps);
    }
    if (!canFast && this.gameSpeed > 1) {
      this.gameSpeed = 1;
      this.updateSpeedButton();
    }
    if (this.chestQte && this.chestQte.active) {
      // Freeze entire battle state (all animal CDs, reloads, buffs stay paused) while QTE is active
      this.updateChestQte(dt);
    } else {
      for (let s = 0; s < steps; s++) {
        if (this.state !== 'BATTLE' || (this.chestQte && this.chestQte.active)) break;
        this.update(dt);
      }
    }
    // Sync HUD DOM once per rendered frame (NOT 4x per frame at 4x speed!)
    if (this.state === 'BATTLE') {
      this._syncBattleHud();
    }
  }

  _syncBattleHud() {
    if (!this.hud || !this.baseCore) return;
    let activeBoss = null;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.isBoss && e.active) { activeBoss = e; break; }
    }
    this.hud.updateBossBar(activeBoss);
    const waveProgress = this.waveSystem && this.waveSystem.getWaveProgress
      ? this.waveSystem.getWaveProgress(this.enemies)
      : 0;
    this.hud.updateTopBar(
      this.waveSystem.currentWave,
      this.baseCore.hp,
      this.baseCore.maxHp,
      this.saveData.coins + this.combatSystem.totalCoinsEarnedThisRun,
      this.combatSystem.totalCoinsEarnedThisRun,
      this.saveData.highestWave || 1,
      this.combatSystem.totalShardsEarnedThisRun,
      waveProgress
    );
    this.hud.renderWeaponSlots(this.baseCore.slots, this.saveData.unlockedSlots);
    this.updateSpeedButton();
  }

  applySaveDataToGame() {
    this._seenSet = new Set(this.saveData.seenEnemies || []);
    // 1. Calculate global endless sanctuary defenses
    const hpLevel = this.saveData.upgrades.base_hp || 0;
    const armorLevel = this.saveData.upgrades.base_armor || 0;

    const maxHp = UpgradesData.globalStats.base_hp.valueFormula(hpLevel);
    const armor = UpgradesData.globalStats.base_armor.valueFormula(armorLevel);

    this.combatSystem.setCoinMultiplier(1.0);
    const smartTargeting = false; // Guardians always prioritize attacking the closest enemy first

    // 2. Build per-animal individual upgrade modifiers for all 10 guardians
    const perAnimalUpgrades = {};
    const allAnimals = Object.keys(WeaponsData);

    for (const wId of allAnimals) {
      const dmgLvl = this.saveData.upgrades[`${wId}_damage`] || this.saveData.upgrades.attack_power || 0;
      const frLvl = this.saveData.upgrades[`${wId}_fire_rate`] || 0;
      const ammoLvl = this.saveData.upgrades[`${wId}_max_ammo`] || this.saveData.upgrades.max_ammo || 0;
      const rldLvl = this.saveData.upgrades[`${wId}_reload_speed`] || this.saveData.upgrades.reload_speed || 0;

      const rebirthCount = Math.max(0, parseInt(this.saveData.rebirths?.[wId], 10) || 0);
      const rebirthMult = 1 + rebirthCount * REBIRTH_POWER_PER_STAR;

      perAnimalUpgrades[wId] = {
        attack_tier: dmgLvl,
        dmg_lvl: dmgLvl,
        fr_lvl: frLvl,
        ammo_lvl: ammoLvl,
        rld_lvl: rldLvl,
        rebirth_count: rebirthCount,
        perks: (this.saveData.perks && this.saveData.perks[wId]) || [],
        damage_mult: UpgradesData.animalStats.damage.valueFormula(dmgLvl) * rebirthMult,
        fire_rate_mult: UpgradesData.animalStats.fire_rate.valueFormula(frLvl),
        max_ammo_mult: UpgradesData.animalStats.max_ammo.valueFormula(ammoLvl),
        reload_speed_mult: UpgradesData.animalStats.reload_speed.valueFormula(rldLvl)
      };
    }

    // 3. Squad management: Preserve player's custom hotkey order while including all unlocked animals
    const unlocked = this.saveData.unlockedWeapons && this.saveData.unlockedWeapons.length > 0
      ? [...new Set(this.saveData.unlockedWeapons)]
      : ['duck'];
    const rawEquipped = Array.isArray(this.saveData.equipped) ? this.saveData.equipped : unlocked;
    const squad = rawEquipped.filter((id) => unlocked.includes(id));
    for (const id of unlocked) {
      if (!squad.includes(id)) squad.push(id);
    }
    this.saveData.unlockedWeapons = unlocked;
    this.saveData.equipped = squad;
    this.saveData.unlockedSlots = squad.length;

    // 4. Instantiate or reconfigure Bastion Core with squad + equipped Crystal Runes
    const runeFx = getEquippedRuneEffects(this.saveData);
    this.baseCore = new BaseCore(GameConfig.CENTER_X, GameConfig.CENTER_Y, maxHp, armor);
    this.baseCore.runeEffects = runeFx;
    this.baseCore.visualState = getCrystalVisualState(this.saveData);
    if (this.combatSystem) {
      this.combatSystem.runeEffects = runeFx;
      this.combatSystem.setCoinMultiplier(1 + (runeFx.fortunePct || 0));
    }
    this.baseCore.setupWeaponSlots(
      this.saveData.equipped,
      this.saveData.unlockedSlots,
      perAnimalUpgrades,
      smartTargeting
    );

    // 5. Update HUD and Title Screen in sync with current save
    if (this.hud && this.baseCore) {
      this.hud.updateTopBar(
        this.waveSystem ? this.waveSystem.currentWave : 1,
        this.baseCore.hp,
        maxHp,
        this.saveData.coins,
        0,
        this.saveData.highestWave || 1,
        0
      );
      this.hud.renderWeaponSlots(this.baseCore.slots, this.saveData.unlockedSlots);
      this.updateSpeedButton();
    }
    this.updateTitleScreen();
  }

  recordEnemySeen(enemy) {
    if (!enemy || !enemy.typeKey) return;
    if (!Array.isArray(this.saveData.seenEnemies)) this.saveData.seenEnemies = [];
    if (!this.saveData.seenEnemies.includes(enemy.typeKey)) {
      this.saveData.seenEnemies.push(enemy.typeKey);
      SaveManager.save(this.saveData);
      const fx = Math.max(90, Math.min(GameConfig.CANVAS_WIDTH - 90, enemy.x));
      const fy = Math.max(60, Math.min(GameConfig.CANVAS_HEIGHT - 60, enemy.y - 20));
      this.combatSystem.pushFloatingText(
        new FloatingText(fx, fy, `📖 พบศัตรูใหม่: ${enemy.name}!`, '#38bdf8', 13, 1.5)
      );
    }
  }

  startNewRun() {
    this.state = 'BATTLE';
    this.chestQte = { active: false };
    this._qteSwipe = null;
    if (this.waveSystem) {
      this.waveSystem.currentWave = 1;
      this.waveSystem.isWaveActive = false;
      this.waveSystem.squadQueue = [];
    }
    if (this.soundManager && this.soundManager.setBgmMode) this.soundManager.setBgmMode('battle');
    this.enemies = [];
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.puddles = [];
    this.particles.clear();
    this.combatSystem.floatingTexts = [];
    this.combatSystem.totalKillsThisRun = 0;
    this.combatSystem.totalCoinsEarnedThisRun = 0;
    this.combatSystem.totalShardsEarnedThisRun = 0;
    this.combatSystem.onStarShardEarned = (n) => {
      this.saveData.starShards = (this.saveData.starShards || 0) + n;
      SaveManager.save(this.saveData);
    };
    this.combatSystem.totalDamageThisRun = 0;
    this.combatSystem.damageByAnimal = {};
    this.combatSystem.supportStats = {
      cat: { bonusDamage: 0, healedHp: 0, bonusGold: 0 },
      raccoon: { ampDamage: 0, cursedEnemies: 0 }
    };

    this.applySaveDataToGame();
    const unlockedSpeed = this.saveData.speedLevel || 1;
    const savedPref = Math.max(1, Math.min(unlockedSpeed, this.saveData.preferredSpeed || 1));
    this.gameSpeed = (unlockedSpeed > 1 && (this.saveData.highestWave || 1) > 1) ? savedPref : 1;
    if (this.arenaRenderer) this.arenaRenderer.setBiome(0, false);
    this.hud.updateBossBar(null);
    this.updateSpeedButton();

    // Cinematic Warp-In Sequence: Sanctuary Crystal drops into center first, then Guardians warp in one by one!
    const slotCount = this.baseCore ? this.baseCore.slots.length : 1;
    this.introWarp = {
      active: true,
      phase: 'warp_in',
      elapsed: 0,
      targetBiome: 0,
      warpOutDuration: 0.55,
      crystalDuration: 0.42,
      crystalLanded: false,
      slotStagger: 0.085,
      slotDuration: 0.28,
      landedSlots: new Set(),
      totalDuration: 0.46 + slotCount * 0.085 + 0.30
    };
    this._pendingWaveStart = true;
    this.lastTime = performance.now();
  }

  startBiomeWarp(targetBiomeIndex) {
    this.projectiles = [];
    this.enemyProjectiles = [];
    this.puddles = [];
    const slotCount = this.baseCore ? this.baseCore.slots.length : 1;
    if (this.soundManager) this.soundManager.play('feed_complete');
    this.introWarp = {
      active: true,
      phase: 'warp_out',
      elapsed: 0,
      targetBiome: targetBiomeIndex,
      warpOutDuration: 0.58,
      crystalDuration: 0.42,
      crystalLanded: false,
      slotStagger: 0.085,
      slotDuration: 0.28,
      landedSlots: new Set(),
      totalDuration: 0.46 + slotCount * 0.085 + 0.30
    };
  }

  _buildSlotContext() {
    return {
      baseCore: this.baseCore,
      enemies: this.enemies,
      projectiles: this.projectiles,
      particles: this.particles,
      soundManager: this.soundManager,
      floatingTexts: this.combatSystem.floatingTexts,
      onMortarLand: (tx, ty, p) => this.handleMortarLand(tx, ty, p),
      onEnemyKill: (enemy) => this.combatSystem.killEnemy(enemy),
      onDamage: (wKey, dmg) => this.combatSystem.recordDamage(wKey, dmg)
    };
  }

  handleSlotDown(slotIndex) {
    if (this.state !== 'BATTLE' || !this.baseCore) return;
    if (this.chestQte && this.chestQte.active) {
      return;
    }
    if (slotIndex >= 0 && slotIndex < this.baseCore.slots.length) {
      this.baseCore.slots[slotIndex].triggerPress(this._buildSlotContext());
    }
  }

  startChestQte(waveNumber) {
    // Only trigger Bonus Chest QTE on waves ending in 3 or 8 (Wave 3, 8, 13, 18, 23, 28, ...)
    const mod10 = waveNumber % 10;
    if (mod10 !== 3 && mod10 !== 8) {
      this.chestQte = { active: false };
      this._qteSwipe = null;
      return;
    }

    // Release any held keys / charging states so nothing gets stuck from battle
    if (this.inputManager && this.inputManager.releaseAllHeld) {
      this.inputManager.releaseAllHeld();
    }
    if (this.baseCore && this.baseCore.slots) {
      for (const s of this.baseCore.slots) {
        s.isCharging = false;
        s.chargeTime = 0;
        s.beamCharging = false;
        s.beamChargeTimer = 0;
      }
    }

    // Length increases by +1 each QTE wave: W3->3, W8->4, W13->5, W18->6, W23->7, W28+->8
    const qteTier = Math.floor(waveNumber / 5);
    const seqLen = Math.min(8, 3 + qteTier);
    const sequence = Array.from({ length: seqLen }, () => Math.floor(Math.random() * 4));
    const touchBonusTime = this.isTouchPrimary ? 0.8 : 0;
    const maxTime = Math.min(3.0, Math.max(2.0, 2.0 + (seqLen - 3) * 0.2)) + touchBonusTime;
    const baseGold = Math.round(20 + waveNumber * 6 + Math.pow(waveNumber, 2.0) * 2.1);

    this._qteSwipe = null;
    if (this.hud && this.hud.releaseAllPointers) {
      this.hud.releaseAllPointers();
    }

    this.chestQte = {
      active: true,
      wave: waveNumber,
      stage: 'intro', // 'intro' -> 'sequence' -> 'done'
      introTimer: 1.15,
      sequence,
      stepIndex: 0,
      timeLeft: maxTime,
      maxTime,
      startedAt: 0,
      baseGold,
      wrongFlash: 0,
      resultTimer: 0,
      resultText: '',
      resultColor: '#fde047'
    };
    if (this.soundManager) this.soundManager.play('coin_chime');
  }

  handleChestQteInput(slotIndex) {
    const q = this.chestQte;
    if (!q || !q.active || q.stage !== 'sequence') return;

    const expected = q.sequence[q.stepIndex];
    if (slotIndex === expected) {
      q.stepIndex++;
      if (this.soundManager) this.soundManager.play('coin_chime');
      if (q.stepIndex >= q.sequence.length) {
        // Completed Sequence Rush! Award bonus gold + 25% (+ Astral Luck Rune) chance for a Star Shard!
        const rewardGold = q.baseGold;
        const shardChance = 0.25 + (this.baseCore?.runeEffects?.astralLuckPct || 0);
        const wonShard = Math.random() < shardChance;
        q.stage = 'done';
        q.resultTimer = 1.85;
        q.resultText = wonShard
          ? `🎉 ปลดล็อกสำเร็จ! รับ +${rewardGold} ทอง & 💎 +1 ผลึกดาว!`
          : `🎉 ปลดล็อกสำเร็จ! รับ +${rewardGold} เหรียญทอง!`;
        q.resultColor = wonShard ? '#67e8f9' : '#fde047';

        if (this.combatSystem) {
          this.combatSystem.totalCoinsEarnedThisRun += rewardGold;
          if (wonShard) {
            this.combatSystem.totalShardsEarnedThisRun += 1;
            if (this.combatSystem.onStarShardEarned) this.combatSystem.onStarShardEarned(1);
          }
        }
        if (this.hud && this.baseCore && this.waveSystem) {
          this.hud.updateTopBar(
            this.waveSystem.currentWave,
            this.baseCore.hp,
            this.baseCore.maxHp,
            this.saveData.coins + (this.combatSystem ? this.combatSystem.totalCoinsEarnedThisRun : 0),
            this.combatSystem ? this.combatSystem.totalCoinsEarnedThisRun : 0,
            this.saveData.highestWave || 1,
            this.combatSystem ? this.combatSystem.totalShardsEarnedThisRun : 0,
            1
          );
        }
        if (this.soundManager) this.soundManager.play('reload_complete');
      }
    } else {
      q.wrongFlash = 0.22;
      q.timeLeft = Math.max(0.15, q.timeLeft - 0.35);
      if (this.soundManager) this.soundManager.play('reload_empty');
    }
  }

  updateChestQte(rawDt) {
    const q = this.chestQte;
    if (!q || !q.active) return;

    if (q.stage === 'intro') {
      q.introTimer -= rawDt;
      if (q.introTimer <= 0) {
        q.stage = 'sequence';
        q.startedAt = performance.now();
        if (this.soundManager) this.soundManager.play('unicorn_charge_full');
      }
      return;
    }

    // Hard wall-clock safety guard so QTE can never hang
    if (q.stage === 'sequence' && q.startedAt && performance.now() - q.startedAt > (q.maxTime + 2.2) * 1000) {
      q.active = false;
      return;
    }

    if (q.stage === 'done') {
      q.resultTimer -= rawDt;
      if (q.resultTimer <= 0) {
        q.active = false;
      }
      return;
    }

    if (q.wrongFlash > 0) {
      q.wrongFlash = Math.max(0, q.wrongFlash - rawDt);
    }

    q.timeLeft -= rawDt;
    if (q.timeLeft <= 0) {
      q.resultText = '⌛ หมดเวลา! หีบสมบัติหายไปแล้ว';
      q.resultColor = '#fb7185';
      q.stage = 'done';
      q.resultTimer = 0.85;
    }
  }

  handleSlotUp(slotIndex) {
    if (this.state !== 'BATTLE' || !this.baseCore) return;
    if (slotIndex >= 0 && slotIndex < this.baseCore.slots.length) {
      this.baseCore.slots[slotIndex].triggerRelease(this._buildSlotContext());
    }
  }

  handleSwapSlot(slotIndex, dir) {
    if ((this.state !== 'BATTLE' && this.state !== 'PAUSED') || !this.baseCore) return;
    const slots = this.baseCore.slots;
    const targetIndex = slotIndex + dir;
    if (slotIndex < 0 || targetIndex < 0 || slotIndex >= slots.length || targetIndex >= slots.length) return;

    // Swap live WeaponSlot instances (preserving current ammo, cooldowns, hype, charges!)
    [slots[slotIndex], slots[targetIndex]] = [slots[targetIndex], slots[slotIndex]];
    slots[slotIndex].slotIndex = slotIndex;
    slots[targetIndex].slotIndex = targetIndex;

    const count = slots.length;
    const orbitBase = this.baseCore.radius + (count > 5 ? 48 : 24);
    slots[slotIndex].updateMountPosition(this.baseCore.x, this.baseCore.y, orbitBase, count);
    slots[targetIndex].updateMountPosition(this.baseCore.x, this.baseCore.y, orbitBase, count);

    // Persist new hotkey order to SaveData
    if (Array.isArray(this.saveData.equipped) && targetIndex < this.saveData.equipped.length && slotIndex < this.saveData.equipped.length) {
      [this.saveData.equipped[slotIndex], this.saveData.equipped[targetIndex]] = [
        this.saveData.equipped[targetIndex],
        this.saveData.equipped[slotIndex]
      ];
      SaveManager.save(this.saveData);
    }

    if (this.soundManager) this.soundManager.play('coin_chime');
    if (this.hud) {
      this.hud.renderWeaponSlots(this.baseCore.slots, this.saveData.unlockedSlots);
      this.updateSpeedButton();
    }
  }

  updateTitleScreen() {
    const hasExistingSave = SaveManager.hasSave();
    const saveInfoBox = document.getElementById('save-info-box');
    const btnContinue = document.getElementById('btn-continue-game');
    const btnStart = document.getElementById('btn-start-game');
    const btnNewGame = document.getElementById('btn-new-game');
    const btnTitleShop = document.getElementById('btn-title-shop');

    if (hasExistingSave) {
      if (saveInfoBox) {
        saveInfoBox.classList.remove('hidden');
        const saveWave = document.getElementById('save-wave');
        const saveCoins = document.getElementById('save-coins');
        const saveShards = document.getElementById('save-shards');
        const saveAnimals = document.getElementById('save-animals');
        if (saveWave) saveWave.textContent = this.saveData.highestWave || 1;
        if (saveCoins) saveCoins.textContent = (this.saveData.coins || 0).toLocaleString();
        if (saveShards) saveShards.textContent = (this.saveData.starShards || 0).toLocaleString();
        if (saveAnimals) saveAnimals.textContent = (this.saveData.unlockedWeapons || ['duck']).length;
      }
      if (btnContinue) btnContinue.classList.remove('hidden');
      if (btnStart) btnStart.classList.add('hidden');
      if (btnNewGame) btnNewGame.classList.remove('hidden');
      if (btnTitleShop) btnTitleShop.classList.add('hidden');
    } else {
      if (saveInfoBox) saveInfoBox.classList.add('hidden');
      if (btnContinue) btnContinue.classList.add('hidden');
      if (btnStart) btnStart.classList.remove('hidden');
      if (btnNewGame) btnNewGame.classList.add('hidden');
      if (btnTitleShop) btnTitleShop.classList.add('hidden');
    }
  }

  handleSurrender() {
    if (this.state !== 'BATTLE' && this.state !== 'PAUSED') return;

    const modal = document.getElementById('confirm-modal');
    const btnOk = document.getElementById('btn-confirm-ok');
    const btnCancel = document.getElementById('btn-confirm-cancel');
    if (!modal || !btnOk || !btnCancel) return;

    const wasPaused = (this.state === 'PAUSED');
    if (!wasPaused) {
      this.state = 'PAUSED';
    }

    modal.classList.remove('hidden');

    const cleanup = () => {
      modal.classList.add('hidden');
      btnOk.removeEventListener('click', onConfirm);
      btnCancel.removeEventListener('click', onCancel);
    };

    const onCancel = () => {
      cleanup();
      if (!wasPaused) {
        this.state = 'BATTLE';
        this.lastTime = performance.now();
      }
    };

    const onConfirm = () => {
      cleanup();
      // 1. Clear battle entities & reset pause button
      this.enemies = [];
      this.projectiles = [];
      this.enemyProjectiles = [];
      this.puddles = [];
      this.particles.clear();
      this.combatSystem.floatingTexts = [];

      const btnPause = document.getElementById('btn-pause-toggle');
      if (btnPause) btnPause.innerHTML = svgIcon('pause', 13);

      // 2. Show full Game Over summary (with total damage, MVP breakdown, coins & shop access)
      this.handleGameOver();
    };

    btnOk.addEventListener('click', onConfirm);
    btnCancel.addEventListener('click', onCancel);
  }

  toggleGameSpeed() {
    if (this.state !== 'BATTLE' && this.state !== 'PAUSED') return;
    const unlockedSpeed = this.saveData.speedLevel || 1;
    const curWave = this.waveSystem ? this.waveSystem.currentWave : 1;
    const highest = this.saveData.highestWave || 1;
    if (unlockedSpeed <= 1 || curWave >= highest) {
      this.gameSpeed = 1;
      this.updateSpeedButton();
      return;
    }
    this.gameSpeed = this.gameSpeed >= unlockedSpeed ? 1 : this.gameSpeed + 1;
    this.saveData.preferredSpeed = this.gameSpeed;
    SaveManager.save(this.saveData);
    this.updateSpeedButton();
  }

  updateSpeedButton() {
    const btn = document.getElementById('btn-speed-toggle');
    if (!btn) return;
    const unlockedSpeed = this.saveData.speedLevel || 1;
    const curWave = this.waveSystem ? this.waveSystem.currentWave : 1;
    const highest = this.saveData.highestWave || 1;
    const canFastForward = unlockedSpeed > 1 && curWave < highest;

    if (!canFastForward && this.gameSpeed > 1) {
      this.gameSpeed = 1;
    }

    // Only mutate DOM when state actually changes — prevents innerHTML rebuilds at 60 FPS from cancelling clicks on the text/icon!
    const stateKey = `${canFastForward ? 1 : 0}:${this.gameSpeed}:${unlockedSpeed}:${highest}`;
    if (this._lastSpeedBtnKey === stateKey) return;
    this._lastSpeedBtnKey = stateKey;

    if (unlockedSpeed <= 1) {
      btn.style.display = 'none';
      btn.disabled = true;
      return;
    }
    btn.style.display = '';

    if (!canFastForward) {
      btn.innerHTML = `${svgIcon('fastForward', 12)} 1× ${svgIcon('lock', 11)}`;
      btn.disabled = true;
      btn.style.color = '#64748b';
      btn.title = `เร่งความเร็วได้เฉพาะด่านที่เคยผ่านแล้ว (ต่ำกว่าสถิติสูงสุด เวฟ ${highest})`;
    } else {
      btn.disabled = false;
      btn.innerHTML = `${svgIcon('fastForward', 12)} ${this.gameSpeed}×`;
      btn.style.color = this.gameSpeed > 1 ? '#fbbf24' : '#ffffff';
      btn.title = `คลิกเพื่อสลับความเร็ว (สูงสุด ${unlockedSpeed}× ในด่านที่เคยผ่านแล้ว)`;
    }
  }

  _initQteSwipeListeners() {
    const target = document.getElementById('game-container') || this.canvas;
    if (!target) return;
    const SWIPE_THRESHOLD = 24;

    target.addEventListener('pointerdown', (e) => {
      if (this.state !== 'BATTLE' || !this.chestQte || !this.chestQte.active) return;
      if (e.target && e.target.closest && e.target.closest('#top-bar')) return;
      if (e.pointerType === 'touch') {
        this.isTouchPrimary = true;
        e.preventDefault();
      }
      if (this.chestQte.stage !== 'sequence') return;
      this._qteSwipe = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        triggered: false
      };
    }, { passive: false });

    target.addEventListener('pointermove', (e) => {
      if (!this._qteSwipe || e.pointerId !== this._qteSwipe.pointerId) return;
      if (this.state !== 'BATTLE' || !this.chestQte || !this.chestQte.active || this.chestQte.stage !== 'sequence') {
        this._qteSwipe = null;
        return;
      }
      if (e.pointerType === 'touch') {
        e.preventDefault();
      }
      if (this._qteSwipe.triggered) return;

      const dx = e.clientX - this._qteSwipe.startX;
      const dy = e.clientY - this._qteSwipe.startY;
      if (Math.hypot(dx, dy) < SWIPE_THRESHOLD) return;

      // 0: Up, 1: Down, 2: Left, 3: Right (matches ARROW_TO_DIR in InputManager)
      let dirIndex;
      if (Math.abs(dy) >= Math.abs(dx)) {
        dirIndex = dy < 0 ? 0 : 1;
      } else {
        dirIndex = dx < 0 ? 2 : 3;
      }
      this._qteSwipe.triggered = true;
      this.handleChestQteInput(dirIndex);
    }, { passive: false });

    const endSwipe = (e) => {
      if (this._qteSwipe && (!e || e.pointerId === this._qteSwipe.pointerId)) {
        this._qteSwipe = null;
      }
    };
    window.addEventListener('pointerup', endSwipe);
    window.addEventListener('pointercancel', endSwipe);
  }

  pauseFromSystem() {
    if (this.inputManager && this.inputManager.releaseAllHeld) {
      this.inputManager.releaseAllHeld();
    }
    if (this.hud && this.hud.releaseAllPointers) {
      this.hud.releaseAllPointers();
    }
    this._qteSwipe = null;
    if (this.state === 'BATTLE') {
      this.state = 'PAUSED';
      const btn = document.getElementById('btn-pause-toggle');
      if (btn) btn.innerHTML = svgIcon('play', 13);
    }
  }

  togglePause() {
    if (this.state === 'BATTLE') {
      this.state = 'PAUSED';
      const btn = document.getElementById('btn-pause-toggle');
      if (btn) btn.innerHTML = svgIcon('play', 13);
    } else if (this.state === 'PAUSED') {
      this.state = 'BATTLE';
      this.lastTime = performance.now();
      const btn = document.getElementById('btn-pause-toggle');
      if (btn) btn.innerHTML = svgIcon('pause', 13);
    }
  }

  triggerScreenShake(intensity = 6, duration = 0.25) {
    this.screenShakeIntensity = intensity;
    this.screenShakeTime = duration;
  }

  handleMortarLand(targetX, targetY, projectile) {
    const mainPuddle = new AcidPuddle(
      targetX,
      targetY,
      projectile.puddleRadius,
      projectile.puddleDuration,
      projectile.puddleDamage,
      projectile.ownerKey || 'capybara'
    );
    mainPuddle.healingSteam = !!projectile.healingSteam;
    this.puddles.push(mainPuddle);

    if (projectile.clusterOnLand) {
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + Math.random() * 0.4;
        const dist = projectile.puddleRadius * 0.85;
        const sub = new AcidPuddle(
          targetX + Math.cos(a) * dist,
          targetY + Math.sin(a) * dist,
          Math.round(projectile.puddleRadius * 0.55),
          projectile.puddleDuration * 0.75,
          Math.round(projectile.puddleDamage * 0.65),
          projectile.ownerKey || 'capybara'
        );
        sub.healingSteam = !!projectile.healingSteam;
        this.puddles.push(sub);
      }
    }
    while (this.puddles.length > 16) {
      this.puddles.shift();
    }

    this.particles.emitExplosion(targetX, targetY, '#4ade80', 16, 120);
    this.soundManager.play('explosion');
  }

  handleSpawnMinion(typeKey, x, y) {
    const minion = new Enemy(typeKey, x, y, this.waveSystem.currentWave);
    minion.scrapValue = 0;
    minion.isSummoned = true;
    this.enemies.push(minion);
    if (this.particles) {
      this.particles.emitSparks(x, y, '#a855f7', 10, 125);
    }
    return minion;
  }

  handleEnemyFireProjectile(enemy) {
    if (!this.baseCore) return;
    const baseDmg = enemy.getEffectiveDamageToBase ? enemy.getEffectiveDamageToBase() : (enemy.damageToBase || 8);

    // Astral Sovereign fires escalating Cosmic Multi-Orb Volleys (Phase 1: 1 orb, Phase 2: 2 orbs, Phase 3: 3 orbs!)
    if (enemy.typeKey === 'astral_sovereign') {
      const orbCount = enemy.astralOrbCount || (enemy.bossPhase >= 3 ? 3 : (enemy.bossPhase === 2 ? 2 : 1));
      const perpAngle = Math.atan2(this.baseCore.y - enemy.y, this.baseCore.x - enemy.x) + Math.PI / 2;
      for (let i = 0; i < orbCount; i++) {
        const offset = (i - (orbCount - 1) / 2) * 26;
        this.enemyProjectiles.push(new EnemyProjectile({
          x: enemy.x + Math.cos(perpAngle) * offset,
          y: enemy.y + Math.sin(perpAngle) * offset,
          targetX: this.baseCore.x,
          targetY: this.baseCore.y,
          speed: (enemy.projectileSpeed || 285) - Math.abs(i - (orbCount - 1) / 2) * 18,
          damage: Math.round(baseDmg * (orbCount === 1 ? 1.15 : 0.72)),
          color: enemy.color,
          kind: 'astral_orb',
          chillDuration: enemy.chillDuration || 2.8,
          stunDuration: i === 0 ? (enemy.stunSlotDuration || 2.2) : 0
        }));
      }
      if (this.particles) {
        this.particles.emitSparks(enemy.x, enemy.y, '#38bdf8', 10, 140);
      }
      if (this.soundManager) this.soundManager.play('astral_orb_fire');
      return;
    }

    this.enemyProjectiles.push(new EnemyProjectile({
      x: enemy.x,
      y: enemy.y,
      targetX: this.baseCore.x,
      targetY: this.baseCore.y,
      speed: enemy.projectileSpeed || 260,
      damage: baseDmg,
      color: enemy.color,
      kind: enemy.projectileKind || 'arrow',
      chillDuration: enemy.chillDuration || 0,
      stunDuration: enemy.stunSlotDuration || 0
    }));
  }

  handleBossEvent(evt) {
    if (!evt) return;
    const isDemon = evt.boss?.typeKey === 'demon_lord' || evt.theme === 'demon';
    const pColor = isDemon ? '#dc2626' : '#a855f7';
    const pAccent = isDemon ? '#fb923c' : '#38bdf8';
    const pSpark = isDemon ? '#fca5a5' : '#e879f9';

    if (evt.type === 'rift_blink') {
      if (this.particles) {
        this.particles.addPortal(evt.fromX, evt.fromY + 4, 34, isDemon ? '#991b1b' : '#9333ea', isDemon ? '#f97316' : '#c084fc', 0.36);
        this.particles.addShockwave(evt.fromX, evt.fromY, 54, pColor, 0.30, 3);
        this.particles.emitSparks(evt.fromX, evt.fromY, pSpark, 10, 150);
        this.particles.addPortal(evt.toX, evt.toY + 4, 38, pColor, pAccent, 0.42);
        this.particles.addShockwave(evt.toX, evt.toY, 62, pAccent, 0.34, 3.5);
        this.particles.emitSparks(evt.toX, evt.toY, pAccent, 14, 175);
      }
      if (this.soundManager) this.soundManager.play('rift_blink');
    } else if (evt.type === 'void_gate') {
      if (this.particles) {
        this.particles.addPortal(evt.x, evt.y + 4, 42, pColor, pAccent, 1.35);
        this.particles.addShockwave(evt.x, evt.y, 68, pColor, 0.45, 3);
        this.particles.emitSparks(evt.x, evt.y, pSpark, 14, 145);
      }
      if (this.soundManager) this.soundManager.play('void_gate');
    } else if (evt.type === 'phase2_retreat') {
      if (this.hud) {
        this.hud.showAnnouncement('ราชันย์มิติเปิดประตูมิติ!', 'ระวังฝูงสมุนจากรอยแยกมิติ!', true);
      }
      if (this.soundManager) this.soundManager.play('void_gate');
      this.triggerScreenShake(7, 0.55);
    } else if (evt.type === 'nova_charge_start') {
      const boss = evt.boss;
      if (boss && this.particles) {
        this.particles.addShockwave(boss.x, boss.y, 96, '#38bdf8', 0.7, 4);
        this.particles.emitSparks(boss.x, boss.y, '#fde047', 20, 210);
      }
      if (this.hud) {
        this.hud.showAnnouncement('⚠️ ราชันย์มิติกำลังชาร์จลูกพลังงานดารา!', 'รีบทำลายลูกพลังงานก่อนถึงคริสตัล!', true);
      }
      if (this.soundManager) this.soundManager.play('nova_charge');
      this.triggerScreenShake(9, 0.85);
    } else if (evt.type === 'nova_launch') {
      const boss = evt.boss;
      if (!boss || !boss.active) return;
      const nova = new Enemy('astral_nova', boss.x, boss.y, this.waveSystem.currentWave);
      nova.maxHp = Math.max(800, Math.round(boss.maxHp * 0.16));
      nova.hp = nova.maxHp;
      nova.ownerBoss = boss;
      boss._activeNovaRef = nova;
      this.enemies.push(nova);

      if (this.particles) {
        this.particles.addShockwave(boss.x, boss.y, 110, '#f472b6', 0.6, 4.5);
        this.particles.emitExplosion(boss.x, boss.y, '#38bdf8', 24, 240);
      }
      if (this.soundManager) this.soundManager.play('nova_launch');
      this.triggerScreenShake(11, 0.5);
    }
  }

  handleGameOver() {
    this.state = 'GAMEOVER';
    this.chestQte = { active: false };
    this._qteSwipe = null;
    if (this.inputManager && this.inputManager.releaseAllHeld) {
      this.inputManager.releaseAllHeld();
    }
    if (this.soundManager && this.soundManager.setBgmMode) this.soundManager.setBgmMode('menu');

    const wavesSurvived = Math.max(0, this.waveSystem.currentWave - 1);
    const kills = this.combatSystem.totalKillsThisRun;
    const coinsEarned = this.combatSystem.totalCoinsEarnedThisRun;

    const previousBest = this.saveData.highestWave || 1;
    const isNewRecord = this.waveSystem.currentWave > previousBest;

    // Update save file
    this.saveData.coins += coinsEarned;
    this.saveData.totalKills = (this.saveData.totalKills || 0) + kills;
    if (this.waveSystem.currentWave > previousBest) {
      this.saveData.highestWave = this.waveSystem.currentWave;
    }
    const newBest = this.saveData.highestWave || 1;
    const unlockNotices = [];
    if (previousBest < 2 && newBest >= 2) {
      unlockNotices.push('ปลดล็อกสายผู้พิทักษ์ใหม่ในสมุดบันทึก: ผู้พิทักษ์แห่งวิหาร!');
    }
    if (previousBest < 4 && newBest >= 4) {
      unlockNotices.push('ปลดล็อกสายผู้พิทักษ์ใหม่ในสมุดบันทึก: ผู้ร่ายพรและคำสาป!');
    }
    if (previousBest < 6 && newBest >= 6) {
      unlockNotices.push('ปลดล็อกสายผู้พิทักษ์ใหม่ในสมุดบันทึก: จ้าวแห่งจังหวะเวท!');
    }
    if (previousBest < 11 && newBest >= 11) {
      unlockNotices.push('คริสตัลปลดล็อกความสามารถ: เวทแห่งกาลเวลา!');
      unlockNotices.push('ผนึกผู้พิทักษ์ระดับใหม่ในสมุดบันทึกคลายออกแล้ว!');
    }
    if (previousBest < 21 && newBest >= 21) {
      unlockNotices.push('คริสตัลปลดล็อก: การอัญเชิญรูน!');
      unlockNotices.push('ผนึกผู้พิทักษ์ระดับใหม่ในสมุดบันทึกคลายออกแล้ว!');
    }
    if (previousBest < 31 && newBest >= 31) {
      unlockNotices.push('ผนึกผู้พิทักษ์ในตำนานในสมุดบันทึกคลายออกแล้ว!');
    }
    const hasShopNotice = getCrystalMilestoneLevel(newBest) > (this.saveData.seenRuneTier || 0);
    SaveManager.save(this.saveData);

    this.gameOverModal.show(
      wavesSurvived,
      kills,
      coinsEarned,
      this.saveData.coins,
      this.saveData.highestWave,
      isNewRecord,
      this.combatSystem.totalDamageThisRun,
      this.combatSystem.damageByAnimal,
      {
        cat: {
          ...this.combatSystem.supportStats.cat,
          healedHp: Math.round(this.baseCore.catHealedHp || 0)
        },
        raccoon: {
          ...this.combatSystem.supportStats.raccoon,
          cursedEnemies: this.baseCore.raccoonCursedCount || 0
        }
      },
      unlockNotices,
      hasShopNotice,
      this.combatSystem.totalShardsEarnedThisRun || 0,
      this.saveData.starShards || 0
    );
  }

  _updateIntroWarp(dt) {
    const w = this.introWarp;
    if (!w || !w.active) return;
    w.elapsed += dt;

    // Phase A: Warp-Out from previous biome before switching arena
    if (w.phase === 'warp_out') {
      this.particles.update(dt);
      if (w.elapsed >= w.warpOutDuration) {
        if (this.arenaRenderer) {
          this.arenaRenderer.setBiome(w.targetBiome, true);
          const info = this.arenaRenderer.getBiomeInfo(w.targetBiome);
          if (this.hud && info) {
            this.hud.showAnnouncement(`วาร์ปสู่เขตใหม่: ${info.name}`, info.subtitle, false);
          }
        }
        w.phase = 'warp_in';
        w.elapsed = 0;
        w.crystalLanded = false;
        w.landedSlots.clear();
      }
      return;
    }

    // Phase B: Warp-In (Crystal drops down to center first, then Guardians follow)
    const beamColor = this.arenaRenderer ? this.arenaRenderer.getBiomeInfo().beamColor : '#38bdf8';
    if (!w.crystalLanded && w.elapsed >= w.crystalDuration * 0.82 && this.baseCore) {
      w.crystalLanded = true;
      this.triggerScreenShake(7, 0.22);
      if (this.soundManager) this.soundManager.play('feed_complete');
      this.particles.emit(this.baseCore.x, this.baseCore.y + 8, beamColor, 22, 190, 0.55);
      this.particles.emit(this.baseCore.x, this.baseCore.y + 8, '#fde047', 16, 150, 0.48);
    }

    // Staggered Guardian touchdown sparkles
    if (this.baseCore) {
      for (let i = 0; i < this.baseCore.slots.length; i++) {
        const slot = this.baseCore.slots[i];
        const landAt = w.crystalDuration + 0.04 + i * w.slotStagger + w.slotDuration * 0.85;
        if (!w.landedSlots.has(i) && w.elapsed >= landAt) {
          w.landedSlots.add(i);
          if (this.soundManager) this.soundManager.play('coin_chime');
          this.particles.emit(slot.x, slot.y + 10, slot.def.color || '#fde047', 12, 120, 0.4);
          this.particles.emit(slot.x, slot.y + 10, '#fffbeb', 6, 85, 0.32);
        }
      }
    }

    this.particles.update(dt);
    if (this.screenShakeTime > 0) {
      this.screenShakeTime -= dt;
      if (this.screenShakeTime < 0) this.screenShakeTime = 0;
    }

    if (w.elapsed >= w.totalDuration) {
      w.active = false;
      if (this._pendingWaveStart) {
        this._pendingWaveStart = false;
        this.waveSystem.startNewGame();
      }
    }
  }

  _drawWarpBeam(ctx, x, y, progress, color, width = 46) {
    const beamAlpha = progress < 0.7 ? Math.sin((progress / 0.7) * Math.PI) : Math.max(0, (1 - progress) / 0.3) * 0.55;
    if (beamAlpha <= 0.01) return;

    ctx.save();
    // Vertical teleport light pillar
    const grad = ctx.createLinearGradient(x, y - 340, x, y + 18);
    grad.addColorStop(0, 'rgba(255, 251, 235, 0)');
    grad.addColorStop(0.55, color);
    grad.addColorStop(1, 'rgba(255, 251, 235, 0.92)');
    ctx.globalAlpha = beamAlpha * 0.55;
    ctx.fillStyle = grad;
    const beamW = width * (1.15 - progress * 0.45);
    ctx.fillRect(x - beamW / 2, y - 340, beamW, 356);

    // Inner bright core line
    ctx.globalAlpha = beamAlpha * 0.85;
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(x - beamW * 0.16, y - 340, beamW * 0.32, 354);

    // Expanding ground rune ring
    const ringR = width * (0.4 + progress * 0.95);
    ctx.globalAlpha = beamAlpha * 0.9;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y + 10, ringR, ringR * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  loop() {
    requestAnimationFrame(() => this.loop());
    if (document.hidden) return;

    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;

    try {
      if (this.state === 'BATTLE') {
        this._stepBattle(dt);
      }
      this.draw();
    } catch (err) {
      console.error('Game loop error:', err);
    }
  }

  update(dt) {
    // 1. Update Wave Spawning & Record newly encountered enemies in Bestiary
    this.combatSystem.currentWave = this.waveSystem.currentWave;
    if (this.baseCore) this.baseCore.currentWave = this.waveSystem.currentWave;
    this.waveSystem.update(dt, this.enemies, !!(this.chestQte && this.chestQte.active));
    if (!this._seenSet) this._seenSet = new Set(this.saveData.seenEnemies || []);
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.isNovaOrb && !this._seenSet.has(e.typeKey)) {
        this._seenSet.add(e.typeKey);
        this.recordEnemySeen(e);
      }
    }

    // 2. Update Bastion Core and mounted turrets
    this.baseCore.update(
      dt,
      this.enemies,
      this.projectiles,
      this.particles,
      this.soundManager,
      this.combatSystem.floatingTexts,
      (tx, ty, p) => this.handleMortarLand(tx, ty, p),
      (enemy) => this.combatSystem.killEnemy(enemy),
      (wKey, dmg) => this.combatSystem.recordDamage(wKey, dmg)
    );
    this.combatSystem.tempCoinMultiplier = this.baseCore.teamBuffTimer > 0 ? this.baseCore.teamBuffGoldMult : 1.0;
    this.combatSystem.tempDamageMultiplier = this.baseCore.teamBuffTimer > 0 ? this.baseCore.teamBuffDamageMult : 1.0;

    // 3. Update Enemies + O(N) Spatial Grid Separation
    const grid = this.combatSystem.buildSpatialGrid(this.enemies, 48);
    const nearby = [];
    for (const enemy of this.enemies) {
      if (!enemy.active) continue;
      enemy.update(
        dt,
        this.baseCore.x,
        this.baseCore.y,
        (type, x, y) => this.handleSpawnMinion(type, x, y),
        (e) => this.handleEnemyFireProjectile(e),
        (evt) => this.handleBossEvent(evt)
      );
      nearby.length = 0;
      this.combatSystem.querySpatialGrid(grid, enemy.x, enemy.y, 48, nearby);
      enemy.applySeparation(nearby, dt);
    }
    this.combatSystem.processHealerAuras(this.enemies, dt, grid);

    // 4. Update Projectiles (+ Enemy Ranged Projectiles)
    for (const proj of this.projectiles) {
      proj.update(dt, (tx, ty, p) => this.handleMortarLand(tx, ty, p), this.enemies, this.projectiles, this.particles);
    }
    for (const eProj of this.enemyProjectiles) {
      eProj.update(dt, this.baseCore, this.particles, this.soundManager, (dmgTaken) => {
        this.combatSystem.pushFloatingText(new FloatingText(
          this.baseCore.x + (Math.random() - 0.5) * 20,
          this.baseCore.y - 18,
          `-${dmgTaken}`,
          '#ff3b68',
          12,
          0.75
        ));
      });
    }

    // 5. Update Acid Puddles (+ Capybara 'steam' healing perk)
    let steamCount = 0;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const puddle = this.puddles[i];
      puddle.update(dt, this.enemies, this.combatSystem);
      if (puddle.active && puddle.healingSteam) steamCount++;
      if (!puddle.active) {
        this.puddles.splice(i, 1);
      }
    }
    if (steamCount > 0 && this.baseCore.hp > 0 && this.baseCore.hp < this.baseCore.maxHp) {
      this.baseCore.hp = Math.min(this.baseCore.maxHp, this.baseCore.hp + this.baseCore.maxHp * Math.min(0.015, steamCount * 0.004) * dt);
    }

    // 6. Process Combat Collisions (Projectiles -> Enemies & Enemies -> Base)
    if (this.projectiles.length > 0 && this.enemies.length > 0) {
      const combatGrid = this.combatSystem.buildSpatialGrid(this.enemies, 48);
      this.combatSystem.processProjectiles(this.projectiles, this.enemies, combatGrid);
    }
    this.combatSystem.processEnemyBaseCollisions(this.baseCore, this.enemies, dt);

    // 7. Cleanup inactive entities (in-place compaction — avoids per-tick array GC!)
    const compactActive = (arr) => {
      let write = 0;
      for (let i = 0; i < arr.length; i++) {
        if (arr[i].active) arr[write++] = arr[i];
      }
      arr.length = write;
    };
    compactActive(this.projectiles);
    compactActive(this.enemyProjectiles);
    compactActive(this.enemies);

    // 8. Update Particles & Floating text
    this.particles.update(dt);
    this.combatSystem.update(dt);

    // 9. Screen shake countdown
    if (this.screenShakeTime > 0) {
      this.screenShakeTime -= dt;
    }

    // 10. Base destroyed check (HUD synced once per frame in _stepBattle)
    if (this.baseCore.hp <= 0) {
      this.handleGameOver();
    }
  }

  _stepSpriteWarmup() {
    if (this._spriteWarmupDone) return;
    if (!this._spriteWarmupQueue) {
      this._spriteWarmupQueue = [];
      for (const key of Object.keys(EnemiesData)) {
        const isPhased = key === 'demon_lord' || key === 'astral_sovereign';
        const phases = isPhased ? [1, 2, 3] : [1];
        for (const p of phases) {
          this._spriteWarmupQueue.push({ key, phase: p });
        }
      }
    }
    if (this._spriteWarmupQueue.length === 0) {
      this._spriteWarmupDone = true;
      return;
    }
    const item = this._spriteWarmupQueue.shift();
    const isBoss = !!EnemiesData[item.key]?.isBoss;
    const customSize = getCustomEnemyFrameSize(item.key);
    const spriteSize = (isBoss && customSize >= 96) ? customSize : 64;
    const cacheKey = (item.key === 'demon_lord' || item.key === 'astral_sovereign')
      ? `game:enemy${spriteSize}:${item.key}:p${item.phase}`
      : `game:enemy${spriteSize}:${item.key}`;
    SpriteCache.getOrBakePixel(cacheKey, spriteSize / 2, 4, (c, ph) => {
      paintEnemySprite(c, item.key, ph, item.phase, spriteSize);
    });
  }

  draw() {
    const now = performance.now();
    const ctx = this.ctx;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0c0f18';
    ctx.fillRect(0, 0, GameConfig.CANVAS_WIDTH, GameConfig.CANVAS_HEIGHT);

    if (this.screenShakeTime > 0) {
      const shakeX = Math.round((Math.random() - 0.5) * this.screenShakeIntensity) * 2;
      const shakeY = Math.round((Math.random() - 0.5) * this.screenShakeIntensity) * 2;
      ctx.translate(shakeX, shakeY);
    }

    // 1. Baked Stone Dungeon Sanctuary (640x360 scaled 2x) + Ambient Fireflies
    this.arenaRenderer.drawBackground(ctx, now);

    // 1.1 Incremental background sprite pre-warming (1 sprite per idle frame to prevent mid-battle bake hitches!)
    this._stepSpriteWarmup();

    // Boiling Yuzu Onsen Puddles on floor
    for (const puddle of this.puddles) {
      puddle.draw(ctx, now);
    }

    // Sanctuary Dais & Rotating Pixel Rune Ring
    if (this.baseCore) {
      this.baseCore.drawFloor(ctx);
      const hoverIdx = this.hudHoverSlot >= 0 ? this.hudHoverSlot : this.canvasHoverSlot;
      if ((this.state === 'BATTLE' || this.state === 'PAUSED') && hoverIdx >= 0 && hoverIdx < this.baseCore.slots.length) {
        this.baseCore.slots[hoverIdx].drawRangeIndicator(ctx, this.baseCore);
      }
    }

    // Ground fissures (Unicorn prism orb crack trails) drawn directly on dungeon floor
    this.particles.drawGroundCracks(ctx);

    const warp = this.introWarp && this.introWarp.active ? this.introWarp : null;
    const biomeBeam = this.arenaRenderer ? this.arenaRenderer.getBiomeInfo().beamColor : '#38bdf8';

    // Ground-plane magic circles, shockwaves, ready-auras & Kitsune target runes (ALWAYS under guardians!)
    if (this.baseCore && !warp) {
      for (const slot of this.baseCore.slots) {
        if (slot.drawGroundEffects) slot.drawGroundEffects(ctx, now);
      }
    }

    // 2.5D Y-Sorted Draw List (Crystal + 64x64 Guardians + Active Enemies) — Zero-allocation array reuse!
    const drawList = this._drawList || (this._drawList = []);
    drawList.length = 0;
    if (this.baseCore) {
      drawList.push(this.baseCore);
      for (let i = 0; i < this.baseCore.slots.length; i++) {
        drawList.push(this.baseCore.slots[i]);
      }
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      if (enemy.active) drawList.push(enemy);
    }
    drawList.sort((a, b) => a.y - b.y);

    for (let i = 0; i < drawList.length; i++) {
      const item = drawList[i];
      if (item === this.baseCore) {
        if (warp && warp.phase === 'warp_out') {
          const p = Math.max(0, Math.min(1, warp.elapsed / warp.warpOutDuration));
          this._drawWarpBeam(ctx, this.baseCore.x, this.baseCore.y, p, biomeBeam, 72);
          if (p < 0.88) {
            const ease = p * p * p;
            const liftY = -ease * 250;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p * 1.15);
            ctx.translate(this.baseCore.x, this.baseCore.y + liftY);
            ctx.scale(1 - ease * 0.3, 1 + ease * 0.4);
            ctx.translate(-this.baseCore.x, -this.baseCore.y);
            this.baseCore.drawCrystal(ctx, now);
            ctx.restore();
          }
        } else if (warp) {
          const p = Math.max(0, Math.min(1, warp.elapsed / warp.crystalDuration));
          this._drawWarpBeam(ctx, this.baseCore.x, this.baseCore.y, p, biomeBeam, 72);
          if (p > 0.08) {
            const ease = 1 - Math.pow(1 - p, 3);
            const dropY = (1 - ease) * -240;
            const scaleX = 0.72 + ease * 0.28;
            const scaleY = 1.38 - ease * 0.38;
            ctx.save();
            ctx.globalAlpha = Math.min(1, p * 2.4);
            ctx.translate(this.baseCore.x, this.baseCore.y + dropY);
            ctx.scale(scaleX, scaleY);
            ctx.translate(-this.baseCore.x, -this.baseCore.y);
            this.baseCore.drawCrystal(ctx, now);
            ctx.restore();
          }
        } else {
          this.baseCore.drawCrystal(ctx, now);
        }
      } else if (item.weaponKey !== undefined) {
        if (warp && warp.phase === 'warp_out') {
          const p = Math.max(0, Math.min(1, warp.elapsed / (warp.warpOutDuration * 0.82)));
          if (p < 1) {
            this._drawWarpBeam(ctx, item.x, item.y, p, item.def.color || '#fde047', 40);
            const ease = p * p * p;
            const liftY = -ease * 130;
            ctx.save();
            ctx.globalAlpha = Math.max(0, 1 - p * 1.2);
            ctx.translate(item.x, item.y + liftY);
            ctx.scale(1 - ease * 0.45, 1 + ease * 0.25);
            ctx.translate(-item.x, -item.y);
            item.draw(ctx, now, false);
            ctx.restore();
          }
        } else if (warp) {
          const slotIdx = this.baseCore.slots.indexOf(item);
          const startAt = warp.crystalDuration + 0.04 + slotIdx * warp.slotStagger;
          if (warp.elapsed < startAt) continue;
          const p = Math.max(0, Math.min(1, (warp.elapsed - startAt) / warp.slotDuration));
          if (p < 1) {
            this._drawWarpBeam(ctx, item.x, item.y, p, item.def.color || '#fde047', 40);
            const ease = 1 - Math.pow(1 - p, 3);
            const dropY = (1 - ease) * -110;
            const sc = 0.45 + ease * 0.55;
            ctx.save();
            ctx.globalAlpha = Math.min(1, p * 2.5);
            ctx.translate(item.x, item.y + dropY);
            ctx.scale(sc, sc);
            ctx.translate(-item.x, -item.y);
            item.draw(ctx, now, false);
            ctx.restore();
          } else {
            item.draw(ctx, now, false);
          }
        } else {
          item.draw(ctx, now, false);
        }
      } else {
        item.draw(ctx, now, false);
      }
    }
    drawList.length = 0;

    // Projectiles, Aim Reticles & Pixel VFX
    for (const proj of this.projectiles) {
      proj.draw(ctx);
    }
    for (const eProj of this.enemyProjectiles) {
      eProj.draw(ctx);
    }
    if (this.baseCore && !warp) {
      for (const slot of this.baseCore.slots) {
        if (slot.drawReticle) slot.drawReticle(ctx, now);
      }
    }
    this.particles.draw(ctx);

    // 2. Crisp High-Res Status Badges, Floating Text & Pause Overlay (hidden during warp sequence)
    if (this.baseCore && !warp) {
      for (const slot of this.baseCore.slots) {
        slot.drawStatusOverlay(ctx, now);
      }
    }
    for (const enemy of this.enemies) {
      if (enemy.active && enemy.isBoss) {
        enemy.drawStatusOverlay(ctx);
      }
    }
    this.combatSystem.draw(ctx);

    if (this.baseCore && this.baseCore.damageFlashTimer > 0) {
      const alpha = Math.min(1, this.baseCore.damageFlashTimer / (this.baseCore.damageFlashDuration || 0.24));
      const w = GameConfig.CANVAS_WIDTH;
      const h = GameConfig.CANVAS_HEIGHT;
      if (!this._damageFlashGrad) {
        const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.6);
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.08)');
        grad.addColorStop(1, 'rgba(220, 38, 38, 0.46)');
        this._damageFlashGrad = grad;
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = this._damageFlashGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    if (this.chestQte && this.chestQte.active) {
      this.drawChestQte(ctx, now);
    }

    if (this.state === 'PAUSED') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(0, 0, GameConfig.CANVAS_WIDTH, GameConfig.CANVAS_HEIGHT);
      ctx.font = 'bold 30px "Kanit", sans-serif';
      ctx.fillStyle = '#ffdf4a';
      ctx.textAlign = 'center';
      ctx.fillText('หยุดชั่วคราว', GameConfig.CENTER_X, GameConfig.CENTER_Y - 10);
      ctx.font = '15px "Kanit", sans-serif';
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('กด Space เพื่อเล่นต่อ', GameConfig.CENTER_X, GameConfig.CENTER_Y + 24);
    }

    ctx.restore();
  }

  drawChestQte(ctx, now = performance.now()) {
    const q = this.chestQte;
    if (!q || !q.active) return;

    const cx = GameConfig.CENTER_X;
    const cy = GameConfig.CENTER_Y - 14;
    const w = 520;
    const h = 186;
    const shake = q.wrongFlash > 0 ? Math.sin(now * 0.08) * 6 : 0;
    const bx = Math.round(cx - w / 2 + shake);
    const by = Math.round(cy - h / 2);
    const dirToLabel = (d) => ['↑', '↓', '←', '→'][d] || '↑';

    ctx.save();
    // 1. Cozy Wooden Plaque Treasure Chest Frame with Chamfered Corners & Brass Rivets
    const drawPlaque = (px, py, pw, ph, c = 10) => {
      ctx.beginPath();
      ctx.moveTo(px + c, py);
      ctx.lineTo(px + pw - c, py);
      ctx.lineTo(px + pw, py + c);
      ctx.lineTo(px + pw, py + ph - c);
      ctx.lineTo(px + pw - c, py + ph);
      ctx.lineTo(px + c, py + ph);
      ctx.lineTo(px, py + ph - c);
      ctx.lineTo(px, py + c);
      ctx.closePath();
    };
    drawPlaque(bx + 4, by + 6, w, h, 12);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fill();

    drawPlaque(bx, by, w, h, 12);
    ctx.fillStyle = q.wrongFlash > 0 ? '#f5c2c2' : '#efe2c6';
    ctx.fill();
    ctx.strokeStyle = '#2a1d17';
    ctx.lineWidth = 5;
    ctx.stroke();

    drawPlaque(bx + 4, by + 4, w - 8, h - 8, 9);
    ctx.strokeStyle = q.stage === 'done' ? q.resultColor : '#c89b54';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // 4 Antique Brass Corner Studs
    for (const [rx, ry] of [[bx + 14, by + 14], [bx + w - 14, by + 14], [bx + 14, by + h - 14], [bx + w - 14, by + h - 14]]) {
      ctx.fillStyle = '#c89b54';
      ctx.beginPath();
      ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 16-Bit Pixel Treasure Chest Icon on Left
    const chX = bx + 48;
    const chY = by + 92;
    ctx.fillStyle = '#07040e';
    ctx.fillRect(chX - 24, chY - 18, 48, 38);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(chX - 22, chY - 6, 44, 24);
    ctx.fillStyle = q.stage === 'done' && q.resultColor !== '#fb7185' ? '#fde047' : '#92400e';
    ctx.fillRect(chX - 22, chY - 16, 44, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(chX - 22, chY - 6, 44, 4);
    ctx.fillRect(chX - 6, chY - 8, 12, 10);
    ctx.fillStyle = '#07040e';
    ctx.fillRect(chX - 2, chY - 4, 4, 4);

    // 3. Header Title & Timer Bar
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Kanit", sans-serif';
    ctx.fillStyle = '#8a5a00';
    ctx.fillText(`🎁 หีบสมบัติลับ (+${q.baseGold} เหรียญทอง)`, cx + 28, by + 28);

    if (q.stage === 'intro') {
      ctx.font = 'bold 21px "Kanit", sans-serif';
      ctx.fillStyle = '#9e2a2b';
      ctx.fillText('✨ พบหีบสมบัติ! ✨', cx + 28, by + 84);
      ctx.font = 'bold 14px "Kanit", sans-serif';
      ctx.fillStyle = '#2c1e16';
      const introHint = this.isTouchPrimary
        ? 'เตรียมปัดนิ้วกลางจอ (↑ ↓ ← →) เพื่อปลดล็อก!'
        : 'เตรียมกดปุ่มลูกศร (↑ ↓ ← →) เพื่อปลดล็อก!';
      ctx.fillText(introHint, cx + 28, by + 118);
      ctx.restore();
      return;
    }

    if (q.stage === 'done') {
      ctx.font = 'bold 20px "Kanit", sans-serif';
      ctx.fillStyle = q.resultColor === '#fde047' ? '#1e5631' : '#9e2a2b';
      ctx.fillText(q.resultText, cx + 28, by + 104);
      ctx.restore();
      return;
    }

    // Timer bar at bottom of box
    const ratio = Math.max(0, Math.min(1, q.timeLeft / q.maxTime));
    ctx.fillStyle = '#d5bc8f';
    ctx.fillRect(bx + 24, by + h - 22, w - 48, 10);
    ctx.fillStyle = ratio > 0.35 ? '#23406e' : '#9e2a2b';
    ctx.fillRect(bx + 26, by + h - 20, Math.round((w - 52) * ratio), 6);

    ctx.font = 'bold 13px "Kanit", sans-serif';
    ctx.fillStyle = '#4a3220';
    const seqHint = this.isTouchPrimary
      ? 'ปัดนิ้วกลางจอตามทิศลูกศรให้ทันเวลา!'
      : 'กดปุ่มลูกศรตามลำดับให้ทันเวลา!';
    ctx.fillText(seqHint, cx + 28, by + 54);

    const boxSize = q.sequence.length >= 7 ? 40 : 44;
    const gap = q.sequence.length >= 7 ? 7 : 10;
    const totalW = q.sequence.length * boxSize + (q.sequence.length - 1) * gap;
    const startX = Math.round(cx + 28 - totalW / 2);
    const rowY = by + 76;

    for (let i = 0; i < q.sequence.length; i++) {
      const kx = startX + i * (boxSize + gap);
      const isDone = i < q.stepIndex;
      const isCurrent = i === q.stepIndex;
      const label = dirToLabel(q.sequence[i]);

      ctx.fillStyle = isDone ? '#1e5631' : (isCurrent ? '#9e2a2b' : '#e4d1aa');
      ctx.fillRect(kx, rowY, boxSize, boxSize);
      ctx.strokeStyle = isDone ? '#143d22' : (isCurrent ? '#c89b54' : '#b59668');
      ctx.lineWidth = isCurrent ? 3 : 2;
      ctx.strokeRect(kx, rowY, boxSize, boxSize);

      ctx.font = 'bold 20px "Share Tech Mono", monospace';
      ctx.fillStyle = isDone ? '#f0fdf4' : (isCurrent ? '#fef3c7' : '#4a3220');
      ctx.fillText(isDone ? '✓' : label, kx + boxSize / 2, rowY + Math.round(boxSize * 0.68));
    }

    ctx.restore();
  }
}
