(function () {
  const NODE_META = {
    monster: { icon: '⚔', label: 'Monster' },
    elite: { icon: '☠', label: 'Elite' },
    campfire: { icon: '🔥', label: 'Camp & Forge' },
    treasure: { icon: '💎', label: 'Treasure' },
    event: { icon: '?', label: 'Event' },
    boss: { icon: '👑', label: 'Spire Boss' },
  };

  let meta = { classes: {}, elements: {}, rarities: {}, reactions: {} };
  let ws = null;
  let myId = null;
  let roomCode = null;
  let state = null;
  let selectedClass = 'adventurer';
  let selectedCompanions = 2;
  let serverOffsetMs = 0;
  let renderer = null;
  let lastFrame = performance.now();
  let lastMapSig = '';
  let lastLootSig = '';
  let lastTreasureSig = '';
  let lastEventSig = '';
  let lastGearSig = '';
  let lastTreeSig = '';
  let pendingHealSkillId = null;
  let unseenLoot = false;
  let autoStartOnWelcome = false;

  const $ = (id) => document.getElementById(id);

  function showToast(text) {
    const c = $('toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    c.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  let httpSid = null;
  let pollingActive = false;
  let localMode = false;
  let localRoom = null;
  let localPlayerId = null;
  let deferredInstallPrompt = null;

  function send(payload) {
    if (localMode) {
      if (payload.type === 'create_room') {
        if (localRoom) localRoom.destroy();
        const code = window.EmberpathLocal.makeRoomCode();
        localRoom = new window.EmberpathLocal.GameRoom(code, () => {});
        const fakeWs = {
          readyState: 1,
          send: (str) => queueMicrotask(() => handleServerMessage(JSON.parse(str))),
        };
        localPlayerId = localRoom.addHuman(fakeWs, payload.name, payload.classId);
        localRoom.syncCompanions(typeof payload.companions === 'number' ? payload.companions : 2);
        localRoom.broadcast();
        return;
      }
      if (payload.type === 'join_room') {
        handleServerMessage({ type: 'error', text: 'Live multiplayer rooms require running the Node.js server (`npm start`).' });
        return;
      }
      if (localRoom && localPlayerId) {
        localRoom.handleMessage(localPlayerId, payload);
      }
      return;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return;
    }
    if (httpSid) {
      fetch('./api/msg', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sid: httpSid, payload }),
      }).catch(() => {});
    }
  }

  function handleServerMessage(msg) {
    if (msg.type === 'welcome') {
      myId = msg.playerId;
      roomCode = msg.roomCode;
      $('room-code-text').textContent = localMode ? 'PWA' : roomCode;
      $('wait-code-text').textContent = roomCode;
      $('lobby-error').classList.add('hidden');
      if (autoStartOnWelcome) {
        autoStartOnWelcome = false;
        send({ type: 'start_run', companions: selectedCompanions });
      }
    } else if (msg.type === 'error') {
      $('lobby-error').textContent = msg.text;
      $('lobby-error').classList.remove('hidden');
    } else if (msg.type === 'toast') {
      showToast(msg.text);
    } else if (msg.type === 'state') {
      serverOffsetMs = msg.serverNow - Date.now();
      state = msg;
      handleEvents(msg.events || []);
      updateUI();
    }
  }

  async function startHttpPollLoop() {
    if (pollingActive) return;
    pollingActive = true;
    while (pollingActive && httpSid) {
      try {
        const res = await fetch(`./api/poll?sid=${encodeURIComponent(httpSid)}`, { cache: 'no-store' });
        if (!res.ok) {
          if (res.status === 404) {
            showToast('Session expired — please rejoin.');
            break;
          }
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        const data = await res.json();
        for (const msg of (data.messages || [])) {
          handleServerMessage(msg);
        }
      } catch {
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    pollingActive = false;
  }

  function getMe() {
    if (!state || !myId) return null;
    return state.players.find((p) => p.id === myId) || null;
  }

  function nowServer() {
    return Date.now() + serverOffsetMs;
  }

  function rarityColor(id) {
    return meta.rarities[id]?.color || '#b5afa6';
  }

  function elemMeta(id) {
    return meta.elements[id] || { name: id || '', color: '#fbbf24', icon: '✦' };
  }

  function formatItemStats(item) {
    const parts = [];
    if (item.slot === 'weapon') {
      parts.push(`<span style="color:#fdba74">+${item.atk} ATK</span>`);
      if (item.crit) parts.push(`<span style="color:#fde047">+${item.crit}% Crit</span>`);
    } else {
      parts.push(`<span style="color:#4ade80">+${item.hp} HP</span>`);
      parts.push(`<span style="color:#7dd3fc">+${item.def} DEF</span>`);
    }
    return parts.join('');
  }

  function renderItemCard(item, { compareTo = null, actions = '' } = {}) {
    const em = elemMeta(item.element);
    const rc = rarityColor(item.rarity);
    let deltaHtml = '';
    if (compareTo) {
      const diff = (item.power || 0) - (compareTo.power || 0);
      if (diff > 0) deltaHtml = `<span class="delta-up">▲ +${diff} PWR</span>`;
      else if (diff < 0) deltaHtml = `<span class="delta-down">▼ ${diff} PWR</span>`;
    }
    const temperTag = item.temper ? ` +${item.temper}` : '';
    const affixesHtml = (item.affixes || [])
      .map((a) => `<div>+${a.value}${a.unit} ${a.label}</div>`)
      .join('');
    const wp = item.slot === 'weapon' && meta.weaponProfiles ? meta.weaponProfiles[item.style] : null;
    const wpHtml = wp
      ? `<div class="weapon-bar-tag" style="color:${wp.color}">⏱ ${wp.tag}: ${wp.reqLabel}</div>`
      : '';

    const spriteUrl = window.ItemSprites ? window.ItemSprites.renderDataURL(item, 56) : '';
    const spriteHtml = spriteUrl
      ? `<div class="item-sprite-box" style="border-color:${rc}77; background:radial-gradient(circle at 50% 45%, ${em.color}2e 0%, rgba(12,9,7,0.92) 78%);">
           <img class="item-sprite-img" src="${spriteUrl}" alt="${item.baseName || item.slot}" width="48" height="48" />
         </div>`
      : '';

    return `
      <div class="item-card" style="border-color:${rc}88; background:linear-gradient(180deg, ${rc}16 0%, rgba(28,23,19,0.96) 100%);">
        <div class="item-card-head">
          <div class="item-head-main">
            ${spriteHtml}
            <div class="item-head-text">
              <div class="item-name" style="color:${rc}">${item.name}${temperTag}</div>
              <div class="item-sub">${item.rarity} ${item.slot} · <span style="color:${em.color}">${em.icon} ${em.name}</span></div>
            </div>
          </div>
          <div class="item-power">${item.power} PWR</div>
        </div>
        <div class="item-stats">${formatItemStats(item)} ${deltaHtml}</div>
        ${wpHtml}
        <div class="item-affixes">${affixesHtml}</div>
        ${actions ? `<div class="item-actions">${actions}</div>` : ''}
      </div>
    `;
  }

  // ===== REAL-TIME CONNECTION (HTTP long-poll default, proxy-safe & zero console errors) =====

  async function connect(onOpen) {
    if (localMode) {
      onOpen();
      return;
    }
    if ((ws && ws.readyState === WebSocket.OPEN) || httpSid) {
      onOpen();
      return;
    }

    try {
      const res = await fetch('./api/session', { method: 'POST' });
      const data = await res.json();
      if (data.sid) {
        httpSid = data.sid;
        startHttpPollLoop();
        onOpen();
        return;
      }
    } catch {
      // Fallback below
    }

    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${proto}//${location.host}`);
    ws.addEventListener('open', onOpen);
    ws.addEventListener('message', (ev) => {
      handleServerMessage(JSON.parse(ev.data));
    });
    ws.addEventListener('close', () => {
      showToast('Disconnected from game server.');
    });
  }

  function handleEvents(events) {
    for (const evt of events) {
      if (evt.kind === 'sound') {
        if (!evt.playerId || evt.playerId === myId) {
          window.AudioFX.play(evt.sound, evt);
        }
      } else if (evt.kind === 'combat_text' && renderer) {
        renderer.spawnFloater(evt.target, evt.text, evt.sub, evt.color, evt.isCrit, evt.isAuto);
        if (evt.brokeCast || evt.isCrit || evt.sub?.includes('!')) {
          renderer.addShake(evt.brokeCast ? 14 : (evt.isCrit ? 8 : 4));
        }
      } else if (evt.kind === 'vfx' && renderer) {
        if (typeof renderer.spawnCombatVFX === 'function') {
          renderer.spawnCombatVFX(evt);
        } else {
          const pos = renderer.resolveTargetPos(evt.target);
          renderer.spawnBurst(pos.x, pos.y - 65, evt.element, evt.intensity === 'high' ? 26 : 13);
        }
      } else if (evt.kind === 'loot_pop' && renderer && (!evt.playerId || evt.playerId === myId)) {
        if (typeof renderer.spawnLootPop === 'function') {
          renderer.spawnLootPop(evt);
        }
      } else if (evt.kind === 'callout') {
        showCallout(evt.text, evt.sub, evt.color);
        if (renderer) renderer.addShake(11);
      } else if (evt.kind === 'block_feedback' && evt.playerId === myId && renderer) {
        const pos = renderer.resolveTargetPos(myId);
        const label = evt.quality === 'counter'
          ? 'COUNTER!'
          : evt.quality === 'full'
            ? 'FULL BLOCK!'
            : (evt.quality === 'half' ? '50% BLOCK' : 'EARLY!');
        const color = evt.quality === 'counter'
          ? '#fef08a'
          : evt.quality === 'full'
            ? '#fbbf24'
            : (evt.quality === 'half' ? '#7dd3fc' : '#f87171');
        renderer.spawnFloater(myId, label, '', color, evt.quality === 'counter' || evt.quality === 'full', false);
        if (evt.quality === 'counter' || evt.quality === 'full') {
          renderer.spawnBurst(pos.x + 26, pos.y - 40, evt.quality === 'counter' ? 'volt' : 'astral', 20);
        }
      } else if (evt.kind === 'timing_feedback' && evt.playerId === myId && renderer) {
        const label = evt.grade === 'perfect' ? 'PERFECT!' : (evt.grade === 'good' ? 'GOOD!' : 'MISS');
        const color = evt.grade === 'perfect' ? '#fbbf24' : (evt.grade === 'good' ? '#7dd3fc' : '#a8a29e');
        renderer.spawnFloater(myId, label, `#${evt.step}`, color, evt.grade === 'perfect', false);
      } else if (evt.kind === 'mash_tick' && evt.playerId === myId && renderer) {
        const pos = renderer.resolveTargetPos(myId);
        renderer.spawnBurst(pos.x + 24, pos.y - 48, evt.element, 6);
      }
    }
  }

  let calloutTimer = null;
  function showCallout(text, sub, color) {
    const banner = $('callout-banner');
    $('callout-text').textContent = text;
    $('callout-text').style.color = color || '#fbbf24';
    $('callout-sub').textContent = sub || '';
    banner.classList.remove('hidden');
    // Restart animation
    banner.style.animation = 'none';
    void banner.offsetWidth;
    banner.style.animation = '';
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => banner.classList.add('hidden'), 1100);
  }

  // ===== SCREEN SWITCHING & UI UPDATES =====

  function updateUI() {
    if (!state) return;
    const me = getMe();
    const phase = state.phase;

    $('top-bar').classList.toggle('hidden', phase === 'lobby');
    $('screen-lobby').classList.toggle('hidden', phase !== 'lobby');
    $('screen-map').classList.toggle('hidden', phase !== 'map');
    $('screen-combat').classList.toggle('hidden', phase !== 'combat');
    $('screen-loot').classList.toggle('hidden', phase !== 'loot');
    $('screen-campfire').classList.toggle('hidden', phase !== 'campfire');
    $('screen-treasure').classList.toggle('hidden', phase !== 'treasure');
    $('screen-event').classList.toggle('hidden', phase !== 'event');
    $('screen-end').classList.toggle('hidden', phase !== 'victory' && phase !== 'defeat');

    if (me) {
      $('shard-count').textContent = me.shards;
      const lvlEl = $('level-count');
      if (lvlEl) lvlEl.textContent = me.level || 1;
      const floor = state.currentNode ? state.currentNode.row + 1 : 1;
      $('biome-tag').textContent = `${state.biome?.name || 'Ashwood Ruins'} · Floor ${floor}/8`;
      $('loot-badge').classList.toggle('hidden', !unseenLoot);
    }

    if (phase === 'lobby') {
      renderLobbyWait();
    } else if (phase === 'map') {
      renderMap();
    } else if (phase === 'combat') {
      if (renderer) renderer.resize();
      renderCombatHUD();
    } else if (phase === 'loot') {
      renderLootModal();
    } else if (phase === 'campfire') {
      renderCampModal();
    } else if (phase === 'treasure') {
      renderTreasureModal();
    } else if (phase === 'event') {
      renderEventModal();
    } else if (phase === 'victory' || phase === 'defeat') {
      renderEndModal();
    }

    if (!$('gear-modal').classList.contains('hidden')) {
      renderGearDrawer();
    }
  }

  function renderLobbyWait() {
    $('lobby-setup').classList.add('hidden');
    $('lobby-room-wait').classList.remove('hidden');
    const list = state.players.map((p) => {
      const cls = meta.classes[p.classId];
      return `
        <div class="party-mini-chip" style="padding:10px 12px; justify-content:space-between;">
          <div>
            <strong>${p.name}</strong>
            <div style="font-size:10px;color:#b8aa95">${cls ? cls.name : p.classId} ${p.isBot ? '· AI Ally' : (p.isLeader ? '· Leader' : '')}</div>
          </div>
          <span style="color:${cls?.color || '#fbbf24'}">●</span>
        </div>
      `;
    }).join('');
    $('wait-party-list').innerHTML = list;
  }

  function renderMap() {
    const map = state.map;
    if (!map) return;

    // Vote timer
    if (state.voteDeadline > 0) {
      const secs = Math.max(0, Math.ceil((state.voteDeadline - nowServer()) / 1000));
      $('vote-timer-pill').classList.remove('hidden');
      $('vote-countdown').textContent = secs;
    } else {
      $('vote-timer-pill').classList.add('hidden');
    }

    // Mini party strip
    $('map-party-strip').innerHTML = state.players.map((p) => `
      <div class="party-mini-chip">
        <strong>${p.name}</strong>
        <span style="color:#4ade80">${p.hp}/${p.maxHp}</span>
      </div>
    `).join('');

    const sig = JSON.stringify({
      cur: map.currentNodeId,
      avail: map.availableIds,
      vis: map.visitedIds,
      votes: state.votes,
    });
    if (sig === lastMapSig) return;
    lastMapSig = sig;

    const svg = $('map-lines');
    const nodeLayer = $('map-nodes');
    const byId = new Map(map.nodes.map((n) => [n.id, n]));

    // Draw curved SVG connector paths
    let linesHtml = '';
    for (const n of map.nodes) {
      const x1 = n.x * 10;
      const y1 = n.y * 5.2;
      for (const eid of n.edges) {
        const t = byId.get(eid);
        if (!t) continue;
        const x2 = t.x * 10;
        const y2 = t.y * 5.2;
        const mx = (x1 + x2) / 2;
        const isAvailableEdge = n.id === map.currentNodeId && map.availableIds.includes(eid);
        const isVisitedEdge = map.visitedIds.includes(n.id) && map.visitedIds.includes(eid);
        const stroke = isAvailableEdge ? '#fbbf24' : (isVisitedEdge ? '#d4b483' : 'rgba(62,46,28,0.68)');
        const width = isAvailableEdge ? 4.5 : (isVisitedEdge ? 3.5 : 2.5);
        const dash = isAvailableEdge ? 'stroke-dasharray="9 6"' : '';
        linesHtml += `<path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${width}" ${dash} stroke-linecap="round"/>`;
      }
    }
    svg.innerHTML = linesHtml;

    // Draw interactive node medallions
    nodeLayer.innerHTML = '';
    for (const n of map.nodes) {
      const isAvail = map.availableIds.includes(n.id);
      const isCur = map.currentNodeId === n.id;
      const isVis = map.visitedIds.includes(n.id);
      const voters = Object.entries(state.votes || {})
        .filter(([, nid]) => nid === n.id)
        .map(([pid]) => state.players.find((p) => p.id === pid)?.name || 'Hero');
      const myVote = state.votes?.[myId] === n.id;

      const el = document.createElement('button');
      el.type = 'button';
      el.className = `map-node ${n.type} ${isAvail ? 'available' : ''} ${isCur ? 'current' : ''} ${isVis ? 'visited' : ''} ${myVote ? 'voted' : ''}`;
      el.style.left = `${n.x}%`;
      el.style.top = `${n.y}%`;
      el.disabled = !isAvail;

      const nm = NODE_META[n.type] || { icon: '⚔', label: n.type };
      const voteHtml = voters.length
        ? `<div class="node-votes">${voters.map((v) => `<span class="vote-chip">${v}</span>`).join('')}</div>`
        : '';
      el.innerHTML = `${voteHtml}<span>${nm.icon}</span><span class="node-label">${nm.label}</span>`;

      if (isAvail) {
        el.addEventListener('click', () => {
          window.AudioFX.unlock();
          send({ type: 'vote_node', nodeId: n.id });
        });
      }
      nodeLayer.appendChild(el);
    }
  }

  function renderCombatHUD() {
    const e = state.enemy;
    const me = getMe();
    if (!e || !me) return;

    $('enemy-name').textContent = e.name;
    const tierEl = $('enemy-tier-tag');
    tierEl.textContent = e.tier === 'boss' ? 'BOSS' : (e.tier === 'elite' ? 'ELITE' : 'FOE');
    tierEl.className = `enemy-tier-tag ${e.tier}`;

    const weak = elemMeta(e.weakElement);
    $('enemy-weak-text').textContent = `${weak.icon} ${weak.name.toUpperCase()}`;
    $('enemy-weak-text').style.color = weak.color;

    const auraBadge = $('enemy-aura-badge');
    if (e.aura) {
      const am = elemMeta(e.aura.element);
      auraBadge.classList.remove('hidden');
      auraBadge.textContent = `AURA: ${am.icon} ${am.name}`;
      auraBadge.style.color = am.color;
    } else {
      auraBadge.classList.add('hidden');
    }

    const hpPct = Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100));
    $('enemy-hp-fill').style.width = `${hpPct}%`;
    $('enemy-hp-text').textContent = `${e.hp} / ${e.maxHp}`;

    // Status chips
    const statuses = [];
    if (e.stunned) statuses.push(`<span class="status-chip" style="background:#eab308;color:#111">STUNNED</span>`);
    if (e.staggered) statuses.push(`<span class="status-chip" style="background:#f59e0b;color:#111">STAGGER +45%</span>`);
    if (e.vuln) statuses.push(`<span class="status-chip" style="background:#38bdf8;color:#0b1926">SHATTER +30%</span>`);
    if (e.burning) statuses.push(`<span class="status-chip" style="background:#f97316;color:#190a03">BURN</span>`);
    $('enemy-status-row').innerHTML = statuses.join('');

    // Enemy cast / active block warning
    const castWrap = $('enemy-cast-wrap');
    const isMyTurn = state.turnPhase === 'player' && state.turnActorId === myId && !me.actionCmd;
    const isEnemyTurn = state.turnPhase === 'enemy' && Boolean(e.attack);

    // Clear Round & Turn Banner
    const turnBanner = $('turn-banner');
    $('round-chip').textContent = `ROUND ${state.turnRound || 1}`;
    if (isEnemyTurn) {
      turnBanner.className = 'turn-banner enemy';
      $('turn-text').textContent = 'ENEMY TURN — PARRY!';
    } else if (state.turnPhase === 'player' && state.turnActorId === myId) {
      turnBanner.className = 'turn-banner player';
      $('turn-text').textContent = me.actionCmd ? 'TIME YOUR STRIKE!' : 'YOUR TURN';
    } else if (state.turnActorId && state.turnActorId !== 'enemy') {
      const actor = state.players.find((p) => p.id === state.turnActorId);
      turnBanner.className = 'turn-banner ally';
      $('turn-text').textContent = actor ? `${actor.name.toUpperCase()}'S TURN` : 'WAITING...';
    } else {
      turnBanner.className = 'turn-banner';
      $('turn-text').textContent = 'NEXT TURN...';
    }

    // Contextual bottom dock switching: Attack Select | STOP! | BLOCK & DODGE | Waiting
    const dockAttack = $('dock-attack-select');
    const dockHeal = $('dock-heal-target');
    const dockStop = $('dock-stop-panel');
    const dockDefend = $('dock-defend-panel');
    const dockWait = $('dock-wait-panel');
    const blockBtn = $('btn-block');

    dockAttack.classList.add('hidden');
    if (dockHeal) dockHeal.classList.add('hidden');
    dockStop.classList.add('hidden');
    dockDefend.classList.add('hidden');
    dockWait.classList.add('hidden');

    if (e.attack) {
      pendingHealSkillId = null;
      // Defense timing bar now renders inside the unified #timing-widget spot (same place as attack bar!)
      castWrap.classList.add('hidden');

      const isTargeted = e.attack.targetIds.includes(myId);
      const alreadyActed = Boolean(me.blockState);
      if (isTargeted && !alreadyActed) {
        dockDefend.classList.remove('hidden');
        blockBtn.disabled = false;
      } else {
        dockWait.classList.remove('hidden');
        $('dock-wait-text').textContent = alreadyActed
          ? (me.blockState.quality === 'counter'
              ? 'Counter ready!'
              : me.blockState.quality === 'full'
                ? 'Full Block locked!'
                : 'Braced! Waiting for strike...')
          : 'Enemy attacking ally...';
      }
    } else if (me.actionCmd) {
      pendingHealSkillId = null;
      castWrap.classList.add('hidden');
      dockStop.classList.remove('hidden');
      const step = me.actionCmd.chainStep || 1;
      if (me.actionCmd.pattern === 'double_block' && Array.isArray(me.actionCmd.blocks)) {
        const nextIdx = me.actionCmd.blocks.findIndex((b) => !b.resolved);
        const displayIdx = nextIdx === -1 ? 2 : nextIdx + 1;
        $('btn-stop-label').textContent = step > 1 ? `STOP! (×${step} · ${displayIdx}/2)` : `STOP! (${displayIdx}/2)`;
        $('btn-stop-sub').textContent = 'Hit BOTH consecutive gold blocks for full damage!';
      } else {
        $('btn-stop-label').textContent = step > 1 ? `STOP! (×${step})` : 'STOP!';
        $('btn-stop-sub').textContent = step > 1
          ? 'Chain bonus active · Hit the bright sliver!'
          : 'Hit the bright sliver for PERFECT bonus!';
      }
    } else if (isMyTurn && pendingHealSkillId && dockHeal) {
      castWrap.classList.add('hidden');
      dockHeal.classList.remove('hidden');
      const livingAllies = state.players.filter((p) => p.alive);
      dockHeal.innerHTML = livingAllies.map((ally) => {
        const hpPct = Math.round((ally.hp / Math.max(1, ally.maxHp)) * 100);
        const low = hpPct < 55;
        return `
          <button type="button" class="heal-target-btn ${low ? 'low' : ''}" data-heal-ally="${ally.id}">
            <strong>${ally.id === myId ? `${ally.name} (You)` : ally.name}</strong>
            <span>${ally.hp}/${ally.maxHp} HP (${hpPct}%)</span>
          </button>
        `;
      }).join('') + `<button type="button" class="heal-target-btn cancel" id="btn-cancel-heal"><strong>✕</strong><span>Cancel</span></button>`;

      dockHeal.querySelectorAll('button[data-heal-ally]').forEach((b) => {
        b.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const skillId = pendingHealSkillId;
          pendingHealSkillId = null;
          window.AudioFX.unlock();
          send({ type: 'cast_skill', skillId, targetAllyId: b.dataset.healAlly });
        });
      });
      const cancelBtn = $('btn-cancel-heal');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          pendingHealSkillId = null;
          renderCombatHUD();
        });
      }
    } else if (isMyTurn) {
      castWrap.classList.add('hidden');
      dockAttack.classList.remove('hidden');
    } else {
      pendingHealSkillId = null;
      castWrap.classList.add('hidden');
      dockWait.classList.remove('hidden');
      const actor = state.players.find((p) => p.id === state.turnActorId);
      $('dock-wait-text').textContent = actor ? `${actor.name}'s turn...` : 'Preparing next turn...';
    }

    // Party cards (with active turn highlight!)
    $('combat-party-cards').innerHTML = state.players.map((p) => {
      const cls = meta.classes[p.classId];
      const hpP = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      const shP = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
      const mpP = Math.max(0, Math.min(100, (p.mana / Math.max(1, p.maxMana)) * 100));
      const isActive = state.turnActorId === p.id;
      return `
        <div class="hero-card ${p.id === myId ? 'is-self' : ''} ${isActive ? 'active-turn' : ''} ${p.alive ? '' : 'dead'}">
          <div class="hero-card-head">
            <span>${p.name}${isActive ? ' ▸' : ''}</span>
            <span class="role-mini" style="color:${isActive ? '#fde047' : (cls?.color || '#b8aa95')}">${isActive ? 'TURN' : (cls?.name || p.classId)}</span>
          </div>
          <div class="mini-bar">
            <div class="mini-bar-fill" style="width:${hpP}%"></div>
            ${shP > 0 ? `<div class="mini-bar-shield" style="width:${shP}%"></div>` : ''}
            <span>${p.hp}/${p.maxHp}${p.shield ? ` (+${p.shield})` : ''}</span>
          </div>
          <div class="mini-bar mana-bar">
            <div class="mini-bar-fill" style="width:${mpP}%"></div>
          </div>
        </div>
      `;
    }).join('');

    // Skill buttons (turn-based cooldowns, custom drafted skills, AP costs, AoE, & status/buff badges!)
    const mySkills = Array.isArray(me.skills) && me.skills.length > 0
      ? me.skills
      : (meta.classes[me.classId]?.skills || []);
    if (mySkills.length > 0) {
      const slotHtml = [];
      for (let idx = 0; idx < 3; idx++) {
        const s = mySkills[idx];
        if (!s) {
          slotHtml.push(`
            <button type="button" class="skill-btn empty-slot" disabled title="Unlock a skill in the Talent Tree">
              <span class="key-cap">${idx + 1}</span>
              <span class="skill-icon">✦</span>
              <span class="skill-name">Slot ${idx + 1}</span>
              <span class="skill-meta">Unlock in Tree</span>
            </button>
          `);
          continue;
        }
        const em = elemMeta(s.element);
        const reqLvl = s.unlockLevel || 1;
        const locked = (me.level || 1) < reqLvl;
        const turnsLeft = Math.max(0, Math.floor(me.cooldowns?.[s.id] || 0));
        const isAllAp = Boolean(s.spendAllAp);
        const cost = isAllAp ? 1 : (s.ap ?? s.mana ?? 0);
        const noAp = me.mana < cost;
        const isWeak = !locked && (s.mult || 0) > 0 && e.weakElement === s.element;
        const aoeTag = !locked && s.isAoe ? ' · ALL' : '';
        const doubleTag = !locked && s.timingPattern === 'double_block' ? ' · 2▮' : '';
        const statusTag = s.inflict === 'burn'
          ? ' · BRN'
          : (s.inflict === 'freeze'
              ? ' · FRZ'
              : (s.inflict === 'paralyze'
                  ? ' · PAR'
                  : ((s.type === 'party_heal' || s.type === 'single_heal')
                      ? ' · HEAL'
                      : ((s.type === 'party_buff' || s.type === 'party_shield_buff') ? ' · BUFF' : ''))));
        const disabled = locked || !me.alive || !isMyTurn || turnsLeft > 0 || noAp;
        const costText = isAllAp ? 'ALL AP' : `${cost} AP`;
        const metaText = locked ? `LV ${reqLvl}` : `${costText}${aoeTag}${statusTag}${doubleTag}`;
        slotHtml.push(`
          <button type="button" class="skill-btn ${isWeak ? 'weak-match' : ''} ${locked ? 'locked' : ''}" data-skill="${s.id}" ${disabled ? 'disabled' : ''} title="${locked ? `Unlocks at Level ${reqLvl}` : s.desc}">
            <span class="key-cap">${s.key || (idx + 1)}</span>
            <span class="skill-elem-dot" style="background:${em.color};box-shadow:0 0 8px ${em.color}"></span>
            <span class="skill-icon">${locked ? '🔒' : s.icon}</span>
            <span class="skill-name">${s.name}</span>
            <span class="skill-meta">${metaText}</span>
            ${!locked && turnsLeft > 0 ? `<div class="cd-overlay">${turnsLeft}T</div>` : ''}
          </button>
        `);
      }
      $('skill-buttons').innerHTML = slotHtml.join('');

      $('skill-buttons').querySelectorAll('button[data-skill]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          window.AudioFX.unlock();
          const skillId = btn.dataset.skill;
          const sk = mySkills.find((s) => s.id === skillId);
          if (sk && sk.type === 'single_heal' && state.players.filter((p) => p.alive).length > 1) {
            pendingHealSkillId = skillId;
            renderCombatHUD();
            return;
          }
          send({ type: 'cast_skill', skillId });
        });
      });
    }

    $('btn-strike').disabled = !me.alive || !isMyTurn;
    const guardBtn = $('btn-guard');
    if (guardBtn) guardBtn.disabled = !me.alive || !isMyTurn;
  }

  function getShiftedOffset(obj, prog) {
    if (!obj || !obj.shiftAmp) return 0;
    return Math.sin(prog * Math.PI * 2 * (obj.shiftFreq || 1) + (obj.shiftPhase || 0)) * obj.shiftAmp;
  }

  function clamp01(v) {
    return Math.max(0.02, Math.min(0.98, v));
  }

  function renderTimingWidget(me, enemy) {
    const widget = $('timing-widget');
    if (state?.phase !== 'combat' || !me) {
      widget.classList.add('hidden');
      return;
    }
    const now = nowServer();
    const track = $('timing-track');
    const goodEl = $('timing-good');
    const sliverEl = $('timing-sliver');
    const cur = $('timing-cursor');
    let halfEl = $('timing-half');
    if (!halfEl) {
      halfEl = document.createElement('div');
      halfEl.id = 'timing-half';
      halfEl.className = 'timing-half hidden';
      track.insertBefore(halfEl, goodEl);
    }
    let good2El = $('timing-good-2');
    let sliver2El = $('timing-sliver-2');
    if (!good2El) {
      good2El = document.createElement('div');
      good2El.id = 'timing-good-2';
      good2El.className = 'timing-good hidden';
      track.insertBefore(good2El, cur);
    }
    if (!sliver2El) {
      sliver2El = document.createElement('div');
      sliver2El.id = 'timing-sliver-2';
      sliver2El.className = 'timing-sliver hidden';
      track.insertBefore(sliver2El, cur);
    }

    // Mode 1: Defense BLOCK bar in the EXACT same spot as Attack bar!
    const atk = enemy?.attack;
    if (atk && atk.targetIds?.includes(myId)) {
      widget.classList.remove('hidden');
      good2El.classList.add('hidden');
      sliver2El.classList.add('hidden');
      goodEl.classList.remove('resolved-hit', 'resolved-miss');
      sliverEl.classList.remove('resolved-hit', 'resolved-miss');
      widget.style.borderColor = atk.isFrozen ? '#38bdf8' : '#ef4444';
      widget.style.boxShadow = atk.isFrozen
        ? '0 10px 28px rgba(0,0,0,0.72), 0 0 22px rgba(56,189,248,0.45)'
        : '0 10px 28px rgba(0,0,0,0.72), 0 0 22px rgba(239,68,68,0.45)';
      const perfNow = atk.perfectsByPlayer?.[myId] || 0;
      const comboInfo = atk.totalHits > 1 ? ` · ★ ${perfNow}/${atk.totalHits}` : '';
      const modeTag = atk.isFrozen ? ' · FROZEN' : (atk.shiftAmp > 0 ? ' · MOVING' : '');
      $('timing-skill').textContent = `🛡 ${atk.name}`;
      $('timing-prompt').textContent = me.blockState
        ? (me.blockState.quality === 'counter' ? `PERFECT!${comboInfo}` : (me.blockState.quality === 'full' ? `FULL BLOCK!${comboInfo}` : `50% BLOCK${comboInfo}`))
        : `50% · FULL · PERFECT${modeTag}${comboInfo}`;

      const prog = Math.max(0, Math.min(1, (now - atk.startedAt) / atk.durationMs));
      const shift = getShiftedOffset(atk, prog);
      const hStart = clamp01((atk.halfStart ?? 0.46) + shift);
      const hEnd = clamp01((atk.halfEnd ?? 0.90) + shift);
      const fStart = clamp01((atk.fullStart ?? 0.62) + shift);
      const fEnd = clamp01((atk.fullEnd ?? 0.82) + shift);
      const cStart = clamp01((atk.counterStart ?? 0.69) + shift);
      const cEnd = clamp01((atk.counterEnd ?? 0.75) + shift);

      halfEl.classList.remove('hidden');
      halfEl.style.left = `${hStart * 100}%`;
      halfEl.style.width = `${Math.max(2, (hEnd - hStart) * 100)}%`;
      goodEl.style.left = `${fStart * 100}%`;
      goodEl.style.width = `${Math.max(2, (fEnd - fStart) * 100)}%`;
      sliverEl.style.left = `${cStart * 100}%`;
      sliverEl.style.width = `${Math.max(1.8, (cEnd - cStart) * 100)}%`;
      cur.style.left = `${prog * 100}%`;
      return;
    }

    // Mode 2: Attack STOP bar (single or double_block, with optional moving center!)
    if (!me.actionCmd) {
      widget.classList.add('hidden');
      return;
    }
    const cmd = me.actionCmd;
    widget.classList.remove('hidden');
    halfEl.classList.add('hidden');
    widget.style.borderColor = cmd.weaponColor || '#e3be76';
    widget.style.boxShadow = `0 10px 28px rgba(0,0,0,0.72), 0 0 22px ${(cmd.weaponColor || '#fbbf24')}55`;
    $('timing-skill').textContent = `${elemMeta(cmd.element).icon} ${cmd.name}`;
    $('timing-prompt').textContent = cmd.prompt || `${cmd.weaponLabel || 'Weapon'} · STOP in gold!`;

    const prog = Math.max(0, Math.min(1, (now - cmd.startedAt) / cmd.durationMs));
    const shift = getShiftedOffset(cmd, prog);

    if (cmd.pattern === 'double_block' && Array.isArray(cmd.blocks) && cmd.blocks.length >= 2) {
      const [b1, b2] = cmd.blocks;
      const applyBlock = (gEl, sEl, blk) => {
        const gs = clamp01(blk.goodStart + shift);
        const ge = clamp01(blk.goodEnd + shift);
        const ps = clamp01(blk.perfectStart + shift);
        const pe = clamp01(blk.perfectEnd + shift);
        gEl.classList.remove('hidden', 'resolved-hit', 'resolved-miss');
        sEl.classList.remove('hidden', 'resolved-hit', 'resolved-miss');
        gEl.style.left = `${gs * 100}%`;
        gEl.style.width = `${Math.max(4, (ge - gs) * 100)}%`;
        sEl.style.left = `${ps * 100}%`;
        sEl.style.width = `${Math.max(2, (pe - ps) * 100)}%`;
        if (blk.resolved) {
          const cls = blk.grade === 'miss' ? 'resolved-miss' : 'resolved-hit';
          gEl.classList.add(cls);
          sEl.classList.add(cls);
        }
      };
      applyBlock(goodEl, sliverEl, b1);
      applyBlock(good2El, sliver2El, b2);
      const nextIdx = cmd.blocks.findIndex((b) => !b.resolved);
      const lbl = $('btn-stop-label');
      if (lbl) {
        const displayIdx = nextIdx === -1 ? 2 : nextIdx + 1;
        const step = cmd.chainStep || 1;
        lbl.textContent = step > 1 ? `STOP! (×${step} · ${displayIdx}/2)` : `STOP! (${displayIdx}/2)`;
      }
      cur.style.left = `${prog * 100}%`;
      return;
    }

    good2El.classList.add('hidden');
    sliver2El.classList.add('hidden');
    goodEl.classList.remove('resolved-hit', 'resolved-miss');
    sliverEl.classList.remove('resolved-hit', 'resolved-miss');
    const gStart = clamp01((cmd.goodStart ?? Math.max(0.08, (cmd.sweetStart ?? 0.5) - 0.14)) + shift);
    const gEnd = clamp01((cmd.goodEnd ?? Math.min(0.94, (cmd.sweetEnd ?? 0.7) + 0.14)) + shift);
    const pStart = clamp01((cmd.perfectStart ?? cmd.sweetStart ?? 0.58) + shift);
    const pEnd = clamp01((cmd.perfectEnd ?? cmd.sweetEnd ?? 0.66) + shift);

    if (goodEl) {
      goodEl.style.left = `${gStart * 100}%`;
      goodEl.style.width = `${Math.max(4, (gEnd - gStart) * 100)}%`;
    }
    if (sliverEl) {
      sliverEl.style.left = `${pStart * 100}%`;
      sliverEl.style.width = `${Math.max(2.5, (pEnd - pStart) * 100)}%`;
    }
    cur.style.left = `${prog * 100}%`;
  }

  function renderLootModal() {
    const me = getMe();
    const drop = state.lootDrop;
    if (!me || !drop) return;
    const choices = state.levelUpChoices || [];
    const sig = `${drop.items.map((i) => i.id).join(',')}|${choices.map((c) => c.id).join(',')}|${drop.xpGain}`;
    if (sig === lastLootSig) return;
    lastLootSig = sig;
    if (drop.items.length > 0) unseenLoot = true;

    const xpPart = drop.xpGain ? `+${drop.xpGain} XP · ` : '';
    const lvlPart = drop.leveledUp
      ? `LEVEL UP → LV ${drop.newLevel}!`
      : `LV ${me.level || 1} (${me.xp || 0}/${me.xpToNext || 100} XP)`;
    $('loot-shards-note').textContent = `${xpPart}+${drop.shards} Shards · ${lvlPart}`;

    const lvlSec = $('level-up-section');
    const lvlGrid = $('level-up-grid');
    if (lvlSec && lvlGrid) {
      if (drop.leveledUp && (me.skillPoints || 0) > 0) {
        lvlSec.classList.remove('hidden');
        const sp = drop.spGained || 1;
        lvlGrid.innerHTML = `
          <div class="level-up-banner">
            <div>
              <strong>LEVEL UP → LV ${drop.newLevel}!</strong>
              <span>Earned +${sp} Skill Point${sp > 1 ? 's' : ''} (${me.skillPoints} SP ready)</span>
            </div>
            <button type="button" class="btn-primary" id="btn-open-tree-from-loot">Open Talent Tree →</button>
          </div>
        `;
        const openBtn = $('btn-open-tree-from-loot');
        if (openBtn) {
          openBtn.addEventListener('click', () => {
            const tm = $('tree-modal');
            if (tm) {
              tm.classList.remove('hidden');
              lastTreeSig = '';
              if (typeof renderTreeDrawer === 'function') renderTreeDrawer();
            }
          });
        }
      } else {
        lvlSec.classList.add('hidden');
      }
    }
    const contBtn = $('btn-loot-continue');
    if (contBtn) {
      contBtn.textContent = (drop.leveledUp && (me.skillPoints || 0) > 0)
        ? 'Spend SP in Talent Tree →'
        : 'Return to Spire Map →';
    }

    if (drop.items.length === 0) {
      $('loot-drop-grid').innerHTML = '<p class="muted-note" style="text-align:center;grid-column:1/-1">No gear dropped this fight — claim your XP &amp; Shards!</p>';
    } else {
      $('loot-drop-grid').innerHTML = drop.items.map((item) => {
        const comp = me.equipped[item.slot];
        return renderItemCard(item, {
          compareTo: comp,
          actions: `<button type="button" class="btn-mini accent" data-quick-equip="${item.id}">Equip Now</button>`,
        });
      }).join('');

      $('loot-drop-grid').querySelectorAll('button[data-quick-equip]').forEach((b) => {
        b.addEventListener('click', () => {
          send({ type: 'equip_item', itemId: b.dataset.quickEquip });
          b.textContent = 'Equipped ✓';
          b.disabled = true;
        });
      });
    }
  }

  function renderCampModal() {
    const disabled = state.campUsed;
    $('camp-choices').querySelectorAll('button').forEach((b) => {
      b.disabled = disabled;
      b.style.opacity = disabled ? '0.55' : '1';
    });
  }

  function renderTreasureModal() {
    const me = getMe();
    const choices = state.treasureChoices;
    if (!me || !choices) {
      $('treasure-grid').innerHTML = '<p class="muted-note">Waiting for party members to claim their relic...</p>';
      return;
    }
    const sig = choices.map((c) => c.id).join(',');
    if (sig === lastTreasureSig) return;
    lastTreasureSig = sig;

    $('treasure-grid').innerHTML = choices.map((item) => {
      return renderItemCard(item, {
        compareTo: me.equipped[item.slot],
        actions: `<button type="button" class="btn-mini accent" data-pick-treasure="${item.id}">Claim This Relic</button>`,
      });
    }).join('');

    $('treasure-grid').querySelectorAll('button[data-pick-treasure]').forEach((b) => {
      b.addEventListener('click', () => {
        send({ type: 'treasure_pick', itemId: b.dataset.pickTreasure });
      });
    });
  }

  function renderEventModal() {
    const ev = state.activeEvent;
    if (!ev) return;
    const sig = ev.id + (state.eventResolved ? '_done' : '');
    if (sig === lastEventSig) return;
    lastEventSig = sig;

    $('event-title').textContent = `${ev.icon} ${ev.title}`;
    $('event-desc').textContent = ev.description;
    if (state.eventResolved) {
      $('event-choices').innerHTML = '<p class="muted-note" style="text-align:center">Choice made! Waiting for party...</p>';
      return;
    }
    $('event-choices').innerHTML = ev.choices.map((c) => `
      <button type="button" class="event-btn ${c.risk === 'risky' ? 'risky' : ''}" data-event-choice="${c.id}">
        <strong>${c.label}</strong>
        <span>${c.sub}</span>
      </button>
    `).join('');

    $('event-choices').querySelectorAll('button[data-event-choice]').forEach((b) => {
      b.addEventListener('click', () => send({ type: 'event_choice', choiceId: b.dataset.eventChoice }));
    });
  }

  function renderEndModal() {
    const won = state.phase === 'victory';
    $('end-eyebrow').textContent = won ? 'SPIRE CONQUERED' : 'PARTY FALLEN';
    $('end-title').textContent = won ? 'Victory!' : 'Defeat';
    $('end-sub').textContent = won
      ? 'You shattered the Spire Boss and claimed mythic spoils!'
      : `Your party reached Floor ${(state.currentNode?.row || 0) + 1} of 8.`;
    const me = getMe();
    $('end-stats').innerHTML = `
      <div class="end-stat-box"><strong>${state.enemyCountCleared}</strong><span>Foes Vanquished</span></div>
      <div class="end-stat-box"><strong>${me?.totalDamage || 0}</strong><span>Your Damage</span></div>
      <div class="end-stat-box"><strong>${me?.perfects || 0}</strong><span>Perfect Strikes</span></div>
      <div class="end-stat-box"><strong>${me?.blocks || 0}</strong><span>Perfect Blocks</span></div>
    `;
  }

  function renderGearDrawer() {
    const me = getMe();
    if (!me) return;
    const sig = JSON.stringify({ w: me.equipped.weapon, a: me.equipped.armor, inv: me.inventory, s: me.stats, sh: me.shards });
    if (sig === lastGearSig) return;
    lastGearSig = sig;
    unseenLoot = false;
    $('loot-badge').classList.add('hidden');

    const st = me.stats;
    $('gear-stats-summary').innerHTML = `
      <div><span>ATK</span><strong>${st.atk}</strong></div>
      <div><span>HP</span><strong>${st.maxHp}</strong></div>
      <div><span>DEF</span><strong>${st.def}</strong></div>
      <div><span>CRIT</span><strong>${st.crit}%</strong></div>
      <div><span>TIMING</span><strong>+${st.timingBonusMs}ms</strong></div>
      <div><span>ELEM</span><strong>+${st.elemPct}%</strong></div>
      <div><span>HASTE</span><strong>${st.haste}%</strong></div>
      <div><span>LEECH</span><strong>${st.lifesteal}%</strong></div>
    `;

    $('equipped-weapon-card').innerHTML = renderItemCard(me.equipped.weapon);
    $('equipped-armor-card').innerHTML = renderItemCard(me.equipped.armor);
    $('inv-count').textContent = (me.inventory || []).length;

    const inv = me.inventory || [];
    if (inv.length === 0) {
      $('inventory-grid').innerHTML = '<p class="muted-note">No spare gear yet. Defeat monsters to earn randomized drops!</p>';
      return;
    }

    $('inventory-grid').innerHTML = inv.map((item) => renderItemCard(item, {
      compareTo: me.equipped[item.slot],
      actions: `
        <button type="button" class="btn-mini accent" data-equip="${item.id}">Equip</button>
        <button type="button" class="btn-mini" data-salvage="${item.id}">Salvage (+${item.salvageValue}◈)</button>
      `,
    })).join('');

    $('inventory-grid').querySelectorAll('button[data-equip]').forEach((b) => {
      b.addEventListener('click', () => send({ type: 'equip_item', itemId: b.dataset.equip }));
    });
    $('inventory-grid').querySelectorAll('button[data-salvage]').forEach((b) => {
      b.addEventListener('click', () => send({ type: 'salvage_item', itemId: b.dataset.salvage }));
    });
  }

  // ===== SMART STICK OF TRUTH TIMING INPUT =====

  function triggerPrimaryTimingInput() {
    if (!state || state.phase !== 'combat') return;
    const me = getMe();
    if (!me || !me.alive) return;
    window.AudioFX.unlock();

    // Priority 1: Active enemy block glint!
    const atk = state.enemy?.attack;
    if (atk && atk.targetIds.includes(myId) && !me.blockState) {
      const p = Math.max(0, Math.min(1, (nowServer() - atk.startedAt) / atk.durationMs));
      if (p >= 0.44 || !me.actionCmd) {
        send({ type: 'block_input', clientProgress: p });
        return;
      }
    }

    // Priority 2: Active Action Command (flash / double_flash / sweet_bar / mash)
    if (me.actionCmd) {
      const p = Math.max(0, Math.min(1, (nowServer() - me.actionCmd.startedAt) / me.actionCmd.durationMs));
      send({ type: 'action_input', clientProgress: p });
      return;
    }

    // Priority 3: Start a quick timed weapon strike
    send({ type: 'basic_attack' });
  }

  function triggerBlockInput() {
    if (!state || state.phase !== 'combat') return;
    const atk = state.enemy?.attack;
    window.AudioFX.unlock();
    const p = atk ? Math.max(0, Math.min(1, (nowServer() - atk.startedAt) / atk.durationMs)) : 0;
    send({ type: 'block_input', clientProgress: p });
  }

  // ===== ANIMATION LOOP =====

  function loop(nowPerf) {
    const dt = Math.min(0.05, (nowPerf - lastFrame) / 1000);
    lastFrame = nowPerf;
    if (state && state.phase === 'combat' && renderer) {
      const sn = nowServer();
      // Smooth local interpolation of action & attack progress between server ticks
      const clonedEnemy = state.enemy ? {
        ...state.enemy,
        attack: state.enemy.attack ? {
          ...state.enemy.attack,
          progress: Math.max(0, Math.min(1, (sn - state.enemy.attack.startedAt) / state.enemy.attack.durationMs)),
        } : null,
      } : null;
      const clonedPlayers = state.players.map((p) => ({
        ...p,
        actionCmd: p.actionCmd ? {
          ...p.actionCmd,
          progress: Math.max(0, Math.min(1, (sn - p.actionCmd.startedAt) / p.actionCmd.durationMs)),
        } : null,
      }));
      renderer.render({ ...state, enemy: clonedEnemy, players: clonedPlayers }, myId, sn, dt);
      const me = clonedPlayers.find((p) => p.id === myId);
      renderTimingWidget(me, clonedEnemy);
    }
    requestAnimationFrame(loop);
  }

  // ===== BINDINGS & INIT =====

  async function init() {
    // Register PWA Service Worker when supported (HTTPS or localhost)
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Capture install prompt for native-like PWA install button
    const installBtn = $('btn-install');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        installBtn.classList.add('hidden');
      });
    }
    window.addEventListener('appinstalled', () => {
      if (installBtn) installBtn.classList.add('hidden');
      showToast('Emberpath installed as an app!');
    });

    const isStaticHost = location.hostname.endsWith('github.io') || location.protocol === 'file:' || new URLSearchParams(location.search).has('offline');
    if (isStaticHost && window.EmberpathLocal) {
      localMode = true;
      meta = window.EmberpathLocal.meta;
    } else {
      try {
        const res = await fetch('./api/meta');
        if (!res.ok) throw new Error('No backend API');
        meta = await res.json();
      } catch {
        if (window.EmberpathLocal) {
          localMode = true;
          meta = window.EmberpathLocal.meta;
        } else {
          showToast('Failed to load game metadata.');
        }
      }
    }

    if (localMode) {
      const joinDivider = document.querySelector('.join-divider');
      const joinRow = document.querySelector('.join-row');
      if (joinDivider) joinDivider.innerHTML = '<span>PLAYING OFFLINE · PWA MODE</span>';
      if (joinRow) {
        joinRow.innerHTML = '<p class="muted-note" style="text-align:center;width:100%">Solo + AI Companions work offline &amp; installable. Host <code>npm start</code> for live 4-player co-op rooms.</p>';
      }
      const codeBtn = $('room-code-btn');
      if (codeBtn) codeBtn.title = 'Offline PWA mode (AI companions active)';
    }

    renderer = new window.BattleRenderer($('battle-canvas'));
    requestAnimationFrame(loop);

    // Class cards (optional — removed in classless Adventurer mode)
    const classGrid = $('class-grid');
    if (classGrid) {
      classGrid.querySelectorAll('.class-card').forEach((card) => {
        card.addEventListener('click', () => {
          classGrid.querySelectorAll('.class-card').forEach((c) => c.classList.remove('active'));
          card.classList.add('active');
          selectedClass = card.dataset.class;
        });
      });
    }

    // Companion stepper
    $('companion-stepper').querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('companion-stepper').querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedCompanions = Number(btn.dataset.count);
      });
    });

    // Create room -> jump straight onto the Spire Map so gameplay starts immediately!
    $('btn-create-room').addEventListener('click', () => {
      window.AudioFX.unlock();
      const name = $('input-name').value.trim() || 'Aria';
      autoStartOnWelcome = true;
      connect(() => {
        send({ type: 'create_room', name, classId: selectedClass, companions: selectedCompanions });
      });
    });

    // Join room by code
    const joinBtn = $('btn-join-room');
    if (joinBtn) {
      joinBtn.addEventListener('click', () => {
        window.AudioFX.unlock();
        const code = $('input-room-code').value.trim().toUpperCase();
        if (code.length < 4) {
          $('lobby-error').textContent = 'Enter a 4-letter room code.';
          $('lobby-error').classList.remove('hidden');
          return;
        }
        const name = $('input-name').value.trim() || 'Hero';
        connect(() => {
          send({ type: 'join_room', code, name, classId: selectedClass });
        });
      });
    }

    $('btn-start-run').addEventListener('click', () => {
      window.AudioFX.unlock();
      send({ type: 'start_run' });
    });

    $('room-code-btn').addEventListener('click', () => {
      if (roomCode) {
        navigator.clipboard?.writeText(roomCode).catch(() => {});
        showToast(`Copied room code: ${roomCode}`);
      }
    });
    $('btn-copy-wait').addEventListener('click', () => {
      if (roomCode) {
        navigator.clipboard?.writeText(roomCode).catch(() => {});
        showToast(`Copied room code: ${roomCode}`);
      }
    });

    // Combat actions (tap an enemy to target it in multi-enemy fights!)
    $('arena-wrap').addEventListener('click', (e) => {
      if (state && state.phase === 'combat' && renderer && !state.enemy?.attack && !getMe()?.actionCmd) {
        const living = (state.enemies || []).filter((en) => en && en.hp > 0);
        if (living.length > 1) {
          const rect = $('battle-canvas').getBoundingClientRect();
          const hitId = renderer.hitTestEnemy(e.clientX - rect.left, e.clientY - rect.top);
          if (hitId && hitId !== state.selectedEnemyId) {
            window.AudioFX.unlock();
            send({ type: 'select_target', enemyId: hitId });
            return;
          }
        }
      }
      triggerPrimaryTimingInput();
    });
    $('timing-widget').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerPrimaryTimingInput();
    });
    $('btn-strike').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerPrimaryTimingInput();
    });
    const guardBtn = $('btn-guard');
    if (guardBtn) {
      guardBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerBlockInput();
      });
    }
    const stopBtn = $('btn-stop');
    if (stopBtn) {
      stopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        triggerPrimaryTimingInput();
      });
    }
    $('btn-block').addEventListener('click', (e) => {
      e.stopPropagation();
      triggerBlockInput();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        triggerPrimaryTimingInput();
      } else if (e.key === 'b' || e.key === 'B' || e.key === 'g' || e.key === 'G' || e.key === 'Shift') {
        triggerBlockInput();
      } else if (e.key === 'a' || e.key === 'A') {
        triggerPrimaryTimingInput();
      } else if (['1', '2', '3'].includes(e.key) && state?.phase === 'combat') {
        const me = getMe();
        const mySkills = Array.isArray(me?.skills) && me.skills.length > 0
          ? me.skills
          : (me && meta.classes[me.classId]?.skills);
        const skill = mySkills?.[Number(e.key) - 1];
        if (skill) {
          window.AudioFX.unlock();
          send({ type: 'cast_skill', skillId: skill.id });
        }
      } else if (e.key === 'i' || e.key === 'I') {
        toggleGearDrawer();
      } else if (e.key === 'Escape') {
        $('gear-modal').classList.add('hidden');
        $('guide-modal').classList.add('hidden');
        const tm = $('tree-modal');
        if (tm) tm.classList.add('hidden');
      }
    });

    // Modals & Drawers
    function renderTreeDrawer() {
      const me = getMe();
      const tree = meta.skillTree || (window.EmberpathLocal?.meta?.skillTree) || null;
      const container = $('tree-branches');
      const spPill = $('tree-sp-pill');
      if (!me || !tree || !container) return;
      const sp = me.skillPoints || 0;
      const unlocked = new Set(me.unlockedNodes || []);
      const equippedIds = new Set((me.skills || []).map((s) => s.id));
      const sig = JSON.stringify({ sp, unlocked: [...unlocked], eq: [...equippedIds] });
      if (sig === lastTreeSig) return;
      lastTreeSig = sig;
      if (spPill) spPill.textContent = `${sp} SP`;

      const branchOrder = ['pyro', 'cryo', 'volt', 'terra', 'astral'];
      const nodeById = {};
      branchOrder.forEach((elKey) => {
        (tree[elKey] || []).forEach((n) => {
          nodeById[n.id] = n;
        });
      });

      const renderNode = (n) => {
        if (!n) return '';
        const cost = n.cost || 1;
        const isUnlocked = unlocked.has(n.id);
        const reqMet = (!n.requires && !n.requiresAny)
          || (n.requires && unlocked.has(n.requires))
          || (Array.isArray(n.requiresAny) && n.requiresAny.some((id) => unlocked.has(id)));
        const isEquipped = n.kind === 'skill' && n.skill && equippedIds.has(n.skill.id);
        const canBuy = !isUnlocked && reqMet && sp >= cost;
        const cls = isUnlocked ? 'unlocked' : (canBuy ? 'available' : 'locked');
        const kindLabel = n.tier === 3 ? 'CAPSTONE' : (n.kind === 'skill' ? 'SKILL' : 'PASSIVE');
        const badge = isUnlocked
          ? (isEquipped ? '✓ EQUIPPED' : (n.kind === 'skill' ? '✓ UNLOCKED · EQUIP' : '✓ UNLOCKED'))
          : (reqMet ? (sp >= cost ? `${cost} SP` : `Need ${cost} SP`) : 'LOCKED');

        let reqText = '';
        if (!isUnlocked && !reqMet) {
          if (n.requires) {
            reqText = nodeById[n.requires]?.name || n.requires;
          } else if (Array.isArray(n.requiresAny) && n.requiresAny.length > 0) {
            reqText = n.requiresAny.map((id) => nodeById[id]?.name || id).join(' OR ');
          }
        }

        return `
          <button type="button" class="tree-node ${cls}" data-tree-node="${n.id}" data-tree-slot="${n.replaceSlot ?? 0}" ${(!isUnlocked && !canBuy) ? 'disabled' : ''}>
            ${isUnlocked ? '<span class="tree-check" aria-label="Unlocked">✓</span>' : ''}
            <div class="tree-node-top">
              <span class="tree-kind-tag ${n.kind}">${kindLabel}</span>
              <span class="tree-node-badge">${badge}</span>
            </div>
            <div class="tree-node-title">${n.icon || '✦'} <strong>${n.name}</strong></div>
            <div class="tree-node-desc">${n.desc}</div>
            ${reqText ? `<div class="tree-req-line">🔒 Needs: ${reqText}</div>` : ''}
          </button>
        `;
      };

      container.innerHTML = branchOrder.map((elKey) => {
        const nodes = tree[elKey] || [];
        const em = elemMeta(elKey);
        const root = nodes.find((n) => n.branch === 'root') || nodes[0];
        const left = nodes.find((n) => n.branch === 'left') || nodes[1];
        const right = nodes.find((n) => n.branch === 'right');
        const cap = nodes.find((n) => n.branch === 'cap') || nodes[nodes.length - 1];
        const t1Lit = root && unlocked.has(root.id);
        const t2Lit = (left && unlocked.has(left.id)) || (right && unlocked.has(right.id));
        return `
          <div class="tree-branch" style="--branch-color:${em.color}">
            <div class="tree-branch-head" style="color:${em.color}">${em.icon} ${em.name} Path</div>
            <div class="tree-diamond">
              <div class="tree-row single">${renderNode(root)}</div>
              <div class="tree-connector fork ${t1Lit ? 'lit' : ''}"></div>
              <div class="tree-row split">${renderNode(left)}${renderNode(right)}</div>
              <div class="tree-connector merge ${t2Lit ? 'lit' : ''}"></div>
              <div class="tree-row single">${renderNode(cap)}</div>
            </div>
          </div>
        `;
      }).join('');

      container.querySelectorAll('button[data-tree-node]').forEach((btn) => {
        btn.addEventListener('click', () => {
          send({
            type: 'unlock_tree_node',
            nodeId: btn.dataset.treeNode,
            slotIndex: Number(btn.dataset.treeSlot),
          });
        });
      });
    }

    function toggleTreeDrawer() {
      const m = $('tree-modal');
      if (!m) return;
      m.classList.toggle('hidden');
      if (!m.classList.contains('hidden')) {
        lastTreeSig = '';
        renderTreeDrawer();
      }
    }
    const btnTree = $('btn-tree');
    if (btnTree) btnTree.addEventListener('click', toggleTreeDrawer);
    const btnCloseTree = $('btn-close-tree');
    if (btnCloseTree) btnCloseTree.addEventListener('click', () => $('tree-modal')?.classList.add('hidden'));

    function toggleGearDrawer() {
      const m = $('gear-modal');
      m.classList.toggle('hidden');
      if (!m.classList.contains('hidden')) {
        lastGearSig = '';
        renderGearDrawer();
      }
    }
    $('btn-gear').addEventListener('click', toggleGearDrawer);
    $('btn-close-gear').addEventListener('click', () => $('gear-modal').classList.add('hidden'));
    $('btn-loot-gear').addEventListener('click', toggleGearDrawer);
    $('btn-loot-continue').addEventListener('click', () => {
      const me = getMe();
      const drop = state?.lootDrop;
      if (drop?.leveledUp && (me?.skillPoints || 0) > 0) {
        const tm = $('tree-modal');
        if (tm && tm.classList.contains('hidden')) {
          lastTreeSig = '';
          tm.classList.remove('hidden');
          renderTreeDrawer();
          return;
        }
      }
      send({ type: 'return_map' });
    });
    $('btn-camp-skip').addEventListener('click', () => send({ type: 'return_map' }));

    $('btn-temper-weapon').addEventListener('click', () => send({ type: 'temper_slot', slot: 'weapon', free: false }));
    $('btn-reforge-weapon').addEventListener('click', () => send({ type: 'reforge_slot', slot: 'weapon' }));
    $('btn-temper-armor').addEventListener('click', () => send({ type: 'temper_slot', slot: 'armor', free: false }));
    $('btn-reforge-armor').addEventListener('click', () => send({ type: 'reforge_slot', slot: 'armor' }));

    $('camp-choices').querySelectorAll('button[data-camp]').forEach((btn) => {
      btn.addEventListener('click', () => send({ type: 'camp_choice', choice: btn.dataset.camp }));
    });

    $('btn-play-again').addEventListener('click', () => send({ type: 'start_run' }));

    $('btn-guide').addEventListener('click', () => $('guide-modal').classList.remove('hidden'));
    $('btn-close-guide').addEventListener('click', () => $('guide-modal').classList.add('hidden'));
    $('btn-mute').addEventListener('click', () => {
      const muted = window.AudioFX.toggleMute();
      $('btn-mute').textContent = muted ? '🔇' : '🔊';
    });
  }

  init();
})();
