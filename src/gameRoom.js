'use strict';

const crypto = require('crypto');
const {
  ELEMENTS,
  REACTIONS,
  CLASSES,
  WEAPON_PROFILES,
  LEVEL_UP_POOL,
  SKILL_TREE,
  xpForNextLevel,
  COMPANION_PRESETS,
  MONSTERS,
  EVENTS,
  getBiomeForRow,
} = require('./data');
const {
  generateLoot,
  generateStarterLoadout,
  temperItem,
  reforgeItem,
} = require('./loot');
const { generateSpireMap } = require('./map');

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getShiftedOffset(obj, prog) {
  if (!obj || !obj.shiftAmp) return 0;
  return Math.sin(prog * Math.PI * 2 * (obj.shiftFreq || 1) + (obj.shiftPhase || 0)) * obj.shiftAmp;
}

function makeRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

class GameRoom {
  constructor(code, onEmpty) {
    this.code = code;
    this.onEmpty = onEmpty;
    this.clients = new Map(); // playerId -> ws
    this.players = new Map(); // playerId -> playerState
    this.phase = 'lobby'; // lobby | map | combat | loot | campfire | event | treasure | victory | defeat
    this.map = generateSpireMap();
    this.currentNode = null;
    this.enemy = null;
    this.votes = new Map(); // playerId -> nodeId
    this.voteDeadline = 0;
    this.activeEvent = null;
    this.eventResolvedBy = new Set();
    this.campUsedBy = new Set();
    this.treasureChoices = new Map(); // playerId -> item[]
    this.lootDrops = new Map(); // playerId -> item[]
    this.partyShardsBonus = 0;
    this.enemyAtkMult = 1.0;
    this.enemyCountCleared = 0;
    this.runSeed = Math.floor(Math.random() * 999999);
    this.lastTick = Date.now();
    this.lastBroadcast = 0;
    this.pendingEvents = [];
    this.companionCounter = 0;
    this.autoAdvanceAt = 0;
    // Turn-based combat state (Stick of Truth style!)
    this.turnPhase = 'player'; // player | bot | enemy | pause
    this.turnQueue = [];
    this.turnActorId = null;
    this.turnRound = 1;
    this.turnDelayUntil = 0;
    // Multi-enemy support
    this.enemies = [];
    this.selectedEnemyId = null;
    this.activeAttackerId = null;
    this.enemyTurnQueue = [];
    this.pendingRoundReset = false;
    this.pendingTransition = null; // { phase, at } to let final animation finish before screen swap
    this.levelUpChoices = new Map(); // playerId -> choice[]
    this.tickTimer = setInterval(() => this.tick(), 50);
  }

  destroy() {
    clearInterval(this.tickTimer);
  }

  getPlayerSkills(player) {
    if (player && Array.isArray(player.customSkills) && player.customSkills.length > 0) {
      return player.customSkills.slice(0, 3);
    }
    const cls = CLASSES[player?.classId] || CLASSES.adventurer;
    return cls.skills.slice(0, 3);
  }

  hasTrait(player, traitId) {
    return Boolean(player && Array.isArray(player.traits) && player.traits.includes(traitId));
  }

  emitEvent(evt) {
    this.pendingEvents.push({ ...evt, ts: Date.now() });
    if (this.pendingEvents.length > 60) this.pendingEvents.shift();
  }

  computeStats(player) {
    const cls = CLASSES[player.classId] || CLASSES.adventurer;
    const w = player.equipped.weapon;
    const a = player.equipped.armor;
    const affixes = [...(w?.affixes || []), ...(a?.affixes || [])];
    const sumAffix = (key) => affixes.filter((x) => x.key === key).reduce((s, x) => s + x.value, 0);
    const hasBlood = this.hasTrait(player, 'bloodforged_edge');
    const hasResolve = this.hasTrait(player, 'iron_resolve');
    const hasReflex = this.hasTrait(player, 'quick_reflexes');
    const hasAether = this.hasTrait(player, 'aether_surge');

    const lvl = Math.max(1, player.level || 1);
    const maxHp = Math.round(cls.baseHp + (lvl - 1) * 25 + (a?.hp || 0) + sumAffix('hpBonus') + (player.bonusMaxHp || 0) + (hasResolve ? 45 : 0));
    const atkRaw = cls.baseAtk + (lvl - 1) * 4 + (w?.atk || 0) + sumAffix('atkBonus');
    const atk = Math.round(atkRaw * (1 + ((player.bonusAtkPct || 0) + (hasBlood ? 16 : 0)) / 100));
    const def = Math.round(cls.baseDef + (lvl - 1) * 2 + (a?.def || 0) + sumAffix('defBonus'));
    const crit = clamp(cls.baseCrit + (w?.crit || 0) + sumAffix('crit') + (player.bonusCrit || 0) + (hasAether ? 12 : 0), 5, 80);
    const timingBonusMs = sumAffix('timingMs') + (player.bonusTimingMs || 0) + (hasReflex ? 50 : 0);
    const elemPct = sumAffix('elemPct') + (hasAether ? 10 : 0);
    const haste = clamp(sumAffix('haste'), 0, 40);
    const lifesteal = clamp(sumAffix('lifesteal') + (hasBlood ? 6 : 0), 0, 30);
    const parryBonus = sumAffix('parryBonus') + (hasReflex ? 15 : 0);

    return {
      maxHp,
      atk,
      def,
      crit,
      timingBonusMs,
      elemPct,
      haste,
      lifesteal,
      parryBonus,
      attackInterval: Math.max(0.95, cls.attackInterval * (1 - haste / 140)),
      manaPerAuto: cls.manaPerAuto,
    };
  }

  createPlayerObj({ id, name, classId, isBot = false }) {
    const validClass = CLASSES[classId] ? classId : 'adventurer';
    const cls = CLASSES[validClass];
    const loadout = generateStarterLoadout(cls);
    const p = {
      id,
      name: (name || 'Hero').slice(0, 18),
      classId: validClass,
      isBot,
      isLeader: !isBot && this.humanPlayers().length === 0,
      level: 1,
      xp: 0,
      xpToNext: xpForNextLevel(1),
      skillPoints: isBot ? 0 : 1,
      unlockedNodes: [],
      traits: [],
      customSkills: cls.skills.slice(0, 3).map((s) => ({ ...s })),
      hp: 0,
      maxHp: 0,
      shield: 0,
      mana: 0,
      maxMana: 5,
      alive: true,
      shards: 35,
      equipped: {
        weapon: loadout.weapon,
        armor: loadout.armor,
      },
      inventory: [],
      cooldowns: {},
      autoTimer: 1.0 + Math.random() * 0.5,
      bonusMaxHp: 0,
      bonusAtkPct: 0,
      bonusCrit: 0,
      bonusTimingMs: 0,
      // Active Stick of Truth Action Command
      actionCmd: null,
      // Block attempt timestamp/status for current enemy attack
      blockState: null, // { attackId, quality, ts }
      // Animation hint
      anim: null, // { kind, ts, element }
      stats: null,
      totalDamage: 0,
      perfects: 0,
      blocks: 0,
      ready: true,
    };
    p.stats = this.computeStats(p);
    p.maxHp = p.stats.maxHp;
    p.hp = p.maxHp;
    return p;
  }

  humanPlayers() {
    return Array.from(this.players.values()).filter((p) => !p.isBot);
  }

  botPlayers() {
    return Array.from(this.players.values()).filter((p) => p.isBot);
  }

  addHuman(ws, name, classId) {
    const id = 'p_' + crypto.randomBytes(4).toString('hex');
    const player = this.createPlayerObj({ id, name, classId, isBot: false });
    this.players.set(id, player);
    this.clients.set(id, ws);
    this.sendTo(id, { type: 'welcome', playerId: id, roomCode: this.code });
    this.broadcast();
    return id;
  }

  removeHuman(playerId) {
    this.clients.delete(playerId);
    const p = this.players.get(playerId);
    if (!p) return;
    const wasLeader = p.isLeader;
    this.players.delete(playerId);
    this.votes.delete(playerId);
    const humans = this.humanPlayers();
    if (humans.length === 0) {
      this.destroy();
      if (this.onEmpty) this.onEmpty(this.code);
      return;
    }
    if (wasLeader) humans[0].isLeader = true;
    this.checkVoteCompletion();
    this.broadcast();
  }

  syncCompanions(targetCount) {
    const desired = clamp(targetCount, 0, 2);
    // Cap total party at 3
    const maxBots = Math.max(0, 3 - this.humanPlayers().length);
    const actualDesired = Math.min(desired, maxBots);
    const currentBots = this.botPlayers();

    if (currentBots.length < actualDesired) {
      const usedNames = new Set(Array.from(this.players.values()).map((p) => p.name));
      for (let i = currentBots.length; i < actualDesired; i++) {
        const preset = COMPANION_PRESETS.find((c) => !usedNames.has(c.name)) || COMPANION_PRESETS[i % COMPANION_PRESETS.length];
        this.companionCounter += 1;
        const botId = `bot_${this.companionCounter}`;
        const bot = this.createPlayerObj({ id: botId, name: preset.name, classId: preset.classId, isBot: true });
        this.players.set(botId, bot);
        usedNames.add(bot.name);
      }
    } else if (currentBots.length > actualDesired) {
      const toRemove = currentBots.slice(actualDesired);
      for (const b of toRemove) this.players.delete(b.id);
    }
  }

  refreshPlayerStats(player, healRatio = false) {
    const oldMax = player.maxHp || 1;
    player.stats = this.computeStats(player);
    player.maxHp = player.stats.maxHp;
    if (healRatio) {
      player.hp = Math.round((player.hp / oldMax) * player.maxHp);
    }
    player.hp = clamp(player.hp, player.alive ? 1 : 0, player.maxHp);
  }

  handleMessage(playerId, msg) {
    const p = this.players.get(playerId);
    if (!p) return;

    switch (msg.type) {
      case 'update_profile': {
        if (this.phase === 'lobby') {
          if (msg.name) p.name = String(msg.name).trim().slice(0, 18) || p.name;
          if (msg.classId && CLASSES[msg.classId] && msg.classId !== p.classId) {
            p.classId = msg.classId;
            const cls = CLASSES[p.classId];
            p.equipped = generateStarterLoadout(cls);
            this.refreshPlayerStats(p, false);
            p.hp = p.maxHp;
          }
          this.broadcast();
        }
        break;
      }
      case 'set_companions': {
        if (this.phase === 'lobby') {
          this.syncCompanions(Number(msg.count) || 0);
          this.broadcast();
        }
        break;
      }
      case 'start_run': {
        if (this.phase === 'lobby' || this.phase === 'victory' || this.phase === 'defeat') {
          if (typeof msg.companions === 'number') this.syncCompanions(msg.companions);
          this.resetRun();
          this.phase = 'map';
          this.emitEvent({ kind: 'sound', sound: 'horn' });
          this.broadcast();
        }
        break;
      }
      case 'vote_node': {
        if (this.phase !== 'map') return;
        const nodeId = msg.nodeId;
        if (!this.map.availableIds.includes(nodeId)) return;
        this.votes.set(playerId, nodeId);
        this.emitEvent({ kind: 'sound', sound: 'node_click' });
        if (this.humanPlayers().length > 1 && this.voteDeadline === 0) {
          this.voteDeadline = Date.now() + 10000;
        }
        this.checkVoteCompletion();
        this.broadcast();
        break;
      }
      case 'cast_skill': {
        this.handleCastSkill(p, msg.skillId, msg.targetAllyId);
        break;
      }
      case 'basic_attack': {
        this.handleBasicAttack(p);
        break;
      }
      case 'action_input': {
        this.handleActionInput(p, msg.clientProgress);
        break;
      }
      case 'block_input': {
        this.handleBlockInput(p, msg.clientProgress);
        break;
      }
      case 'select_target': {
        if (this.phase === 'combat' && msg.enemyId) {
          const found = this.enemies.find((en) => en.id === msg.enemyId && en.hp > 0);
          if (found) {
            this.selectedEnemyId = found.id;
            this.enemy = found;
            this.emitEvent({ kind: 'sound', sound: 'node_click', playerId: p.id });
            this.broadcast();
          }
        }
        break;
      }
      case 'equip_item': {
        this.handleEquip(p, msg.itemId);
        break;
      }
      case 'salvage_item': {
        this.handleSalvage(p, msg.itemId);
        break;
      }
      case 'temper_slot': {
        this.handleTemperSlot(p, msg.slot, Boolean(msg.free));
        break;
      }
      case 'reforge_slot': {
        this.handleReforgeSlot(p, msg.slot);
        break;
      }
      case 'camp_choice': {
        this.handleCampChoice(p, msg.choice);
        break;
      }
      case 'treasure_pick': {
        this.handleTreasurePick(p, msg.itemId);
        break;
      }
      case 'event_choice': {
        this.handleEventChoice(p, msg.choiceId);
        break;
      }
      case 'pick_level_up': {
        this.handlePickLevelUp(p, msg.choiceId, msg.slotIndex);
        break;
      }
      case 'unlock_tree_node': {
        this.handleUnlockTreeNode(p, msg.nodeId, msg.slotIndex);
        break;
      }
      case 'return_map': {
        if (['loot', 'campfire', 'event', 'treasure'].includes(this.phase)) {
          if (this.phase === 'loot') {
            this.proceedToMap();
          } else if (this.phase === 'campfire' && (this.campUsedBy.has(playerId) || p.isLeader)) {
            this.proceedToMap();
          } else if (this.phase === 'event' && (this.eventResolvedBy.has(playerId) || p.isLeader)) {
            this.proceedToMap();
          } else if (this.phase === 'treasure' && (!this.treasureChoices.has(playerId) || p.isLeader)) {
            this.proceedToMap();
          }
          this.broadcast();
        }
        break;
      }
      default:
        break;
    }
  }

  handleUnlockTreeNode(player, nodeId, slotIndex) {
    if (!nodeId || !SKILL_TREE) return;
    let found = null;
    for (const branch of Object.values(SKILL_TREE)) {
      const n = branch.find((x) => x.id === nodeId);
      if (n) { found = n; break; }
    }
    if (!found) return;
    if (!player.unlockedNodes) player.unlockedNodes = [];
    if (player.unlockedNodes.includes(found.id)) {
      // Allow re-equipping an already-unlocked skill node into a slot!
      if (found.kind === 'skill' && found.skill) {
        if (!Array.isArray(player.customSkills) || player.customSkills.length === 0) {
          player.customSkills = this.getPlayerSkills(player).map((s) => ({ ...s }));
        }
        const targetSlot = clamp(typeof slotIndex === 'number' ? slotIndex : (found.replaceSlot ?? 0), 0, 2);
        player.customSkills[targetSlot] = { ...found.skill, key: String(targetSlot + 1) };
        this.sendTo(player.id, { type: 'toast', text: `Equipped ${found.name} in slot ${targetSlot + 1}!` });
        this.emitEvent({ kind: 'sound', sound: 'equip', playerId: player.id });
        this.broadcast();
      }
      return;
    }
    const reqOk = (!found.requires && !found.requiresAny)
      || (found.requires && player.unlockedNodes.includes(found.requires))
      || (Array.isArray(found.requiresAny) && found.requiresAny.some((id) => player.unlockedNodes.includes(id)));
    if (!reqOk) {
      this.sendTo(player.id, { type: 'toast', text: 'Unlock the previous tier first!' });
      return;
    }
    const cost = found.cost || 1;
    if ((player.skillPoints || 0) < cost) {
      this.sendTo(player.id, { type: 'toast', text: `Need ${cost} Skill Point!` });
      return;
    }
    player.skillPoints -= cost;
    player.unlockedNodes.push(found.id);

    if (found.kind === 'trait' && found.traitId) {
      if (!player.traits) player.traits = [];
      if (!player.traits.includes(found.traitId)) player.traits.push(found.traitId);
      this.refreshPlayerStats(player, true);
      if (found.traitId === 'iron_resolve') player.hp = Math.min(player.maxHp, player.hp + 45);
      this.sendTo(player.id, { type: 'toast', text: `Unlocked trait: ${found.name}!` });
    } else if (found.kind === 'skill' && found.skill) {
      if (!Array.isArray(player.customSkills) || player.customSkills.length === 0) {
        player.customSkills = this.getPlayerSkills(player).map((s) => ({ ...s }));
      }
      if (player.customSkills.length < 3) {
        const nextIdx = player.customSkills.length;
        player.customSkills.push({ ...found.skill, key: String(nextIdx + 1) });
        this.sendTo(player.id, { type: 'toast', text: `Unlocked ${found.name} (Slot ${nextIdx + 1})!` });
      } else {
        const targetSlot = clamp(typeof slotIndex === 'number' ? slotIndex : (found.replaceSlot ?? 0), 0, 2);
        player.customSkills[targetSlot] = { ...found.skill, key: String(targetSlot + 1) };
        this.sendTo(player.id, { type: 'toast', text: `Unlocked ${found.name} (Slot ${targetSlot + 1})!` });
      }
    }
    this.emitEvent({ kind: 'sound', sound: 'loot_fanfare', playerId: player.id });
    this.broadcast();
  }

  generateLevelUpChoices(player) {
    const ownedTraits = new Set(player.traits || []);
    const ownedSkills = new Set(this.getPlayerSkills(player).map((s) => s.id));
    const availTraits = LEVEL_UP_POOL.filter((c) => c.kind === 'trait' && !ownedTraits.has(c.id));
    const availSkills = LEVEL_UP_POOL.filter((c) => c.kind === 'skill' && !ownedSkills.has(c.id));

    const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
    const tPool = shuffle(availTraits);
    const sPool = shuffle(availSkills);
    const picks = [];
    if (tPool.length) picks.push(tPool.shift());
    if (sPool.length) picks.push(sPool.shift());
    const rest = shuffle([...tPool, ...sPool]);
    while (picks.length < 3 && rest.length > 0) picks.push(rest.shift());
    return picks;
  }

  handlePickLevelUp(player, choiceId, slotIndex) {
    const choices = this.levelUpChoices.get(player.id);
    if (!choices) return;
    const chosen = choices.find((c) => c.id === choiceId);
    if (!chosen) return;

    if (chosen.kind === 'trait') {
      if (!player.traits) player.traits = [];
      if (!player.traits.includes(chosen.id)) player.traits.push(chosen.id);
      this.refreshPlayerStats(player, true);
      if (chosen.id === 'iron_resolve') player.hp = Math.min(player.maxHp, player.hp + 45);
      this.sendTo(player.id, { type: 'toast', text: `Trait learned: ${chosen.name}!` });
    } else if (chosen.kind === 'skill' && chosen.skill) {
      if (!Array.isArray(player.customSkills) || player.customSkills.length === 0) {
        player.customSkills = this.getPlayerSkills(player).map((s) => ({ ...s }));
      }
      const targetSlot = clamp(
        typeof slotIndex === 'number' ? slotIndex : (chosen.replaceSlot ?? 0),
        0,
        2
      );
      const key = String(targetSlot + 1);
      player.customSkills[targetSlot] = { ...chosen.skill, key };
      this.sendTo(player.id, { type: 'toast', text: `Skill equipped in slot ${key}: ${chosen.name}!` });
    }

    this.levelUpChoices.delete(player.id);
    this.emitEvent({ kind: 'sound', sound: 'equip', playerId: player.id });
    this.broadcast();
  }

  resetRun() {
    this.map = generateSpireMap();
    this.currentNode = null;
    this.enemy = null;
    this.votes.clear();
    this.voteDeadline = 0;
    this.activeEvent = null;
    this.eventResolvedBy.clear();
    this.campUsedBy.clear();
    this.treasureChoices.clear();
    this.lootDrops.clear();
    this.levelUpChoices.clear();
    this.pendingTransition = null;
    this.enemyAtkMult = 1.0;
    this.enemyCountCleared = 0;
    this.runSeed = Math.floor(Math.random() * 999999);
    for (const p of this.players.values()) {
      const cls = CLASSES[p.classId];
      p.equipped = generateStarterLoadout(cls);
      p.inventory = [];
      p.traits = [];
      p.customSkills = cls.skills.slice(0, 3).map((s) => ({ ...s }));
      p.atkBuffTurns = 0;
      p.defBuffTurns = 0;
      p.bonusMaxHp = 0;
      p.bonusAtkPct = 0;
      p.bonusCrit = 0;
      p.bonusTimingMs = 0;
      p.level = 1;
      p.xp = 0;
      p.xpToNext = xpForNextLevel(1);
      p.shards = 35;
      p.cooldowns = {};
      p.actionCmd = null;
      p.blockState = null;
      p.shield = 0;
      p.mana = 0;
      p.alive = true;
      p.totalDamage = 0;
      p.perfects = 0;
      p.blocks = 0;
      this.refreshPlayerStats(p, false);
      p.hp = p.maxHp;
    }
  }

  checkVoteCompletion() {
    const humans = this.humanPlayers();
    if (humans.length === 0) return;
    const allVoted = humans.every((p) => this.votes.has(p.id));
    if (allVoted || (this.voteDeadline > 0 && Date.now() >= this.voteDeadline)) {
      const counts = new Map();
      for (const nid of this.votes.values()) {
        counts.set(nid, (counts.get(nid) || 0) + 1);
      }
      let winner = null;
      let max = -1;
      for (const [nid, c] of counts.entries()) {
        if (c > max) {
          max = c;
          winner = nid;
        }
      }
      if (!winner) winner = this.map.availableIds[0];
      this.votes.clear();
      this.voteDeadline = 0;
      this.enterNode(winner);
    }
  }

  enterNode(nodeId) {
    const node = this.map.nodes.find((n) => n.id === nodeId);
    if (!node) return;
    this.currentNode = node;
    this.map.currentNodeId = node.id;
    this.map.visitedIds.push(node.id);
    this.map.availableIds = [...node.edges];
    this.autoAdvanceAt = 0;

    // Reset transient combat states
    for (const p of this.players.values()) {
      p.actionCmd = null;
      p.blockState = null;
      p.shield = 0;
      p.cooldowns = {};
      p.mana = (node.type === 'monster' || node.type === 'elite' || node.type === 'boss') ? 0 : p.mana;
      if (!p.alive) {
        p.alive = true;
        p.hp = Math.round(p.maxHp * 0.35);
      }
    }

    if (node.type === 'monster' || node.type === 'elite' || node.type === 'boss') {
      this.spawnEnemy(node);
      this.phase = 'combat';
      this.startCombatTurns();
      this.emitEvent({ kind: 'sound', sound: node.type === 'boss' ? 'boss_horn' : 'battle_start' });
    } else if (node.type === 'campfire') {
      this.campUsedBy.clear();
      this.phase = 'campfire';
      this.emitEvent({ kind: 'sound', sound: 'campfire' });
    } else if (node.type === 'treasure') {
      this.treasureChoices.clear();
      const tier = node.row + 1;
      for (const p of this.humanPlayers()) {
        const w = generateLoot({ tier, slot: 'weapon', minRarity: node.row >= 3 ? 'rare' : 'uncommon', bonusLuck: 18 });
        const a = generateLoot({ tier, slot: 'armor', minRarity: node.row >= 3 ? 'rare' : 'uncommon', bonusLuck: 18 });
        const wild = generateLoot({ tier: tier + 1, minRarity: 'rare', bonusLuck: 28 });
        this.treasureChoices.set(p.id, [w, a, wild]);
      }
      this.phase = 'treasure';
      this.emitEvent({ kind: 'sound', sound: 'loot_fanfare' });
    } else if (node.type === 'event') {
      this.eventResolvedBy.clear();
      this.activeEvent = pick(EVENTS);
      this.phase = 'event';
      this.emitEvent({ kind: 'sound', sound: 'node_click' });
    }
    this.broadcast();
  }

  createEnemyInstance(template, node, sizeScale, hpFactor = 1.0, suffix = '') {
    const maxHp = Math.round(template.baseHp * sizeScale * (node.type === 'boss' ? 1.0 : (0.95 + node.row * 0.10)) * hpFactor);
    const atk = Math.round(template.atk * (0.98 + node.row * 0.08) * this.enemyAtkMult);
    return {
      id: `${template.id}_${Date.now()}_${suffix || Math.random().toString(36).slice(2, 5)}`,
      templateId: template.id,
      name: template.name,
      tier: node.type, // normal | elite | boss
      biomeId: node.biomeId,
      archetype: template.archetype,
      color: template.color,
      accent: template.accent,
      hp: maxHp,
      maxHp,
      atk,
      def: template.def,
      weakCycle: [...template.weakCycle],
      weakIndex: 0,
      weakElement: template.weakCycle[0],
      weakRotateAt: Date.now() + 9500,
      aura: null,
      vulnUntil: 0,
      burnUntil: 0,
      burnTurns: 0,
      burnStacks: 0,
      burnTickAt: 0,
      burnDmg: 0,
      freezeTurns: 0,
      paralyzeTurns: 0,
      stunUntil: 0,
      staggerUntil: 0,
      nextAttackAt: Date.now() + 2600,
      attack: null,
      castName: template.castName,
      castMult: template.castMult,
      attackCount: 0,
      anim: null,
    };
  }

  spawnEnemy(node) {
    const partySize = Math.max(1, this.players.size);
    const sizeScale = 1 + (partySize - 1) * 0.58;

    let pool;
    if (node.type === 'boss') {
      pool = MONSTERS.boss;
    } else if (node.type === 'elite') {
      pool = MONSTERS.elite.filter((m) => m.biome === node.biomeId);
      if (pool.length === 0) pool = MONSTERS.elite;
    } else {
      pool = MONSTERS.normal.filter((m) => m.biome === node.biomeId);
      if (pool.length === 0) pool = MONSTERS.normal;
    }

    // Guarantee a 2-enemy stage on Floor 2 (row 1), and 50% of monster fights on rows >= 2!
    const isMulti = node.type === 'monster' && (node.row === 1 || (node.row >= 2 && Math.random() < 0.5));
    const count = isMulti ? 2 : 1;
    const hpFactor = isMulti ? 0.62 : 1.0;

    this.enemies = [];
    const usedIds = new Set();
    for (let i = 0; i < count; i++) {
      const avail = pool.filter((m) => !usedIds.has(m.id));
      const template = pick(avail.length > 0 ? avail : pool);
      usedIds.add(template.id);
      const inst = this.createEnemyInstance(template, node, sizeScale, hpFactor, `${i}`);
      // Give second enemy a distinct starting weakness for tactical targeting!
      if (i > 0 && inst.weakCycle.length > 1) {
        inst.weakIndex = 1;
        inst.weakElement = inst.weakCycle[1];
      }
      this.enemies.push(inst);
    }

    this.hadMultipleEnemies = count > 1;
    this.enemyTurnQueue = [];
    this.activeAttackerId = null;
    this.enemy = this.enemies[0];
    this.selectedEnemyId = this.enemy.id;
  }

  proceedToMap() {
    if (this.currentNode) this.currentNode.cleared = true;
    this.lootDrops.clear();
    this.treasureChoices.clear();
    this.votes.clear();
    this.voteDeadline = 0;
    this.enemy = null;
    this.enemies = [];
    this.selectedEnemyId = null;
    this.activeAttackerId = null;
    this.enemyTurnQueue = [];
    this.autoAdvanceAt = 0;
    this.phase = 'map';
    this.broadcast();
  }

  // ===== STICK OF TRUTH ACTIVE ACTION COMMANDS =====

  startCombatTurns() {
    this.turnRound = 1;
    this.turnDelayUntil = 0;
    this.buildTurnQueue();
    this.advanceTurn(true);
  }

  buildTurnQueue() {
    const alive = Array.from(this.players.values()).filter((p) => p.alive);
    // Humans act first so you always lead the round!
    const humans = alive.filter((p) => !p.isBot).map((p) => p.id);
    const bots = alive.filter((p) => p.isBot).map((p) => p.id);
    this.turnQueue = [...humans, ...bots];
  }

  livingEnemies() {
    return (this.enemies || []).filter((en) => en && en.hp > 0);
  }

  ensureValidTarget() {
    const living = this.livingEnemies();
    if (living.length === 0) {
      this.enemy = null;
      this.selectedEnemyId = null;
      return null;
    }
    const curr = living.find((en) => en.id === this.selectedEnemyId);
    if (curr) {
      this.enemy = curr;
      return curr;
    }
    this.enemy = living[0];
    this.selectedEnemyId = this.enemy.id;
    return this.enemy;
  }

  startNextRound() {
    if (this.phase !== 'combat') return;
    if (!this.ensureValidTarget()) return;
    this.turnRound += 1;
    this.activeAttackerId = null;
    this.enemyTurnQueue = [];

    // Decrement turn-based cooldowns & buffs by 1 round
    for (const p of this.players.values()) {
      for (const k of Object.keys(p.cooldowns)) {
        p.cooldowns[k] = Math.max(0, (p.cooldowns[k] || 0) - 1);
      }
      if (p.atkBuffTurns > 0) p.atkBuffTurns -= 1;
      if (p.defBuffTurns > 0) p.defBuffTurns -= 1;
      p.blockState = null;
    }

    // Rotate enemy weaknesses every 2 rounds
    if (this.turnRound % 2 === 1) {
      for (const en of this.livingEnemies()) {
        en.weakIndex = (en.weakIndex + 1) % en.weakCycle.length;
        en.weakElement = en.weakCycle[en.weakIndex];
      }
      const lead = this.enemy;
      if (lead) {
        this.emitEvent({
          kind: 'callout',
          text: `ROUND ${this.turnRound}`,
          sub: 'WEAKNESSES SHIFTED!',
          color: ELEMENTS[lead.weakElement].color,
        });
      }
    }

    this.buildTurnQueue();
    this.advanceTurn(true);
  }

  advanceTurn(immediate = false) {
    if (this.phase !== 'combat') return;
    if (!this.ensureValidTarget()) return;
    const now = Date.now();

    if (!immediate) {
      this.turnPhase = 'pause';
      this.turnActorId = null;
      this.turnDelayUntil = now + 520;
      return;
    }

    while (this.turnQueue.length > 0) {
      const nextId = this.turnQueue.shift();
      const actor = this.players.get(nextId);
      if (!actor || !actor.alive) continue;
      this.turnActorId = actor.id;
      this.activeAttackerId = null;
      if (actor.isBot) {
        this.turnPhase = 'bot';
        this.turnDelayUntil = now + 520;
      } else {
        this.turnPhase = 'player';
        this.turnDelayUntil = 0;
      }
      this.broadcast();
      return;
    }

    // All living heroes acted -> queue every living enemy sequentially!
    if (this.enemyTurnQueue.length === 0) {
      this.enemyTurnQueue = this.livingEnemies().map((en) => en.id);
    }
    this.turnActorId = 'enemy';
    this.turnPhase = 'enemy';
    this.startEnemyTurn();
  }

  buildEnemyAttackHit(e, now, { baseId, name, isHeavy, isAoe, targetIds, hitIndex, totalHits, mult, perfectsByPlayer }) {
    const isFrozen = (e.freezeTurns || 0) > 0;
    // Randomized/varied base centers so players cannot memorize one spot
    const baseCenters = [0.42, 0.56, 0.68, 0.76, 0.48, 0.62];
    const center = baseCenters[(hitIndex * 3 + e.attackCount + Math.floor(Math.random() * 2)) % baseCenters.length];

    // Harder unfrozen zones! Freezing the enemy makes attacks noticeably easier to block.
    const halfSpread = isFrozen ? 0.25 : 0.145;
    const fullSpread = isFrozen ? 0.125 : 0.062;
    const perfSpread = isFrozen ? 0.044 : 0.021;

    const halfStart = clamp(center - halfSpread, 0.08, 0.86);
    const halfEnd = clamp(center + halfSpread, 0.16, 0.94);

    // Place Full Block (gold) at a varied spot INSIDE the 50% range
    const fullMin = halfStart + 0.012;
    const fullMax = Math.max(fullMin, halfEnd - 0.012 - fullSpread * 2);
    const fullStart = fullMin + Math.random() * (fullMax - fullMin);
    const fullEnd = Math.min(halfEnd - 0.008, fullStart + fullSpread * 2);

    // Place Counter/Perfect (white sliver) at a varied spot INSIDE the Full Block range
    const perfMin = fullStart + 0.008;
    const perfMax = Math.max(perfMin, fullEnd - 0.008 - perfSpread * 2);
    const counterStart = perfMin + Math.random() * (perfMax - perfMin);
    const counterEnd = Math.min(fullEnd - 0.005, counterStart + perfSpread * 2);

    const baseMs = isFrozen ? 1820 : (isHeavy ? 1160 : 1260);
    const row = this.currentNode?.row || 0;
    const speedScale = 1 - Math.min(0.18, row * 0.025) - (e.tier === 'boss' ? 0.06 : (e.tier === 'elite' ? 0.03 : 0));
    const dur = Math.max(isFrozen ? 1320 : 880, Math.round((hitIndex === 0 ? baseMs + 140 : baseMs) * speedScale));
    const hitMult = mult / Math.max(1, totalHits * 0.76);

    // Only the BOSS has a live moving/sliding block bar!
    const shouldMove = !isFrozen && e.tier === 'boss';
    const shiftAmp = shouldMove ? 0.12 : 0;
    const shiftFreq = shouldMove ? (isHeavy ? 1.35 : 1.05) : 0;
    const shiftPhase = Math.random() * Math.PI * 2;

    return {
      id: `${baseId}_h${hitIndex}`,
      baseId,
      name: totalHits > 1 ? `${name} (${hitIndex + 1}/${totalHits})` : name,
      isHeavy,
      isAoe,
      isFrozen,
      targetIds,
      hitIndex,
      totalHits,
      startedAt: now,
      durationMs: dur,
      halfStart,
      halfEnd,
      fullStart,
      fullEnd,
      counterStart,
      counterEnd,
      flashStart: fullStart,
      flashEnd: fullEnd,
      shiftAmp,
      shiftFreq,
      shiftPhase,
      mult: hitMult,
      perfectsByPlayer: perfectsByPlayer || {},
    };
  }

  startEnemyTurn() {
    // Pick next living enemy from queue (or fallback to current target)
    let attacker = null;
    while (this.enemyTurnQueue && this.enemyTurnQueue.length > 0) {
      const id = this.enemyTurnQueue.shift();
      const found = this.enemies.find((en) => en.id === id && en.hp > 0);
      if (found) {
        attacker = found;
        break;
      }
    }
    if (!attacker) attacker = this.ensureValidTarget();
    if (!attacker || attacker.hp <= 0 || this.phase !== 'combat') return;

    this.activeAttackerId = attacker.id;
    this.enemy = attacker;
    const e = attacker;
    const now = Date.now();

    // Burn DoT ticks at the start of enemy's turn (scales with Burn stacks!)
    if ((e.burnTurns || 0) > 0 && e.burnDmg > 0) {
      const stacks = Math.max(1, e.burnStacks || 1);
      const tickDmg = Math.round(e.burnDmg * stacks);
      e.burnTurns = Math.max(0, e.burnTurns - 1);
      if (e.burnTurns === 0) e.burnStacks = 0;
      e.hp = Math.max(0, e.hp - tickDmg);
      this.emitEvent({ kind: 'combat_text', target: 'enemy', text: `${tickDmg}`, sub: stacks > 1 ? `BURN ×${stacks}` : 'BURN', color: '#fb923c' });
      if (e.hp <= 0) {
        this.handleEnemyDefeated();
        return;
      }
    }

    // Check Paralyze chance (65% chance to skip turn!)
    let paralyzedSkip = false;
    if ((e.paralyzeTurns || 0) > 0) {
      e.paralyzeTurns = Math.max(0, e.paralyzeTurns - 1);
      if (Math.random() < 0.65) paralyzedSkip = true;
    }

    // If stunned/broken/paralyzed, enemy skips its turn!
    if (now < e.stunUntil || e.skipNextTurn || paralyzedSkip) {
      e.skipNextTurn = false;
      this.emitEvent({
        kind: 'callout',
        text: paralyzedSkip ? 'PARALYZED!' : 'STUNNED!',
        sub: 'ENEMY SKIPPED',
        color: '#fde047',
      });
      this.turnPhase = 'pause';
      this.turnActorId = null;
      this.turnDelayUntil = now + 900;
      this.turnQueue = [];
      this.pendingRoundReset = true;
      this.broadcast();
      return;
    }

    const aliveIds = Array.from(this.players.values()).filter((p) => p.alive).map((p) => p.id);
    if (aliveIds.length === 0) {
      this.phase = 'defeat';
      this.broadcast();
      return;
    }

    e.attackCount += 1;
    const isHeavy = e.attackCount % 2 === 0;
    const isAoe = isHeavy && (e.tier === 'boss' || e.tier === 'elite' || Math.random() < 0.6);
    const targetIds = isAoe ? aliveIds : [pick(aliveIds)];
    const totalHits = e.tier === 'boss'
      ? 3
      : e.tier === 'elite'
        ? (e.attackCount % 2 === 0 ? 3 : 2)
        : (e.attackCount % 3 === 0 ? 3 : (e.attackCount % 2 === 0 ? 2 : 1));

    const perfectsByPlayer = {};
    for (const id of targetIds) perfectsByPlayer[id] = 0;

    e.attack = this.buildEnemyAttackHit(e, now, {
      baseId: 'atk_' + now,
      name: isHeavy ? e.castName : 'Savage Strike',
      isHeavy,
      isAoe,
      targetIds,
      hitIndex: 0,
      totalHits,
      mult: isHeavy ? e.castMult : 1.0,
      perfectsByPlayer,
    });
    // Consume 1 turn of Freeze after applying it to this attack
    if ((e.freezeTurns || 0) > 0) e.freezeTurns = Math.max(0, e.freezeTurns - 1);

    this.emitEvent({
      kind: 'sound',
      sound: isHeavy ? 'boss_windup' : 'enemy_windup',
    });
    this.broadcast();
  }

  getWeaponProfile(player) {
    const style = player?.equipped?.weapon?.style || 'runeblade';
    return WEAPON_PROFILES[style] || WEAPON_PROFILES.runeblade;
  }

  buildStopCommand({ skillId, name, element, isBasic, player, chainStep = 1, baseMaxChains = 1, timingPattern = 'single', timingTight = false, movingCenter = false }) {
    const now = Date.now();
    const wp = this.getWeaponProfile(player);
    const timingBonusMs = player?.stats?.timingBonusMs || 0;
    const timingExt = timingBonusMs / 1000;
    const maxChains = Math.min(3, baseMaxChains + (wp.bonusChains || 0));

    const isDouble = timingPattern === 'double_block' || (isBasic && wp.id === 'twinblades');
    const row = this.currentNode?.row || 0;
    const floorSpeed = 1 - Math.min(0.16, row * 0.022);
    const speedFactor = (1 - (chainStep - 1) * 0.12) * floorSpeed;

    const shiftEnabled = Boolean(movingCenter || chainStep > 1 || (!isBasic && Math.random() < 0.25));
    const shiftAmp = shiftEnabled ? (isDouble ? 0.065 : 0.095) : 0;
    const shiftFreq = shiftEnabled ? (isDouble ? 1.1 : 1.0) : 0;
    const shiftPhase = Math.random() * Math.PI * 2;

    if (isDouble) {
      const baseDur = timingTight ? 1620 : 1780;
      const durationMs = Math.max(1180, Math.round(baseDur * (wp.durationMs / 1320) * floorSpeed * (1 - (chainStep - 1) * 0.08)));
      const bHalf = clamp((timingTight ? 0.068 : 0.088) + timingExt * 0.16, 0.055, 0.115);
      const sHalf = clamp((timingTight ? 0.020 : 0.028) + timingExt * 0.08, 0.016, 0.040);
      const c1 = clamp(0.35 + (chainStep > 1 ? -0.04 : 0), 0.24, 0.42);
      const c2 = clamp(0.73 + (chainStep > 1 ? 0.03 : 0), 0.62, 0.84);
      const blocks = [
        {
          goodStart: clamp(c1 - bHalf, 0.10, 0.48),
          goodEnd: clamp(c1 + bHalf, 0.18, 0.54),
          perfectStart: clamp(c1 - sHalf, 0.12, 0.46),
          perfectEnd: clamp(c1 + sHalf, 0.15, 0.50),
          resolved: false,
          grade: null,
        },
        {
          goodStart: clamp(c2 - bHalf, 0.56, 0.86),
          goodEnd: clamp(c2 + bHalf, 0.64, 0.96),
          perfectStart: clamp(c2 - sHalf, 0.58, 0.84),
          perfectEnd: clamp(c2 + sHalf, 0.61, 0.92),
          resolved: false,
          grade: null,
        },
      ];

      return {
        id: 'cmd_' + now + '_' + Math.random().toString(36).slice(2, 5),
        type: 'stop',
        pattern: 'double_block',
        skillId,
        name,
        element,
        weaponStyle: wp.id,
        weaponLabel: wp.label,
        weaponTag: wp.tag,
        weaponColor: wp.color,
        perfectBonus: wp.perfectBonus || 0,
        manaBonus: wp.manaBonus || 0,
        prompt: shiftEnabled ? 'MOVING! Hit BOTH gold blocks!' : 'Hit BOTH consecutive gold blocks!',
        startedAt: now,
        durationMs,
        blocks,
        goodStart: blocks[0].goodStart,
        goodEnd: blocks[0].goodEnd,
        sweetStart: blocks[0].perfectStart,
        sweetEnd: blocks[0].perfectEnd,
        perfectStart: blocks[0].perfectStart,
        perfectEnd: blocks[0].perfectEnd,
        shiftAmp,
        shiftFreq,
        shiftPhase,
        hits: [],
        taps: 0,
        maxTaps: 2,
        chainStep,
        maxChains,
        baseMaxChains,
        isBasic,
        timingPattern: 'double_block',
        timingTight,
        movingCenter: shiftEnabled,
      };
    }

    const durationMs = Math.max(760, Math.round(wp.durationMs * speedFactor));

    // Weapon-specific sweet spot center (shifted slightly on chained follow-ups)
    const shift = chainStep === 1 ? 0 : (chainStep === 2 ? -0.06 : 0.05);
    const center = clamp(wp.center + shift, 0.28, 0.84);

    // Wide Good zone + narrow bright Perfect SLIVER shaped by weapon style & gear affixes
    const goodHalf = clamp(wp.goodHalf + timingExt * 0.25 - (timingTight ? 0.02 : 0), 0.085, 0.22);
    const sliverHalf = clamp(wp.sliverHalf + timingExt * 0.12 - (chainStep - 1) * 0.003 - (timingTight ? 0.005 : 0), 0.018, 0.055);

    return {
      id: 'cmd_' + now + '_' + Math.random().toString(36).slice(2, 5),
      type: 'stop',
      pattern: 'single',
      skillId,
      name,
      element,
      weaponStyle: wp.id,
      weaponLabel: wp.label,
      weaponTag: wp.tag,
      weaponColor: wp.color,
      perfectBonus: wp.perfectBonus || 0,
      manaBonus: wp.manaBonus || 0,
      prompt: shiftEnabled
        ? `MOVING! ${wp.label}`
        : (chainStep > 1 ? `CHAIN ×${chainStep}! ${wp.label} · ${wp.tag}` : `${wp.label} · ${wp.tag}`),
      startedAt: now,
      durationMs,
      goodStart: clamp(center - goodHalf, 0.06, 0.85),
      goodEnd: clamp(center + goodHalf, 0.18, 0.95),
      sweetStart: clamp(center - sliverHalf, 0.10, 0.89),
      sweetEnd: clamp(center + sliverHalf, 0.14, 0.93),
      perfectStart: clamp(center - sliverHalf, 0.10, 0.89),
      perfectEnd: clamp(center + sliverHalf, 0.14, 0.93),
      shiftAmp,
      shiftFreq,
      shiftPhase,
      hits: [],
      taps: 0,
      maxTaps: 1,
      chainStep,
      maxChains,
      baseMaxChains,
      isBasic,
      timingPattern: 'single',
      timingTight,
      movingCenter: shiftEnabled,
    };
  }

  resolveAttackMotion(player, skill = null) {
    const wStyle = player?.equipped?.weapon?.style;
    if (!wStyle) return 'punch';
    if (skill) {
      if (['party_buff', 'party_shield_buff', 'party_heal', 'single_heal'].includes(skill.type) || (skill.mult || 0) <= 0) {
        return 'support';
      }
      if (skill.id === 'cinder_rupture' || skill.id === 'all_in_overdrive') {
        return 'punch';
      }
      if (skill.id === 'searing_crush' && wStyle !== 'warhammer') {
        return 'punch';
      }
      if (wStyle === 'staff') {
        return 'cast';
      }
    }
    const byWeapon = {
      runeblade: 'slash',
      greatsword: 'heavy_cleave',
      scythe: 'heavy_cleave',
      twinblades: 'flurry',
      halberd: 'thrust',
      warhammer: 'slam',
      staff: 'cast',
    };
    return byWeapon[wStyle] || 'slash';
  }

  handleBasicAttack(player) {
    if (this.phase !== 'combat' || !this.enemy || !player.alive) return;
    if (player.actionCmd) {
      this.handleActionInput(player);
      return;
    }
    if (this.turnPhase !== 'player' || this.turnActorId !== player.id) return;

    const wElem = player.equipped.weapon?.element || 'pyro';
    const wStyle = player.equipped.weapon?.style || 'runeblade';
    const motion = this.resolveAttackMotion(player, null);
    player.actionCmd = this.buildStopCommand({
      skillId: '__basic',
      name: 'Weapon Strike',
      element: wElem,
      isBasic: true,
      player,
      chainStep: 1,
      baseMaxChains: 1,
    });
    player.actionCmd.motion = motion;
    player.anim = { kind: 'windup', motion, weaponStyle: wStyle, ts: Date.now(), element: wElem };
    this.emitEvent({ kind: 'sound', sound: 'windup', playerId: player.id });
    this.broadcast();
  }

  handleCastSkill(player, skillId, targetAllyId = null) {
    if (this.phase !== 'combat' || !this.enemy || !player.alive) return;
    if (player.actionCmd) return;
    if (this.turnPhase !== 'player' || this.turnActorId !== player.id) return;
    const skill = this.getPlayerSkills(player).find((s) => s.id === skillId);
    if (!skill) return;

    const reqLvl = skill.unlockLevel || 1;
    if ((player.level || 1) < reqLvl) {
      this.sendTo(player.id, { type: 'toast', text: `Unlocks at Level ${reqLvl}!` });
      return;
    }

    const now = Date.now();
    const turnsLeft = player.cooldowns[skill.id] || 0;
    if (turnsLeft > 0) return;
    const isAllAp = Boolean(skill.spendAllAp);
    const cost = isAllAp ? Math.max(1, player.mana) : (skill.ap ?? skill.mana ?? 0);
    if (player.mana < (isAllAp ? 1 : cost)) {
      this.sendTo(player.id, { type: 'toast', text: `Need ${isAllAp ? 1 : cost} AP!` });
      return;
    }

    // Deduct AP & apply turn-based cooldown (+1 offset since current turn is in progress)
    player.mana = isAllAp ? 0 : clamp(player.mana - cost, 0, player.maxMana);
    player.cooldowns[skill.id] = skill.cdTurns > 0 ? skill.cdTurns + 1 : 0;
    const motion = this.resolveAttackMotion(player, skill);
    const wStyle = player.equipped.weapon?.style || 'runeblade';
    player.actionCmd = this.buildStopCommand({
      skillId: skill.id,
      name: isAllAp ? `${skill.name} (${cost} AP)` : skill.name,
      element: skill.element,
      isBasic: false,
      player,
      chainStep: 1,
      baseMaxChains: skill.maxChains || 1,
      timingPattern: skill.timingPattern || 'single',
      timingTight: Boolean(skill.timingTight),
      movingCenter: Boolean(skill.movingCenter),
    });
    player.actionCmd.apSpent = cost;
    player.actionCmd.motion = motion;
    if (targetAllyId) player.actionCmd.targetAllyId = targetAllyId;
    player.anim = { kind: 'windup', motion, weaponStyle: wStyle, skillId: skill.id, ts: now, element: skill.element };
    this.emitEvent({ kind: 'sound', sound: 'windup', playerId: player.id });
    this.broadcast();
  }

  handleActionInput(player, clientProgress) {
    const cmd = player.actionCmd;
    if (!cmd || !this.enemy || this.phase !== 'combat') return;

    const now = Date.now();
    const serverProg = clamp((now - cmd.startedAt) / cmd.durationMs, 0, 1);
    const prog = typeof clientProgress === 'number' && Math.abs(clientProgress - serverProg) <= 0.14
      ? clamp(clientProgress, 0, 1)
      : serverProg;
    const shift = getShiftedOffset(cmd, prog);

    if (cmd.pattern === 'double_block' && Array.isArray(cmd.blocks)) {
      const idx = cmd.blocks.findIndex((b) => !b.resolved);
      if (idx === -1) {
        this.resolveActionCommand(player);
        return;
      }
      const blk = cmd.blocks[idx];
      let grade = 'miss';
      if (prog >= clamp(blk.perfectStart + shift, 0.02, 0.98) && prog <= clamp(blk.perfectEnd + shift, 0.02, 0.98)) {
        grade = 'perfect';
      } else if (prog >= clamp(blk.goodStart + shift, 0.02, 0.98) && prog <= clamp(blk.goodEnd + shift, 0.02, 0.98)) {
        grade = 'good';
      }
      blk.resolved = true;
      blk.grade = grade;
      cmd.hits.push(grade);
      cmd.taps += 1;

      this.emitEvent({
        kind: 'timing_feedback',
        playerId: player.id,
        grade,
        step: idx + 1,
      });
      this.emitEvent({
        kind: 'sound',
        sound: grade === 'perfect' ? 'perfect' : (grade === 'good' ? 'good_hit' : 'whiff'),
        playerId: player.id,
      });

      const nextUnresolved = cmd.blocks.find((b) => !b.resolved);
      if (!nextUnresolved) {
        this.resolveActionCommand(player);
      } else {
        this.broadcast();
      }
      return;
    }

    let grade = 'miss';
    if (prog >= clamp(cmd.perfectStart + shift, 0.02, 0.98) && prog <= clamp(cmd.perfectEnd + shift, 0.02, 0.98)) {
      grade = 'perfect';
    } else if (prog >= clamp(cmd.goodStart + shift, 0.02, 0.98) && prog <= clamp(cmd.goodEnd + shift, 0.02, 0.98)) {
      grade = 'good';
    }
    cmd.hits.push(grade);
    cmd.taps += 1;
    this.resolveActionCommand(player);
  }

  resolveActionCommand(player) {
    const cmd = player.actionCmd;
    player.actionCmd = null;
    if (!cmd || !this.enemy || this.phase !== 'combat') return;

    const isDouble = cmd.pattern === 'double_block' && Array.isArray(cmd.blocks);
    const chainStep = cmd.chainStep || 1;
    const chainBonus = 1 + (chainStep - 1) * 0.14;

    let grade = 'miss';
    let isPerfect = false;
    let isGood = false;
    let timingMult = 0.60;

    if (isDouble) {
      const grades = cmd.blocks.map((b) => b.grade || 'miss');
      const allPerfect = grades.every((g) => g === 'perfect');
      const allHit = grades.every((g) => g === 'good' || g === 'perfect');
      if (allPerfect) {
        grade = 'perfect';
        isPerfect = true;
        isGood = true;
        timingMult = (1.72 + (cmd.perfectBonus || 0)) * chainBonus;
      } else if (allHit) {
        grade = 'good';
        isGood = true;
        const hasPerf = grades.some((g) => g === 'perfect');
        timingMult = ((hasPerf ? 1.44 : 1.30) + (cmd.perfectBonus || 0) * 0.4) * chainBonus;
      } else {
        grade = 'miss';
        timingMult = 0.35 * chainBonus;
      }
    } else {
      const hit = cmd.hits[0] || 'miss';
      grade = hit;
      isPerfect = hit === 'perfect';
      isGood = hit === 'good';
      timingMult = (isPerfect ? (1.48 + (cmd.perfectBonus || 0)) : (isGood ? 1.18 : 0.60)) * chainBonus;
    }

    if (isPerfect) player.perfects += 1;

    // Determine skill scaling
    const isFirstHit = chainStep === 1;
    const hitScale = isFirstHit ? 1.0 : 0.52;

    // Momentum Flow passive trait: 40% chance to refund +1 AP on Perfect hit
    if (isPerfect && this.hasTrait(player, 'momentum_flow') && Math.random() < 0.4) {
      player.mana = clamp(player.mana + 1, 0, player.maxMana);
      this.emitEvent({ kind: 'combat_text', target: player.id, text: '+1 AP', sub: 'MOMENTUM', color: '#2dd4bf' });
    }

    if (cmd.isBasic) {
      if (isFirstHit) {
        const staffBonus = (isPerfect && (cmd.manaBonus || 0) > 0) ? 1 : 0;
        player.mana = clamp(player.mana + 1 + staffBonus, 0, player.maxMana);
      }
      this.applyHitToEnemy(player, {
        element: cmd.element,
        mult: 0.92 * hitScale * timingMult,
        skillName: chainStep > 1 ? `Chain ×${chainStep}` : 'Weapon Strike',
        grade,
        canInterrupt: false,
        motion: cmd.motion || this.resolveAttackMotion(player, null),
        chainStep,
      });
    } else {
      const skill = this.getPlayerSkills(player).find((s) => s.id === cmd.skillId);
      if (skill) {
        const skillMotion = cmd.motion || this.resolveAttackMotion(player, skill);
        const apGain = skill.apGain ?? skill.manaGain ?? 0;
        if (isFirstHit && apGain > 0) {
          player.mana = clamp(player.mana + apGain, 0, player.maxMana);
        } else if (isFirstHit && isPerfect && (cmd.manaBonus || 0) > 0) {
          player.mana = clamp(player.mana + 1, 0, player.maxMana);
        }

        if (isFirstHit && skill.type === 'party_buff') {
          const turns = skill.buffTurns || 3;
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.atkBuffTurns = Math.max(ally.atkBuffTurns || 0, turns);
          }
          this.emitEvent({
            kind: 'callout',
            text: skill.name.toUpperCase() + '!',
            sub: `PARTY +30% ATK · ${turns}T`,
            color: '#fb923c',
          });
          this.emitEvent({ kind: 'combat_text', target: 'party', text: '+30% ATK', sub: `${turns} TURNS`, color: '#fbbf24' });
          this.emitEvent({ kind: 'sound', sound: 'horn' });
        } else if (isFirstHit && skill.type === 'party_shield_buff') {
          const shAmt = Math.round((player.stats.atk * skill.shieldMult + player.stats.def * 1.8) * timingMult);
          const turns = skill.buffTurns || 2;
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.shield = Math.min(ally.maxHp * 0.8, ally.shield + shAmt);
            ally.defBuffTurns = Math.max(ally.defBuffTurns || 0, turns);
          }
          this.emitEvent({ kind: 'callout', text: 'AEGIS HYMN!', sub: `+${shAmt} SHD · -25% DMG`, color: '#7dd3fc' });
          this.emitEvent({ kind: 'combat_text', target: 'party', text: `+${shAmt} SHD`, sub: `DEF +${turns}T`, color: '#7dd3fc' });
          this.emitEvent({ kind: 'sound', sound: 'shield' });
        } else if (isFirstHit && skill.type === 'single_heal') {
          const healAmt = Math.round((player.stats.atk * (skill.healMult || 3.1) + 32) * timingMult);
          const living = Array.from(this.players.values()).filter((a) => a.alive);
          const chosenAlly = (cmd.targetAllyId && living.find((a) => a.id === cmd.targetAllyId))
            || living.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0]
            || player;
          if (chosenAlly && chosenAlly.alive) {
            chosenAlly.hp = clamp(chosenAlly.hp + healAmt, 0, chosenAlly.maxHp);
            this.emitEvent({
              kind: 'combat_text',
              target: chosenAlly.id,
              text: `+${healAmt} HP`,
              sub: isPerfect ? 'PERFECT MEND!' : (isGood ? 'HEALED!' : 'MENDED'),
              color: '#4ade80',
            });
            this.emitEvent({ kind: 'sound', sound: 'heal' });
          }
        } else if (isFirstHit && skill.type === 'party_heal') {
          const healAmt = Math.round((player.stats.atk * skill.healMult + 28) * timingMult);
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.hp = clamp(ally.hp + healAmt, 0, ally.maxHp);
          }
          this.emitEvent({
            kind: 'combat_text',
            target: 'party',
            text: `+${healAmt} HP`,
            sub: isPerfect ? 'PERFECT MEND!' : (isGood ? 'GOOD!' : 'MENDED'),
            color: '#4ade80',
          });
          this.emitEvent({ kind: 'sound', sound: 'heal' });
        } else if (isFirstHit && skill.type === 'party_shield') {
          const shAmt = Math.round((player.stats.atk * skill.shieldMult + player.stats.def * 1.6) * timingMult);
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.shield = Math.min(ally.maxHp * 0.75, ally.shield + shAmt);
          }
          this.emitEvent({
            kind: 'combat_text',
            target: 'party',
            text: `+${shAmt} SHIELD`,
            sub: isPerfect ? 'FORTIFIED!' : '',
            color: '#fde047',
          });
          this.emitEvent({ kind: 'sound', sound: 'shield' });
        } else if (isFirstHit && skill.type === 'damage_shield') {
          const sh = Math.round((player.stats.atk * (skill.shieldMult || 0.85) + 18) * timingMult);
          player.shield = Math.min(player.maxHp * 0.75, player.shield + sh);
          this.emitEvent({ kind: 'combat_text', target: player.id, text: `+${sh} SHD`, color: '#7dd3fc' });
        } else if (isFirstHit && skill.type === 'damage_heal') {
          const healAmt = Math.round((player.stats.atk * (skill.healMult || 0.75) + 14) * timingMult);
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.hp = clamp(ally.hp + healAmt, 0, ally.maxHp);
          }
          this.emitEvent({ kind: 'combat_text', target: 'party', text: `+${healAmt} HP`, color: '#4ade80' });
        }

        // Only strike enemy if the skill has offensive multiplier > 0
        if ((skill.mult || 0) > 0) {
          const targets = skill.isAoe ? [...this.livingEnemies()] : [this.enemy].filter(Boolean);
          for (const tgt of targets) {
            if (!tgt || tgt.hp <= 0) continue;
            let effMult = skill.mult;
            if (skill.spendAllAp && (cmd.apSpent || 0) > 0) {
              effMult = 1.0 + 0.65 * cmd.apSpent;
            }
            if (skill.scalePerBurnStack) {
              const stacks = tgt.burnStacks || 0;
              if (stacks > 0) {
                effMult *= (1 + stacks * skill.scalePerBurnStack);
                this.emitEvent({ kind: 'callout', text: `RUPTURE ×${stacks}!`, sub: `+${Math.round(stacks * skill.scalePerBurnStack * 100)}% BURN DMG`, color: '#fb923c' });
              }
            }
            if (skill.bonusVsFrozen && (tgt.freezeTurns || 0) > 0) {
              effMult *= skill.bonusVsFrozen;
            }
            if (skill.applyVuln && grade !== 'miss') {
              tgt.vulnUntil = Math.max(tgt.vulnUntil || 0, Date.now() + 8000);
            }

            this.applyHitToEnemy(player, {
              targetEnemy: tgt,
              element: skill.element,
              mult: effMult * hitScale * timingMult,
              skillName: chainStep > 1 ? `Chain ×${chainStep}` : skill.name,
              grade,
              canInterrupt: (skill.type === 'interrupt' || skill.type === 'party_shield') && (!isDouble || isGood),
              inflict: isFirstHit ? skill.inflict : null,
              burnStacksAdd: isFirstHit ? (skill.burnStacks || 1) : 0,
              motion: skillMotion,
              chainStep,
              skillId: skill.id,
            });
            if (this.phase !== 'combat' || this.pendingTransition) break;
          }
        } else {
          player.anim = {
            kind: 'support',
            motion: 'support',
            weaponStyle: player.equipped?.weapon?.style || 'runeblade',
            skillId: skill.id,
            ts: Date.now(),
            element: skill.element,
            grade,
          };
          this.emitEvent({
            kind: 'vfx',
            target: cmd.targetAllyId || 'party',
            attackerId: player.id,
            motion: 'support',
            element: skill.element,
            intensity: grade === 'perfect' ? 'high' : 'normal',
          });
        }
      }
    }

    // Chain into another attack ONLY when the skill / weapon allows it!
    const canChain = (isGood || isPerfect) && chainStep < (cmd.maxChains || 1) && this.enemy && this.enemy.hp > 0 && this.phase === 'combat' && !this.pendingTransition;
    if (canChain) {
      const nextStep = chainStep + 1;
      player.actionCmd = this.buildStopCommand({
        skillId: cmd.skillId,
        name: `${cmd.name.replace(/ ×\d+$/, '')} ×${nextStep}`,
        element: cmd.element,
        isBasic: cmd.isBasic,
        player,
        chainStep: nextStep,
        baseMaxChains: cmd.baseMaxChains || 1,
        timingPattern: cmd.timingPattern || 'single',
        timingTight: Boolean(cmd.timingTight),
        movingCenter: Boolean(cmd.movingCenter),
      });
      player.actionCmd.motion = cmd.motion;
      this.emitEvent({
        kind: 'callout',
        text: `CHAIN ×${nextStep}!`,
        sub: isPerfect ? (isDouble ? 'DOUBLE PERFECT!' : 'PERFECT SLIVER!') : 'KEEP GOING!',
        color: isPerfect ? '#fef08a' : '#fbbf24',
      });
      this.broadcast();
      return;
    }

    if (this.enemy && this.enemy.hp > 0 && this.phase === 'combat' && !this.pendingTransition) {
      this.advanceTurn(false);
    }
    this.broadcast();
  }

  applyHitToEnemy(player, { targetEnemy = null, element, mult, skillName, grade, canInterrupt, inflict, burnStacksAdd = 1, motion = null, chainStep = 1, skillId = null }) {
    const e = targetEnemy || this.enemy;
    if (!e || e.hp <= 0) return;

    const now = Date.now();
    const isWeak = e.weakElement === element;
    let dmg = player.stats.atk * mult * (1 + player.stats.elemPct / 100);
    if ((player.atkBuffTurns || 0) > 0) dmg *= 1.3;
    if (isWeak) dmg *= 1.38;
    if (now < e.vulnUntil) dmg *= 1.3;
    if (now < e.staggerUntil) dmg *= 1.45;
    if (this.hasTrait(player, 'pyre_detonation') && (e.burnStacks || 0) > 0) {
      dmg *= 1 + (e.burnStacks || 0) * 0.18;
    }
    if (this.hasTrait(player, 'glacial_precision') && (e.freezeTurns || 0) > 0) {
      dmg *= 1.25;
    }
    if (this.hasTrait(player, 'static_overload') && (e.paralyzeTurns || 0) > 0) {
      dmg *= 1.35;
    }

    // Elemental Reactions
    let reactionName = null;
    let reactionColor = null;
    if (e.aura && now < e.aura.expiresAt && e.aura.element !== element) {
      const rKey = `${e.aura.element}+${element}`;
      const anyKey = `${element}+any`;
      const rx = REACTIONS[rKey] || REACTIONS[anyKey];
      if (rx) {
        reactionName = rx.name;
        reactionColor = rx.color;
        if (rx.dmgMult) dmg *= rx.dmgMult;
        if (rx.vulnSec) e.vulnUntil = Math.max(e.vulnUntil, now + rx.vulnSec * 1000);
        if (rx.stunSec) {
          e.stunUntil = Math.max(e.stunUntil, now + rx.stunSec * 1000);
          e.skipNextTurn = true;
          e.attack = null;
        }
        if (rx.shieldPct) {
          for (const ally of this.players.values()) {
            if (!ally.alive) continue;
            ally.shield = Math.min(ally.maxHp * 0.75, ally.shield + Math.round(ally.maxHp * rx.shieldPct));
          }
        }
        if (rx.manaRefund) {
          player.mana = clamp(player.mana + rx.manaRefund, 0, player.maxMana);
        }
        e.aura = null;
      }
    } else {
      e.aura = { element, expiresAt: now + 8500 };
    }

    // Skill status inflictions (Stacking Burn, Freeze = easier to block, Paralyze)
    const maxBurnStacks = this.hasTrait(player, 'smoldering_oil') ? 5 : 3;
    const bonusOil = this.hasTrait(player, 'smoldering_oil') && element === 'pyro' ? 1 : 0;
    if (inflict === 'burn' && grade !== 'miss') {
      const add = Math.max(1, burnStacksAdd || 1) + bonusOil;
      e.burnStacks = Math.min(maxBurnStacks, (e.burnStacks || 0) + add);
      e.burnTurns = Math.max(e.burnTurns || 0, grade === 'perfect' ? 4 : 3);
      e.burnDmg = Math.max(e.burnDmg || 0, Math.max(12, Math.round(player.stats.atk * (grade === 'perfect' ? 0.38 : 0.28))));
      this.emitEvent({ kind: 'callout', text: `BURN ×${e.burnStacks}!`, sub: `${Math.round(e.burnDmg * e.burnStacks)}/TURN · ${e.burnTurns}T`, color: '#fb923c' });
    } else if (inflict === 'freeze' && grade !== 'miss') {
      const extraFrost = this.hasTrait(player, 'deep_frost') ? 1 : 0;
      e.freezeTurns = Math.max(e.freezeTurns || 0, (grade === 'perfect' ? 3 : 2) + extraFrost);
      this.emitEvent({ kind: 'callout', text: 'FROZEN!', sub: 'EASIER TO BLOCK!', color: '#7dd3fc' });
    } else if (inflict === 'paralyze' && grade !== 'miss') {
      e.paralyzeTurns = Math.max(e.paralyzeTurns || 0, grade === 'perfect' ? 3 : 2);
      if (grade === 'perfect') e.skipNextTurn = true;
      this.emitEvent({ kind: 'callout', text: 'PARALYZED!', sub: 'MAY SKIP TURN!', color: '#fde047' });
    } else if (element === 'pyro' && (grade === 'perfect' || bonusOil > 0)) {
      e.burnStacks = Math.min(maxBurnStacks, (e.burnStacks || 0) + 1);
      e.burnTurns = Math.max(e.burnTurns || 0, 2);
      e.burnDmg = Math.max(e.burnDmg || 0, Math.max(10, Math.round(player.stats.atk * 0.24)));
    }

    // Check Interrupt / Break on enemy cast
    let brokeCast = false;
    if (e.attack && (canInterrupt || (isWeak && grade === 'perfect'))) {
      brokeCast = true;
      e.attack = null;
      e.stunUntil = now + 2600;
      e.staggerUntil = now + 4200;
      e.nextAttackAt = now + 3800;
      dmg *= 1.35 * (1 + player.stats.parryBonus / 100);
      this.emitEvent({
        kind: 'callout',
        text: 'BREAK!',
        sub: 'STAGGERED +45% DMG',
        color: '#fbbf24',
      });
      this.emitEvent({ kind: 'sound', sound: 'break' });
    }

    // Defense & Crit
    const isCrit = Math.random() * 100 < (player.stats.crit + (grade === 'perfect' ? 18 : 0));
    if (isCrit) dmg *= 1.55;
    const defMit = 100 / (100 + e.def * 2.2);
    const finalDmg = Math.max(5, Math.round(dmg * defMit));

    e.hp = Math.max(0, e.hp - finalDmg);
    e.anim = { kind: 'hurt', ts: now, element };
    player.totalDamage += finalDmg;
    const resolvedMotion = motion || this.resolveAttackMotion(player, null);
    const wStyle = player.equipped?.weapon?.style || 'unarmed';
    player.anim = {
      kind: 'attack',
      motion: resolvedMotion,
      weaponStyle: wStyle,
      chainStep,
      targetId: e.id,
      skillId,
      ts: now,
      element,
      grade,
    };

    // Lifesteal
    if (player.stats.lifesteal > 0) {
      const heal = Math.round(finalDmg * (player.stats.lifesteal / 100));
      if (heal > 0) player.hp = clamp(player.hp + heal, 0, player.maxHp);
    }

    const elemMeta = ELEMENTS[element];
    let tag = '';
    if (grade === 'perfect') tag = 'PERFECT!';
    else if (grade === 'good') tag = 'GOOD';
    else if (grade === 'miss') tag = 'WEAK';
    if (isWeak) tag = tag ? `${tag} WEAKNESS` : 'WEAKNESS';

    this.emitEvent({
      kind: 'combat_text',
      target: 'enemy',
      text: `${finalDmg}${isCrit ? '!' : ''}`,
      sub: reactionName ? `${reactionName}!` : tag,
      color: reactionColor || (isCrit ? '#fbbf24' : elemMeta.color),
      isCrit,
      grade,
      element,
      playerId: player.id,
      brokeCast,
    });
    this.emitEvent({
      kind: 'vfx',
      target: 'enemy',
      targetEnemyId: e.id,
      attackerId: player.id,
      motion: resolvedMotion,
      weaponStyle: wStyle,
      chainStep,
      isCrit,
      grade,
      element,
      intensity: grade === 'perfect' || reactionName ? 'high' : 'normal',
    });
    if (!brokeCast) {
      this.emitEvent({
        kind: 'sound',
        sound: reactionName ? 'reaction' : (grade === 'perfect' ? 'perfect' : (grade === 'good' ? 'good_hit' : 'hit')),
        element,
        playerId: player.id,
      });
    }

    if (e.hp <= 0) {
      this.handleEnemyDefeated();
    }
  }

  // ===== STICK OF TRUTH ACTIVE BLOCK / PARRY =====

  handleBlockInput(player, clientProgress) {
    if (this.phase !== 'combat' || !this.enemy || !player.alive) return;

    // During your OWN turn (no enemy attack active), pressing Guard gives shield + 1 AP + ends turn
    if (!this.enemy.attack) {
      if (this.turnPhase === 'player' && this.turnActorId === player.id && !player.actionCmd) {
        const shBase = player.stats.def * 2.1 + 26;
        const sh = Math.round(shBase * (this.hasTrait(player, 'iron_resolve') ? 1.3 : 1.0));
        player.shield = Math.min(player.maxHp * 0.75, player.shield + sh);
        player.mana = clamp(player.mana + 1, 0, player.maxMana);
        player.anim = { kind: 'block_perfect', ts: Date.now(), element: 'terra' };
        this.emitEvent({ kind: 'sound', sound: 'shield', playerId: player.id });
        this.emitEvent({
          kind: 'combat_text',
          target: player.id,
          text: `+${sh} SHD`,
          sub: 'GUARD +1 AP',
          color: '#7dd3fc',
        });
        this.advanceTurn(false);
        this.broadcast();
      }
      return;
    }

    const atk = this.enemy.attack;
    if (!atk.targetIds.includes(player.id)) return;
    if (player.blockState && player.blockState.attackId === atk.id) return;

    const now = Date.now();
    const serverProg = clamp((now - atk.startedAt) / atk.durationMs, 0, 1);
    const prog = typeof clientProgress === 'number' && Math.abs(clientProgress - serverProg) <= 0.14
      ? clamp(clientProgress, 0, 1)
      : serverProg;

    const shift = getShiftedOffset(atk, prog);
    const cStart = clamp((atk.counterStart ?? 0.69) + shift, 0.02, 0.98);
    const cEnd = clamp((atk.counterEnd ?? 0.75) + shift, 0.02, 0.98);
    const fStart = clamp((atk.fullStart ?? 0.62) + shift, 0.02, 0.98);
    const fEnd = clamp((atk.fullEnd ?? 0.82) + shift, 0.02, 0.98);
    const hStart = clamp((atk.halfStart ?? 0.46) + shift, 0.02, 0.98);
    const hEnd = clamp((atk.halfEnd ?? 0.90) + shift, 0.02, 0.98);

    let quality = 'miss';
    if (prog >= cStart && prog <= cEnd) {
      quality = 'counter';
      player.blocks += 1;
      player.anim = { kind: 'block_perfect', ts: now, element: 'volt' };
      this.emitEvent({ kind: 'sound', sound: 'parry', playerId: player.id });
    } else if (prog >= fStart && prog <= fEnd) {
      quality = 'full';
      player.blocks += 1;
      player.anim = { kind: 'block_perfect', ts: now, element: 'astral' };
      this.emitEvent({ kind: 'sound', sound: 'shield', playerId: player.id });
    } else if (prog >= hStart && prog <= hEnd) {
      quality = 'half';
      player.anim = { kind: 'block_good', ts: now, element: 'terra' };
      this.emitEvent({ kind: 'sound', sound: 'shield', playerId: player.id });
    } else {
      quality = 'early';
      player.anim = { kind: 'block_early', ts: now };
      this.emitEvent({ kind: 'sound', sound: 'whiff', playerId: player.id });
    }

    player.blockState = { attackId: atk.id, quality, ts: now };
    this.emitEvent({
      kind: 'block_feedback',
      playerId: player.id,
      quality,
    });

    // Snap immediately to the next hit / round as soon as targeted human players press BLOCK!
    const waitingHumans = atk.targetIds
      .map((id) => this.players.get(id))
      .filter((pl) => pl && pl.alive && !pl.isBot && !(pl.blockState && pl.blockState.attackId === atk.id));
    if (waitingHumans.length === 0) {
      this.resolveEnemyAttack();
      return;
    }
    this.broadcast();
  }

  resolveEnemyAttack() {
    const e = this.enemy;
    const atk = e?.attack;
    if (!e || !atk) return;
    e.attack = null;
    e.anim = {
      kind: 'lunge',
      ts: Date.now(),
      element: e.weakElement,
      archetype: e.archetype,
      isHeavy: Boolean(atk.isHeavy),
      castName: atk.name,
    };
    e.nextAttackAt = Date.now() + (e.tier === 'boss' ? 3100 : 3400);

    for (const targetId of atk.targetIds) {
      const p = this.players.get(targetId);
      if (!p || !p.alive) continue;

      let blockQuality = 'none';
      if (p.blockState && p.blockState.attackId === atk.id) {
        blockQuality = p.blockState.quality;
      } else if (p.isBot) {
        const r = Math.random();
        blockQuality = r < 0.2 ? 'counter' : (r < 0.5 ? 'full' : (r < 0.78 ? 'half' : 'none'));
      }

      if (blockQuality === 'counter') {
        atk.perfectsByPlayer[p.id] = (atk.perfectsByPlayer[p.id] || 0) + 1;
        this.emitEvent({
          kind: 'combat_text',
          target: p.id,
          text: 'PERFECT!',
          sub: atk.totalHits > 1 ? `${atk.perfectsByPlayer[p.id]}/${atk.totalHits}` : 'BLOCKED 0',
          color: '#fef08a',
        });
        continue;
      }

      if (blockQuality === 'full') {
        this.emitEvent({
          kind: 'combat_text',
          target: p.id,
          text: '0',
          sub: 'FULL BLOCK!',
          color: '#fbbf24',
        });
        continue;
      }

      let raw = e.atk * atk.mult * (atk.isAoe ? 0.72 : 1.0);
      if (blockQuality === 'half') raw *= 0.5;
      if ((p.defBuffTurns || 0) > 0) raw *= 0.75;

      const mit = 100 / (100 + p.stats.def * 2.4);
      let dmg = Math.max(1, Math.round(raw * mit));

      if (p.shield > 0) {
        const absorbed = Math.min(p.shield, dmg);
        p.shield -= absorbed;
        dmg -= absorbed;
      }

      p.hp = Math.max(0, p.hp - dmg);
      if (p.hp <= 0) {
        p.alive = false;
        p.actionCmd = null;
      }

      this.emitEvent({
        kind: 'combat_text',
        target: p.id,
        text: dmg > 0 ? `-${dmg}` : 'BLOCKED',
        sub: blockQuality === 'half' ? '50% BLOCK' : '',
        color: blockQuality === 'half' ? '#7dd3fc' : '#f87171',
      });
    }

    const anyAliveAfterHit = Array.from(this.players.values()).some((p) => p.alive);
    if (!anyAliveAfterHit) {
      this.emitEvent({ kind: 'sound', sound: 'defeat' });
      this.emitEvent({ kind: 'callout', text: 'DEFEATED', sub: 'PARTY FALLEN', color: '#f87171' });
      this.pendingTransition = { phase: 'defeat', at: Date.now() + 950 };
      this.broadcast();
      return;
    }

    // If enemy has more hits left in this combo, immediately queue the next hit!
    if (atk.hitIndex + 1 < atk.totalHits && e.hp > 0) {
      const stillAliveTargets = atk.targetIds.filter((id) => this.players.get(id)?.alive);
      if (stillAliveTargets.length > 0) {
        for (const p of this.players.values()) p.blockState = null;
        e.attack = this.buildEnemyAttackHit(e, Date.now(), {
          baseId: atk.baseId,
          name: atk.name.replace(/ \(\d+\/\d+\)$/, ''),
          isHeavy: atk.isHeavy,
          isAoe: atk.isAoe,
          targetIds: stillAliveTargets,
          hitIndex: atk.hitIndex + 1,
          totalHits: atk.totalHits,
          mult: atk.mult * Math.max(1, atk.totalHits * 0.82),
          perfectsByPlayer: atk.perfectsByPlayer,
        });
        this.emitEvent({ kind: 'sound', sound: 'enemy_windup' });
        this.broadcast();
        return;
      }
    }

    // Combo finished! Anyone who landed ALL PERFECTS gets a MASSIVE COUNTER ATTACK!
    for (const targetId of atk.targetIds) {
      const p = this.players.get(targetId);
      if (!p || !p.alive) continue;
      const perfCount = atk.perfectsByPlayer?.[p.id] || 0;
      if (perfCount >= atk.totalHits && e.hp > 0) {
        const counterScale = 0.85 + (atk.totalHits - 1) * 0.35;
        const counterDmg = Math.max(10, Math.round(p.stats.atk * counterScale * (1 + p.stats.parryBonus / 100)));
        e.hp = Math.max(0, e.hp - counterDmg);
        p.totalDamage += counterDmg;
        p.mana = clamp(p.mana + 1, 0, p.maxMana);
        const cMotion = this.resolveAttackMotion(p, null);
        const cStyle = p.equipped?.weapon?.style || 'runeblade';
        const cElem = p.equipped?.weapon?.element || 'volt';
        p.anim = {
          kind: 'attack',
          motion: cMotion,
          weaponStyle: cStyle,
          chainStep: 2,
          isCounter: true,
          targetId: e.id,
          ts: Date.now(),
          element: cElem,
          grade: 'perfect',
        };
        e.anim = { kind: 'hurt', ts: Date.now(), element: cElem };
        this.emitEvent({
          kind: 'vfx',
          target: 'enemy',
          targetEnemyId: e.id,
          attackerId: p.id,
          motion: cMotion,
          weaponStyle: cStyle,
          chainStep: 2,
          grade: 'perfect',
          element: cElem,
          intensity: 'high',
        });
        this.emitEvent({
          kind: 'callout',
          text: atk.totalHits > 1 ? `ALL ${atk.totalHits} PERFECT!` : 'COUNTER!',
          sub: 'COUNTER ATTACK!',
          color: '#fef08a',
        });
        this.emitEvent({
          kind: 'combat_text',
          target: 'enemy',
          text: `${counterDmg}`,
          sub: 'COUNTER!',
          color: '#fbbf24',
          element: 'volt',
        });
        this.emitEvent({ kind: 'sound', sound: 'parry', playerId: p.id });
      }
    }

    if (e.hp <= 0) {
      this.handleEnemyDefeated();
      return;
    }

    // If another living enemy still needs to act this round, queue it next!
    const nextEnemyIds = (this.enemyTurnQueue || []).filter((id) => this.enemies.find((en) => en.id === id && en.hp > 0));
    if (nextEnemyIds.length > 0) {
      this.enemyTurnQueue = nextEnemyIds;
      this.turnPhase = 'pause';
      this.turnActorId = 'enemy';
      this.pendingRoundReset = false;
      this.turnDelayUntil = Date.now() + 550;
      this.broadcast();
      return;
    }

    // All enemies acted -> start the next round!
    this.activeAttackerId = null;
    this.ensureValidTarget();
    this.turnPhase = 'pause';
    this.turnActorId = null;
    this.pendingRoundReset = true;
    this.turnDelayUntil = Date.now() + 650;
    this.broadcast();
  }

  handleEnemyDefeated() {
    this.enemyCountCleared += 1;

    // Check if other enemies are still standing!
    const remaining = this.livingEnemies();
    if (remaining.length > 0) {
      this.enemyTurnQueue = (this.enemyTurnQueue || []).filter((id) => remaining.some((r) => r.id === id));
      this.ensureValidTarget();
      this.emitEvent({ kind: 'sound', sound: 'break' });
      this.emitEvent({
        kind: 'callout',
        text: 'KO!',
        sub: `${remaining.length} FOE${remaining.length > 1 ? 'S' : ''} REMAIN`,
        color: '#fbbf24',
      });
      this.advanceTurn(false);
      this.broadcast();
      return;
    }

    const node = this.currentNode;
    const tier = (node?.row || 0) + 1;
    const isBoss = node?.type === 'boss';
    const isElite = node?.type === 'elite';

    this.emitEvent({ kind: 'sound', sound: isBoss ? 'victory' : 'loot_fanfare' });

    if (isBoss) {
      if (node) node.cleared = true;
      for (const p of this.humanPlayers()) {
        const drop = generateLoot({ tier: tier + 2, minRarity: 'rare', bonusLuck: 28 });
        p.inventory.unshift(drop);
        this.emitEvent({ kind: 'loot_pop', playerId: p.id, item: drop });
      }
      this.emitEvent({ kind: 'callout', text: 'VICTORY!', sub: 'SPIRE CONQUERED', color: '#fbbf24' });
      this.pendingTransition = { phase: 'victory', at: Date.now() + 950 };
      this.broadcast();
      return;
    }

    // Generate rarer randomized weapon/armor loot drops for every human player
    this.lootDrops.clear();
    // Award XP & Shards (+35% bonus XP for multi-enemy encounters!)
    const shardsGain = (isElite ? 34 + tier * 5 : 18 + tier * 4) + (this.hadMultipleEnemies ? 10 : 0);
    const baseXp = isElite ? 115 + tier * 30 : 65 + tier * 20;
    const xpGain = this.hadMultipleEnemies ? Math.round(baseXp * 1.35) : baseXp;
    const xpResults = new Map();

    for (const p of this.players.values()) {
      p.shards += shardsGain;
      p.actionCmd = null;
      const oldLevel = p.level || 1;
      p.xp = (p.xp || 0) + xpGain;
      while (p.xp >= p.xpToNext) {
        p.xp -= p.xpToNext;
        p.level = (p.level || 1) + 1;
        p.xpToNext = xpForNextLevel(p.level);
        this.refreshPlayerStats(p, false);
        p.hp = Math.min(p.maxHp, p.hp + 25);
      }
      const leveledUp = p.level > oldLevel;
      const spGained = leveledUp ? (p.level - oldLevel) : 0;
      if (leveledUp && !p.isBot) {
        p.skillPoints = (p.skillPoints || 0) + spGained;
        this.levelUpChoices.delete(p.id);
      }
      xpResults.set(p.id, { xpGain, leveledUp, newLevel: p.level, spGained, unlockedSkills: [] });

      // Small post-battle breather heal
      if (p.alive) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.14));
      else {
        p.alive = true;
        p.hp = Math.round(p.maxHp * 0.35);
      }
    }

    for (const p of this.humanPlayers()) {
      const drops = [];
      // Rarer drops: 85% chance of 1 item on normal fights, 100% on elite; Mythic is ultra-rare
      if (isElite || Math.random() < 0.85) {
        drops.push(generateLoot({
          tier,
          minRarity: isElite ? 'uncommon' : 'common',
          bonusLuck: isElite ? 14 : 2,
        }));
      }
      if (isElite && Math.random() < 0.25) {
        const secondSlot = drops[0].slot === 'weapon' ? 'armor' : 'weapon';
        drops.push(generateLoot({
          tier,
          slot: secondSlot,
          minRarity: 'common',
          bonusLuck: 8,
        }));
      }
      p.inventory.unshift(...drops);
      if (p.inventory.length > 24) p.inventory.length = 24;
      const xpr = xpResults.get(p.id) || { xpGain, leveledUp: false, newLevel: p.level, unlockedSkills: [] };
      this.lootDrops.set(p.id, { items: drops, shards: shardsGain, ...xpr });
      for (const d of drops) {
        this.emitEvent({ kind: 'loot_pop', playerId: p.id, item: d });
      }
    }

    // Bots auto-equip upgrades they'd earn
    for (const bot of this.botPlayers()) {
      const drop = generateLoot({ tier, minRarity: isElite ? 'uncommon' : 'common', bonusLuck: 5 });
      const curr = bot.equipped[drop.slot];
      if (!curr || drop.power > curr.power) {
        bot.equipped[drop.slot] = drop;
        this.refreshPlayerStats(bot, true);
      }
    }

    // Let the final hit animation & floaters play out before opening the Spoils modal!
    this.emitEvent({ kind: 'callout', text: 'VICTORY!', sub: isElite ? 'ELITE SLAIN' : 'FOE DEFEATED', color: '#fbbf24' });
    this.pendingTransition = { phase: 'loot', at: Date.now() + 950 };
    this.broadcast();
  }

  // ===== INVENTORY / FORGE / CAMP / EVENT / TREASURE =====

  handleEquip(player, itemId) {
    const idx = player.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = player.inventory[idx];
    const old = player.equipped[item.slot];
    player.equipped[item.slot] = item;
    player.inventory.splice(idx, 1);
    if (old) player.inventory.unshift(old);
    this.refreshPlayerStats(player, true);
    this.emitEvent({ kind: 'sound', sound: 'equip', playerId: player.id });
    this.broadcast();
  }

  handleSalvage(player, itemId) {
    const idx = player.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [removed] = player.inventory.splice(idx, 1);
    player.shards += removed.salvageValue || 10;
    this.emitEvent({ kind: 'sound', sound: 'coin', playerId: player.id });
    this.broadcast();
  }

  handleTemperSlot(player, slot, free = false) {
    if (!['weapon', 'armor'].includes(slot)) return;
    const cost = free ? 0 : 28;
    if (player.shards < cost) {
      this.sendTo(player.id, { type: 'toast', text: 'Need 28 Ember Shards!' });
      return;
    }
    player.shards -= cost;
    player.equipped[slot] = temperItem(player.equipped[slot]);
    this.refreshPlayerStats(player, true);
    this.emitEvent({ kind: 'sound', sound: 'anvil', playerId: player.id });
    this.broadcast();
  }

  handleReforgeSlot(player, slot) {
    if (!['weapon', 'armor'].includes(slot)) return;
    const cost = 22;
    if (player.shards < cost) {
      this.sendTo(player.id, { type: 'toast', text: 'Need 22 Ember Shards!' });
      return;
    }
    player.shards -= cost;
    player.equipped[slot] = reforgeItem(player.equipped[slot]);
    this.refreshPlayerStats(player, true);
    this.emitEvent({ kind: 'sound', sound: 'anvil', playerId: player.id });
    this.broadcast();
  }

  handleCampChoice(player, choice) {
    if (this.phase !== 'campfire' || this.campUsedBy.has(player.id)) return;
    if (choice === 'rest') {
      player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.5));
      for (const b of this.botPlayers()) {
        b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.45));
      }
      this.emitEvent({ kind: 'sound', sound: 'heal', playerId: player.id });
    } else if (choice === 'temper_weapon') {
      player.equipped.weapon = temperItem(player.equipped.weapon);
      this.refreshPlayerStats(player, true);
      this.emitEvent({ kind: 'sound', sound: 'anvil', playerId: player.id });
    } else if (choice === 'temper_armor') {
      player.equipped.armor = temperItem(player.equipped.armor);
      this.refreshPlayerStats(player, true);
      this.emitEvent({ kind: 'sound', sound: 'anvil', playerId: player.id });
    } else if (choice === 'reforge_weapon') {
      player.equipped.weapon = reforgeItem(player.equipped.weapon);
      this.refreshPlayerStats(player, true);
      this.emitEvent({ kind: 'sound', sound: 'anvil', playerId: player.id });
    } else {
      return;
    }
    this.campUsedBy.add(player.id);
    if (this.humanPlayers().every((h) => this.campUsedBy.has(h.id))) {
      this.proceedToMap();
      return;
    }
    this.broadcast();
  }

  handleTreasurePick(player, itemId) {
    if (this.phase !== 'treasure') return;
    const choices = this.treasureChoices.get(player.id);
    if (!choices) return;
    const chosen = choices.find((c) => c.id === itemId);
    if (!chosen) return;
    player.inventory.unshift(chosen);
    this.treasureChoices.delete(player.id);
    this.emitEvent({ kind: 'sound', sound: 'equip', playerId: player.id });
    if (this.treasureChoices.size === 0) {
      this.proceedToMap();
      return;
    }
    this.broadcast();
  }

  handleEventChoice(player, choiceId) {
    if (this.phase !== 'event' || !this.activeEvent || this.eventResolvedBy.has(player.id)) return;
    const tier = (this.currentNode?.row || 0) + 1;
    let resultText = '';

    switch (choiceId) {
      case 'temper_free':
        player.equipped.weapon = temperItem(player.equipped.weapon);
        this.refreshPlayerStats(player, true);
        resultText = 'Your weapon glows hotter — Tempered +1!';
        break;
      case 'blood_for_myth': {
        player.hp = Math.max(1, player.hp - Math.round(player.maxHp * 0.22));
        const item = generateLoot({ tier: tier + 1, minRarity: 'epic', bonusLuck: 35 });
        player.inventory.unshift(item);
        resultText = `Forged ${item.name}! (-22% HP)`;
        break;
      }
      case 'salvage_embers':
        player.shards += 45;
        resultText = 'Harvested +45 Ember Shards!';
        break;
      case 'blessing_timing':
        player.bonusTimingMs += 70;
        player.bonusCrit += 10;
        this.refreshPlayerStats(player, true);
        resultText = 'Golden Pulse granted: +70ms Timing Window & +10% Crit!';
        break;
      case 'blessing_restore':
        player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.6));
        player.shards += 30;
        resultText = 'Healed 60% HP & gained +30 Ember Shards!';
        break;
      case 'blessing_power':
        player.bonusAtkPct += 16;
        this.enemyAtkMult += 0.08;
        this.refreshPlayerStats(player, true);
        resultText = 'Party Power surged! (+16% ATK, enemies +8% ATK)';
        break;
      case 'buy_chest':
        if (player.shards < 40) {
          this.sendTo(player.id, { type: 'toast', text: 'Need 40 Ember Shards!' });
          return;
        }
        player.shards -= 40;
        const rareItem = generateLoot({ tier: tier + 1, minRarity: 'rare', bonusLuck: 28 });
        player.inventory.unshift(rareItem);
        resultText = `Purchased ${rareItem.name}!`;
        break;
      case 'heal_tonic':
        player.bonusMaxHp += 15;
        this.refreshPlayerStats(player, true);
        player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.35));
        resultText = '+15 Max HP & healed 35% HP!';
        break;
      case 'gamble_blade':
        if (Math.random() < 0.52) {
          const prize = generateLoot({ tier: tier + 2, minRarity: 'epic', bonusLuck: 45 });
          player.inventory.unshift(prize);
          resultText = `Jackpot! Claimed ${prize.name}!`;
        } else {
          player.hp = Math.max(1, player.hp - Math.round(player.maxHp * 0.18));
          resultText = 'A sprung needle trap! Took 18% HP damage.';
        }
        break;
      default:
        return;
    }

    this.eventResolvedBy.add(player.id);
    this.sendTo(player.id, { type: 'toast', text: resultText });
    this.emitEvent({ kind: 'sound', sound: 'loot_fanfare', playerId: player.id });
    if (this.humanPlayers().every((h) => this.eventResolvedBy.has(h.id))) {
      this.proceedToMap();
      return;
    }
    this.broadcast();
  }

  // ===== TURN-BASED SIMULATION TICK =====

  executeBotTurn(p) {
    const e = this.enemy;
    if (!e || e.hp <= 0 || !p || !p.alive) {
      this.advanceTurn(false);
      return;
    }
    const cls = CLASSES[p.classId];
    const unlocked = cls.skills.filter((s) => (s.unlockLevel || 1) <= (p.level || 1));
    let chosen = null;
    const lowAlly = Array.from(this.players.values()).find((a) => a.alive && a.hp / a.maxHp < 0.65);
    if (lowAlly) {
      chosen = unlocked.find((s) => (s.type === 'party_heal' || s.type === 'damage_heal') && (p.cooldowns[s.id] || 0) <= 0 && p.mana >= s.mana);
    }
    if (!chosen) {
      chosen = unlocked.find((s) => s.element === e.weakElement && (p.cooldowns[s.id] || 0) <= 0 && p.mana >= s.mana);
    }
    if (!chosen) {
      chosen = unlocked.find((s) => (p.cooldowns[s.id] || 0) <= 0 && p.mana >= s.mana);
    }

    if (chosen) {
      p.mana = clamp(p.mana - chosen.mana + (chosen.manaGain || 0), 0, p.maxMana);
      p.cooldowns[chosen.id] = chosen.cdTurns > 0 ? chosen.cdTurns + 1 : 0;
      const grade = Math.random() < 0.38 ? 'perfect' : 'good';
      const mult = chosen.mult * (grade === 'perfect' ? 1.32 : 1.05);
      if (chosen.type === 'party_heal') {
        const heal = Math.round(p.stats.atk * chosen.healMult);
        for (const a of this.players.values()) if (a.alive) a.hp = Math.min(a.maxHp, a.hp + heal);
        this.emitEvent({ kind: 'combat_text', target: 'party', text: `+${heal} HP`, sub: chosen.name, color: '#4ade80' });
      } else if (chosen.type === 'single_heal') {
        const living = Array.from(this.players.values()).filter((a) => a.alive);
        const target = living.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0] || p;
        const heal = Math.round(p.stats.atk * (chosen.healMult || 2.8));
        target.hp = Math.min(target.maxHp, target.hp + heal);
        this.emitEvent({ kind: 'combat_text', target: target.id, text: `+${heal} HP`, sub: chosen.name, color: '#4ade80' });
      } else if (chosen.type === 'party_shield') {
        const sh = Math.round(p.stats.atk * chosen.shieldMult * 0.9);
        for (const a of this.players.values()) if (a.alive) a.shield = Math.min(a.maxHp * 0.75, a.shield + sh);
        this.emitEvent({ kind: 'combat_text', target: 'party', text: `+${sh} SHD`, sub: chosen.name, color: '#fde047' });
      }
      if ((chosen.mult || 0) > 0) {
        this.applyHitToEnemy(p, {
          element: chosen.element,
          mult,
          skillName: chosen.name,
          grade,
          canInterrupt: chosen.type === 'interrupt',
          motion: this.resolveAttackMotion(p, chosen),
          skillId: chosen.id,
        });
      } else {
        p.anim = {
          kind: 'support',
          motion: 'support',
          weaponStyle: p.equipped?.weapon?.style || 'runeblade',
          skillId: chosen.id,
          ts: Date.now(),
          element: chosen.element,
          grade,
        };
        this.emitEvent({
          kind: 'vfx',
          target: 'party',
          attackerId: p.id,
          motion: 'support',
          element: chosen.element,
          intensity: 'normal',
        });
      }
    } else {
      const wElem = p.equipped.weapon?.element || 'pyro';
      p.mana = clamp(p.mana + p.stats.manaPerAuto, 0, p.maxMana);
      this.applyHitToEnemy(p, {
        element: wElem,
        mult: 0.95,
        skillName: 'Weapon Strike',
        grade: 'good',
        canInterrupt: false,
        motion: this.resolveAttackMotion(p, null),
      });
    }

    if (this.enemy && this.enemy.hp > 0 && this.phase === 'combat') {
      this.advanceTurn(false);
    }
    this.broadcast();
  }

  tick() {
    const now = Date.now();
    this.lastTick = now;

    if (this.pendingTransition) {
      if (now >= this.pendingTransition.at) {
        const nextPhase = this.pendingTransition.phase;
        this.pendingTransition = null;
        this.phase = nextPhase;
        this.broadcast();
      }
      return;
    }

    if (this.phase === 'map' && this.voteDeadline > 0 && now >= this.voteDeadline) {
      this.checkVoteCompletion();
    }

    if (this.phase === 'combat' && this.enemy && this.enemy.hp > 0) {
      const e = this.enemy;

      // Active player Action Command timeout (only while executing a chosen move)
      for (const p of this.players.values()) {
        if (!p.alive || !p.actionCmd) continue;
        const cmd = p.actionCmd;
        const prog = clamp((now - cmd.startedAt) / cmd.durationMs, 0, 1);
        if (cmd.pattern === 'double_block' && Array.isArray(cmd.blocks)) {
          let changed = false;
          for (let i = 0; i < cmd.blocks.length; i++) {
            const blk = cmd.blocks[i];
            if (!blk.resolved && prog > blk.goodEnd + 0.08) {
              blk.resolved = true;
              blk.grade = 'miss';
              cmd.hits.push('miss');
              changed = true;
            }
          }
          if (changed && cmd.blocks.every((b) => b.resolved)) {
            this.resolveActionCommand(p);
            if (!this.enemy || this.enemy.hp <= 0) return;
            continue;
          }
        }
        if (now >= cmd.startedAt + cmd.durationMs) {
          this.resolveActionCommand(p);
          if (!this.enemy || this.enemy.hp <= 0) return;
        }
      }

      // Pause beat between actors (or between enemy turn and next round)
      if (this.turnPhase === 'pause' && now >= this.turnDelayUntil) {
        if (this.pendingRoundReset) {
          this.pendingRoundReset = false;
          this.startNextRound();
        } else {
          this.advanceTurn(true);
        }
        return;
      }

      // AI Companion turn (one at a time, crisp beat!)
      if (this.turnPhase === 'bot' && now >= this.turnDelayUntil) {
        const bot = this.players.get(this.turnActorId);
        this.executeBotTurn(bot);
        return;
      }

      // Enemy Attack Telegraph resolution (active parry window)
      if (this.turnPhase === 'enemy' && e.attack && now >= e.attack.startedAt + e.attack.durationMs) {
        this.resolveEnemyAttack();
        return;
      }
    }

    if (now - this.lastBroadcast >= 100) {
      this.broadcast();
    }
  }

  serializeFor(viewerId) {
    const now = Date.now();
    const players = Array.from(this.players.values()).map((p) => {
      const isSelf = p.id === viewerId;
      return {
        id: p.id,
        name: p.name,
        classId: p.classId,
        isBot: p.isBot,
        isLeader: p.isLeader,
        level: p.level || 1,
        xp: p.xp || 0,
        xpToNext: p.xpToNext || xpForNextLevel(p.level || 1),
        skillPoints: p.skillPoints || 0,
        unlockedNodes: p.unlockedNodes || [],
        traits: p.traits || [],
        skills: this.getPlayerSkills(p),
        atkBuffTurns: p.atkBuffTurns || 0,
        defBuffTurns: p.defBuffTurns || 0,
        hp: p.hp,
        maxHp: p.maxHp,
        shield: Math.round(p.shield),
        mana: Math.round(p.mana),
        maxMana: p.maxMana,
        alive: p.alive,
        shards: p.shards,
        equipped: p.equipped,
        stats: p.stats,
        anim: p.anim,
        totalDamage: p.totalDamage,
        perfects: p.perfects,
        blocks: p.blocks,
        blockState: p.blockState && this.enemy?.attack && p.blockState.attackId === this.enemy.attack.id ? p.blockState : null,
        actionCmd: p.actionCmd ? {
          ...p.actionCmd,
          progress: clamp((now - p.actionCmd.startedAt) / p.actionCmd.durationMs, 0, 1),
        } : null,
        cooldowns: isSelf ? p.cooldowns : undefined,
        inventory: isSelf ? p.inventory : undefined,
      };
    });

    const node = this.currentNode;
    const biome = node ? getBiomeForRow(node.row) : getBiomeForRow(0);

    return {
      type: 'state',
      serverNow: now,
      code: this.code,
      phase: this.phase,
      runSeed: this.runSeed,
      biome: biome,
      map: this.map,
      currentNode: this.currentNode,
      votes: Object.fromEntries(this.votes.entries()),
      voteDeadline: this.voteDeadline,
      turnPhase: this.turnPhase,
      turnActorId: this.turnActorId,
      turnRound: this.turnRound,
      turnQueue: this.turnQueue,
      selectedEnemyId: this.selectedEnemyId,
      activeAttackerId: this.activeAttackerId,
      players,
      enemies: (this.enemies || []).map((en) => ({
        ...en,
        stunned: now < en.stunUntil || Boolean(en.skipNextTurn),
        staggered: now < en.staggerUntil,
        vuln: now < en.vulnUntil,
        burning: (en.burnTurns || 0) > 0,
        burnStacks: en.burnStacks || 0,
        frozen: (en.freezeTurns || 0) > 0,
        paralyzed: (en.paralyzeTurns || 0) > 0,
        aura: en.aura && now < en.aura.expiresAt ? en.aura : null,
        attack: en.attack ? {
          ...en.attack,
          progress: clamp((now - en.attack.startedAt) / en.attack.durationMs, 0, 1),
        } : null,
      })),
      enemy: this.enemy ? {
        ...this.enemy,
        stunned: now < this.enemy.stunUntil || Boolean(this.enemy.skipNextTurn),
        staggered: now < this.enemy.staggerUntil,
        vuln: now < this.enemy.vulnUntil,
        burning: (this.enemy.burnTurns || 0) > 0,
        burnStacks: this.enemy.burnStacks || 0,
        frozen: (this.enemy.freezeTurns || 0) > 0,
        paralyzed: (this.enemy.paralyzeTurns || 0) > 0,
        aura: this.enemy.aura && now < this.enemy.aura.expiresAt ? this.enemy.aura : null,
        attack: this.enemy.attack ? {
          ...this.enemy.attack,
          progress: clamp((now - this.enemy.attack.startedAt) / this.enemy.attack.durationMs, 0, 1),
        } : null,
      } : null,
      lootDrop: this.lootDrops.get(viewerId) || null,
      levelUpChoices: this.levelUpChoices.get(viewerId) || null,
      treasureChoices: this.treasureChoices.get(viewerId) || null,
      campUsed: this.campUsedBy.has(viewerId),
      activeEvent: this.activeEvent,
      eventResolved: this.eventResolvedBy.has(viewerId),
      enemyCountCleared: this.enemyCountCleared,
      events: this.pendingEvents,
    };
  }

  sendTo(playerId, payload) {
    const ws = this.clients.get(playerId);
    if (ws && ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  broadcast() {
    this.lastBroadcast = Date.now();
    for (const [playerId, ws] of this.clients.entries()) {
      if (ws.readyState === 1) {
        ws.send(JSON.stringify(this.serializeFor(playerId)));
      }
    }
    this.pendingEvents = [];
  }
}

module.exports = { GameRoom, makeRoomCode };
