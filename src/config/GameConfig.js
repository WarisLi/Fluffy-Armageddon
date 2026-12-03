import { BalanceConfig } from './BalanceConfig.js';

/**
 * GameConfig.js
 * Global canvas and game settings
 */
export const GameConfig = {
  CANVAS_WIDTH: 1280,
  CANVAS_HEIGHT: 720,
  CENTER_X: 640,
  CENTER_Y: 360,

  // Sanctuary Sacred Crystal defaults (driven by BalanceConfig)
  BASE_RADIUS: BalanceConfig.playerBase.radius,
  BASE_MAX_HP: BalanceConfig.playerBase.startHp,
  BASE_ARMOR: BalanceConfig.playerBase.startArmor,
  MAX_WEAPON_SLOTS: BalanceConfig.playerBase.maxSlots,

  // Colors matching Fluffy Armageddon Logo
  COLOR_BG: '#120b22', // Deep enchanted twilight
  COLOR_GRID: '#22153c', // Subtle runic floor grid
  COLOR_CORE: '#38bdf8', // Sacred celestial cyan crystal
  COLOR_CORE_RING: '#4c1d95', // Royal obsidian rune ring

  // Audio default
  SFX_ENABLED: true
};

