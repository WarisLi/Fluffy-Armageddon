import { Game } from './core/Game.js';
import { GameConfig } from './config/GameConfig.js';
import { svgIcon } from './ui/Icons.js';

/**
 * Global Grimoire-styled hover tooltip controller.
 * Replaces native browser title popups with the dark-leather & brass RPG tooltip style.
 */
function initGrimoireTooltips() {
  if (document.getElementById('grim-tooltip')) return;
  const tipEl = document.createElement('div');
  tipEl.id = 'grim-tooltip';
  tipEl.className = 'grim-tooltip';
  document.body.appendChild(tipEl);

  let activeTarget = null;

  const positionTooltip = (clientX, clientY) => {
    const pad = 12;
    const rect = tipEl.getBoundingClientRect();
    let left = clientX + 14;
    let top = clientY + 16;
    if (left + rect.width + pad > window.innerWidth) {
      left = Math.max(pad, clientX - rect.width - 14);
    }
    if (top + rect.height + pad > window.innerHeight) {
      top = Math.max(pad, clientY - rect.height - 14);
    }
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
  };

  const hideTooltip = () => {
    activeTarget = null;
    tipEl.classList.remove('is-visible');
  };

  const showForTarget = (el, clientX, clientY) => {
    // Convert native title attribute into data-tip on the fly so OS gray tooltip never appears
    if (el.hasAttribute('title')) {
      const t = el.getAttribute('title');
      if (t && !el.dataset.tip && !el.dataset.tipTitle) {
        el.dataset.tip = t;
      }
      el.removeAttribute('title');
    }

    const tipTitle = el.dataset.tipTitle || '';
    const tipBody = el.dataset.tipBody || el.dataset.tip || '';
    const tipIcon = el.dataset.tipIcon || '';
    if (!tipTitle && !tipBody) {
      hideTooltip();
      return;
    }

    if (activeTarget !== el) {
      activeTarget = el;
      if (tipTitle) {
        const iconHtml = tipIcon ? svgIcon(tipIcon, 14) : '';
        tipEl.innerHTML = `
          <div class="grim-tooltip-title">${iconHtml}<span>${tipTitle}</span></div>
          ${tipBody ? `<div class="grim-tooltip-body">${tipBody}</div>` : ''}
        `;
      } else {
        tipEl.innerHTML = `<div class="grim-tooltip-body">${tipBody}</div>`;
      }
    }
    tipEl.classList.add('is-visible');
    positionTooltip(clientX, clientY);
  };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const container = document.getElementById('game-container');
    if (!container || !container.contains(e.target)) return;
    const el = e.target.closest('[data-tip-title], [data-tip], [title]');
    if (!el || !container.contains(el)) {
      if (activeTarget) hideTooltip();
      return;
    }
    showForTarget(el, e.clientX, e.clientY);
  });

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (!activeTarget) return;
    if (!document.body.contains(activeTarget)) {
      hideTooltip();
      return;
    }
    positionTooltip(e.clientX, e.clientY);
  });

  document.addEventListener('pointerout', (e) => {
    if (!activeTarget) return;
    const related = e.relatedTarget;
    if (!related || !activeTarget.contains(related)) {
      hideTooltip();
    }
  });

  document.addEventListener('pointerdown', hideTooltip);
}

function isTouchMobileDevice() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
  const smallEdge = Math.min(window.innerWidth, window.innerHeight) <= 900;
  return (coarse || hasTouch) && smallEdge;
}

let autoPausedByRotate = false;

function updateRotateOverlay() {
  const overlay = document.getElementById('rotate-overlay');
  if (!overlay) return;

  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const shouldBlock = isTouchMobileDevice() && vh > vw;

  overlay.classList.toggle('hidden', !shouldBlock);

  const fsBtn = document.getElementById('btn-enter-landscape');
  if (fsBtn) {
    const canFs = !!(document.documentElement.requestFullscreen && screen.orientation && typeof screen.orientation.lock === 'function');
    fsBtn.classList.toggle('hidden', !canFs);
  }

  const game = window.__LAST_PIXEL_BASTION__;
  if (game) {
    if (shouldBlock && game.state === 'BATTLE') {
      if (typeof game.pauseFromSystem === 'function') {
        game.pauseFromSystem();
      } else {
        game.togglePause();
      }
      autoPausedByRotate = true;
    } else if (!shouldBlock && autoPausedByRotate) {
      autoPausedByRotate = false;
      if (game.state === 'PAUSED') {
        game.togglePause();
      }
    }
  }
}

/**
 * Scales #game-container proportionally so the 1280x720 widescreen arena
 * fills large monitors and fits laptop/mobile screens cleanly without UI clipping.
 */
function fitGameContainer() {
  const container = document.getElementById('game-container');
  if (!container) return;
  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  const isCompact = isTouchMobileDevice() || Math.min(vw, vh) <= 600 || !!document.fullscreenElement;
  const pad = isCompact ? 0 : 12;
  const availW = Math.max(320, vw - pad);
  const availH = Math.max(200, vh - pad);
  const scale = Math.min(availW / GameConfig.CANVAS_WIDTH, availH / GameConfig.CANVAS_HEIGHT);
  container.style.transform = `scale(${scale})`;
  updateRotateOverlay();
}

function initFullscreenControls() {
  const hudBtn = document.getElementById('btn-fullscreen-toggle');
  const titleBtn = document.getElementById('btn-title-fullscreen');
  const canFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);

  if (!canFs) {
    if (hudBtn) hudBtn.classList.add('hidden');
    if (titleBtn) titleBtn.classList.add('hidden');
    return;
  }

  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);

  const syncFsUi = () => {
    const active = isFs();
    const enterIcon = '<svg class="ui-svg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:13px;height:13px;"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10"/></svg>';
    const exitIcon = '<svg class="ui-svg-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" style="width:13px;height:13px;"><path d="M6 2.5V6H2.5M13.5 6H10V2.5M10 13.5V10h3.5M2.5 10H6v3.5"/></svg>';
    if (hudBtn) {
      hudBtn.innerHTML = active ? exitIcon : enterIcon;
    }
    if (titleBtn) {
      titleBtn.innerHTML = `${active ? exitIcon : enterIcon}<span>${active ? 'ย่อจอ' : 'เต็มจอ'}</span>`;
    }
    // Hide floating title button during active battle (Top Bar already has hudBtn)
    const startModal = document.getElementById('start-modal');
    const shopModal = document.getElementById('shop-modal');
    const inOverlay = (startModal && !startModal.classList.contains('hidden')) || (shopModal && !shopModal.classList.contains('hidden'));
    if (titleBtn) {
      titleBtn.classList.toggle('hidden', !inOverlay);
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (!isFs()) {
        const el = document.documentElement;
        if (el.requestFullscreen) {
          await el.requestFullscreen();
        } else if (el.webkitRequestFullscreen) {
          el.webkitRequestFullscreen();
        }
        if (isTouchMobileDevice() && screen.orientation && typeof screen.orientation.lock === 'function') {
          await screen.orientation.lock('landscape').catch(() => {});
        }
      } else if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (_err) {
      // Ignore browser rejection
    } finally {
      syncFsUi();
      setTimeout(fitGameContainer, 120);
    }
  };

  if (hudBtn) hudBtn.addEventListener('click', toggleFullscreen);
  if (titleBtn) titleBtn.addEventListener('click', toggleFullscreen);
  document.addEventListener('fullscreenchange', syncFsUi);
  document.addEventListener('webkitfullscreenchange', syncFsUi);

  // Keep floating button visibility synced with Title/Shop modal state
  const observer = new MutationObserver(syncFsUi);
  const startModal = document.getElementById('start-modal');
  const shopModal = document.getElementById('shop-modal');
  if (startModal) observer.observe(startModal, { attributes: true, attributeFilter: ['class'] });
  if (shopModal) observer.observe(shopModal, { attributes: true, attributeFilter: ['class'] });
  syncFsUi();
}

/**
 * main.js
 * Application bootstrap
 */
function initGame() {
  fitGameContainer();
  window.addEventListener('resize', fitGameContainer);
  window.addEventListener('orientationchange', () => {
    setTimeout(fitGameContainer, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', fitGameContainer);
  }
  document.addEventListener('fullscreenchange', fitGameContainer);

  const fsBtn = document.getElementById('btn-enter-landscape');
  if (fsBtn) {
    fsBtn.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          await screen.orientation.lock('landscape');
        }
      } catch (_err) {
        // Ignore browser rejection if unsupported
      } finally {
        setTimeout(fitGameContainer, 150);
      }
    });
  }

  initFullscreenControls();
  initGrimoireTooltips();
  if (window.__LAST_PIXEL_BASTION__) return;
  const game = new Game('game-canvas');
  window.__LAST_PIXEL_BASTION__ = game; // Exposed for debugging / inspectability
  updateRotateOverlay();
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}


