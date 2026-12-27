// Animated Canvas 2D Battle Stage Renderer — AQW meets South Park: Stick of Truth
(function () {
  const ELEM_COLORS = {
    pyro: '#f97316',
    cryo: '#38bdf8',
    volt: '#eab308',
    terra: '#84cc16',
    astral: '#f43f5e',
  };

  const RARITY_COLORS = {
    common: '#b5afa6',
    uncommon: '#4ade80',
    rare: '#38bdf8',
    epic: '#f43f5e',
    mythic: '#fbbf24',
  };

  const bgImages = {};
  ['./assets/arena_ashwood.jpg', './assets/arena_frost_sanctum.jpg', './assets/arena_spire_throne.jpg'].forEach((src) => {
    const img = new Image();
    img.src = src;
    bgImages[src] = img;
  });

  function drawStarburst(ctx, x, y, outerR, innerR, spikes, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / spikes - Math.PI / 2;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  // Crisp Battleheart-style pixel-art matrix renderer with auto dark outline
  function drawPixelGrid(ctx, rows, palette, originX, originY, px, flipX = false) {
    const h = rows.length;
    const w = rows[0].length;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Pass 1: thick crisp dark pixel outline for classic Battleheart pop
    ctx.fillStyle = '#18110d';
    for (let r = 0; r < h; r++) {
      const row = rows[r];
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        if (!ch || ch === '.' || ch === ' ') continue;
        const dc = flipX ? (w - 1 - c) : c;
        const x = originX + dc * px;
        const y = originY + r * px;
        ctx.fillRect(x - 1, y - 1, px + 2, px + 2);
      }
    }
    // Pass 2: crisp colored pixels
    for (let r = 0; r < h; r++) {
      const row = rows[r];
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        if (!ch || ch === '.' || ch === ' ') continue;
        const color = palette[ch];
        if (!color) continue;
        const dc = flipX ? (w - 1 - c) : c;
        ctx.fillStyle = color;
        ctx.fillRect(originX + dc * px, originY + r * px, px + 0.35, px + 0.35);
      }
    }
    ctx.restore();
  }

  function drawWeapon(ctx, style, color, rarityColor, lengthScale = 1) {
    const px = 4.2 * lengthScale;
    const p = {
      W: '#f8fafc',
      E: color,
      R: rarityColor,
      H: '#6b4a30',
      S: '#94a3b8',
      D: '#475569',
    };
    let grid;
    if (style === 'staff') {
      grid = [
        '..EEE..',
        '.EWWWE.',
        '.EEREE.',
        '..EEE..',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...R...',
      ];
      drawPixelGrid(ctx, grid, p, -3.5 * px, -11.5 * px, px);
    } else if (style === 'warhammer') {
      grid = [
        'RDDDDDR',
        'SEEEES.',
        'RDDDDDR',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...R...',
      ];
      drawPixelGrid(ctx, grid, p, -3.5 * px, -9.5 * px, px);
    } else if (style === 'scythe') {
      grid = [
        '.EEEEEE',
        'EEWWWW.',
        'E..H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...R...',
      ];
      drawPixelGrid(ctx, grid, p, -3 * px, -9.5 * px, px);
    } else if (style === 'halberd') {
      grid = [
        '...W...',
        '..WEW..',
        '..WEEE.',
        '..HEEE.',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...H...',
        '...R...',
      ];
      drawPixelGrid(ctx, grid, p, -3.5 * px, -10.5 * px, px);
    } else if (style === 'twinblades') {
      grid = [
        '..W.W..',
        '.WE.EW.',
        '.EE.EE.',
        '.RR.RR.',
        '..H.H..',
      ];
      drawPixelGrid(ctx, grid, p, -3.5 * px, -6.5 * px, px);
    } else if (style === 'greatsword') {
      grid = [
        '...W...',
        '..WEW..',
        '.WEEEW.',
        '.WEEEW.',
        '.WEEEW.',
        '.WEEEW.',
        '.WEEEW.',
        'RRRRRRR',
        '...H...',
        '...H...',
        '...R...',
      ];
      drawPixelGrid(ctx, grid, p, -3.5 * px, -10.5 * px, px);
    } else {
      // Runeblade (classic chunky Battleheart pixel sword)
      grid = [
        '..W..',
        '.WEW.',
        '.WEW.',
        '.WEW.',
        '.WEW.',
        'RRRRR',
        '..H..',
        '..R..',
      ];
      drawPixelGrid(ctx, grid, p, -2.5 * px, -8 * px, px);
    }
  }

  function drawHero(ctx, player, x, y, scale, now, isSelf) {
    const w = player.equipped?.weapon || {};
    const a = player.equipped?.armor || {};
    const wElemColor = ELEM_COLORS[w.element] || '#f97316';
    const wRarityColor = RARITY_COLORS[w.rarity] || '#b5afa6';
    const aElemColor = ELEM_COLORS[a.element] || '#84cc16';
    const aRarityColor = RARITY_COLORS[a.rarity] || '#b5afa6';

    const alive = player.alive;
    const t = now * 0.004 + x * 0.02;
    const bob = alive ? Math.sin(t) * 3 : 0;

    // Animation offsets
    let offX = 0;
    let offY = 0;
    let weaponAngle = -0.35 + Math.sin(t * 0.7) * 0.06;
    let flashRing = null;

    if (player.anim) {
      const age = (now - player.anim.ts) / 1000;
      if (player.anim.kind === 'attack' && age < 0.4) {
        const k = Math.sin((age / 0.4) * Math.PI);
        offX += k * 58;
        offY -= k * 8;
        weaponAngle = -0.9 + k * 2.1;
      } else if (player.anim.kind === 'block_perfect' && age < 0.55) {
        offX -= 8 * (1 - age / 0.55);
      } else if (player.anim.kind === 'windup' && age < 0.25) {
        weaponAngle = -1.1;
      }
    }

    if (player.actionCmd) {
      offX += 26;
      weaponAngle = -1.2 + Math.sin(now * 0.02) * 0.1;
      flashRing = player.actionCmd;
    }

    ctx.save();
    ctx.translate(x + offX, y + offY);
    if (!alive) {
      ctx.globalAlpha = 0.35;
      ctx.rotate(-0.45);
    }
    ctx.scale(scale, scale);

    // Contact shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 26, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Self subtle gold ground ring
    if (isSelf && alive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, 30, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Battleheart-style chunky chibi pixel-art hero (tinted by equipped armor element & rarity!)
    const heroPal = {
      S: '#f5cfa8', // warm skin
      s: '#d9a97c', // cheek/shade
      E: '#1f1611', // dark expressive eye
      W: '#ffffff', // eye glint
      H: '#3a261c', // hair
      C: aRarityColor === '#b5afa6' ? '#9a3412' : aElemColor, // flowing cape / plume
      A: '#3f3832', // armor base
      R: aRarityColor, // rarity trim / pauldrons
      B: '#5c4028', // boots / belt
      G: '#fbbf24', // buckle / band
      M: '#64748b', // knight steel
      m: '#94a3b8', // knight shine
      T: '#1e293b', // wizard hat/robe
      F: wElemColor, // headband / accent
    };

    const px = 4.6;
    let heroGrid;
    if (player.classId === 'ironwarden') {
      heroGrid = [
        '.....CCC........',
        '....CC.C........',
        '....MMMMMM......',
        '...MMmMMMMM.....',
        '...MMMEEMMM.....',
        '...MMMssMMM.....',
        '....RRRRRR......',
        '..RRAAGGAAAR....',
        '.CCAAAFFAAAA....',
        '.CCAAAAAAAAA....',
        '.CC.AA..AA......',
        '...BBBBBBBB.....',
        '...RR....RR.....',
      ];
    } else if (player.classId === 'stormweaver') {
      heroGrid = [
        '......TTT.......',
        '.....TTTTT......',
        '....TTTTTTT.....',
        '...GGGGGGGGG....',
        '..TTTTTTTTTTT...',
        '....SSSSSSS.....',
        '....SSEWSEW.....',
        '....SSSSSSS.....',
        '..CCRRRRRRR.....',
        '.CCTTTFFTTTT....',
        '.CCTTTTTTTTT....',
        '...TTGGGGGTT....',
        '...BB....BB.....',
      ];
    } else {
      // Adventurer / Bladecaster (classic Battleheart hero silhouette!)
      heroGrid = [
        '...HH..HH..H....',
        '..HHHHHHHHHHH...',
        '..FFFFFFFFFFFF..',
        '...SSSSSSSSS....',
        '...SSSEWSSEW....',
        '...SSSSSSSSs....',
        '..CCRRRRRRR.....',
        '.CCAAAFFAAAA....',
        '.CCAAAGGGAAA....',
        '.CCAAAAAAAAA....',
        '...BBBBBBBB.....',
        '...BB....BB.....',
        '...RR....RR.....',
      ];
    }
    drawPixelGrid(ctx, heroGrid, heroPal, -7.8 * px, -13 * px + bob * 0.8, px);

    // Weapon in hand (pixel art!)
    ctx.save();
    ctx.translate(22, -26 + bob);
    ctx.rotate(weaponAngle);
    drawWeapon(ctx, w.style || 'runeblade', wElemColor, wRarityColor, 1.0);
    ctx.restore();

    // Shield bubble if shielded or perfect blocking
    if (player.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125,211,252,0.75)';
      ctx.fillStyle = 'rgba(56,189,248,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -40 + bob, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (player.anim && player.anim.kind === 'block_perfect' && now - player.anim.ts < 550) {
      const k = 1 - (now - player.anim.ts) / 550;
      ctx.save();
      ctx.strokeStyle = `rgba(251,191,36,${k})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(22, -40, 32 + (1 - k) * 20, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      drawStarburst(ctx, 44, -40, 26 * k, 8 * k, 8, '#fef08a', k);
      ctx.restore();
    }

    // Stick of Truth WEAPON GLINT RING right on hero's weapon!
    if (flashRing && isSelf && (flashRing.type === 'flash' || flashRing.type === 'double_flash')) {
      const prog = flashRing.progress || 0;
      let ringProg = null;
      let inSweet = false;

      if (flashRing.type === 'flash') {
        ringProg = prog / (flashRing.sweetEnd || 0.85);
        inSweet = prog >= flashRing.sweetStart && prog <= flashRing.sweetEnd;
      } else if (flashRing.windows) {
        const wActive = flashRing.windows.find((win) => !win.resolved);
        if (wActive) {
          const spanStart = wActive === flashRing.windows[0] ? 0 : flashRing.windows[0].end;
          ringProg = Math.max(0, (prog - spanStart) / Math.max(0.05, wActive.end - spanStart));
          inSweet = prog >= wActive.start && prog <= wActive.end;
        }
      }

      if (ringProg !== null) {
        const gx = 32;
        const gy = -58 + bob;
        const targetR = 16;
        const currR = targetR + Math.max(0, (1 - Math.min(1.15, ringProg)) * 56);
        ctx.save();
        // Fixed target ring
        ctx.strokeStyle = inSweet ? '#fef08a' : 'rgba(255,255,255,0.65)';
        ctx.lineWidth = inSweet ? 4 : 2;
        ctx.beginPath();
        ctx.arc(gx, gy, targetR, 0, Math.PI * 2);
        ctx.stroke();
        // Contracting ring
        ctx.strokeStyle = inSweet ? '#fbbf24' : wElemColor;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(gx, gy, currR, 0, Math.PI * 2);
        ctx.stroke();
        if (inSweet) {
          drawStarburst(ctx, gx, gy, 32, 9, 8, '#fef08a', 0.92);
        }
        ctx.restore();
      }
    }

    // Name plate above hero
    ctx.save();
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(-38, -122 + bob, 76, 16);
    ctx.fillStyle = isSelf ? '#fde68a' : '#e7e5e4';
    ctx.fillText(player.name, 0, -110 + bob);
    ctx.restore();

    // Compact diegetic HP + Shield + 5 AP pips anchored right beneath hero
    ctx.save();
    const bw = 72;
    const bx = -bw / 2;
    const by = 11;
    const hpRatio = Math.max(0, Math.min(1, (player.hp || 0) / Math.max(1, player.maxHp || 1)));
    const shRatio = Math.max(0, Math.min(1, (player.shield || 0) / Math.max(1, player.maxHp || 1)));
    const apCount = Math.max(0, Math.min(player.maxMana || 5, Math.round(player.mana || 0)));
    const maxAp = Math.max(1, player.maxMana || 5);

    ctx.fillStyle = 'rgba(10,8,6,0.9)';
    ctx.fillRect(bx - 2, by - 2, bw + 4, 21);
    ctx.strokeStyle = isSelf ? 'rgba(251,191,36,0.82)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(bx - 2, by - 2, bw + 4, 21);

    ctx.fillStyle = '#1f2937';
    ctx.fillRect(bx, by, bw, 10);
    ctx.fillStyle = hpRatio > 0.35 ? '#22c55e' : '#ef4444';
    ctx.fillRect(bx, by, bw * hpRatio, 10);
    if (shRatio > 0) {
      ctx.fillStyle = 'rgba(125,211,252,0.85)';
      ctx.fillRect(bx + bw - bw * shRatio, by, bw * shRatio, 10);
    }
    ctx.font = 'bold 8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${player.hp}/${player.maxHp}`, 0, by + 8);

    // 5 crisp Action Point (AP) pips right under HP
    const gap = 3;
    const pipW = (bw - gap * (maxAp - 1)) / maxAp;
    for (let i = 0; i < maxAp; i++) {
      const px = bx + i * (pipW + gap);
      const py = by + 12;
      const filled = i < apCount;
      ctx.fillStyle = filled ? '#fbbf24' : '#1e293b';
      ctx.fillRect(px, py, pipW, 5);
      if (filled) {
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(px + 1, py + 1, Math.max(2, pipW - 2), 1.5);
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 0.7;
        ctx.strokeRect(px, py, pipW, 5);
      }
    }
    ctx.restore();

    ctx.restore();
  }

  function drawEnemy(ctx, enemy, x, y, scale, now, isTarget = true) {
    if (!enemy) return;
    const t = now * 0.003;
    const bob = enemy.stunned ? Math.sin(now * 0.025) * 4 : Math.sin(t) * 6;
    const weakColor = ELEM_COLORS[enemy.weakElement] || '#fbbf24';

    let offX = 0;
    let hurtFlash = false;
    if (enemy.anim) {
      const age = (now - enemy.anim.ts) / 1000;
      if (enemy.anim.kind === 'hurt' && age < 0.22) {
        offX += Math.sin(age * 45) * 10;
        hurtFlash = age < 0.1;
      } else if (enemy.anim.kind === 'lunge' && age < 0.35) {
        offX -= Math.sin((age / 0.35) * Math.PI) * 75;
      }
    }

    if (enemy.attack) {
      // Lean back during windup, lunge toward flash!
      const p = enemy.attack.progress || 0;
      if (p < 0.62) offX += (p / 0.62) * 28;
      else offX -= ((p - 0.62) / 0.38) * 52;
    }

    ctx.save();
    ctx.translate(x + offX, y);
    const tierScale = enemy.tier === 'boss' ? 1.32 : (enemy.tier === 'elite' ? 1.15 : 1.0);
    ctx.scale(scale * tierScale, scale * tierScale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 58, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Target selection ring (golden when targeted in multi-enemy fights)
    if (isTarget) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253,224,71,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12, 64, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle aura halo matching current Elemental Aura or Weakness
    const auraColor = enemy.aura ? ELEM_COLORS[enemy.aura.element] : weakColor;
    ctx.save();
    const grad = ctx.createRadialGradient(0, -68, 18, 0, -68, 92);
    grad.addColorStop(0, `${auraColor}44`);
    grad.addColorStop(1, `${auraColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -68, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const bodyCol = hurtFlash ? '#fff7ed' : (enemy.frozen ? '#38bdf8' : enemy.color);
    const accCol = hurtFlash ? '#ffffff' : (enemy.frozen ? '#e0f2fe' : enemy.accent);
    const ep = {
      B: bodyCol,
      A: accCol,
      D: hurtFlash ? '#fde68a' : '#261e1a',
      E: '#fef08a',
      W: '#ffffff',
      C: hurtFlash ? '#fff' : '#fbbf24',
      S: '#94a3b8',
      R: '#dc2626',
    };

    if (enemy.archetype === 'dragon') {
      const wingUp = Math.sin(t * 2.2) > 0;
      const dGrid = wingUp ? [
        '...........AAAA.....',
        '..........AABBA.....',
        '....AA...ABBBBA.....',
        '...ABBA.ABBBBBA.....',
        '..BBBBBBBBBBBBA.....',
        '.BBEEBBBBBBBBA......',
        '.BBBBBBBBBBBBA......',
        '..WWBBBAAAAAA.......',
        '....BBBAAAAABA......',
        '....BBBAABBBBA..AA..',
        '....BBBAAAABBB..BA..',
        '...BB..BBBBBBBBBBA..',
        '...BB..BBBB...BB....',
        '..AA...AA..AA.......',
      ] : [
        '....AA..............',
        '...ABBA.............',
        '..BBBBBB.AAAAAA.....',
        '.BBEEBBBBBBBBBA.....',
        '.BBBBBBBBBBBBBA.....',
        '..WWBBBAAAAAAABA....',
        '....BBBAAAAABBBBA...',
        '....BBBAABBBBBBBA...',
        '....BBBAAAABBBBA.AA.',
        '...BB..BBBBBBBBB.BA.',
        '...BB..BBBB...BBBBA.',
        '..AA...AA..AA..BB...',
      ];
      const epx = 6.2;
      drawPixelGrid(ctx, dGrid, ep, -10 * epx, -dGrid.length * epx + 10 + bob, epx);
    } else if (enemy.archetype === 'wraith') {
      const wGrid = [
        '.....BBBBBB.....',
        '...BBBBBBBBBB...',
        '..BBDDDDDDDDBB..',
        '..BBDDEEDDEEDB..',
        '..BBDDDDDDDDBB..',
        '...BBBBBBBBBB...',
        '..BBAAABBAAABB..',
        '.BBBBBBBBBBBBBB.',
        '.BBABBBBBBBBABB.',
        '..BBBBBBBBBBBB..',
        '..BBBBBBBBBBBB..',
        '..BB.BBB..B.BB..',
        '...B..BB....B...',
      ];
      const epx = 6.4;
      drawPixelGrid(ctx, wGrid, ep, -8 * epx, -wGrid.length * epx + 6 + bob, epx);
    } else if (enemy.archetype === 'beast') {
      const bGrid = [
        '...AA...AA........',
        '..ABBA.ABBA.......',
        '..BBBBBBBBBAAA....',
        '.BBEEBBBBBAAAA....',
        '.BBBBBAAAABBBBBA..',
        '.WBBBBABBBBBBBBBAA',
        '..BBBBBBBBBBBBBBBA',
        '...BBBBBBBBBBBB...',
        '...BBB..BB..BBB...',
        '...BB...BB...BB...',
        '..AA...AA...AA....',
      ];
      const epx = 6.2;
      drawPixelGrid(ctx, bGrid, ep, -9 * epx, -bGrid.length * epx + 12 + bob * 0.5, epx);
    } else if (enemy.archetype === 'golem') {
      const gGrid = [
        '.....AAAAAA.....',
        '...AABBBBBBBAA..',
        '..BBBBDDDBBBB...',
        '..BBBEEBBEBBB...',
        '..BBBBBBBBBBB...',
        'AABBBBAAACBBBA..',
        'BBBBBAAACAABBBB.',
        'BBBBBBBBBBBBBBB.',
        'BB.BBBBBBBBB.BB.',
        'DD..BBBBBBB..DD.',
        '....BBB.BBB.....',
        '....DDD.DDD.....',
      ];
      const epx = 6.8;
      drawPixelGrid(ctx, gGrid, ep, -8 * epx, -gGrid.length * epx + 12 + bob * 0.4, epx);
    } else if (enemy.archetype === 'knight') {
      const kGrid = [
        '..A...AAAA...A..',
        '..AA.BBBBBB.AA..',
        '...BBBBBBBBBB...',
        '...BBDDDDDDBB...',
        '...BBDEEDEEBB...',
        '...BBBBBBBBBB...',
        '..AABBCCCCBBAA..',
        '.BBBBBBBBBBBBBB.',
        '.BB.BBBBBBBB.BB.',
        '....BBBBBBBB....',
        '....BBB..BBB....',
        '....DDD..DDD....',
      ];
      const epx = 6.4;
      drawPixelGrid(ctx, kGrid, ep, -8 * epx, -kGrid.length * epx + 12 + bob * 0.5, epx);
      ctx.save();
      ctx.translate(-40, -56 + bob * 0.5);
      ctx.rotate(-0.65);
      drawWeapon(ctx, 'greatsword', accCol, '#fbbf24', 1.15);
      ctx.restore();
    } else {
      // Hollow King Boss (Battleheart crowned pixel boss!)
      const bkGrid = [
        '..C..C..CC..C..C..',
        '..CCCCCCCCCCCCCC..',
        '...BBBBBBBBBBBB...',
        '...BBDDDDDDDDBB...',
        '...BBDDEEDDEEDB...',
        '...BBBBBBBBBBBB...',
        '.CCAAAACCCCAAAACC.',
        '.BBBBBBBBBBBBBBBB.',
        '.BB.BBBRRRRBBB.BB.',
        '....BBBBBBBBBB....',
        '....BBBBBBBBBB....',
        '....BBBB..BBBB....',
        '....DDDD..DDDD....',
      ];
      const epx = 7.0;
      drawPixelGrid(ctx, bkGrid, ep, -9 * epx, -bkGrid.length * epx + 12 + bob * 0.5, epx);
      ctx.save();
      ctx.translate(-52, -62 + bob * 0.5);
      ctx.rotate(-0.65);
      drawWeapon(ctx, 'greatsword', accCol, '#fbbf24', 1.35);
      ctx.restore();
    }

    // Stun stars
    if (enemy.stunned) {
      for (let i = 0; i < 3; i++) {
        const ang = now * 0.008 + (i * Math.PI * 2) / 3;
        drawStarburst(ctx, Math.cos(ang) * 32, -132 + Math.sin(ang) * 9, 9, 3, 5, '#fde047', 1);
      }
    }

    // Enemy attack indicator now lives strictly inside the unified bottom #timing-widget bar (same spot as attack bar!)

    // Clean centered Name + HP bar right above enemy (no scrunched weakness text!)
    ctx.save();
    const ebw = 112;
    const ebx = -ebw / 2;
    const eby = -156 + bob * 0.4;
    const eHpRatio = Math.max(0, Math.min(1, (enemy.hp || 0) / Math.max(1, enemy.maxHp || 1)));
    const weakLabel = (enemy.weakElement || 'pyro').toUpperCase();
    const weakIcons = { pyro: '🔥', cryo: '❄', volt: '⚡', terra: '◆', astral: '✦' };
    const weakIcon = weakIcons[enemy.weakElement] || '✦';

    ctx.fillStyle = 'rgba(12,9,7,0.84)';
    ctx.fillRect(ebx - 2, eby - 16, ebw + 4, 31);
    ctx.strokeStyle = isTarget ? '#fde047' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = isTarget ? 2 : 1.2;
    ctx.strokeRect(ebx - 2, eby - 16, ebw + 4, 31);

    ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isTarget ? '#fef08a' : '#f6eedf';
    const shortName = enemy.name.length > 17 ? enemy.name.slice(0, 16) + '…' : enemy.name;
    ctx.fillText(shortName, 0, eby - 4);

    // HP bar
    ctx.fillStyle = '#291515';
    ctx.fillRect(ebx, eby, ebw, 12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ebx, eby, ebw * eHpRatio, 12);
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${enemy.hp}/${enemy.maxHp}`, 0, eby + 9);

    // Active status chips right under the bar
    const statusTags = [];
    if (enemy.stunned) statusTags.push({ t: 'STUN', c: '#eab308' });
    if (enemy.paralyzed) statusTags.push({ t: `PARA ${enemy.paralyzeTurns || ''}`.trim(), c: '#fde047' });
    if (enemy.frozen) statusTags.push({ t: `FRZ ${enemy.freezeTurns || ''}`.trim(), c: '#7dd3fc' });
    if (enemy.burning) {
      const st = enemy.burnStacks || 1;
      statusTags.push({ t: st > 1 ? `BURN ×${st}` : `BURN ${enemy.burnTurns || ''}`.trim(), c: '#f97316' });
    }
    if (enemy.vuln) statusTags.push({ t: 'VULN', c: '#38bdf8' });
    if (enemy.aura) statusTags.push({ t: enemy.aura.element.toUpperCase(), c: ELEM_COLORS[enemy.aura.element] || '#fbbf24' });
    if (statusTags.length > 0) {
      let sx = ebx;
      ctx.font = 'bold 7.5px Inter, sans-serif';
      for (const st of statusTags.slice(0, 3)) {
        const tw = ctx.measureText(st.t).width + 8;
        ctx.fillStyle = st.c;
        ctx.fillRect(sx, eby + 16, tw, 11);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#111';
        ctx.fillText(st.t, sx + 4, eby + 24.5);
        sx += tw + 3;
      }
    }

    // Crisp Weakness Badge placed cleanly on the SIDE of the enemy character!
    const wx = -96;
    const wy = -88 + bob * 0.4;
    const ww = 42;
    const wh = 34;
    ctx.fillStyle = 'rgba(12,9,7,0.88)';
    ctx.beginPath();
    ctx.roundRect(wx, wy, ww, wh, 7);
    ctx.fill();
    ctx.strokeStyle = weakColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.font = 'bold 7px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d6c8b2';
    ctx.fillText('WEAK', wx + ww / 2, wy + 10);
    ctx.font = '13px Inter, sans-serif';
    ctx.fillText(weakIcon, wx + ww / 2, wy + 24);
    ctx.font = 'bold 6.5px Inter, sans-serif';
    ctx.fillStyle = weakColor;
    ctx.fillText(weakLabel, wx + ww / 2, wy + 31);
    ctx.restore();

    ctx.restore();
  }

  class BattleRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.ambient = [];
      this.floaters = [];
      this.shake = 0;
      this.lastBiome = '';
      this.resize();
      window.addEventListener('resize', () => this.resize());
      if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(canvas.parentElement);
      }
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 960;
      const h = parent.clientHeight || 420;
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * dpr);
      this.canvas.height = Math.floor(h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    addShake(amt) {
      this.shake = Math.min(18, this.shake + amt);
    }

    spawnBurst(targetX, targetY, element = 'pyro', count = 18) {
      const col = ELEM_COLORS[element] || '#fbbf24';
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 240;
        this.particles.push({
          x: targetX + (Math.random() - 0.5) * 30,
          y: targetY + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.45 + Math.random() * 0.4,
          age: 0,
          size: 3 + Math.random() * 5,
          color: i % 3 === 0 ? '#fef3c7' : col,
        });
      }
    }

    spawnFloater(target, text, sub, color, isCrit, isAuto) {
      const pos = this.resolveTargetPos(target);
      this.floaters.push({
        x: pos.x + (Math.random() - 0.5) * 44,
        y: pos.y - (isAuto ? 50 : 88) + (Math.random() - 0.5) * 20,
        text,
        sub: sub || '',
        color: color || '#fff',
        isCrit: Boolean(isCrit),
        isAuto: Boolean(isAuto),
        age: 0,
        life: isAuto ? 0.75 : 1.15,
      });
    }

    hitTestEnemy(offsetX, offsetY) {
      if (!this.enemyHitBoxes) return null;
      for (let i = this.enemyHitBoxes.length - 1; i >= 0; i--) {
        const hb = this.enemyHitBoxes[i];
        const dx = offsetX - hb.x;
        const dy = offsetY - hb.y;
        if (dx * dx + dy * dy <= hb.r * hb.r) return hb.id;
      }
      return null;
    }

    resolveTargetPos(target) {
      const w = this.width || 960;
      const h = this.height || 420;
      if (target === 'enemy') return { x: w * 0.72, y: h * 0.66 };
      if (target === 'party') return { x: w * 0.25, y: h * 0.66 };
      if (this.lastPositions && this.lastPositions[target]) return this.lastPositions[target];
      return { x: w * 0.28, y: h * 0.66 };
    }

    updateAmbient(biomeId, dt) {
      if (this.lastBiome !== biomeId) {
        this.lastBiome = biomeId;
        this.ambient = [];
      }
      while (this.ambient.length < 28) {
        this.ambient.push({
          x: Math.random() * (this.width || 960),
          y: Math.random() * (this.height || 420),
          vx: biomeId === 'frost_sanctum' ? -18 - Math.random() * 22 : (Math.random() - 0.5) * 18,
          vy: biomeId === 'spire_throne' ? -24 - Math.random() * 34 : 14 + Math.random() * 22,
          size: 2 + Math.random() * 3,
          alpha: 0.25 + Math.random() * 0.45,
        });
      }
      for (const a of this.ambient) {
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        if (a.y > this.height + 10) a.y = -10;
        if (a.y < -10) a.y = this.height + 10;
        if (a.x < -10) a.x = this.width + 10;
        if (a.x > this.width + 10) a.x = -10;
      }
    }

    render(state, myId, serverNow, dt) {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      if (!w || !h) return;

      ctx.save();
      if (this.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
        this.shake *= 0.84;
      } else {
        this.shake = 0;
      }

      // Draw painted arena background
      const bgPath = state.biome?.bg || './assets/arena_ashwood.jpg';
      const img = bgImages[bgPath];
      if (img && img.complete && img.naturalWidth > 0) {
        const ir = img.naturalWidth / img.naturalHeight;
        const cr = w / h;
        let dw = w, dh = h, dx = 0, dy = 0;
        if (cr > ir) {
          dh = w / ir;
          dy = (h - dh) * 0.65;
        } else {
          dw = h * ir;
          dx = (w - dw) * 0.5;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle atmospheric vignette
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.52, w * 0.2, w * 0.5, h * 0.52, w * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(10,8,6,0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Ambient biome motes
      const biomeId = state.biome?.id || 'ashwood';
      this.updateAmbient(biomeId, dt);
      for (const a of this.ambient) {
        ctx.fillStyle = biomeId === 'frost_sanctum'
          ? `rgba(224,242,254,${a.alpha})`
          : biomeId === 'spire_throne'
            ? `rgba(251,146,60,${a.alpha})`
            : `rgba(253,224,71,${a.alpha * 0.7})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Party formation positions (responsive for both desktop & portrait iOS)
      const players = state.players || [];
      const isPortrait = w < 640;
      const floorY = isPortrait ? h * 0.76 : h * 0.80;
      const heroScale = isPortrait
        ? Math.max(0.56, Math.min(0.84, w / 460))
        : Math.max(0.75, Math.min(1.08, h / 430));
      const positions = {};

      players.forEach((p, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = isPortrait
          ? w * (0.31 - col * 0.16 - row * 0.13)
          : w * (0.28 - col * 0.11 - row * 0.035);
        const py = floorY - row * (isPortrait ? 52 : 46) + col * (isPortrait ? 18 : 14);
        positions[p.id] = { x: px, y: py };
      });
      this.lastPositions = positions;

      // Sort back-to-front by Y
      const ordered = [...players].sort((a, b) => positions[a.id].y - positions[b.id].y);
      for (const p of ordered) {
        const pos = positions[p.id];
        drawHero(ctx, p, pos.x, pos.y, heroScale, serverNow, p.id === myId);
      }

      // Draw Enemies (supports 1 or 2 enemies cleanly!)
      const livingEnemies = (state.enemies && state.enemies.length > 0
        ? state.enemies
        : (state.enemy ? [state.enemy] : [])).filter((en) => en && en.hp > 0);
      this.enemyHitBoxes = [];
      const selectedId = state.selectedEnemyId || (state.enemy && state.enemy.id);

      if (livingEnemies.length === 1) {
        const en = livingEnemies[0];
        const ex = isPortrait ? w * 0.72 : w * 0.72;
        const ey = floorY - 8;
        this.enemyHitBoxes.push({ id: en.id, x: ex, y: ey - 65 * heroScale, r: 75 * heroScale });
        drawEnemy(ctx, en, ex, ey, heroScale, serverNow, true);
      } else if (livingEnemies.length > 1) {
        const slots = isPortrait
          ? [{ x: w * 0.62, y: floorY - 46 }, { x: w * 0.80, y: floorY + 8 }]
          : [{ x: w * 0.64, y: floorY - 44 }, { x: w * 0.82, y: floorY + 6 }];
        livingEnemies.forEach((en, idx) => {
          const sl = slots[idx] || slots[0];
          const sc = heroScale * 0.86;
          this.enemyHitBoxes.push({ id: en.id, x: sl.x, y: sl.y - 60 * sc, r: 68 * sc });
          drawEnemy(ctx, en, sl.x, sl.y, sc, serverNow, en.id === selectedId);
        });
      }

      // Update & draw particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.age += dt;
        if (pt.age >= pt.life) {
          this.particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 320 * dt;
        const alpha = 1 - pt.age / pt.life;
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating combat text (comic crisp pop!)
      for (let i = this.floaters.length - 1; i >= 0; i--) {
        const f = this.floaters[i];
        f.age += dt;
        if (f.age >= f.life) {
          this.floaters.splice(i, 1);
          continue;
        }
        const k = f.age / f.life;
        const fy = f.y - k * 56;
        const alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        const popScale = k < 0.14 ? 0.7 + (k / 0.14) * 0.55 : 1.0;

        ctx.save();
        ctx.translate(f.x, fy);
        ctx.scale(popScale, popScale);
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';

        ctx.font = f.isCrit
          ? '800 32px Cinzel, serif'
          : f.isAuto
            ? '700 16px Inter, sans-serif'
            : '800 24px Cinzel, serif';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.88)';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);

        if (f.sub) {
          ctx.font = '800 12px Inter, sans-serif';
          ctx.lineWidth = 3;
          ctx.strokeText(f.sub, 0, -24);
          ctx.fillStyle = '#fef08a';
          ctx.fillText(f.sub, 0, -24);
        }
        ctx.restore();
      }

      ctx.restore();
    }
  }

  window.BattleRenderer = BattleRenderer;
})();
