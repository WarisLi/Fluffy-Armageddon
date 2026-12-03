/**
 * Icons.js
 * Crisp inline SVG icons (ink/brass RPG style) replacing raw system emojis across the Grimoire UI & HUD.
 */
const SVG_BASE = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"';

const PATHS = {
  coin: '<circle cx="8" cy="8" r="5.5" fill="currentColor" fill-opacity="0.18"/><path d="M8 5v6M6.5 6.8h3M6.5 9.2h3"/>',
  sword: '<path d="M12.5 3.5L6.5 9.5M4.5 7.5l4 4M3.5 12.5l2-2M12.5 3.5l-3 .5.5 2.5"/>',
  bolt: '<path d="M9.2 2L4.2 8.8h3.6L6.8 14l5-6.8H8.2L9.2 2z" fill="currentColor" fill-opacity="0.22"/>',
  shield: '<path d="M8 2.2l5 2v3.6c0 3.2-2.1 5.1-5 6.2-2.9-1.1-5-3-5-6.2V4.2l5-2z" fill="currentColor" fill-opacity="0.16"/>',
  crystal: '<path d="M8 1.8l4.2 5.2L8 14.2 3.8 7 8 1.8z" fill="currentColor" fill-opacity="0.2"/><path d="M8 1.8v12.4M3.8 7h8.4"/>',
  heart: '<path d="M8 13.2s-5-3.1-5-6.5A2.8 2.8 0 0 1 8 4.8a2.8 2.8 0 0 1 5 1.9c0 3.4-5 6.5-5 6.5z" fill="currentColor" fill-opacity="0.22"/>',
  lock: '<rect x="3.5" y="7.5" width="9" height="6.2" rx="1.4" fill="currentColor" fill-opacity="0.16"/><path d="M5.5 7.5V5.4a2.5 2.5 0 0 1 5 0v2.1"/>',
  check: '<path d="M3.2 8.4l3.1 3.1 6.5-6.8"/>',
  arrowUp: '<path d="M8 12.5V3.5M4.2 7.2L8 3.4l3.8 3.8"/>',
  refresh: '<path d="M12.8 8a4.8 4.8 0 1 1-1.3-3.3M12.8 3.2v2.4h-2.4"/>',
  crown: '<path d="M2.5 12h11l-1-6.5-3 2.5L8 4l-1.5 4-3-2.5-1 6.5z" fill="currentColor" fill-opacity="0.22"/>',
  spark: '<path d="M8 2l1.4 4.6L14 8l-4.6 1.4L8 14l-1.4-4.6L2 8l4.6-1.4L8 2z" fill="currentColor" fill-opacity="0.25"/>',
  orb: '<circle cx="8" cy="8" r="5" fill="currentColor" fill-opacity="0.2"/><path d="M5.8 6.2a2.6 2.6 0 0 1 3.4-1"/>',
  book: '<path d="M2.5 3.5h4.2a1.8 1.8 0 0 1 1.3.6 1.8 1.8 0 0 1 1.3-.6h4.2v9.2H9.3a1.8 1.8 0 0 0-1.3.6 1.8 1.8 0 0 0-1.3-.6H2.5V3.5z" fill="currentColor" fill-opacity="0.14"/><path d="M8 4.2v9"/>',
  skull: '<path d="M4 9.5V7.2a4 4 0 1 1 8 0v2.3c0 1.1-.7 2-1.8 2.2v1.3H5.8v-1.3C4.7 11.5 4 10.6 4 9.5z" fill="currentColor" fill-opacity="0.15"/><circle cx="6.3" cy="7.8" r="0.8" fill="currentColor"/><circle cx="9.7" cy="7.8" r="0.8" fill="currentColor"/>',
  flag: '<path d="M4 2.5v11M4 3.2h8l-1.8 2.6L12 8.4H4" fill="currentColor" fill-opacity="0.18"/>',
  music: '<path d="M6.5 11.8V4.2l6-1.2v7.6"/><circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="11" cy="10.8" r="1.5" fill="currentColor"/>',
  speaker: '<path d="M3 6.2h2.4l3.2-2.6v8.8L5.4 9.8H3V6.2z" fill="currentColor" fill-opacity="0.2"/><path d="M11 5.8a3.2 3.2 0 0 1 0 4.4M12.8 4.2a5.4 5.4 0 0 1 0 7.6"/>',
  speakerOff: '<path d="M3 6.2h2.4l3.2-2.6v8.8L5.4 9.8H3V6.2z" fill="currentColor" fill-opacity="0.2"/><path d="M11 6l3 4M14 6l-3 4"/>',
  fastForward: '<path d="M2.5 4.2l4.8 3.8-4.8 3.8V4.2zM8.5 4.2l4.8 3.8-4.8 3.8V4.2z" fill="currentColor" fill-opacity="0.25"/>',
  pause: '<rect x="4" y="3.5" width="2.8" height="9" rx="0.6" fill="currentColor"/><rect x="9.2" y="3.5" width="2.8" height="9" rx="0.6" fill="currentColor"/>',
  play: '<path d="M4.5 3.2l8.5 4.8-8.5 4.8V3.2z" fill="currentColor" fill-opacity="0.3"/>',
  paw: '<circle cx="8" cy="10.2" r="2.6" fill="currentColor" fill-opacity="0.25"/><circle cx="4.5" cy="6.8" r="1.2" fill="currentColor"/><circle cx="7" cy="5.2" r="1.2" fill="currentColor"/><circle cx="9.6" cy="5.4" r="1.2" fill="currentColor"/><circle cx="11.6" cy="7.2" r="1.2" fill="currentColor"/>',
  star: '<path d="M8 2.2l1.8 3.7 4 .6-2.9 2.8.7 4L8 11.4l-3.6 1.9.7-4-2.9-2.8 4-.6L8 2.2z" fill="currentColor" fill-opacity="0.24"/>',
  trophy: '<path d="M4.5 3h7v3.2a3.5 3.5 0 0 1-7 0V3z" fill="currentColor" fill-opacity="0.2"/><path d="M4.5 4.5H2.8a1.5 1.5 0 0 0 0 3h1.7M11.5 4.5h1.7a1.5 1.5 0 0 1 0 3h-1.7M8 9.7v2.8M5.5 12.5h5"/>',
  clock: '<circle cx="8" cy="8" r="5.5" fill="currentColor" fill-opacity="0.14"/><path d="M8 4.8V8l2.4 1.6"/>',
  target: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.3"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2"/>',
  // Distinct Perk Medallion SVG Icons (30 unique + 1 shared auto_reload)
  perk_auto_reload: '<path d="M12.6 7.5A4.6 4.6 0 1 0 11 11.4"/><path d="M12.8 4.5v3.2H9.6"/><circle cx="8" cy="8" r="1.5" fill="currentColor"/>',
  perk_split: '<path d="M8 13V3.2M8 3.2L6.2 5M8 3.2L9.8 5"/><path d="M8 10L3.5 5.2M3.5 5.2h2.4M3.5 5.2v2.4"/><path d="M8 10l4.5-4.8M12.5 5.2h-2.4M12.5 5.2v2.4"/>',
  perk_homing: '<circle cx="10.5" cy="5.5" r="2.6"/><circle cx="10.5" cy="5.5" r="0.8" fill="currentColor"/><path d="M2.5 13c0-4 2.2-6 5.2-6.8"/>',
  perk_pierce: '<path d="M2 14L13.5 2.5M10 2.5h3.5V6"/><path d="M5 6.5l4.5 4.5M7.5 4l4.5 4.5" stroke-opacity="0.6"/>',
  perk_frost: '<path d="M8 2v12M2.8 5l10.4 6M13.2 5L2.8 11"/><circle cx="8" cy="8" r="1.6" fill="currentColor" fill-opacity="0.25"/>',
  perk_nova: '<path d="M8 3a5 5 0 0 1 4.6 3M13 8a5 5 0 0 1-3 4.6M8 13a5 5 0 0 1-4.6-3M3 8a5 5 0 0 1 3-4.6"/><circle cx="8" cy="8" r="1.8" fill="currentColor" fill-opacity="0.25"/>',
  perk_mackerel: '<path d="M2.5 8c2.2-3 6-3 8.8 0-2.8 3-6.6 3-8.8 0z" fill="currentColor" fill-opacity="0.2"/><path d="M11.3 8l2.7-2.4v4.8L11.3 8z" fill="currentColor" fill-opacity="0.28"/><circle cx="5.2" cy="7.6" r="0.7" fill="currentColor"/>',
  perk_wide: '<ellipse cx="8" cy="10.5" rx="6" ry="2.8" fill="currentColor" fill-opacity="0.16"/><ellipse cx="8" cy="10.5" rx="3" ry="1.3"/><path d="M5.5 6.2c0-1 .8-1.5.8-2.5M8 5.8c0-1 .8-1.5.8-2.5M10.5 6.2c0-1 .8-1.5.8-2.5"/>',
  perk_cluster: '<circle cx="8" cy="5.2" r="2.3" fill="currentColor" fill-opacity="0.22"/><circle cx="4.6" cy="11" r="2.2" fill="currentColor" fill-opacity="0.22"/><circle cx="11.4" cy="11" r="2.2" fill="currentColor" fill-opacity="0.22"/>',
  perk_steam: '<path d="M8 3.2v5.6M5.2 6h5.6"/><path d="M4.5 13c0-1.2 1-1.8 1-3M8 13.5c0-1.2 1-1.8 1-3M11.5 13c0-1.2 1-1.8 1-3"/>',
  perk_wide_beam: '<path d="M2.5 5.5h11v5h-11z" fill="currentColor" fill-opacity="0.2"/><path d="M2 8h12M4 3.5l2 2M10 3.5l2 2M4 12.5l2-2M10 12.5l2-2"/>',
  perk_solar_burn: '<path d="M8 2.2c2.5 2.4 4.2 4.6 4.2 7A4.2 4.2 0 1 1 3.8 9.2c0-1.5.8-2.9 1.9-4.1.2 1.3.9 2 1.6 2.2C6.8 5.5 7.2 3.8 8 2.2z" fill="currentColor" fill-opacity="0.22"/>',
  perk_adrenaline: '<path d="M4.5 2.5h7M4.5 13.5h7M5.5 2.5v2.4L8 7.5l2.5-2.6V2.5M5.5 13.5v-2.4L8 8.5l2.5 2.6v2.4" fill="currentColor" fill-opacity="0.16"/>',
  perk_overload: '<circle cx="3.5" cy="4.5" r="1.6" fill="currentColor"/><circle cx="12.5" cy="4.5" r="1.6" fill="currentColor"/><circle cx="8" cy="12" r="1.6" fill="currentColor"/><path d="M4.8 5.2L8 7.5l3.2-2.3M8 7.5v3"/>',
  perk_paralysis: '<path d="M9.5 2L5 8.2h3.4L6.8 14l5-6.6H8.4L9.5 2z" fill="currentColor" fill-opacity="0.25"/><path d="M2.5 4.5l1.6 1.6M13.5 11.5l-1.6-1.6"/>',
  perk_static: '<circle cx="8" cy="8" r="4.8" stroke-dasharray="2.4 1.8"/><path d="M8.6 4.6L6.2 8.2h2.2L7.4 11.4l2.8-3.8H8l.6-3z" fill="currentColor"/>',
  perk_jackpot: '<ellipse cx="7" cy="6.2" rx="4.2" ry="2.2" fill="currentColor" fill-opacity="0.22"/><path d="M2.8 6.2v3.6c0 1.2 1.9 2.2 4.2 2.2s4.2-1 4.2-2.2V6.2"/><path d="M11.2 8.2c1.2.4 2 1 2 1.8v2c0 1-1.5 1.8-3.4 1.8"/>',
  perk_renewal: '<path d="M8 13.4s-5.2-3.2-5.2-6.6A2.9 2.9 0 0 1 8 4.8a2.9 2.9 0 0 1 5.2 2c0 3.4-5.2 6.6-5.2 6.6z" fill="currentColor" fill-opacity="0.18"/><path d="M8 6.4v3.4M6.3 8.1h3.4"/>',
  perk_haste: '<path d="M8 2.8a3.6 3.6 0 0 1 3.6 3.6v2.8l1.2 1.6H3.2l1.2-1.6V6.4A3.6 3.6 0 0 1 8 2.8z" fill="currentColor" fill-opacity="0.2"/><path d="M6.6 12.2a1.6 1.6 0 0 0 2.8 0"/>',
  perk_contagion: '<circle cx="8" cy="8" r="3" fill="currentColor" fill-opacity="0.22"/><circle cx="8" cy="2.6" r="1.2" fill="currentColor"/><circle cx="3.2" cy="11.2" r="1.2" fill="currentColor"/><circle cx="12.8" cy="11.2" r="1.2" fill="currentColor"/><path d="M8 5V3.8M5.4 9.5l-1.2.8M10.6 9.5l1.2.8"/>',
  perk_venom: '<path d="M8 2.2C6 5.4 4.2 7.4 4.2 9.8a3.8 3.8 0 0 0 7.6 0C11.8 7.4 10 5.4 8 2.2z" fill="currentColor" fill-opacity="0.24"/><path d="M6.5 10.2a1.6 1.6 0 0 0 1.6 1.6"/>',
  perk_snare: '<path d="M2 8s2.4-3.8 6-3.8S14 8 14 8s-2.4 3.8-6 3.8S2 8 2 8z" fill="currentColor" fill-opacity="0.16"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/>',
  perk_fever: '<path d="M3 11.5a5 5 0 0 1 10 0" fill="currentColor" fill-opacity="0.15"/><path d="M8 11.5l3-4.2"/><circle cx="8" cy="11.5" r="1.2" fill="currentColor"/>',
  perk_echo: '<circle cx="8" cy="8" r="2" fill="currentColor" fill-opacity="0.3"/><circle cx="8" cy="8" r="4.2"/><circle cx="8" cy="8" r="6.2" stroke-dasharray="2.5 2"/>',
  perk_warcry: '<path d="M8 2.4l4.6 1.8v3.4c0 2.9-1.9 4.7-4.6 5.8-2.7-1.1-4.6-2.9-4.6-5.8V4.2L8 2.4z" fill="currentColor" fill-opacity="0.18"/><path d="M6 8h4M8 6v4"/>',
  perk_gravity: '<path d="M8 8a1.4 1.4 0 1 1 1.4-1.4A2.8 2.8 0 1 1 5.2 8a4.4 4.4 0 1 1 6.4 3.8"/>',
  perk_foxfire: '<path d="M5.8 12.5c-1.8-1-2.2-3.4-1-5.2.6-1 1.5-1.8 1.8-3 .8 1.2 1.6 2.2 1.6 3.7 0 2-1 3.6-2.4 4.5z" fill="currentColor" fill-opacity="0.22"/><path d="M10.8 12.8c-1.4-.8-1.8-2.6-.8-4.2.5-.8 1.2-1.4 1.4-2.4.7 1 1.3 1.8 1.3 3 0 1.6-.8 2.9-1.9 3.6z" fill="currentColor" fill-opacity="0.22"/>',
  perk_seeking: '<path d="M12.5 3.5l-4.2 4.2M9.2 3.2l3.6.3-.3 3.6"/><circle cx="5.2" cy="10.8" r="2.2" fill="currentColor" fill-opacity="0.25"/><path d="M2.5 13.5l1.2-1.2"/>',
  perk_quick: '<path d="M3.2 4.5L7.5 8l-4.3 3.5M8.5 4.5L12.8 8l-4.3 3.5" fill="currentColor" fill-opacity="0.2"/>',
  perk_shatter: '<circle cx="8" cy="8" r="1.6" fill="currentColor"/><path d="M8 2.2v2.4M13.2 5.4l-2.1 1.2M12.2 12.4l-1.8-1.6M3.8 12.4l1.8-1.6M2.8 5.4l2.1 1.2"/>',
  perk_trail: '<path d="M2.5 12a5.5 5.5 0 0 1 11 0"/><path d="M4.8 12a3.2 3.2 0 0 1 6.4 0"/><path d="M7 12a1 1 0 0 1 2 0" fill="currentColor"/>',
  perk_ward: '<path d="M8 2.2l5 2v3.6c0 3.2-2.1 5.1-5 6.2-2.9-1.1-5-3-5-6.2V4.2l5-2z" fill="currentColor" fill-opacity="0.22"/><path d="M8 5l1.1 2.2 2.4.4-1.7 1.7.4 2.4L8 10.5l-2.2 1.2.4-2.4-1.7-1.7 2.4-.4z"/>',
  perk_hex_shatter: '<path d="M8 2v12M3.2 5l9.6 6M12.8 5L3.2 11"/><path d="M5.5 3.5l5 9" stroke-opacity="0.6"/>',
  perk_hex_seal: '<circle cx="8" cy="8" r="5"/><path d="M4.6 4.6l6.8 6.8M8 5.2v2.8l2 1.2"/>',
  perk_rhythm: '<ellipse cx="8" cy="6" rx="4.8" ry="2.2" fill="currentColor" fill-opacity="0.2"/><path d="M3.2 6v4.6c0 1.2 2.1 2.2 4.8 2.2s4.8-1 4.8-2.2V6"/><path d="M5.2 2.5l2.2 2.4M10.8 2.5L8.6 4.9"/>',
  perk_aftershock: '<circle cx="8" cy="8" r="2.2" fill="currentColor" fill-opacity="0.3"/><circle cx="8" cy="8" r="4.6"/><circle cx="8" cy="8" r="6.6" stroke-opacity="0.55"/>',
  perk_prism_pierce: '<path d="M8 1.8l4.5 6.2L8 14.2 3.5 8 8 1.8z" fill="currentColor" fill-opacity="0.22"/><path d="M2 8h12M8 1.8v12.4"/>',
  // Crystal Rune Icons (10 distinct runestones)
  rune_thorns: '<path d="M8 2l1.8 3.2L13 4l-1.2 3.4L14.5 9l-3.4 1.2L12 13.5l-3.2-1.2L8 15l-.8-2.7L4 13.5l.9-3.3L1.5 9l2.7-1.6L3 4l3.2 1.2z" fill="currentColor" fill-opacity="0.22"/>',
  rune_aegis: '<path d="M8 1.8l5.2 2.2v3.8c0 3.3-2.2 5.4-5.2 6.6-3-1.2-5.2-3.3-5.2-6.6V4L8 1.8z" fill="currentColor" fill-opacity="0.24"/><circle cx="8" cy="7.6" r="2.1"/>',
  rune_purify: '<circle cx="8" cy="8" r="5.2" fill="currentColor" fill-opacity="0.16"/><path d="M8 3.6v8.8M3.6 8h8.8M5 5l6 6M11 5l-6 6" stroke-width="1.3"/>',
  rune_vital: '<path d="M8 13.6s-5.4-3.3-5.4-6.8A3 3 0 0 1 8 4.7a3 3 0 0 1 5.4 2.1c0 3.5-5.4 6.8-5.4 6.8z" fill="currentColor" fill-opacity="0.24"/><path d="M5.6 8h1.5l.9-2 1.2 3.5.8-1.5h1.4"/>',
  rune_crit: '<circle cx="8" cy="8" r="5" fill="currentColor" fill-opacity="0.14"/><path d="M8 2v2.4M8 11.6V14M2 8h2.4M11.6 8H14"/><circle cx="8" cy="8" r="1.8" fill="currentColor"/>',
  rune_bossbane: '<path d="M3 13L13 3M9.5 3H13v3.5M4.5 7.5l4 4M11.5 11.5l-4-4" stroke-width="1.6"/>',
  rune_haste: '<path d="M2.5 4.5L7 8l-4.5 3.5M8.5 4.5L13 8l-4.5 3.5" fill="currentColor" fill-opacity="0.22"/>',
  rune_fortune: '<circle cx="8" cy="8" r="5.5" fill="currentColor" fill-opacity="0.22"/><path d="M8 4.8v6.4M6.2 6.6h3.6M6.2 9.4h3.6"/>',
  rune_astral_luck: '<path d="M8 1.6l1.7 4.7 4.7 1.7-4.7 1.7L8 14.4l-1.7-4.7L1.6 8l4.7-1.7z" fill="currentColor" fill-opacity="0.26"/>',
  rune_storm: '<path d="M9.4 1.8L4 8.6h3.8L6.6 14.2 12 7.4H8.2L9.4 1.8z" fill="currentColor" fill-opacity="0.26"/>'
};

// Full-color signature currency & skill emblems (used identically across HUD, Grimoire Shop, and buttons!)
const FULL_COLOR_ICONS = {
  coin: '<circle cx="8" cy="8" r="6.4" fill="#d97706" stroke="#3b2316" stroke-width="1.3"/><circle cx="8" cy="8" r="4.9" fill="#fbbf24"/><circle cx="7.4" cy="7.2" r="3.4" fill="#fde047"/><path d="M8 4.4l.85 2.15 2.15.85-2.15.85L8 10.4l-.85-2.15L5 7.4l2.15-.85z" fill="#fffbeb" stroke="#b45309" stroke-width="0.55"/>',
  starShard: '<path d="M8 1.2L13.1 6.4 8 14.8 2.9 6.4z" fill="#0284c7" stroke="#1e1b4b" stroke-width="1.3" stroke-linejoin="round"/><path d="M8 1.9L12.1 6.4 8 13.5 3.9 6.4z" fill="#38bdf8"/><path d="M8 1.9L11.7 6.4H8z" fill="#bae6fd"/><path d="M8 4.6l.8 1.8 1.8.8-1.8.8L8 9.8l-.8-1.8-1.8-.8 1.8-.8z" fill="#ffffff"/>',
  sp: '<polygon points="8,1.3 13.8,4.6 13.8,11.4 8,14.7 2.2,11.4 2.2,4.6" fill="#7c3aed" stroke="#2e1065" stroke-width="1.3" stroke-linejoin="round"/><polygon points="8,2.4 12.7,5.1 12.7,10.9 8,13.6 3.3,10.9 3.3,5.1" fill="#a855f7"/><path d="M8 3.6l1.2 3.1 3.2 1.3-3.2 1.3L8 12.4 6.8 9.3 3.6 8l3.2-1.3z" fill="#fde047" stroke="#581c87" stroke-width="0.55"/>',
  awaken: '<path d="M1.4 8.2C2.3 5.2 4.6 4.1 6.4 5.4L5.6 8.8C3.8 9.7 2.1 9.4 1.4 8.2zM14.6 8.2C13.7 5.2 11.4 4.1 9.6 5.4l.8 3.4c1.8.9 3.5.6 4.2-.6z" fill="#f59e0b" stroke="#3b2316" stroke-width="1.05" stroke-linejoin="round"/><path d="M8 1.4l1.7 4.4 4.3 1.7-4.3 1.7L8 13.8 6.3 9.2 2 7.5l4.3-1.7z" fill="#c084fc" stroke="#2e1065" stroke-width="1.15" stroke-linejoin="round"/><path d="M8 3.3l1 2.9 2.8 1.3-2.8 1.3-1 2.9-1-2.9L4.2 7.5 7 6.2z" fill="#fef08a"/><circle cx="8" cy="7.5" r="1.4" fill="#ffffff"/>'
};

export function svgIcon(name, size = 14, color = 'currentColor') {
  if (FULL_COLOR_ICONS[name]) {
    return `<svg class="ui-svg-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" style="width:${size}px;height:${size}px;vertical-align:-2px;display:inline-block;flex-shrink:0;">${FULL_COLOR_ICONS[name]}</svg>`;
  }
  const path = PATHS[name] || PATHS.spark;
  return `<svg class="ui-svg-icon" ${SVG_BASE} style="width:${size}px;height:${size}px;color:${color};vertical-align:-2px;display:inline-block;flex-shrink:0;">${path}</svg>`;
}
