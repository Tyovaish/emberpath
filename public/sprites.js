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

  function drawWeapon(ctx, style, color, rarityColor, lengthScale = 1) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;

    // Hilt
    ctx.fillStyle = '#5c4632';
    ctx.fillRect(-3, -10, 6, 16);
    ctx.fillStyle = rarityColor;
    ctx.fillRect(-9, -11, 18, 4);

    if (style === 'staff') {
      ctx.fillStyle = '#4a3728';
      ctx.fillRect(-2.5, -52 * lengthScale, 5, 62 * lengthScale);
      ctx.beginPath();
      ctx.arc(0, -56 * lengthScale, 8, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = rarityColor;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (style === 'warhammer') {
      ctx.fillStyle = '#4a3728';
      ctx.fillRect(-3, -46 * lengthScale, 6, 52 * lengthScale);
      ctx.fillStyle = '#6c6a66';
      ctx.fillRect(-15, -54 * lengthScale, 30, 17);
      ctx.fillStyle = color;
      ctx.fillRect(-15, -48 * lengthScale, 30, 4);
      ctx.strokeStyle = rarityColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-15, -54 * lengthScale, 30, 17);
    } else if (style === 'scythe') {
      ctx.fillStyle = '#3f352d';
      ctx.fillRect(-2.5, -52 * lengthScale, 5, 60 * lengthScale);
      ctx.beginPath();
      ctx.moveTo(0, -52 * lengthScale);
      ctx.quadraticCurveTo(26, -54 * lengthScale, 32, -28 * lengthScale);
      ctx.quadraticCurveTo(18, -42 * lengthScale, 0, -41 * lengthScale);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (style === 'halberd') {
      ctx.fillStyle = '#4a3728';
      ctx.fillRect(-2.5, -56 * lengthScale, 5, 64 * lengthScale);
      ctx.beginPath();
      ctx.moveTo(0, -68 * lengthScale);
      ctx.lineTo(5, -48 * lengthScale);
      ctx.lineTo(18, -42 * lengthScale);
      ctx.lineTo(5, -33 * lengthScale);
      ctx.lineTo(0, -46 * lengthScale);
      ctx.lineTo(-5, -48 * lengthScale);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    } else if (style === 'twinblades') {
      ctx.beginPath();
      ctx.moveTo(-4, -10);
      ctx.lineTo(-10, -42 * lengthScale);
      ctx.lineTo(0, -34 * lengthScale);
      ctx.lineTo(4, -10);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.lineTo(14, -36 * lengthScale);
      ctx.lineTo(8, -14);
      ctx.closePath();
      ctx.fillStyle = '#fef3c7';
      ctx.fill();
    } else if (style === 'greatsword') {
      ctx.beginPath();
      ctx.moveTo(-6, -10);
      ctx.lineTo(-5, -54 * lengthScale);
      ctx.lineTo(0, -68 * lengthScale);
      ctx.lineTo(5, -54 * lengthScale);
      ctx.lineTo(6, -10);
      ctx.closePath();
      ctx.fillStyle = '#e7e5e4';
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(-2, -55 * lengthScale, 4, 42 * lengthScale);
    } else {
      // runeblade default
      ctx.beginPath();
      ctx.moveTo(-4.5, -10);
      ctx.lineTo(-3.5, -46 * lengthScale);
      ctx.lineTo(0, -58 * lengthScale);
      ctx.lineTo(3.5, -46 * lengthScale);
      ctx.lineTo(4.5, -10);
      ctx.closePath();
      ctx.fillStyle = '#e5e7eb';
      ctx.fill();
      ctx.fillStyle = color;
      ctx.fillRect(-1.8, -46 * lengthScale, 3.6, 34 * lengthScale);
    }
    ctx.restore();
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

    // Flowing Cape
    ctx.save();
    ctx.fillStyle = aRarityColor === '#b5afa6' ? '#3b2b22' : aElemColor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-10, -48 + bob);
    ctx.quadraticCurveTo(-30 - Math.sin(t) * 6, -24, -26 - Math.sin(t + 1) * 7, 2);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Legs / Boots
    ctx.fillStyle = '#29221d';
    ctx.fillRect(-10, -18 + bob * 0.3, 8, 22);
    ctx.fillRect(3, -18 + bob * 0.3, 8, 22);
    ctx.fillStyle = aRarityColor;
    ctx.fillRect(-11, -2, 10, 6);
    ctx.fillRect(2, -2, 10, 6);

    // Torso / Armor (visibly colored by equipped armor rarity & element!)
    ctx.save();
    ctx.fillStyle = '#2f2924';
    ctx.strokeStyle = aRarityColor;
    ctx.lineWidth = a.rarity === 'mythic' || a.rarity === 'epic' ? 2.8 : 2;
    ctx.beginPath();
    ctx.roundRect(-14, -52 + bob, 28, 36, 7);
    ctx.fill();
    ctx.stroke();
    // Elemental chest crest
    ctx.fillStyle = aElemColor;
    ctx.beginPath();
    ctx.moveTo(0, -44 + bob);
    ctx.lineTo(7, -34 + bob);
    ctx.lineTo(0, -25 + bob);
    ctx.lineTo(-7, -34 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Pauldrons (class silhouette)
    ctx.fillStyle = aRarityColor;
    ctx.beginPath();
    ctx.ellipse(-15, -46 + bob, 8, 7, -0.3, 0, Math.PI * 2);
    ctx.ellipse(15, -46 + bob, 8, 7, 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Head
    ctx.fillStyle = '#f2cfb3';
    ctx.beginPath();
    ctx.arc(0, -64 + bob, 12, 0, Math.PI * 2);
    ctx.fill();

    // Class headgear
    if (player.classId === 'ironwarden') {
      ctx.fillStyle = '#44403c';
      ctx.beginPath();
      ctx.arc(0, -67 + bob, 13.5, Math.PI, Math.PI * 2);
      ctx.lineTo(13, -58 + bob);
      ctx.lineTo(4, -58 + bob);
      ctx.lineTo(4, -65 + bob);
      ctx.lineTo(-4, -65 + bob);
      ctx.lineTo(-4, -58 + bob);
      ctx.lineTo(-13, -58 + bob);
      ctx.closePath();
      ctx.fill();
      // Crest plume
      ctx.fillStyle = aElemColor;
      ctx.beginPath();
      ctx.moveTo(-2, -79 + bob);
      ctx.quadraticCurveTo(0, -94 + bob, -14, -84 + bob);
      ctx.lineTo(-4, -77 + bob);
      ctx.closePath();
      ctx.fill();
    } else if (player.classId === 'stormweaver') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-16, -64 + bob);
      ctx.lineTo(-4, -95 + bob);
      ctx.lineTo(17, -64 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = aRarityColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      // Brim
      ctx.beginPath();
      ctx.ellipse(0, -66 + bob, 19, 4.5, -0.05, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Bladecaster spiky hair + headband
      ctx.fillStyle = '#291f1a';
      ctx.beginPath();
      ctx.moveTo(-14, -66 + bob);
      ctx.lineTo(-18, -78 + bob);
      ctx.lineTo(-6, -76 + bob);
      ctx.lineTo(0, -86 + bob);
      ctx.lineTo(8, -77 + bob);
      ctx.lineTo(17, -79 + bob);
      ctx.lineTo(12, -65 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = wElemColor;
      ctx.fillRect(-12, -70 + bob, 24, 4);
    }

    // Determined eyes
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(3, -65 + bob, 3, 3.5);
    ctx.fillRect(-4, -65 + bob, 2.5, 3.5);

    // Weapon in hand
    ctx.save();
    ctx.translate(18, -34 + bob);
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

    const bodyCol = hurtFlash ? '#fff7ed' : enemy.color;
    const accCol = hurtFlash ? '#ffffff' : enemy.accent;

    if (enemy.archetype === 'dragon') {
      // Giant winged dragon silhouette
      ctx.save();
      ctx.fillStyle = bodyCol;
      // Wings
      const wingFlap = Math.sin(t * 1.4) * 14;
      ctx.beginPath();
      ctx.moveTo(12, -88 + bob);
      ctx.lineTo(92, -148 + bob + wingFlap);
      ctx.lineTo(84, -84 + bob + wingFlap * 0.5);
      ctx.lineTo(32, -62 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Tail
      ctx.beginPath();
      ctx.moveTo(28, -28 + bob);
      ctx.quadraticCurveTo(85, -18, 96, -54 + bob);
      ctx.lineTo(86, -42 + bob);
      ctx.quadraticCurveTo(60, -8, 28, -12 + bob);
      ctx.closePath();
      ctx.fill();
      // Body
      ctx.beginPath();
      ctx.ellipse(8, -62 + bob, 42, 48, -0.18, 0, Math.PI * 2);
      ctx.fill();
      // Neck & Head
      ctx.beginPath();
      ctx.moveTo(-20, -82 + bob);
      ctx.quadraticCurveTo(-48, -112 + bob, -56, -98 + bob);
      ctx.lineTo(-78, -94 + bob);
      ctx.lineTo(-68, -76 + bob);
      ctx.lineTo(-30, -68 + bob);
      ctx.closePath();
      ctx.fill();
      // Horns
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.moveTo(-48, -104 + bob);
      ctx.lineTo(-26, -134 + bob);
      ctx.lineTo(-36, -98 + bob);
      ctx.closePath();
      ctx.fill();
      // Eye
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-52, -92 + bob, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (enemy.archetype === 'wraith') {
      // Floating cloaked elemental wraith
      ctx.save();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(0, -132 + bob);
      ctx.quadraticCurveTo(46, -110 + bob, 38, -24 + bob);
      ctx.lineTo(18, -6 + bob);
      ctx.lineTo(0, -24 + bob);
      ctx.lineTo(-18, -4 + bob);
      ctx.lineTo(-36, -24 + bob);
      ctx.quadraticCurveTo(-42, -108 + bob, 0, -132 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      // Glowing eyes & hood void
      ctx.fillStyle = '#0c0a09';
      ctx.beginPath();
      ctx.ellipse(-6, -94 + bob, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.arc(-12, -95 + bob, 4.5, 0, Math.PI * 2);
      ctx.arc(0, -95 + bob, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (enemy.archetype === 'beast') {
      // Lupine cinderfang alpha
      ctx.save();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(8, -48 + bob * 0.6, 52, 28, -0.05, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      ctx.fillRect(-34, -28, 12, 34);
      ctx.fillRect(-12, -26, 12, 32);
      ctx.fillRect(22, -28, 13, 34);
      ctx.fillRect(42, -26, 12, 32);
      // Mane & Head
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.arc(-32, -62 + bob * 0.6, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.moveTo(-42, -82 + bob * 0.6);
      ctx.lineTo(-76, -64 + bob * 0.6);
      ctx.lineTo(-68, -48 + bob * 0.6);
      ctx.lineTo(-34, -50 + bob * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-50, -68 + bob * 0.6, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (enemy.archetype === 'golem') {
      // Hulking runic stone sentinel
      ctx.save();
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = '#292524';
      ctx.lineWidth = 3;
      // Legs
      ctx.fillRect(-30, -34, 22, 42);
      ctx.fillRect(8, -34, 22, 42);
      // Torso boulder
      ctx.beginPath();
      ctx.roundRect(-42, -112 + bob * 0.4, 84, 82, 16);
      ctx.fill();
      ctx.stroke();
      // Rune core
      ctx.fillStyle = accCol;
      ctx.shadowColor = accCol;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(0, -90 + bob * 0.4);
      ctx.lineTo(14, -70 + bob * 0.4);
      ctx.lineTo(0, -50 + bob * 0.4);
      ctx.lineTo(-14, -70 + bob * 0.4);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      // Arms
      ctx.fillStyle = bodyCol;
      ctx.fillRect(-62, -98 + bob * 0.6, 22, 66);
      ctx.fillRect(40, -98 + bob * 0.6, 22, 66);
      // Eyes
      ctx.fillStyle = accCol;
      ctx.fillRect(-16, -104 + bob * 0.4, 10, 5);
      ctx.fillRect(6, -104 + bob * 0.4, 10, 5);
      ctx.restore();
    } else {
      // Armored Knight / Boss King
      ctx.save();
      ctx.fillStyle = '#2c1d1b';
      // Cape
      ctx.beginPath();
      ctx.moveTo(8, -116 + bob * 0.5);
      ctx.lineTo(54, -4);
      ctx.lineTo(-22, -4);
      ctx.closePath();
      ctx.fill();
      // Armor body
      ctx.fillStyle = bodyCol;
      ctx.strokeStyle = accCol;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-28, -104 + bob * 0.5, 56, 72, 10);
      ctx.fill();
      ctx.stroke();
      // Legs
      ctx.fillStyle = '#27272a';
      ctx.fillRect(-20, -34, 16, 42);
      ctx.fillRect(6, -34, 16, 42);
      // Helm + Crown
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.arc(0, -118 + bob * 0.5, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.moveTo(-20, -126 + bob * 0.5);
      ctx.lineTo(-14, -148 + bob * 0.5);
      ctx.lineTo(-4, -132 + bob * 0.5);
      ctx.lineTo(0, -156 + bob * 0.5);
      ctx.lineTo(6, -132 + bob * 0.5);
      ctx.lineTo(16, -148 + bob * 0.5);
      ctx.lineTo(20, -126 + bob * 0.5);
      ctx.closePath();
      ctx.fill();
      // Glowing eyes
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-10, -120 + bob * 0.5, 7, 4);
      ctx.fillRect(2, -120 + bob * 0.5, 7, 4);
      // Giant greatsword
      ctx.save();
      ctx.translate(-34, -76 + bob * 0.5);
      ctx.rotate(-0.65);
      drawWeapon(ctx, 'greatsword', accCol, '#fbbf24', 1.45);
      ctx.restore();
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
