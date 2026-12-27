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
  common: { id: 'common', name: 'Common', color: '#b5afa6', bg: 'rgba(181,175,166,0.12)', mult: 1.0, affixes: 1, weight: 62, salvage: 8 },
  uncommon: { id: 'uncommon', name: 'Uncommon', color: '#4ade80', bg: 'rgba(74,222,128,0.13)', mult: 1.24, affixes: 2, weight: 25, salvage: 18 },
  rare: { id: 'rare', name: 'Rare', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', mult: 1.52, affixes: 3, weight: 10, salvage: 36 },
  epic: { id: 'epic', name: 'Epic', color: '#f43f5e', bg: 'rgba(244,63,94,0.14)', mult: 1.88, affixes: 4, weight: 2.5, salvage: 65 },
  mythic: { id: 'mythic', name: 'Mythic', color: '#fbbf24', bg: 'rgba(251,191,36,0.16)', mult: 2.35, affixes: 5, weight: 0.5, salvage: 120 },
};

const CLASSES = {
  adventurer: {
    id: 'adventurer',
    name: 'Adventurer',
    role: 'Wanderer',
    tagline: 'No fixed class — shape your build through the Elemental Skill Tree.',
    color: '#fbbf24',
    baseHp: 275,
    baseAtk: 28,
    baseDef: 15,
    baseCrit: 14,
    attackInterval: 1.65,
    manaPerAuto: 1,
    apPerStrike: 1,
    starterWeaponStyle: 'runeblade',
    starterArmorStyle: 'brigandine',
    skills: [
      { id: 'ember_brand', key: '1', name: 'Ember Brand', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 1.55, type: 'damage', inflict: 'burn', chainNext: 'cryo', icon: '🔥', desc: '1 AP · Inflicts Burn (DoT for 3 enemy turns).' },
      { id: 'frost_snare', key: '2', name: 'Frost Snare', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.65, type: 'damage', inflict: 'freeze', chainNext: 'volt', icon: '❄', desc: '2 AP · 2-block · Freezes foe (easier to block!).' },
      { id: 'mend_pulse', key: '3', name: 'Mend Pulse', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'single_heal', healMult: 3.1, icon: '✚', desc: '1 AP · Select an ally to heal!' },
    ],
  },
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
      { id: 'ember_brand', key: '1', name: 'Ember Brand', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 1.6, type: 'damage', inflict: 'burn', chainNext: 'cryo', icon: '🔥', desc: '1 AP · Inflicts Burn (DoT for 3 enemy turns).' },
      { id: 'frost_snare', key: '2', name: 'Frost Snare', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.75, type: 'damage_shield', shieldMult: 0.9, inflict: 'freeze', chainNext: 'volt', icon: '❄', desc: '2 AP · 2-block · Freezes foe (easier to block!).' },
      { id: 'mend_pulse', key: '3', name: 'Mend Pulse', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'single_heal', healMult: 3.1, icon: '✚', desc: '1 AP · Select an ally to heal!' },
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
      { id: 'cinder_hex', key: '1', name: 'Cinder Hex', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 1.7, type: 'damage', inflict: 'burn', chainNext: 'cryo', icon: '🔥', desc: '1 AP · Inflicts Burn (DoT for 3 enemy turns).' },
      { id: 'glacial_veil', key: '2', name: 'Glacial Veil', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.6, type: 'damage_heal', healMult: 0.95, inflict: 'freeze', chainNext: 'volt', icon: '❄', desc: '2 AP · 2-block · Freezes foe (easier to block) + heal.' },
      { id: 'mend_pulse', key: '3', name: 'Mend Pulse', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'single_heal', healMult: 3.1, icon: '✚', desc: '1 AP · Select an ally to heal!' },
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
      { id: 'searing_crush', key: '1', name: 'Searing Crush', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 1.5, type: 'damage_shield', shieldMult: 0.9, inflict: 'burn', chainNext: 'cryo', icon: '🔥', desc: '1 AP · Slam + shield · Inflicts Burn (3 turns).' },
      { id: 'rime_bulwark', key: '2', name: 'Rime Bulwark', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.4, type: 'party_shield', shieldMult: 2.0, inflict: 'freeze', chainNext: 'volt', icon: '❄', desc: '2 AP · 2-block · Freezes foe (easier block) + party shield.' },
      { id: 'mend_pulse', key: '3', name: 'Mend Pulse', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'single_heal', healMult: 3.1, icon: '✚', desc: '1 AP · Select an ally to heal!' },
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
    { id: 'moss_golem', name: 'Mossbound Sentinel', biome: 'ashwood', archetype: 'golem', baseHp: 460, atk: 42, def: 12, weakCycle: ['pyro', 'volt', 'terra'], castName: 'Quake Fist', castSec: 3.4, castMult: 1.85, color: '#65a30d', accent: '#a3e635' },
    { id: 'ember_wolf', name: 'Cinderfang Alpha', biome: 'ashwood', archetype: 'beast', baseHp: 390, atk: 46, def: 8, weakCycle: ['cryo', 'terra', 'volt'], castName: 'Blazing Lunge', castSec: 2.9, castMult: 2.0, color: '#ea580c', accent: '#fdba74' },
    { id: 'thorn_stalker', name: 'Hollow Stalker', biome: 'ashwood', archetype: 'knight', baseHp: 425, atk: 44, def: 11, weakCycle: ['pyro', 'astral', 'cryo'], castName: 'Reaping Arc', castSec: 3.2, castMult: 1.95, color: '#57534e', accent: '#f59e0b' },
    // Frost Sanctum
    { id: 'rime_knight', name: 'Rimeguard Templar', biome: 'frost_sanctum', archetype: 'knight', baseHp: 690, atk: 58, def: 16, weakCycle: ['pyro', 'volt', 'astral'], castName: 'Glacial Cleave', castSec: 3.2, castMult: 2.05, color: '#0284c7', accent: '#bae6fd' },
    { id: 'frost_wraith', name: 'Cryo Revenant', biome: 'frost_sanctum', archetype: 'wraith', baseHp: 610, atk: 62, def: 11, weakCycle: ['volt', 'pyro', 'astral'], castName: 'Shivering Volley', castSec: 2.9, castMult: 2.1, color: '#38bdf8', accent: '#e0f2fe' },
    { id: 'spire_drake', name: 'Galebound Drake', biome: 'frost_sanctum', archetype: 'dragon', baseHp: 750, atk: 60, def: 14, weakCycle: ['terra', 'cryo', 'pyro'], castName: 'Tempest Breath', castSec: 3.3, castMult: 2.1, color: '#ca8a04', accent: '#fef08a' },
    // Spire Throne
    { id: 'obsidian_brute', name: 'Basalt Executioner', biome: 'spire_throne', archetype: 'golem', baseHp: 960, atk: 74, def: 20, weakCycle: ['cryo', 'volt', 'astral'], castName: 'Molten Slam', castSec: 3.1, castMult: 2.2, color: '#991b1b', accent: '#fb923c' },
    { id: 'pyre_acolyte', name: 'Ashen Harbinger', biome: 'spire_throne', archetype: 'wraith', baseHp: 850, atk: 78, def: 14, weakCycle: ['cryo', 'terra', 'volt'], castName: 'Solar Condemnation', castSec: 2.8, castMult: 2.3, color: '#b91c1c', accent: '#fcd34d' },
  ],
  elite: [
    { id: 'ironbark_colossus', name: 'Ancient Ironbark', biome: 'ashwood', archetype: 'golem', baseHp: 920, atk: 60, def: 19, weakCycle: ['pyro', 'astral', 'volt', 'cryo'], castName: 'Root Cataclysm', castSec: 3.2, castMult: 2.3, color: '#3f6212', accent: '#bef264' },
    { id: 'storm_valkyrie', name: 'Valyra, Storm Herald', biome: 'frost_sanctum', archetype: 'knight', baseHp: 1220, atk: 74, def: 21, weakCycle: ['terra', 'cryo', 'pyro', 'astral'], castName: 'Judgment Bolt', castSec: 3.0, castMult: 2.4, color: '#eab308', accent: '#fef9c3' },
    { id: 'dread_wyrmling', name: 'Brimstone Sovereign', biome: 'spire_throne', archetype: 'dragon', baseHp: 1550, atk: 84, def: 24, weakCycle: ['cryo', 'volt', 'terra', 'astral'], castName: 'Hellfire Nova', castSec: 3.0, castMult: 2.45, color: '#dc2626', accent: '#fde047' },
  ],
  boss: [
    { id: 'ignis_cinderwyrm', name: 'Ignis, the Spire Wyrm', biome: 'spire_throne', archetype: 'dragon', baseHp: 2450, atk: 86, def: 24, weakCycle: ['cryo', 'volt', 'terra', 'astral', 'pyro'], castName: 'Cinderfall Apocalypse', castSec: 3.1, castMult: 2.6, color: '#b91c1c', accent: '#fbbf24' },
    { id: 'aetherius_hollow', name: 'Aetherius, Hollow Crown', biome: 'spire_throne', archetype: 'boss_king', baseHp: 2700, atk: 92, def: 26, weakCycle: ['pyro', 'cryo', 'volt', 'terra', 'astral'], castName: 'Shatter the Firmament', castSec: 2.9, castMult: 2.7, color: '#9f1239', accent: '#fde68a' },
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

// Level-up choices: pick Passive Traits or evolved/synergy Skills (max 3 active skill slots!)
const LEVEL_UP_POOL = [
  // Passive Traits
  { id: 'smoldering_oil', kind: 'trait', name: 'Smoldering Oil', icon: '🛢', color: '#f97316', desc: 'Burn stacks up to 5× (+1 extra stack on Pyro attacks).' },
  { id: 'pyre_detonation', kind: 'trait', name: 'Pyre Detonation', icon: '💥', color: '#fb923c', desc: 'Deal +18% damage for every Burn stack on the foe.' },
  { id: 'glacial_precision', kind: 'trait', name: 'Glacial Precision', icon: '💎', color: '#38bdf8', desc: 'Frozen foes take +25% dmg & give +35ms timing.' },
  { id: 'static_overload', kind: 'trait', name: 'Static Overload', icon: '⚡', color: '#eab308', desc: 'Paralyzed foes take +35% dmg from all attacks.' },
  { id: 'quick_reflexes', kind: 'trait', name: 'Quick Reflexes', icon: '⏱', color: '#fde047', desc: '+50ms timing window & +15% Counter damage.' },
  { id: 'bloodforged_edge', kind: 'trait', name: 'Bloodforged Edge', icon: '🩸', color: '#f43f5e', desc: '+16% Attack Power & +6% Lifesteal.' },
  { id: 'iron_resolve', kind: 'trait', name: 'Iron Resolve', icon: '🛡', color: '#84cc16', desc: '+45 Max HP & Guard grants +30% more Shield.' },
  { id: 'momentum_flow', kind: 'trait', name: 'Momentum Flow', icon: '✦', color: '#2dd4bf', desc: 'Perfect strikes have a 40% chance to refund +1 AP.' },

  // Synergy Skills (replaces chosen slot 1-3 on level-up)
  {
    id: 'cinder_rupture', kind: 'skill', replaceSlot: 0, name: 'Cinder Rupture', element: 'pyro', icon: '☄', color: '#f97316',
    desc: '2 AP · +55% dmg per Burn stack on the enemy!',
    skill: { id: 'cinder_rupture', name: 'Cinder Rupture', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'single', mult: 1.45, type: 'damage', scalePerBurnStack: 0.55, icon: '☄', desc: '2 AP · +55% dmg per Burn stack!' },
  },
  {
    id: 'all_in_overdrive', kind: 'skill', replaceSlot: 2, name: 'All-In Overdrive', element: 'astral', icon: '🌠', color: '#fbbf24',
    desc: 'ALL AP · Moving 2-block · +65% dmg per AP spent!',
    skill: { id: 'all_in_overdrive', name: 'All-In Overdrive', element: 'astral', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 1, mana: 1, spendAllAp: true, timingPattern: 'double_block', movingCenter: true, mult: 1.0, type: 'interrupt', icon: '🌠', desc: 'Spends ALL AP · +65% dmg per AP spent!' },
  },
  {
    id: 'inferno_lash', kind: 'skill', replaceSlot: 0, name: 'Inferno Lash', element: 'pyro', icon: '🔥', color: '#fb923c',
    desc: '1 AP · 2-block · Applies 2 Burn stacks on hit!',
    skill: { id: 'inferno_lash', name: 'Inferno Lash', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'double_block', mult: 1.5, type: 'damage', inflict: 'burn', burnStacks: 2, icon: '🔥', desc: '1 AP · 2-block · Applies 2 Burn stacks!' },
  },
  {
    id: 'cryo_shatter', kind: 'skill', replaceSlot: 1, name: 'Cryo Shatter', element: 'cryo', icon: '❄', color: '#38bdf8',
    desc: '2 AP · 2-block · +55% vs Frozen + Armor Break!',
    skill: { id: 'cryo_shatter', name: 'Cryo Shatter', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.9, type: 'damage', bonusVsFrozen: 1.55, applyVuln: true, inflict: 'freeze', icon: '❄', desc: '2 AP · +55% vs Frozen + Armor Break!' },
  },
  {
    id: 'volt_arc', kind: 'skill', replaceSlot: 2, name: 'Volt Arc', element: 'volt', icon: '⚡', color: '#eab308',
    desc: '2 AP · Chain ×2 · Paralyzes foe!',
    skill: { id: 'volt_arc', name: 'Volt Arc', element: 'volt', unlockLevel: 1, maxChains: 2, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'single', mult: 1.65, type: 'interrupt', inflict: 'paralyze', icon: '⚡', desc: '2 AP · Chain ×2 · Paralyzes foe!' },
  },
  // Buff & Healing Spells
  {
    id: 'war_cry', kind: 'skill', replaceSlot: 1, name: 'War Cry', element: 'pyro', icon: '📣', color: '#f97316',
    desc: '1 AP · Buff: Party +30% ATK & +15% Crit (3 turns)!',
    skill: { id: 'war_cry', name: 'War Cry', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'party_buff', buffKind: 'atk', buffTurns: 3, icon: '📣', desc: '1 AP · Party +30% ATK & +15% Crit (3T)!' },
  },
  {
    id: 'ember_mend', kind: 'skill', replaceSlot: 1, name: 'Ember Mend', element: 'terra', icon: '✚', color: '#4ade80',
    desc: '2 AP · Heal: Restores big HP to the whole party!',
    skill: { id: 'ember_mend', name: 'Ember Mend', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 0, type: 'party_heal', healMult: 2.8, icon: '✚', desc: '2 AP · 2-block · Heal whole party!' },
  },
  {
    id: 'aegis_hymn', kind: 'skill', replaceSlot: 2, name: 'Aegis Hymn', element: 'astral', icon: '🛡', color: '#7dd3fc',
    desc: '2 AP · Buff: Party Shield + 25% dmg reduction (2T)!',
    skill: { id: 'aegis_hymn', name: 'Aegis Hymn', element: 'astral', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 0, type: 'party_shield_buff', shieldMult: 2.6, buffTurns: 2, icon: '🛡', desc: '2 AP · 2-block · Party Shield + DEF buff!' },
  },
];

// 5-Element Diamond Talent Trees: T1 Passive -> [T2A Skill | T2B Passive] -> T3 Capstone Skill
const SKILL_TREE = {
  pyro: [
    { id: 'pyro_1', element: 'pyro', tier: 1, branch: 'root', cost: 1, requires: null, kind: 'trait', traitId: 'smoldering_oil', name: 'Smoldering Oil', icon: '🛢', desc: 'Burn stacks up to 5× (+1 extra stack on Pyro hits).' },
    { id: 'pyro_2a', element: 'pyro', tier: 2, branch: 'left', cost: 1, requires: 'pyro_1', kind: 'skill', replaceSlot: 0, name: 'Firestorm', icon: '🔥', desc: '2 AP · AoE ALL foes · Inflicts Burn on everyone!',
      skill: { id: 'firestorm', name: 'Firestorm', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, isAoe: true, timingPattern: 'single', mult: 1.35, type: 'damage', inflict: 'burn', burnStacks: 1, icon: '🔥', desc: '2 AP · AoE ALL foes · Inflicts Burn!' } },
    { id: 'pyro_2b', element: 'pyro', tier: 2, branch: 'right', cost: 1, requires: 'pyro_1', kind: 'trait', traitId: 'pyre_detonation', name: 'Pyre Detonation', icon: '💥', desc: 'Deal +18% damage for every Burn stack on the foe.' },
    { id: 'pyro_3', element: 'pyro', tier: 3, branch: 'cap', cost: 1, requiresAny: ['pyro_2a', 'pyro_2b'], kind: 'skill', replaceSlot: 0, name: 'Cinder Rupture', icon: '☄', desc: '2 AP · +55% dmg per Burn stack!',
      skill: { id: 'cinder_rupture', name: 'Cinder Rupture', element: 'pyro', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'single', mult: 1.5, type: 'damage', scalePerBurnStack: 0.55, icon: '☄', desc: '2 AP · +55% dmg per Burn stack!' } },
  ],
  cryo: [
    { id: 'cryo_1', element: 'cryo', tier: 1, branch: 'root', cost: 1, requires: null, kind: 'trait', traitId: 'glacial_precision', name: 'Glacial Precision', icon: '💎', desc: 'Frozen foes take +25% dmg & give +35ms timing.' },
    { id: 'cryo_2a', element: 'cryo', tier: 2, branch: 'left', cost: 1, requires: 'cryo_1', kind: 'skill', replaceSlot: 1, name: 'Glacial Wave', icon: '❄', desc: '2 AP · AoE ALL foes · 2-block · Freezes everyone!',
      skill: { id: 'glacial_wave', name: 'Glacial Wave', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, isAoe: true, timingPattern: 'double_block', mult: 1.25, type: 'damage', inflict: 'freeze', icon: '❄', desc: '2 AP · AoE ALL foes · Freezes everyone!' } },
    { id: 'cryo_2b', element: 'cryo', tier: 2, branch: 'right', cost: 1, requires: 'cryo_1', kind: 'trait', traitId: 'deep_frost', name: 'Deep Frost', icon: '🌨', desc: 'Freeze lasts +1 extra turn & widens block zone.' },
    { id: 'cryo_3', element: 'cryo', tier: 3, branch: 'cap', cost: 1, requiresAny: ['cryo_2a', 'cryo_2b'], kind: 'skill', replaceSlot: 1, name: 'Cryo Shatter', icon: '🧊', desc: '2 AP · 2-block · +60% vs Frozen + Armor Break!',
      skill: { id: 'cryo_shatter', name: 'Cryo Shatter', element: 'cryo', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 2, mana: 2, timingPattern: 'double_block', mult: 1.95, type: 'damage', bonusVsFrozen: 1.6, applyVuln: true, inflict: 'freeze', icon: '🧊', desc: '2 AP · +60% vs Frozen + Armor Break!' } },
  ],
  volt: [
    { id: 'volt_1', element: 'volt', tier: 1, branch: 'root', cost: 1, requires: null, kind: 'trait', traitId: 'static_overload', name: 'Static Overload', icon: '⚡', desc: 'Paralyzed foes take +35% dmg from all attacks.' },
    { id: 'volt_2a', element: 'volt', tier: 2, branch: 'left', cost: 1, requires: 'volt_1', kind: 'skill', replaceSlot: 1, name: 'Storm Arc', icon: '🌩', desc: '2 AP · AoE ALL foes · 2-block · Paralyzes!',
      skill: { id: 'storm_arc', name: 'Storm Arc', element: 'volt', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, isAoe: true, timingPattern: 'double_block', mult: 1.3, type: 'interrupt', inflict: 'paralyze', icon: '🌩', desc: '2 AP · AoE ALL foes · Paralyzes!' } },
    { id: 'volt_2b', element: 'volt', tier: 2, branch: 'right', cost: 1, requires: 'volt_1', kind: 'trait', traitId: 'quick_reflexes', name: 'Quick Reflexes', icon: '⏱', desc: '+50ms timing window & +15% Counter damage.' },
    { id: 'volt_3', element: 'volt', tier: 3, branch: 'cap', cost: 1, requiresAny: ['volt_2a', 'volt_2b'], kind: 'skill', replaceSlot: 2, name: 'Tempest Fury', icon: '⛈', desc: '3 AP · AoE ALL foes · Moving 2-block · Huge shock!',
      skill: { id: 'tempest_fury', name: 'Tempest Fury', element: 'volt', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 3, mana: 3, isAoe: true, timingPattern: 'double_block', movingCenter: true, mult: 2.0, type: 'interrupt', inflict: 'paralyze', icon: '⛈', desc: '3 AP · AoE ALL foes · Moving 2-block!' } },
  ],
  terra: [
    { id: 'terra_1', element: 'terra', tier: 1, branch: 'root', cost: 1, requires: null, kind: 'trait', traitId: 'iron_resolve', name: 'Iron Resolve', icon: '🛡', desc: '+45 Max HP & Guard grants +30% more Shield.' },
    { id: 'terra_2a', element: 'terra', tier: 2, branch: 'left', cost: 1, requires: 'terra_1', kind: 'skill', replaceSlot: 2, name: 'Mending Dew', icon: '✚', desc: '1 AP · Target an ally to heal big HP!',
      skill: { id: 'mending_dew', name: 'Mending Dew', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 2, cdTurns: 2, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'single_heal', healMult: 4.1, icon: '✚', desc: '1 AP · Select an ally for big heal!' } },
    { id: 'terra_2b', element: 'terra', tier: 2, branch: 'right', cost: 1, requires: 'terra_1', kind: 'trait', traitId: 'bloodforged_edge', name: 'Bloodforged Edge', icon: '🩸', desc: '+16% Attack Power & +6% Lifesteal.' },
    { id: 'terra_3', element: 'terra', tier: 3, branch: 'cap', cost: 1, requiresAny: ['terra_2a', 'terra_2b'], kind: 'skill', replaceSlot: 2, name: 'Aegis Sanctuary', icon: '◆', desc: '2 AP · 2-block · Party Shield + -25% dmg (2T)!',
      skill: { id: 'aegis_sanctuary', name: 'Aegis Sanctuary', element: 'terra', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 2, mana: 2, timingPattern: 'double_block', mult: 0, type: 'party_shield_buff', shieldMult: 2.8, buffTurns: 2, icon: '◆', desc: '2 AP · Party Shield + DEF buff (2T)!' } },
  ],
  astral: [
    { id: 'astral_1', element: 'astral', tier: 1, branch: 'root', cost: 1, requires: null, kind: 'trait', traitId: 'momentum_flow', name: 'Momentum Flow', icon: '✦', desc: 'Perfect strikes have a 40% chance to refund +1 AP.' },
    { id: 'astral_2a', element: 'astral', tier: 2, branch: 'left', cost: 1, requires: 'astral_1', kind: 'skill', replaceSlot: 1, name: 'War Hymn', icon: '📣', desc: '1 AP · Buff: Party +30% ATK & +15% Crit (3T)!',
      skill: { id: 'war_hymn', name: 'War Hymn', element: 'astral', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 1, mana: 1, timingPattern: 'single', mult: 0, type: 'party_buff', buffKind: 'atk', buffTurns: 3, icon: '📣', desc: '1 AP · Party +30% ATK & Crit (3T)!' } },
    { id: 'astral_2b', element: 'astral', tier: 2, branch: 'right', cost: 1, requires: 'astral_1', kind: 'trait', traitId: 'aether_surge', name: 'Aether Surge', icon: '✨', desc: '+12% Crit Chance & +10% Elemental Damage.' },
    { id: 'astral_3', element: 'astral', tier: 3, branch: 'cap', cost: 1, requiresAny: ['astral_2a', 'astral_2b'], kind: 'skill', replaceSlot: 2, name: 'All-In Overdrive', icon: '🌠', desc: 'ALL AP · Moving 2-block · +65% dmg per AP spent!',
      skill: { id: 'all_in_overdrive', name: 'All-In Overdrive', element: 'astral', unlockLevel: 1, maxChains: 1, cd: 3, cdTurns: 3, ap: 1, mana: 1, spendAllAp: true, timingPattern: 'double_block', movingCenter: true, mult: 1.0, type: 'interrupt', icon: '🌠', desc: 'Spends ALL AP · +65% dmg per AP spent!' } },
  ],
};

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
  LEVEL_UP_POOL,
  SKILL_TREE,
  xpForNextLevel,
  COMPANION_PRESETS,
  BIOMES,
  MONSTERS,
  EVENTS,
  getBiomeForRow,
};
