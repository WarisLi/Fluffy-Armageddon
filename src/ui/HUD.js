/**
 * HUD.js
 * Renders the top status indicators and the bottom Manual Reload Weapon Slot panel
 */
export class HUD {
  constructor(onSlotDown, onSlotUp = null, onSwapSlot = null, onSlotHover = null) {
    this.onSlotDown = onSlotDown;
    this.onSlotUp = onSlotUp;
    this.onSwapSlot = onSwapSlot;
    this.onSlotHover = onSlotHover;
    this.activePointers = new Map();
    this.hoveredSlot = -1;

    // DOM Elements
    this.waveDisplay = document.getElementById('wave-display');
    this.topBestWave = document.getElementById('top-best-wave');
    this.coreHpFill = document.getElementById('core-hp-fill');
    this.coreHpText = document.getElementById('core-hp-text');
    this.scrapDisplay = document.getElementById('scrap-display');
    this.shardsDisplay = document.getElementById('shards-display');
    this.slotsContainer = document.getElementById('slots-container');
    this.announcementBanner = document.getElementById('announcement-banner');
    this.announcementTitle = document.getElementById('announcement-title');
    this.announcementSubtitle = document.getElementById('announcement-subtitle');
    this.staggerWarning = document.getElementById('stagger-warning');
    this.bossBarContainer = document.getElementById('boss-bar-container');
    this.bossPhaseBadge = document.getElementById('boss-phase-badge');
    this.bossHpFill = document.getElementById('boss-hp-fill');
    this.bossShieldFill = document.getElementById('boss-shield-fill');
    this.bossWarningOverlay = document.getElementById('boss-warning-overlay');
    this.bossWarningTitle = document.getElementById('boss-warning-title');
    this.bossWarningSub = document.getElementById('boss-warning-sub');

    this.bannerTimeout = null;
    this.bossWarningTimeout = null;

    // Delegated pointerdown/up listener so swap buttons, clicks, and hold-to-charge cards work smoothly
    if (this.slotsContainer) {
      this.slotsContainer.addEventListener('pointerdown', (e) => {
        const swapBtn = e.target.closest('.slot-swap-btn[data-slot-index]');
        if (swapBtn) {
          e.stopPropagation();
          e.preventDefault();
          if (swapBtn.disabled) return;
          const idx = parseInt(swapBtn.dataset.slotIndex, 10);
          const dir = parseInt(swapBtn.dataset.dir, 10);
          if (this.onSwapSlot) this.onSwapSlot(idx, dir);
          return;
        }

        const card = e.target.closest('.weapon-slot-card[data-slot-index]');
        if (!card) return;
        if (e.pointerType === 'touch') {
          e.preventDefault();
        }
        const idx = parseInt(card.dataset.slotIndex, 10);
        const pid = e.pointerId !== undefined ? e.pointerId : 0;
        // Release previous slot if the same pointerId somehow fires again
        if (this.activePointers.has(pid)) {
          const prevIdx = this.activePointers.get(pid);
          this.activePointers.delete(pid);
          if (this.onSlotUp && prevIdx !== idx) this.onSlotUp(prevIdx);
        }
        this.activePointers.set(pid, idx);
        if (this.onSlotDown) this.onSlotDown(idx);
      });
      const releasePointer = (e) => {
        const pid = e && e.pointerId !== undefined ? e.pointerId : 0;
        if (this.activePointers.has(pid)) {
          const idx = this.activePointers.get(pid);
          this.activePointers.delete(pid);
          if (this.onSlotUp) this.onSlotUp(idx);
        }
      };
      const handleHoverMove = (e) => {
        if (e.pointerType === 'touch') return;
        const card = e.target.closest('.weapon-slot-card[data-slot-index]');
        const idx = card ? parseInt(card.dataset.slotIndex, 10) : -1;
        this.hoveredSlot = idx;
        if (this.onSlotHover) this.onSlotHover(idx);
      };
      this.slotsContainer.addEventListener('pointerover', handleHoverMove);
      this.slotsContainer.addEventListener('pointermove', handleHoverMove);
      this.slotsContainer.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        this.hoveredSlot = -1;
        if (this.onSlotHover) this.onSlotHover(-1);
      });
      window.addEventListener('pointerup', releasePointer);
      window.addEventListener('pointercancel', releasePointer);
      window.addEventListener('blur', () => this.releaseAllPointers());
    }
  }

  releaseAllPointers() {
    if (!this.activePointers || this.activePointers.size === 0) return;
    for (const idx of this.activePointers.values()) {
      if (this.onSlotUp) this.onSlotUp(idx);
    }
    this.activePointers.clear();
  }

  updateBossBar(boss) {
    if (!this.bossBarContainer) return;
    if (!boss || !boss.active) {
      this.bossBarContainer.classList.add('hidden');
      return;
    }

    this.bossBarContainer.classList.remove('hidden');
    const bossNameElem = document.getElementById('boss-name');
    if (bossNameElem) {
      bossNameElem.textContent = boss.name.toUpperCase();
    }

    if (boss.typeKey === 'orc_warlord') {
      if (this.bossPhaseBadge) this.bossPhaseBadge.textContent = 'บอส: ออร์คนักรบยักษ์';
    } else if (boss.typeKey === 'crimson_dragon') {
      if (this.bossPhaseBadge) this.bossPhaseBadge.textContent = 'บอส: มังกรแดงเพลิง';
    } else if (boss.typeKey === 'astral_sovereign') {
      const astralPhases = {
        1: 'เฟส 1: ม่านดารา',
        2: 'เฟส 2: รอยแยกมิติ',
        3: 'เฟส 3: จักรวาลวิบัติ'
      };
      if (this.bossPhaseBadge) {
        this.bossPhaseBadge.textContent = astralPhases[boss.bossPhase] || `เฟส ${boss.bossPhase}`;
      }
    } else {
      const phaseNames = {
        1: 'เฟส 1: บาเรีย',
        2: 'เฟส 2: เกราะหิน',
        3: 'เฟส 3: เรียกสมุน'
      };
      if (this.bossPhaseBadge) {
        this.bossPhaseBadge.textContent = phaseNames[boss.bossPhase] || `เฟส ${boss.bossPhase}`;
      }
    }

    if (this.bossHpFill) {
      const hpPct = Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100));
      this.bossHpFill.style.width = `${hpPct}%`;
    }

    if (this.bossShieldFill) {
      if (boss.maxShield > 0 && boss.shield > 0) {
        const shieldPct = Math.max(0, Math.min(100, (boss.shield / boss.maxShield) * 100));
        this.bossShieldFill.style.width = `${shieldPct}%`;
        this.bossShieldFill.style.display = 'block';
      } else {
        this.bossShieldFill.style.display = 'none';
      }
    }
  }

  updateTopBar(wave, hp, maxHp, totalCoins, runCoins, highestWave = 1, runShards = 0) {
    if (this.shardsDisplay) {
      this.shardsDisplay.textContent = (runShards || 0).toLocaleString();
    }
    if (this.waveDisplay) this.waveDisplay.textContent = wave;

    if (this.topBestWave) {
      this.topBestWave.textContent = Math.max(wave, highestWave);
    }

    if (this.coreHpFill && this.coreHpText) {
      const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
      this.coreHpFill.style.width = `${pct}%`;
      this.coreHpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;

      if (pct < 30) {
        this.coreHpFill.style.background = 'linear-gradient(180deg, #ef4444 0%, #991b1b 100%)';
      } else {
        this.coreHpFill.style.background = 'linear-gradient(180deg, #e04f4f 0%, #a81c22 100%)';
      }
    }

    if (this.scrapDisplay) {
      this.scrapDisplay.textContent = (runCoins || 0).toLocaleString();
    }
  }

  showAnnouncement(title, subtitle, isBoss = false) {
    if (!this.announcementBanner) return;

    if (this.bannerTimeout) clearTimeout(this.bannerTimeout);

    this.announcementTitle.textContent = title;
    this.announcementSubtitle.textContent = subtitle;

    if (isBoss) {
      this.announcementTitle.className = 'neon-red glitch-text';
    } else {
      this.announcementTitle.className = 'neon-yellow';
    }

    this.announcementBanner.classList.remove('hidden');

    this.bannerTimeout = setTimeout(() => {
      this.announcementBanner.classList.add('hidden');
    }, 2400);
  }

  showBossCinematic(title, subtitle) {
    if (!this.bossWarningOverlay) return;
    if (this.bossWarningTitle) this.bossWarningTitle.textContent = title;
    if (this.bossWarningSub) this.bossWarningSub.textContent = subtitle;

    this.bossWarningOverlay.classList.remove('hidden');
    if (this.bossWarningTimeout) clearTimeout(this.bossWarningTimeout);

    this.bossWarningTimeout = setTimeout(() => {
      this.bossWarningOverlay.classList.add('hidden');
    }, 2800);
  }

  renderWeaponSlots(slots, unlockedSlotCount) {
    if (!this.slotsContainer) return;

    let reloadingCount = 0;
    let html = '';

    const activeCount = Math.min(unlockedSlotCount, slots.length);
    for (let i = 0; i < activeCount; i++) {
      const keyLabel = i === 9 ? '0' : String(i + 1);
      const slot = slots[i];
      if (!slot) continue;

      const inputType = slot.inputType || 'reload';
      const isReloading = inputType === 'reload' && slot.isReloading;
      const isEmpty = inputType === 'reload' && slot.ammo === 0 && !isReloading;
      const isEmpLocked = slot.empLockedTimer > 0;

      if (isReloading) reloadingCount++;

      const isSkillReady = !isEmpLocked && (
        ((inputType === 'buff' || inputType === 'debuff') && slot.activeTimer <= 0 && slot.cooldownTimer <= 0) ||
        (inputType === 'aim' && slot.charges > 0) ||
        (inputType === 'hold' && slot.cooldownTimer <= 0 && !slot.isCharging)
      );

      let cardClasses = ['weapon-slot-card'];
      if (isReloading || (inputType === 'hold' && slot.isCharging)) cardClasses.push('is-reloading');
      if (isEmpty) cardClasses.push('is-empty');
      if (isEmpLocked) cardClasses.push('emp-locked');
      if (slot.activeTimer > 0 || (inputType === 'mash' && slot.hype >= 75)) cardClasses.push('is-active-buff');
      if (isSkillReady) cardClasses.push('is-skill-ready');
      if (i === this.hoveredSlot) cardClasses.push('is-hovered');

      let topRightVal = '';
      let topRightMax = '';
      let statusText = '';
      let progressPercent = 0;
      let progressClass = '';

      if (isEmpLocked) {
        topRightVal = '⚡';
        topRightMax = 'สาป';
        statusText = `ผนึก ${slot.empLockedTimer.toFixed(1)}วิ`;
        progressPercent = 100;
        progressClass = 'reloading';
      } else if (inputType === 'buff' || inputType === 'debuff') {
        if (slot.activeTimer > 0) {
          topRightVal = slot.activeTimer.toFixed(1);
          topRightMax = 'วิ';
          statusText = inputType === 'buff' ? '✨ บัฟทำงาน!' : '🔮 คำสาป!';
          progressPercent = 100;
        } else if (slot.cooldownTimer > 0) {
          topRightVal = Math.ceil(slot.cooldownTimer);
          topRightMax = 'CD';
          statusText = `รอ ${slot.cooldownTimer.toFixed(1)}วิ`;
          progressPercent = Math.max(0, 100 - (slot.cooldownTimer / slot.reloadDuration) * 100);
          progressClass = 'reloading';
        } else {
          topRightVal = 'พร้อม';
          topRightMax = `[${keyLabel}]`;
          statusText = `กด [${keyLabel}] ${slot.def.foodIcon}`;
          progressPercent = 100;
        }
      } else if (inputType === 'mash') {
        if (slot.cooldownTimer > 0) {
          const maxCd = slot.def.overdriveCooldown || 5.0;
          topRightVal = `${slot.cooldownTimer.toFixed(1)}วิ`;
          topRightMax = 'พัก';
          statusText = `พักกลอง ${slot.cooldownTimer.toFixed(1)}วิ`;
          progressPercent = Math.max(0, 100 - (slot.cooldownTimer / maxCd) * 100);
          progressClass = 'reloading';
        } else {
          const hpct = Math.round(slot.hype);
          topRightVal = `${hpct}%`;
          topRightMax = 'HYPE';
          statusText = hpct >= 70 ? `🥁 รัวเลย!` : `กด [${keyLabel}] รัวๆ`;
          progressPercent = hpct;
        }
      } else if (inputType === 'aim') {
        topRightVal = `${slot.charges}`;
        topRightMax = `/${slot.maxCharges}`;
        statusText = slot.charges > 0 ? `☄️ กด [${keyLabel}]` : `ชาร์จ ${Math.ceil(slot.chargeRechargeTime - slot.chargeRechargeTimer)}วิ`;
        progressPercent = slot.charges > 0 ? (slot.charges / slot.maxCharges) * 100 : (slot.chargeRechargeTimer / slot.chargeRechargeTime) * 100;
        if (slot.charges === 0) progressClass = 'reloading';
      } else if (inputType === 'hold') {
        if (slot.cooldownTimer > 0) {
          const maxCd = slot.def.cooldown || 2.0;
          topRightVal = `${slot.cooldownTimer.toFixed(1)}วิ`;
          topRightMax = 'พัก';
          statusText = `พักพลัง ${slot.cooldownTimer.toFixed(1)}วิ`;
          progressPercent = Math.max(0, 100 - (slot.cooldownTimer / maxCd) * 100);
          progressClass = 'reloading';
        } else if (slot.isCharging) {
          const pct = Math.round(Math.min(100, (slot.chargeTime / slot.maxChargeTime) * 100));
          topRightVal = `${pct}%`;
          topRightMax = 'MAX';
          statusText = pct >= 95 ? 'ปล่อยยิง!!' : 'กำลังชาร์จ...';
          progressPercent = pct;
          progressClass = 'reloading';
        } else {
          topRightVal = 'ค้าง';
          topRightMax = `[${keyLabel}]`;
          statusText = `กดค้าง [${keyLabel}] 🌈`;
          progressPercent = 0;
        }
      } else if (isReloading) {
        const reloadRatio = Math.min(1.0, slot.reloadTimer / slot.reloadDuration);
        topRightVal = `${slot.ammo}`;
        topRightMax = `/${slot.maxAmmo}`;
        statusText = `${slot.def.foodIcon} ${(slot.reloadDuration - slot.reloadTimer).toFixed(1)}วิ`;
        progressPercent = reloadRatio * 100;
        progressClass = 'reloading';
      } else if (isEmpty) {
        topRightVal = '0';
        topRightMax = `/${slot.maxAmmo}`;
        if (slot.hasPerk && slot.hasPerk('auto_reload')) {
          const totalDelay = slot.reloadDuration * 3;
          const rem = Math.max(0, totalDelay - (slot.autoReloadDelayTimer || 0));
          statusText = `🤖 รอ ${rem.toFixed(1)}วิ`;
          progressPercent = Math.min(100, ((slot.autoReloadDelayTimer || 0) / Math.max(0.1, totalDelay)) * 100);
        } else {
          statusText = `หิว! [${keyLabel}] ${slot.def.foodIcon}`;
          progressPercent = 0;
        }
      } else {
        topRightVal = `${slot.ammo}`;
        topRightMax = `/${slot.maxAmmo}`;
        statusText = `${slot.ammo}/${slot.maxAmmo}`;
        progressPercent = (slot.ammo / slot.maxAmmo) * 100;
      }

      const swapControls = activeCount > 1 ? `
        <div class="slot-swap-controls">
          <button type="button" class="slot-swap-btn" data-slot-index="${i}" data-dir="-1" ${i === 0 ? 'disabled' : ''} title="สลับไปช่องซ้าย">◀</button>
          <button type="button" class="slot-swap-btn" data-slot-index="${i}" data-dir="1" ${i >= activeCount - 1 ? 'disabled' : ''} title="สลับไปช่องขวา">▶</button>
        </div>
      ` : '';

      html += `
        <div class="${cardClasses.join(' ')}" data-slot-index="${i}">
          ${swapControls}
          <div class="slot-header">
            <span class="slot-key-badge">${keyLabel}</span>
            <span class="slot-name">${slot.def.shortName}</span>
          </div>
          <div class="slot-ammo-info">
            <span class="ammo-val">${topRightVal}</span>
            <span class="ammo-max">${topRightMax}</span>
          </div>
          <div class="slot-progress-bar">
            <div class="slot-progress-fill ${progressClass}" style="width: ${progressPercent}%; background-color: ${slot.def.color};"></div>
            <div class="slot-status-text">${statusText}</div>
          </div>
        </div>
      `;
    }

    this.slotsContainer.innerHTML = html;
  }
}

