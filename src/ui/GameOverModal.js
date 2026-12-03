import { WeaponsData } from '../config/WeaponsData.js';
import { paintAnimalSprite } from '../config/PixelSprites.js';
import { svgIcon } from './Icons.js';

/**
 * GameOverModal.js
 * Shows defeat summary, score calculations, and access to Shop or Restart
 */
export class GameOverModal {
  constructor(onOpenShop, onRestart) {
    this.onOpenShop = onOpenShop;
    this.onRestart = onRestart;

    this.modal = document.getElementById('game-over-modal');
    this.statWaves = document.getElementById('stat-waves');
    this.statKills = document.getElementById('stat-kills');
    this.statTotalDamage = document.getElementById('stat-total-damage');
    this.statSalvage = document.getElementById('stat-salvage');
    this.statTotalCoins = document.getElementById('stat-total-coins');
    this.statShardsEarned = document.getElementById('stat-shards-earned');
    this.statTotalShards = document.getElementById('stat-total-shards');
    this.statBestWave = document.getElementById('stat-best-wave');
    this.newRecordBadge = document.getElementById('new-record-badge');
    this.unlockBanner = document.getElementById('gameover-unlock-banner');
    this.shopBadge = document.getElementById('gameover-shop-badge');
    this.damageBreakdownList = document.getElementById('damage-breakdown-list');

    this.btnShop = document.getElementById('btn-open-shop');
    this.btnRetry = document.getElementById('btn-retry');
    this._iconCache = new Map();

    this.initEvents();
  }

  _getAnimalIcon(wKey) {
    if (this._iconCache.has(wKey)) return this._iconCache.get(wKey);
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(24, 26);
    ctx.scale(0.75, 0.75);
    paintAnimalSprite(ctx, wKey, 0.25);
    ctx.restore();
    const url = c.toDataURL();
    this._iconCache.set(wKey, url);
    return url;
  }

  initEvents() {
    if (this.btnShop) {
      this.btnShop.addEventListener('click', () => {
        this.hide();
        if (this.onOpenShop) this.onOpenShop();
      });
    }

    if (this.btnRetry) {
      this.btnRetry.addEventListener('click', () => {
        this.hide();
        if (this.onRestart) this.onRestart();
      });
    }
  }

  show(wavesSurvived, kills, salvageEarned, totalCoins, bestWave = 1, isNewRecord = false, totalDamage = 0, damageByAnimal = {}, supportStats = null, unlockNotices = [], hasShopNotice = false, shardsEarned = 0, totalShards = 0) {
    if (this.statWaves) this.statWaves.textContent = wavesSurvived;
    if (this.statKills) this.statKills.textContent = kills.toLocaleString();
    if (this.statTotalDamage) this.statTotalDamage.textContent = totalDamage.toLocaleString();
    if (this.statSalvage) this.statSalvage.textContent = `+${salvageEarned.toLocaleString()}`;
    if (this.statTotalCoins) this.statTotalCoins.textContent = totalCoins.toLocaleString();
    if (this.statShardsEarned) {
      this.statShardsEarned.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${svgIcon('starShard', 14)}+${(shardsEarned || 0).toLocaleString()}</span>`;
    }
    if (this.statTotalShards) {
      this.statTotalShards.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${svgIcon('starShard', 14)}${(totalShards || 0).toLocaleString()}</span>`;
    }
    if (this.statBestWave) this.statBestWave.textContent = `เวฟ ${bestWave}`;

    if (this.unlockBanner) {
      if (Array.isArray(unlockNotices) && unlockNotices.length > 0) {
        this.unlockBanner.innerHTML = unlockNotices.map((msg) => `
          <div style="display: flex; align-items: center; gap: 6px; color: #fde68a; font-weight: 700;">
            ${svgIcon('starShard', 13)} <span>${msg}</span>
          </div>
        `).join('');
        this.unlockBanner.classList.remove('hidden');
      } else {
        this.unlockBanner.classList.add('hidden');
      }
    }
    if (this.shopBadge) {
      this.shopBadge.classList.toggle('hidden', !(hasShopNotice || (Array.isArray(unlockNotices) && unlockNotices.length > 0)));
    }

    if (this.damageBreakdownList) {
      this._ensureSupportTooltipStyle();
      const map = { ...(damageByAnimal || {}) };
      const cat = supportStats?.cat || {};
      const raccoon = supportStats?.raccoon || {};
      if ((cat.bonusDamage > 0 || cat.healedHp > 0 || cat.bonusGold > 0) && !map.cat) {
        map.cat = 0;
      }
      if ((raccoon.ampDamage > 0 || raccoon.cursedEnemies > 0) && !map.raccoon) {
        map.raccoon = 0;
      }

      const entries = Object.entries(map)
        .filter(([wKey, dmg]) => dmg > 0 || wKey === 'cat' || wKey === 'raccoon')
        .sort((a, b) => b[1] - a[1]);

      if (entries.length === 0) {
        this.damageBreakdownList.innerHTML = '<div style="font-size: 12px; color: #6b4f35; text-align: center;">ยังไม่มีบันทึกดาเมจในรอบนี้</div>';
      } else {
        const sumDmg = Math.max(1, totalDamage || entries.reduce((acc, [, d]) => acc + d, 0));
        this.damageBreakdownList.innerHTML = `
          <div style="font-size: 12px; font-weight: 800; color: #9e2a2b; border-bottom: 1px dashed rgba(92, 64, 40, 0.35); padding-bottom: 4px; margin-bottom: 6px; display: flex; align-items: center; gap: 6px;">${svgIcon('book', 14, '#9e2a2b')} บันทึกดาเมจรายตัว (MVP)</div>
          ${entries.map(([wKey, dmg], idx) => {
            const w = WeaponsData[wKey] || { shortName: wKey, color: '#23406e' };
            const pct = Math.round((dmg / sumDmg) * 100);
            const supBadge = this._renderSupportBadge(wKey, supportStats);
            const iconUrl = this._getAnimalIcon(wKey);
            return `
              <div style="margin-bottom: 5px;">
                <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: #2c1e16; font-weight: 600; margin-bottom: 2px;">
                  <span style="display: inline-flex; align-items: center; gap: 5px;">
                    ${idx === 0 && dmg > 0 ? svgIcon('crown', 13, '#8a5a00') : ''}
                    <img src="${iconUrl}" alt="" style="width: 18px; height: 18px; image-rendering: pixelated; vertical-align: middle;" />
                    ${w.shortName}${supBadge}
                  </span>
                  <span style="font-family: var(--font-mono); color: #7a4d00; font-weight: 700;">${dmg.toLocaleString()} (${pct}%)</span>
                </div>
                <div style="height: 5px; background: rgba(92, 64, 40, 0.22); border-radius: 999px; overflow: hidden; width: 100%;">
                  <div style="height: 100%; width: ${pct}%; background: ${idx === 0 ? '#9e2a2b' : '#23406e'}; border-radius: 999px;"></div>
                </div>
              </div>
            `;
          }).join('')}
        `;
      }
    }

    if (this.newRecordBadge) {
      if (isNewRecord) {
        this.newRecordBadge.classList.remove('hidden');
      } else {
        this.newRecordBadge.classList.add('hidden');
      }
    }

    if (this.modal) this.modal.classList.remove('hidden');
  }

  _ensureSupportTooltipStyle() {
    if (document.getElementById('go-sup-style')) return;
    const style = document.createElement('style');
    style.id = 'go-sup-style';
    style.textContent = `
      .go-sup-badge {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        margin-left: 5px;
        padding: 0 4px;
        font-size: 10px;
        border-radius: 3px;
        background: rgba(56, 189, 248, 0.16);
        border: 1px solid rgba(56, 189, 248, 0.45);
        color: #7dd3fc;
        cursor: help;
        vertical-align: middle;
      }
      .go-sup-tip {
        opacity: 0;
        pointer-events: none;
        position: absolute;
        bottom: calc(100% + 6px);
        left: 0;
        min-width: 195px;
        background: #2a1d17;
        border: 2px solid #c89b54;
        border-radius: 8px;
        padding: 6px 8px;
        color: #f6e7c8;
        font-size: 11px;
        line-height: 1.5;
        z-index: 40;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.55);
        white-space: nowrap;
        transition: opacity 0.12s ease;
      }
      .go-sup-badge:hover .go-sup-tip {
        opacity: 1;
      }
    `;
    document.head.appendChild(style);
  }

  _renderSupportBadge(wKey, supportStats) {
    if (!supportStats) return '';
    if (wKey === 'cat') {
      const cat = supportStats.cat || {};
      const lines = [];
      if (cat.bonusDamage > 0) lines.push(`• เร่งดาเมจทีม: +${cat.bonusDamage.toLocaleString()}`);
      if (cat.healedHp > 0) lines.push(`• ฟื้นเลือดคริสตัล: +${cat.healedHp.toLocaleString()} HP`);
      if (cat.bonusGold > 0) lines.push(`• เสกทองเพิ่ม: +${cat.bonusGold.toLocaleString()} เหรียญ`);
      if (lines.length === 0) return '';
      return `
        <span class="go-sup-badge" style="background: rgba(138, 90, 0, 0.14); border-color: rgba(138, 90, 0, 0.5); color: #8a5a00;">
          ${svgIcon('spark', 11, '#8a5a00')}
          <span class="go-sup-tip" style="border-color: #c89b54;">
            <div style="font-weight: 700; color: #fde68a; margin-bottom: 2px;">ผลงานซัพพอร์ต (แมวกวัก)</div>
            ${lines.join('<br>')}
          </span>
        </span>
      `;
    }
    if (wKey === 'raccoon') {
      const raccoon = supportStats.raccoon || {};
      const lines = [];
      if (raccoon.ampDamage > 0) lines.push(`• คำสาปช่วยเร่งดาเมจ: +${raccoon.ampDamage.toLocaleString()}`);
      if (raccoon.cursedEnemies > 0) lines.push(`• สาปศัตรูทั้งหมด: ${raccoon.cursedEnemies.toLocaleString()} ตัว`);
      if (lines.length === 0) return '';
      return `
        <span class="go-sup-badge" style="background: rgba(109, 40, 217, 0.14); border-color: rgba(109, 40, 217, 0.45); color: #6d28d9;">
          ${svgIcon('orb', 11, '#6d28d9')}
          <span class="go-sup-tip" style="border-color: #c89b54;">
            <div style="font-weight: 700; color: #fde68a; margin-bottom: 2px;">ผลงานซัพพอร์ต (แรคคูนหมอผี)</div>
            ${lines.join('<br>')}
          </span>
        </span>
      `;
    }
    return '';
  }

  hide() {
    if (this.modal) this.modal.classList.add('hidden');
  }
}

