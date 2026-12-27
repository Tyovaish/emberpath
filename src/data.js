'use strict';

const ELEMENTS = {
  pyro: { id: 'pyro', name: 'Pyro', color: '#f97316', glow: 'rgba(249,115,22,0.45)', icon: '🔥', counter: 'cryo', label: 'Fire' },
  cryo: { id: 'cryo', name: 'Cryo', color: '#38bdf8', glow: 'rgba(56,189,248,0.45)', icon: '❄', counter: 'volt', label: 'Frost' },
  volt: { id: 'volt', name: 'Volt', color: '#eab308', glow: 'rgba(234,179,8,0.45)', icon: '⚡', counter: 'terra', label: 'Storm' },
  terra: { id: 'terra', name: 'Terra', color: '#84cc16', glow: 'rgba(132,204,22,0.45)', icon: '◆', counter: 'pyro', label: 'Earth' },
  astral: { id: 'astral', name: 'Astral', color: '#f43f5e', glow: 'rgba(244,63,94,0.45)', icon: '✦', counter: 'astral', label: 'Arcane' },
};

const ELEMENT_LIST = ['pyro', 'cryo', 'volt', 'terra', 'astral'];

// Elemental reactions when an aura is already on a target and a new element hits
const REACTIONS = {
  'pyro+cryo': { id: 'melt', name: 'MELT', color: '#fdba74', desc: '2.0x Steam Burst damage', dmgMult: 1.9 },
  'cryo+pyro': { id: 'melt', name: 'MELT', color: '#fdba74', desc: '2.0x Steam Burst damage', dmgMult: 1.9 },
  'cryo+volt': { id: 'shatter', name: 'SHATTER', color: '#7dd3fc', desc: 'Armor Break (+30% vuln 6s)', dmgMult: 1.35, vulnSec: 6 },
  'volt+cryo': { id: 'shatter', name: 'SHATTER', color: '#7dd3fc', desc: 'Armor Break (+30% vuln 6s)', dmgMult: 1.35, vulnSec: 6 },
  'pyro+volt': { id: 'overload', name: 'OVERLOAD', color: '#fde047', desc: 'Shockwave + 1.4s Stun', dmgMult: 1.55, stunSec: 1.4 },
  'volt+pyro': { id: 'overload', name: 'OVERLOAD', color: '#fde047', desc: 'Shockwave + 1.4s Stun', dmgMult: 1.55, stunSec: 1.4 },
  'terra+any': { id: 'crystalize', name: 'CRYSTALIZE', color: '#bef264', desc: 'Party Elemental Shield', shieldPct: 0.22 },
  'astral+any': { id: 'resonance', name: 'AETHER ECHO', color: '#fda4af', desc: 'Echo Strike +1 AP', dmgMult: 1.45, manaRefund: 1 },
};

const RARITIES = {
  common: { id: 'common', name: 'Common', color: '#b5afa6', bg: 'rgba(181,175,166,0.12)', mult: 1.0, affixes: 1, weight: 46, salvage: 8 },
  uncommon: { id: 'uncommon', name: 'Uncommon', color: '#4ade80', bg: 'rgba(74,222,128,0.13)', mult: 1.24, affixes: 2, weight: 29, salvage: 18 },
  rare: { id: 'rare', name: 'Rare', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', mult: 1.52, affixes: 3, weight: 15, salvage: 36 },
  epic: { id: 'epic', name: 'Epic', color: '#f43f5e', bg: 'rgba(244,63,94,0.14)', mult: 1.88, affixes: 4, weight: 8, salvage: 65 },
  mythic: { id: 'mythic', name: 'Mythic', color: '#fbbf24', bg: 'rgba(251,191,36,0.16)', mult: 2.35, affixes: 5, weight: 2, salvage: 120 },
};

const CLASSES = {
  bladecaster: {
    id: 'bladecaster',
    name: 'Bladecaster',
    role: 'Duelist',
    tagline: 'Swift elemental blades chained on crisp timing windows.',
    color: '#f97316',
    baseHp: 260,
    baseAtk: 28,
    baseDef: 14,
    baseCrit: 14,
    attackInterval: 1.55,
    manaPerAuto: 1,
    apPerStrike: 1,
    starterWeaponStyle: 'runeblade',
    starterArmorStyle: 'brigandine',
    skills: [
      { id: 'ember_slash', key: '1', name: 'Ember Slash', element: 'pyro', unlockLevel: 1, maxChains: 2, cd: 0, cdTurns: 0, ap: 0, apGain: 1, mana: 0, manaGain: 1, timingPattern: 'single', mult: 1.35, type: 'damage', chainNext: 'cryo', icon: '🗡', desc: 'Swift fire strike · +1 AP · Up to ×2 chain.' },
      { id: 'frost_feint', key: '2', name: 'Frost Feint', element: 'cryo', unlockLevel: 2, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'double_block', mult: 1.55, type: 'damage_shield', shieldMult: 1.0, chainNext: 'volt', icon: '❄', desc: 'Hit 2 consecutive blocks for frost slash + barrier.' },
      { id: 'volt_riposte', key: '3', name: 'Volt Riposte', element: 'volt', unlockLevel: 3, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 2.0, type: 'interrupt', chainNext: 'astral', icon: '⚡', desc: 'Hit 2 consecutive blocks to break & stagger!' },
      { id: 'astral_cleave', key: '4', name: 'Astral Cleave', element: 'astral', unlockLevel: 4, maxChains: 3, cd: 3, cdTurns: 3, ap: 3, mana: 3, timingPattern: 'single', mult: 2.35, type: 'damage', chainNext: 'pyro', icon: '✦', desc: 'Radiant finisher · 3 AP · Up to ×3 chain!' },
      { id: 'gale_flurry', key: '5', name: 'Gale Flurry', element: 'terra', unlockLevel: 5, maxChains: 2, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.85, type: 'damage_shield', shieldMult: 0.75, chainNext: 'pyro', icon: '◆', desc: '2-block earth flurry · Crystalize & chain ×2!' },
      { id: 'solar_exec', key: '6', name: 'Solar Execution', element: 'pyro', unlockLevel: 6, maxChains: 1, cd: 4, cdTurns: 4, ap: 4, mana: 4, timingPattern: 'double_block', timingTight: true, mult: 3.15, type: 'interrupt', chainNext: 'astral', icon: '🔥', desc: 'Tight 2-block execution · Huge break damage!' },
    ],
  },
  stormweaver: {
    id: 'stormweaver',
    name: 'Stormweaver',
    role: 'Elementalist',
    tagline: 'Channel elemental bursts through rapid-charge & rhythm timing.',
    color: '#38bdf8',
    baseHp: 225,
    baseAtk: 34,
    baseDef: 10,
    baseCrit: 18,
    attackInterval: 1.9,
    manaPerAuto: 1,
    apPerStrike: 1,
    starterWeaponStyle: 'staff',
    starterArmorStyle: 'vestments',
    skills: [
      { id: 'cinder_bolt', key: '1', name: 'Cinder Bolt', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 0, cdTurns: 0, ap: 0, apGain: 1, mana: 0, manaGain: 1, timingPattern: 'single', mult: 1.45, type: 'damage', chainNext: 'volt', icon: '🔥', desc: 'Focused fireball · +1 AP.' },
      { id: 'arc_lance', key: '2', name: 'Arc Lance', element: 'volt', unlockLevel: 2, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'double_block', mult: 2.05, type: 'interrupt', chainNext: 'cryo', icon: '⚡', desc: 'Hit 2 consecutive blocks to disrupt & stagger.' },
      { id: 'glacial_ring', key: '3', name: 'Glacial Ring', element: 'cryo', unlockLevel: 3, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.7, type: 'damage_heal', healMult: 1.0, chainNext: 'pyro', icon: '❄', desc: 'Hit 2 consecutive blocks for nova + party heal.' },
      { id: 'aether_nova', key: '4', name: 'Aether Nova', element: 'astral', unlockLevel: 4, maxChains: 3, cd: 3, cdTurns: 3, ap: 3, mana: 3, timingPattern: 'single', mult: 2.7, type: 'damage', chainNext: 'cryo', icon: '✦', desc: 'Explosive finisher · 3 AP · Up to ×3 chain!' },
      { id: 'quake_pulse', key: '5', name: 'Quake Pulse', element: 'terra', unlockLevel: 5, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.8, type: 'party_shield', shieldMult: 1.5, chainNext: 'volt', icon: '◆', desc: '2-block tremor · Party shield + earth aura!' },
      { id: 'tempest_surge', key: '6', name: 'Tempest Surge', element: 'volt', unlockLevel: 6, maxChains: 1, cd: 4, cdTurns: 4, ap: 4, mana: 4, timingPattern: 'double_block', timingTight: true, mult: 3.35, type: 'interrupt', chainNext: 'cryo', icon: '🌩', desc: 'Tight 2-block storm cataclysm · Massive interrupt!' },
    ],
  },
  ironwarden: {
    id: 'ironwarden',
    name: 'Ironwarden',
    role: 'Vanguard',
    tagline: 'Crushing timed slams, steel parries, and party shields.',
    color: '#84cc16',
    baseHp: 350,
    baseAtk: 24,
    baseDef: 22,
    baseCrit: 10,
    attackInterval: 1.8,
    manaPerAuto: 1,
    apPerStrike: 1,
    starterWeaponStyle: 'warhammer',
    starterArmorStyle: 'plate',
    skills: [
      { id: 'stone_slam', key: '1', name: 'Stone Slam', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 0, cdTurns: 0, ap: 0, apGain: 1, mana: 0, manaGain: 1, timingPattern: 'single', mult: 1.35, type: 'damage_shield', shieldMult: 0.95, chainNext: 'pyro', icon: '◆', desc: 'Heavy slam + armor crystal · +1 AP.' },
      { id: 'sunfire_bash', key: '2', name: 'Sunfire Bash', element: 'pyro', unlockLevel: 2, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'double_block', mult: 1.8, type: 'interrupt', chainNext: 'cryo', icon: '🛡', desc: 'Hit 2 consecutive blocks to break & stagger!' },
      { id: 'winter_mend', key: '3', name: 'Winter Mend', element: 'cryo', unlockLevel: 3, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 0.75, type: 'party_heal', healMult: 2.5, chainNext: 'terra', icon: '✚', desc: 'Hit 2 consecutive blocks to heal all allies.' },
      { id: 'tempest_aegis', key: '4', name: 'Tempest Aegis', element: 'volt', unlockLevel: 4, maxChains: 2, cd: 3, cdTurns: 3, ap: 3, mana: 3, timingPattern: 'single', mult: 1.7, type: 'party_shield', shieldMult: 2.5, chainNext: 'astral', icon: '⚡', desc: 'Fortify the entire party · 3 AP · Up to ×2 chain.' },
      { id: 'ashen_rebuke', key: '5', name: 'Ashen Rebuke', element: 'pyro', unlockLevel: 5, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 2.15, type: 'damage_shield', shieldMult: 1.4, chainNext: 'cryo', icon: '🔥', desc: '2-block fiery counter-slam + heavy barrier!' },
      { id: 'starfall_bastion', key: '6', name: 'Starfall Bastion', element: 'astral', unlockLevel: 6, maxChains: 1, cd: 4, cdTurns: 4, ap: 4, mana: 4, timingPattern: 'double_block', timingTight: true, mult: 2.6, type: 'party_shield', shieldMult: 3.1, chainNext: 'terra', icon: '✦', desc: 'Tight 2-block bastion · Huge hit & party shield!' },
    ],
  },
};

const WEAPON_PROFILES = {
  runeblade: {
    id: 'runeblade',
    label: 'Runeblade',
    tag: 'Balanced',
    desc: 'Smooth sweep & balanced timing zone.',
    color: '#fbbf24',
    durationMs: 1320,
    center: 0.62,
    goodHalf: 0.14,
    sliverHalf: 0.032,
    bonusChains: 0,
    perfectBonus: 0,
    manaBonus: 0,
    reqLabel: 'Balanced zone',
  },
  greatsword: {
    id: 'greatsword',
    label: 'Greatsword',
    tag: 'Heavy Late',
    desc: 'Slower windup, late gold zone, heavy impact.',
    color: '#f97316',
    durationMs: 1580,
    center: 0.76,
    goodHalf: 0.115,
    sliverHalf: 0.030,
    bonusChains: 0,
    perfectBonus: 0.18,
    manaBonus: 0,
    reqLabel: 'Heavy late zone · +18% Perfect',
  },
  twinblades: {
    id: 'twinblades',
    label: 'Twinblades',
    tag: 'Double Flurry',
    desc: 'Fast bar, 2-block strikes, +1 extra chain!',
    color: '#2dd4bf',
    durationMs: 1100,
    center: 0.58,
    goodHalf: 0.14,
    sliverHalf: 0.028,
    bonusChains: 1,
    perfectBonus: 0,
    manaBonus: 0,
    reqLabel: '2-block flurry · +1 Chain',
  },
  staff: {
    id: 'staff',
    label: 'Staff',
    tag: 'Arcane Center',
    desc: 'Centered wide sliver & +1 AP on Perfect.',
    color: '#38bdf8',
    durationMs: 1360,
    center: 0.50,
    goodHalf: 0.145,
    sliverHalf: 0.042,
    bonusChains: 0,
    perfectBonus: 0.06,
    manaBonus: 1,
    reqLabel: 'Wide sliver · +1 AP',
  },
  warhammer: {
    id: 'warhammer',
    label: 'Warhammer',
    tag: 'Crush End',
    desc: 'Slow slam at the far right with bonus impact.',
    color: '#a3e635',
    durationMs: 1540,
    center: 0.80,
    goodHalf: 0.11,
    sliverHalf: 0.030,
    bonusChains: 0,
    perfectBonus: 0.22,
    manaBonus: 0,
    reqLabel: 'Far-end slam · +22% Perfect',
  },
  halberd: {
    id: 'halberd',
    label: 'Halberd',
    tag: 'Reach Precision',
    desc: 'Steady thrust with extended reach sweet spot.',
    color: '#e5e7eb',
    durationMs: 1260,
    center: 0.70,
    goodHalf: 0.13,
    sliverHalf: 0.032,
    bonusChains: 0,
    perfectBonus: 0.10,
    manaBonus: 0,
    reqLabel: 'Right-reach zone · +10% Perfect',
  },
  scythe: {
    id: 'scythe',
    label: 'Scythe',
    tag: 'Razor Sliver',
    desc: 'Fast arc with razor-thin sliver & huge bonus.',
    color: '#fb7185',
    durationMs: 1120,
    center: 0.64,
    goodHalf: 0.105,
    sliverHalf: 0.022,
    bonusChains: 0,
    perfectBonus: 0.32,
    manaBonus: 0,
    reqLabel: 'Razor sliver · +32% Perfect',
  },
};

function xpForNextLevel(level) {
  return 100 + Math.max(0, (level || 1) - 1) * 55;
}

const COMPANION_PRESETS = [
  { name: 'Ser Kael', classId: 'ironwarden' },
  { name: 'Lyra', classId: 'stormweaver' },
  { name: 'Vex', classId: 'bladecaster' },
];

const BIOMES = [
  { id: 'ashwood', name: 'Ashwood Ruins', bg: '/assets/arena_ashwood.jpg', rows: [0, 1, 2] },
  { id: 'frost_sanctum', name: 'Frost Sanctum', bg: '/assets/arena_frost_sanctum.jpg', rows: [3, 4, 5] },
  { id: 'spire_throne', name: 'Spire Throne', bg: '/assets/arena_spire_throne.jpg', rows: [6, 7] },
];

// Monsters per biome & tier
const MONSTERS = {
  normal: [
    // Ashwood
    { id: 'moss_golem', name: 'Mossbound Sentinel', biome: 'ashwood', archetype: 'golem', baseHp: 460, atk: 30, def: 12, weakCycle: ['pyro', 'volt', 'terra'], castName: 'Quake Fist', castSec: 3.4, castMult: 1.75, color: '#65a30d', accent: '#a3e635' },
    { id: 'ember_wolf', name: 'Cinderfang Alpha', biome: 'ashwood', archetype: 'beast', baseHp: 390, atk: 34, def: 8, weakCycle: ['cryo', 'terra', 'volt'], castName: 'Blazing Lunge', castSec: 2.9, castMult: 1.9, color: '#ea580c', accent: '#fdba74' },
    { id: 'thorn_stalker', name: 'Hollow Stalker', biome: 'ashwood', archetype: 'knight', baseHp: 425, atk: 32, def: 11, weakCycle: ['pyro', 'astral', 'cryo'], castName: 'Reaping Arc', castSec: 3.2, castMult: 1.85, color: '#57534e', accent: '#f59e0b' },
    // Frost Sanctum
    { id: 'rime_knight', name: 'Rimeguard Templar', biome: 'frost_sanctum', archetype: 'knight', baseHp: 690, atk: 42, def: 16, weakCycle: ['pyro', 'volt', 'astral'], castName: 'Glacial Cleave', castSec: 3.2, castMult: 1.95, color: '#0284c7', accent: '#bae6fd' },
    { id: 'frost_wraith', name: 'Cryo Revenant', biome: 'frost_sanctum', archetype: 'wraith', baseHp: 610, atk: 46, def: 11, weakCycle: ['volt', 'pyro', 'astral'], castName: 'Shivering Volley', castSec: 2.9, castMult: 2.0, color: '#38bdf8', accent: '#e0f2fe' },
    { id: 'spire_drake', name: 'Galebound Drake', biome: 'frost_sanctum', archetype: 'dragon', baseHp: 750, atk: 44, def: 14, weakCycle: ['terra', 'cryo', 'pyro'], castName: 'Tempest Breath', castSec: 3.3, castMult: 2.0, color: '#ca8a04', accent: '#fef08a' },
    // Spire Throne
    { id: 'obsidian_brute', name: 'Basalt Executioner', biome: 'spire_throne', archetype: 'golem', baseHp: 960, atk: 54, def: 20, weakCycle: ['cryo', 'volt', 'astral'], castName: 'Molten Slam', castSec: 3.1, castMult: 2.1, color: '#991b1b', accent: '#fb923c' },
    { id: 'pyre_acolyte', name: 'Ashen Harbinger', biome: 'spire_throne', archetype: 'wraith', baseHp: 850, atk: 58, def: 14, weakCycle: ['cryo', 'terra', 'volt'], castName: 'Solar Condemnation', castSec: 2.8, castMult: 2.2, color: '#b91c1c', accent: '#fcd34d' },
  ],
  elite: [
    { id: 'ironbark_colossus', name: 'Ancient Ironbark', biome: 'ashwood', archetype: 'golem', baseHp: 920, atk: 44, def: 19, weakCycle: ['pyro', 'astral', 'volt', 'cryo'], castName: 'Root Cataclysm', castSec: 3.2, castMult: 2.2, color: '#3f6212', accent: '#bef264' },
    { id: 'storm_valkyrie', name: 'Valyra, Storm Herald', biome: 'frost_sanctum', archetype: 'knight', baseHp: 1220, atk: 54, def: 21, weakCycle: ['terra', 'cryo', 'pyro', 'astral'], castName: 'Judgment Bolt', castSec: 3.0, castMult: 2.3, color: '#eab308', accent: '#fef9c3' },
    { id: 'dread_wyrmling', name: 'Brimstone Sovereign', biome: 'spire_throne', archetype: 'dragon', baseHp: 1550, atk: 62, def: 24, weakCycle: ['cryo', 'volt', 'terra', 'astral'], castName: 'Hellfire Nova', castSec: 3.0, castMult: 2.35, color: '#dc2626', accent: '#fde047' },
  ],
  boss: [
    { id: 'ignis_cinderwyrm', name: 'Ignis, the Spire Wyrm', biome: 'spire_throne', archetype: 'dragon', baseHp: 2450, atk: 64, def: 24, weakCycle: ['cryo', 'volt', 'terra', 'astral', 'pyro'], castName: 'Cinderfall Apocalypse', castSec: 3.1, castMult: 2.5, color: '#b91c1c', accent: '#fbbf24' },
    { id: 'aetherius_hollow', name: 'Aetherius, Hollow Crown', biome: 'spire_throne', archetype: 'boss_king', baseHp: 2700, atk: 68, def: 26, weakCycle: ['pyro', 'cryo', 'volt', 'terra', 'astral'], castName: 'Shatter the Firmament', castSec: 2.9, castMult: 2.6, color: '#9f1239', accent: '#fde68a' },
  ],
};

const EVENTS = [
  {
    id: 'ancient_anvil',
    title: 'The Whispering Anvil',
    description: 'Embers still pulse inside a forgotten smithy carved into the ruin wall. Its runes hunger for a choice.',
    icon: '⚒',
    choices: [
      { id: 'temper_free', label: 'Temper Equipped Weapon', sub: 'Upgrade weapon power +18% (Free)', risk: 'safe' },
      { id: 'blood_for_myth', label: 'Offer Blood for Rare Forging', sub: 'Lose 22% HP · Roll an Epic+ Weapon or Armor', risk: 'risky' },
      { id: 'salvage_embers', label: 'Harvest Ember Shards', sub: 'Gain +45 Ember Shards', risk: 'safe' },
    ],
  },
  {
    id: 'elemental_shrine',
    title: 'Shrine of Converging Winds',
    description: 'Five elemental obelisks hum in harmony. Touching one reshapes your party for the ascent ahead.',
    icon: '✦',
    choices: [
      { id: 'blessing_timing', label: 'Attune to the Golden Pulse', sub: '+70ms Timing Window & +10% Crit for the run', risk: 'safe' },
      { id: 'blessing_restore', label: 'Drink from the Frost Basin', sub: 'Restore 60% HP & gain +30 Ember Shards', risk: 'safe' },
      { id: 'blessing_power', label: 'Ignite the Core', sub: '+16% ATK & enemies hit 8% harder', risk: 'risky' },
    ],
  },
  {
    id: 'wandering_relic',
    title: 'Peddler of Lost Blades',
    description: 'A hooded traveler spreads gleaming armaments across a weathered stone slab.',
    icon: '💎',
    choices: [
      { id: 'buy_chest', label: 'Trade 40 Shards for Rare Gear', sub: 'Costs 40 Ember Shards · Guaranteed Rare+ item', risk: 'safe' },
      { id: 'heal_tonic', label: 'Share Hearth Tonic', sub: 'Party heals 35% HP & +15 Max HP', risk: 'safe' },
      { id: 'gamble_blade', label: 'Draw from the Sealed Crate', sub: '50% Epic/Mythic loot · 50% Take 18% HP trap', risk: 'risky' },
    ],
  },
];

function getBiomeForRow(row) {
  for (const b of BIOMES) {
    if (b.rows.includes(row)) return b;
  }
  return BIOMES[0];
}

module.exports = {
  ELEMENTS,
  ELEMENT_LIST,
  REACTIONS,
  RARITIES,
  CLASSES,
  WEAPON_PROFILES,
  xpForNextLevel,
  COMPANION_PRESETS,
  BIOMES,
  MONSTERS,
  EVENTS,
  getBiomeForRow,
};
