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

/**
 * Scales #game-container proportionally so the 1280x720 widescreen arena
 * fills large monitors and fits laptop screens cleanly without UI clipping.
 */
function fitGameContainer() {
  const container = document.getElementById('game-container');
  if (!container) return;
  const pad = 12;
  const availW = Math.max(320, window.innerWidth - pad);
  const availH = Math.max(240, window.innerHeight - pad);
  const scale = Math.min(availW / GameConfig.CANVAS_WIDTH, availH / GameConfig.CANVAS_HEIGHT);
  container.style.transform = `scale(${scale})`;
}

/**
 * main.js
 * Application bootstrap
 */
function initGame() {
  fitGameContainer();
  window.addEventListener('resize', fitGameContainer);
  initGrimoireTooltips();
  if (window.__LAST_PIXEL_BASTION__) return;
  const game = new Game('game-canvas');
  window.__LAST_PIXEL_BASTION__ = game; // Exposed for debugging / inspectability
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', initGame);
} else {
  initGame();
}


