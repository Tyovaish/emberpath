'use strict';

const crypto = require('crypto');
const { ELEMENT_LIST, RARITIES } = require('./data');

const WEAPON_BASES = [
  { style: 'runeblade', name: 'Runeblade', atkMult: 1.0, critBonus: 4 },
  { style: 'greatsword', name: 'Greatsword', atkMult: 1.18, critBonus: 1 },
  { style: 'halberd', name: 'Halberd', atkMult: 1.1, critBonus: 3 },
  { style: 'staff', name: 'Staff', atkMult: 1.08, critBonus: 6 },
  { style: 'twinblades', name: 'Twinblades', atkMult: 0.94, critBonus: 9 },
  { style: 'warhammer', name: 'Warhammer', atkMult: 1.15, critBonus: 0 },
  { style: 'scythe', name: 'Scythe', atkMult: 1.12, critBonus: 7 },
];

const ARMOR_BASES = [
  { style: 'plate', name: 'Plate', hpMult: 1.18, defMult: 1.16 },
  { style: 'cuirass', name: 'Cuirass', hpMult: 1.08, defMult: 1.08 },
  { style: 'brigandine', name: 'Brigandine', hpMult: 1.0, defMult: 1.0 },
  { style: 'vestments', name: 'Vestments', hpMult: 0.9, defMult: 0.85 },
  { style: 'carapace', name: 'Carapace', hpMult: 1.14, defMult: 1.12 },
  { style: 'mantle', name: 'Mantle', hpMult: 0.95, defMult: 0.9 },
];

const ELEMENT_PREFIXES = {
  pyro: ['Blazing', 'Cinderforged', 'Solar', 'Ember', 'Volcanic'],
  cryo: ['Glacial', 'Rimebound', 'Frostfire', 'Winter', 'Hoarfrost'],
  volt: ['Stormforged', 'Tempest', 'Fulminant', 'Thunder', 'Voltaic'],
  terra: ['Ironbark', 'Basalt', 'Runestone', 'Gilded', 'Granite'],
  astral: ['Starlit', 'Aetherial', 'Dawnbreaker', 'Sovereign', 'Astral'],
};

const SUFFIXES = [
  'of the Spire',
  'of Precision',
  'of the Cadence',
  'of Resonance',
  'of Ruin',
  'of the Vanguard',
  'of Emberfall',
  'of Siphoning',
  'of Clarity',
  'of the Crown',
];

const AFFIX_POOL = [
  { key: 'crit', label: 'Crit Chance', unit: '%', min: 2, max: 6 },
  { key: 'timingMs', label: 'Timing Window', unit: 'ms', min: 18, max: 55 },
  { key: 'elemPct', label: 'Elemental Dmg', unit: '%', min: 6, max: 18 },
  { key: 'haste', label: 'Cooldown Haste', unit: '%', min: 4, max: 12 },
  { key: 'lifesteal', label: 'Lifesteal', unit: '%', min: 2, max: 7 },
  { key: 'parryBonus', label: 'Break Bonus', unit: '%', min: 10, max: 28 },
  { key: 'hpBonus', label: 'Max HP', unit: '', min: 16, max: 48 },
  { key: 'atkBonus', label: 'Attack Power', unit: '', min: 3, max: 9 },
  { key: 'defBonus', label: 'Defense', unit: '', min: 2, max: 6 },
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function rollRarity(minRarity = 'common', bonusLuck = 0) {
  const order = ['common', 'uncommon', 'rare', 'epic', 'mythic'];
  const minIdx = Math.max(0, order.indexOf(minRarity));
  const pool = order.slice(minIdx).map((id) => {
    const r = RARITIES[id];
    let w = r.weight;
    if (id === 'rare') w += bonusLuck * 0.22;
    if (id === 'epic') w += bonusLuck * 0.11;
    if (id === 'mythic') w += bonusLuck * 0.03;
    return { id, w };
  });
  const total = pool.reduce((sum, x) => sum + x.w, 0);
  let roll = Math.random() * total;
  for (const x of pool) {
    roll -= x.w;
    if (roll <= 0) return x.id;
  }
  return pool[0].id;
}

function rollAffixes(count, rarityMult, levelScale) {
  const chosen = [];
  const available = [...AFFIX_POOL];
  for (let i = 0; i < count && available.length > 0; i++) {
    const idx = Math.floor(Math.random() * available.length);
    const a = available.splice(idx, 1)[0];
    const scale = 0.8 + rarityMult * 0.35 + (a.key === 'hpBonus' || a.key === 'atkBonus' || a.key === 'defBonus' ? levelScale * 0.45 : levelScale * 0.08);
    const value = Math.max(1, Math.round(randInt(a.min, a.max) * scale));
    chosen.push({ key: a.key, label: a.label, unit: a.unit, value });
  }
  return chosen;
}

function computePower(item) {
  const affixScore = (item.affixes || []).reduce((sum, a) => {
    if (a.key === 'timingMs') return sum + a.value * 0.45;
    if (a.key === 'hpBonus') return sum + a.value * 0.35;
    if (a.key === 'atkBonus') return sum + a.value * 2.2;
    if (a.key === 'defBonus') return sum + a.value * 1.8;
    return sum + a.value * 1.3;
  }, 0);
  const temperMult = 1 + (item.temper || 0) * 0.16;
  if (item.slot === 'weapon') {
    return Math.round(((item.atk || 0) * 2.6 + (item.crit || 0) * 1.4 + affixScore) * temperMult);
  }
  return Math.round(((item.hp || 0) * 0.42 + (item.def || 0) * 2.4 + affixScore) * temperMult);
}

function rollVisualSeed() {
  return parseInt(crypto.randomBytes(2).toString('hex'), 16);
}

function generateLoot({ tier = 1, slot = null, minRarity = 'common', bonusLuck = 0, forcedElement = null, forcedStyle = null } = {}) {
  const chosenSlot = slot || (Math.random() < 0.52 ? 'weapon' : 'armor');
  const rarityId = rollRarity(minRarity, bonusLuck + tier * 1.0);
  const rarity = RARITIES[rarityId];
  const element = forcedElement || pick(ELEMENT_LIST);
  const levelScale = 1 + (tier - 1) * 0.22;

  const prefix = pick(ELEMENT_PREFIXES[element]);
  const suffixRaw = rarityId === 'common' ? '' : pick(SUFFIXES);
  const suffix = suffixRaw ? ` ${suffixRaw}` : '';
  const affixes = rollAffixes(rarity.affixes, rarity.mult, tier - 1);
  const visualSeed = rollVisualSeed();

  if (chosenSlot === 'weapon') {
    const base = forcedStyle
      ? (WEAPON_BASES.find((w) => w.style === forcedStyle) || pick(WEAPON_BASES))
      : pick(WEAPON_BASES);
    const atk = Math.round((12 + tier * 5.2) * base.atkMult * rarity.mult * (0.94 + Math.random() * 0.14));
    const crit = Math.round((base.critBonus + (rarity.mult - 1) * 5));
    const item = {
      id: 'itm_' + crypto.randomBytes(4).toString('hex'),
      name: `${prefix} ${base.name}${suffix}`,
      prefix,
      suffix: suffixRaw,
      visualSeed,
      slot: 'weapon',
      style: base.style,
      baseName: base.name,
      element,
      rarity: rarityId,
      tier,
      temper: 0,
      atk,
      crit,
      hp: 0,
      def: 0,
      affixes,
      salvageValue: Math.round(rarity.salvage * levelScale),
    };
    item.power = computePower(item);
    return item;
  }

  const base = forcedStyle
    ? (ARMOR_BASES.find((a) => a.style === forcedStyle) || pick(ARMOR_BASES))
    : pick(ARMOR_BASES);
  const hp = Math.round((45 + tier * 22) * base.hpMult * rarity.mult * (0.94 + Math.random() * 0.14));
  const def = Math.round((6 + tier * 2.8) * base.defMult * rarity.mult * (0.94 + Math.random() * 0.14));
  const item = {
    id: 'itm_' + crypto.randomBytes(4).toString('hex'),
    name: `${prefix} ${base.name}${suffix}`,
    prefix,
    suffix: suffixRaw,
    visualSeed,
    slot: 'armor',
    style: base.style,
    baseName: base.name,
    element,
    rarity: rarityId,
    tier,
    temper: 0,
    atk: 0,
    crit: 0,
    hp,
    def,
    affixes,
    salvageValue: Math.round(rarity.salvage * levelScale),
  };
  item.power = computePower(item);
  return item;
}

function generateStarterLoadout(classDef) {
  const starterElem = classDef.skills[0]?.element || 'pyro';
  const weapon = generateLoot({
    tier: 1,
    slot: 'weapon',
    minRarity: 'common',
    forcedElement: starterElem,
    forcedStyle: classDef.starterWeaponStyle,
  });
  weapon.rarity = 'common';
  weapon.prefix = "Initiate's";
  weapon.suffix = '';
  weapon.name = `Initiate's ${weapon.baseName}`;
  weapon.affixes = weapon.affixes.slice(0, 1);
  weapon.atk = Math.max(12, Math.round(weapon.atk * 0.85));
  weapon.power = computePower(weapon);

  const armor = generateLoot({
    tier: 1,
    slot: 'armor',
    minRarity: 'common',
    forcedElement: classDef.skills[1]?.element || 'terra',
    forcedStyle: classDef.starterArmorStyle,
  });
  armor.rarity = 'common';
  armor.prefix = "Initiate's";
  armor.suffix = '';
  armor.name = `Initiate's ${armor.baseName}`;
  armor.affixes = armor.affixes.slice(0, 1);
  armor.hp = Math.max(40, Math.round(armor.hp * 0.85));
  armor.def = Math.max(6, Math.round(armor.def * 0.85));
  armor.power = computePower(armor);

  return { weapon, armor };
}

function temperItem(item) {
  const next = { ...item, temper: (item.temper || 0) + 1 };
  if (next.slot === 'weapon') {
    next.atk = Math.round(next.atk * 1.15 + 2);
  } else {
    next.hp = Math.round(next.hp * 1.14 + 12);
    next.def = Math.round(next.def * 1.14 + 1);
  }
  next.power = computePower(next);
  return next;
}

function reforgeItem(item) {
  const rarity = RARITIES[item.rarity] || RARITIES.common;
  const newElem = pick(ELEMENT_LIST);
  const prefix = pick(ELEMENT_PREFIXES[newElem]);
  const suffixRaw = item.rarity === 'common' ? '' : pick(SUFFIXES);
  const suffix = suffixRaw ? ` ${suffixRaw}` : '';
  const next = {
    ...item,
    element: newElem,
    prefix,
    suffix: suffixRaw,
    visualSeed: rollVisualSeed(),
    name: `${prefix} ${item.baseName}${suffix}`,
    affixes: rollAffixes(rarity.affixes, rarity.mult, Math.max(0, (item.tier || 1) - 1)),
  };
  next.power = computePower(next);
  return next;
}

module.exports = {
  generateLoot,
  generateStarterLoadout,
  temperItem,
  reforgeItem,
  computePower,
};
