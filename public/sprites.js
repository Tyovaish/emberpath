// Battleheart-Inspired HD 2D Vector Puppet, Equipment & VFX Renderer
(function () {
  'use strict';

  const INK = '#150e0a';

  const ELEM_COLORS = {
    pyro: '#f97316',
    cryo: '#38bdf8',
    volt: '#eab308',
    terra: '#84cc16',
    astral: '#f43f5e',
  };

  const ELEM_LIGHT = {
    pyro: '#fed7aa',
    cryo: '#e0f2fe',
    volt: '#fef9c3',
    terra: '#ecfccb',
    astral: '#ffe4e6',
  };

  const RARITY_COLORS = {
    common: '#b5afa6',
    uncommon: '#4ade80',
    rare: '#38bdf8',
    epic: '#f43f5e',
    mythic: '#fbbf24',
  };

  // 25 Prefix Material Presets + Starter preset so every prefix changes metal & cloth character
  const PREFIX_MATERIALS = {
    "Initiate's": { metalH: 26, metalS: 10, metalL: 54, clothH: 22, clothS: 46, clothL: 36 },
    // Pyro
    Blazing: { metalH: 22, metalS: 72, metalL: 58, clothH: 14, clothS: 78, clothL: 42 },
    Cinderforged: { metalH: 18, metalS: 22, metalL: 32, clothH: 10, clothS: 68, clothL: 30 },
    Solar: { metalH: 43, metalS: 84, metalL: 66, clothH: 34, clothS: 80, clothL: 46 },
    Ember: { metalH: 26, metalS: 58, metalL: 48, clothH: 18, clothS: 72, clothL: 36 },
    Volcanic: { metalH: 8, metalS: 28, metalL: 26, clothH: 4, clothS: 76, clothL: 34 },
    // Cryo
    Glacial: { metalH: 198, metalS: 68, metalL: 72, clothH: 204, clothS: 72, clothL: 44 },
    Rimebound: { metalH: 206, metalS: 34, metalL: 54, clothH: 212, clothS: 56, clothL: 36 },
    Frostfire: { metalH: 224, metalS: 64, metalL: 56, clothH: 252, clothS: 66, clothL: 42 },
    Winter: { metalH: 200, metalS: 22, metalL: 78, clothH: 196, clothS: 52, clothL: 38 },
    Hoarfrost: { metalH: 182, metalS: 56, metalL: 66, clothH: 188, clothS: 64, clothL: 36 },
    // Volt
    Stormforged: { metalH: 216, metalS: 38, metalL: 46, clothH: 46, clothS: 82, clothL: 44 },
    Tempest: { metalH: 248, metalS: 44, metalL: 48, clothH: 262, clothS: 62, clothL: 38 },
    Fulminant: { metalH: 48, metalS: 86, metalL: 62, clothH: 42, clothS: 78, clothL: 40 },
    Thunder: { metalH: 36, metalS: 46, metalL: 42, clothH: 48, clothS: 76, clothL: 36 },
    Voltaic: { metalH: 174, metalS: 52, metalL: 54, clothH: 52, clothS: 84, clothL: 42 },
    // Terra
    Ironbark: { metalH: 30, metalS: 38, metalL: 38, clothH: 96, clothS: 54, clothL: 34 },
    Basalt: { metalH: 210, metalS: 12, metalL: 32, clothH: 82, clothS: 52, clothL: 34 },
    Runestone: { metalH: 150, metalS: 22, metalL: 48, clothH: 142, clothS: 54, clothL: 34 },
    Gilded: { metalH: 44, metalS: 78, metalL: 58, clothH: 112, clothS: 56, clothL: 34 },
    Granite: { metalH: 34, metalS: 14, metalL: 52, clothH: 74, clothS: 48, clothL: 36 },
    // Astral
    Starlit: { metalH: 232, metalS: 48, metalL: 42, clothH: 336, clothS: 72, clothL: 42 },
    Aetherial: { metalH: 286, metalS: 52, metalL: 62, clothH: 298, clothS: 64, clothL: 38 },
    Dawnbreaker: { metalH: 14, metalS: 72, metalL: 64, clothH: 346, clothS: 74, clothL: 44 },
    Sovereign: { metalH: 338, metalS: 54, metalL: 38, clothH: 348, clothS: 72, clothL: 34 },
    Astral: { metalH: 266, metalS: 56, metalL: 46, clothH: 330, clothS: 76, clothL: 40 },
  };

  // 10 Suffix Trim & Gem Presets
  const SUFFIX_ACCENTS = {
    'of the Spire': { trim: '#d9a441', gem: '#fb923c' },
    'of Precision': { trim: '#e2e8f0', gem: '#38bdf8' },
    'of the Cadence': { trim: '#f59e0b', gem: '#2dd4bf' },
    'of Resonance': { trim: '#c084fc', gem: '#f43f5e' },
    'of Ruin': { trim: '#64748b', gem: '#ef4444' },
    'of the Vanguard': { trim: '#eab308', gem: '#4ade80' },
    'of Emberfall': { trim: '#ea580c', gem: '#fde047' },
    'of Siphoning': { trim: '#9f1239', gem: '#fb7185' },
    'of Clarity': { trim: '#bae6fd', gem: '#67e8f9' },
    'of the Crown': { trim: '#fbbf24', gem: '#fef08a' },
  };

  const HAIR_PALETTES = [
    { main: '#4a2e1b', hi: '#784c2e', sh: '#2b190e' },
    { main: '#1e2430', hi: '#3b465c', sh: '#0f131a' },
    { main: '#8c371e', hi: '#bd5233', sh: '#571f0f' },
    { main: '#c89b3c', hi: '#ebd078', sh: '#8c661d' },
    { main: '#cbd5e1', hi: '#f8fafc', sh: '#64748b' },
  ];

  const bgImages = {};
  ['./assets/arena_ashwood.jpg', './assets/arena_frost_sanctum.jpg', './assets/arena_spire_throne.jpg'].forEach((src) => {
    const img = new Image();
    img.src = src;
    bgImages[src] = img;
  });

  // ===== COLOR & SEED HELPERS =====

  function hashString(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function hsl(h, s, l) {
    const hh = ((h % 360) + 360) % 360;
    const ss = Math.max(0, Math.min(100, Math.round(s)));
    const ll = Math.max(4, Math.min(96, Math.round(l)));
    return `hsl(${Math.round(hh)}, ${ss}%, ${ll}%)`;
  }

  function hexToRgb(hex) {
    const clean = String(hex || '#fbbf24').replace('#', '');
    const full = clean.length === 3
      ? clean.split('').map((c) => c + c).join('')
      : clean;
    const num = parseInt(full, 16) || 0xfbbf24;
    return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
  }

  function shadeHex(hex, amt) {
    const { r, g, b } = hexToRgb(hex);
    const adj = (v) => Math.max(0, Math.min(255, Math.round(v + amt)));
    return `rgb(${adj(r)}, ${adj(g)}, ${adj(b)})`;
  }

  function extractPrefix(item) {
    if (item?.prefix) return item.prefix;
    const first = String(item?.name || '').split(' ')[0];
    return PREFIX_MATERIALS[first] ? first : null;
  }

  function extractSuffix(item) {
    if (item?.suffix) return item.suffix;
    const nm = String(item?.name || '');
    const idx = nm.indexOf(' of ');
    return idx !== -1 ? nm.slice(idx + 1).trim() : '';
  }

  const paletteCache = new Map();

  function resolveItemPalette(item) {
    if (!item) {
      return {
        elem: 'pyro',
        elemColor: '#f97316',
        elemLight: '#fed7aa',
        rarityColor: '#b5afa6',
        metal: '#8a94a0',
        metalHi: '#cbd5e1',
        metalDark: '#475569',
        cloth: '#9a3412',
        clothHi: '#c2410c',
        clothDark: '#5c1d0a',
        trim: '#b89152',
        trimHi: '#fde68a',
        gem: '#f97316',
        grip: '#5c3d28',
        glowAlpha: 0.12,
      };
    }

    const key = `${item.id || ''}_${item.name || ''}_${item.element || ''}_${item.rarity || ''}_${item.style || ''}_${item.temper || 0}_${item.visualSeed || 0}`;
    if (paletteCache.has(key)) return paletteCache.get(key);

    const elem = item.element || 'pyro';
    const elemColor = ELEM_COLORS[elem] || '#f97316';
    const elemLight = ELEM_LIGHT[elem] || '#fef3c7';
    const rarity = item.rarity || 'common';
    const rarityColor = RARITY_COLORS[rarity] || '#b5afa6';

    const seedBase = typeof item.visualSeed === 'number'
      ? (item.visualSeed ^ hashString(item.name || item.id || 'gear')) >>> 0
      : hashString(`${item.name || ''}_${item.id || ''}_${elem}_${rarity}`);

    const u1 = (seedBase & 0xff) / 255; // 0..1
    const u2 = ((seedBase >> 8) & 0xff) / 255; // 0..1
    const u3 = ((seedBase >> 16) & 0xff) / 255; // 0..1

    const elemDefaultHues = { pyro: 20, cryo: 199, volt: 46, terra: 88, astral: 344 };
    const baseH = elemDefaultHues[elem] ?? 24;
    const prefixKey = extractPrefix(item);
    const mat = (prefixKey && PREFIX_MATERIALS[prefixKey]) || {
      metalH: baseH,
      metalS: rarity === 'common' ? 14 : 42,
      metalL: 52,
      clothH: baseH,
      clothS: 62,
      clothL: 38,
    };

    // Deterministic per-item hue & lightness offsets so every single drop has a distinct look
    const metalHue = mat.metalH + (u1 - 0.5) * 30;
    const metalSat = Math.max(8, Math.min(88, mat.metalS + (u2 - 0.5) * 22 + (rarity === 'mythic' ? 14 : 0)));
    const metalLit = Math.max(22, Math.min(80, mat.metalL + (u3 - 0.5) * 16));

    const clothHue = mat.clothH + (u2 - 0.5) * 44;
    const clothSat = Math.max(26, Math.min(90, mat.clothS + (u1 - 0.5) * 24));
    const clothLit = Math.max(22, Math.min(56, mat.clothL + (u3 - 0.5) * 14));

    const suffixKey = extractSuffix(item);
    const suf = SUFFIX_ACCENTS[suffixKey];
    const trim = suf
      ? suf.trim
      : (rarity === 'common'
          ? hsl(32 + (u2 - 0.5) * 48, 36 + u1 * 28, 48 + u3 * 14)
          : rarityColor);
    const gem = suf
      ? suf.gem
      : hsl(baseH + (u3 - 0.5) * 46, 84, 58);

    const gripH = 24 + (u1 - 0.5) * 32;
    const grip = hsl(gripH, 34 + u2 * 22, 26 + u3 * 12);

    const glowByRarity = { common: 0.08, uncommon: 0.18, rare: 0.3, epic: 0.45, mythic: 0.65 };
    const glowAlpha = Math.min(0.85, (glowByRarity[rarity] || 0.1) + (item.temper || 0) * 0.08);

    const pal = {
      elem,
      elemColor,
      elemLight,
      rarity,
      rarityColor,
      metal: hsl(metalHue, metalSat, metalLit),
      metalHi: hsl(metalHue - 4, Math.min(94, metalSat + 8), Math.min(93, metalLit + 21)),
      metalDark: hsl(metalHue + 6, Math.max(8, metalSat - 4), Math.max(11, metalLit - 20)),
      cloth: hsl(clothHue, clothSat, clothLit),
      clothHi: hsl(clothHue - 5, Math.min(92, clothSat + 8), Math.min(78, clothLit + 16)),
      clothDark: hsl(clothHue + 6, clothSat, Math.max(10, clothLit - 16)),
      trim,
      trimHi: elemLight,
      gem,
      grip,
      glowAlpha,
      variant: seedBase % 3,
    };

    if (paletteCache.size > 400) paletteCache.clear();
    paletteCache.set(key, pal);
    return pal;
  }

  // ===== VECTOR DRAWING PRIMITIVES =====

  function fillAndInk(ctx, fillStyle, lineWidth = 2.8, strokeStyle = INK) {
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (lineWidth > 0) {
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = strokeStyle;
      ctx.stroke();
    }
  }

  function drawRoundBox(ctx, x, y, w, h, r, fill, lw = 2.8) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    fillAndInk(ctx, fill, lw);
  }

  function drawCircle(ctx, x, y, r, fill, lw = 2.6) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    fillAndInk(ctx, fill, lw);
  }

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

  // ===== 7 BATTLEHEART HD VECTOR WEAPONS =====
  // Pivot (0, 0) is the hand grip center; blade/head extends upward along -Y!

  function drawVectorWeapon(ctx, itemOrStyle, elemColorFallback, rarityColorFallback, scale = 1.0) {
    const item = typeof itemOrStyle === 'object' && itemOrStyle !== null
      ? itemOrStyle
      : { slot: 'weapon', style: itemOrStyle || 'runeblade', element: 'pyro', rarity: 'common' };
    const style = item.style || 'runeblade';
    const pal = item.id || item.name || item.visualSeed
      ? resolveItemPalette(item)
      : {
          ...resolveItemPalette(item),
          elemColor: elemColorFallback || '#f97316',
          rarityColor: rarityColorFallback || '#b5afa6',
          gem: elemColorFallback || '#f97316',
          trim: rarityColorFallback === '#b5afa6' ? '#c59b48' : (rarityColorFallback || '#c59b48'),
        };

    ctx.save();
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Subtle elemental weapon aura for Rare/Epic/Mythic or tempered gear
    if (pal.glowAlpha > 0.16) {
      ctx.save();
      ctx.globalAlpha = pal.glowAlpha * 0.55;
      const g = ctx.createRadialGradient(0, -28, 3, 0, -28, 34);
      g.addColorStop(0, pal.elemColor);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -28, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (style === 'greatsword') {
      // Pommel & long two-hand grip
      drawRoundBox(ctx, -3.2, -1, 6.4, 15, 2.5, pal.grip, 2.4);
      drawCircle(ctx, 0, 15.5, 4.4, pal.trim, 2.4);
      // Massive broad claymore blade
      const bg = ctx.createLinearGradient(-10, -58, 10, -10);
      bg.addColorStop(0, pal.metalHi);
      bg.addColorStop(0.5, pal.metal);
      bg.addColorStop(1, pal.metalDark);
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(9.5, -50);
      ctx.lineTo(8.2, -14);
      ctx.lineTo(10.5, -10);
      ctx.lineTo(7.5, -5);
      ctx.lineTo(-7.5, -5);
      ctx.lineTo(-10.5, -10);
      ctx.lineTo(-8.2, -14);
      ctx.lineTo(-9.5, -50);
      ctx.closePath();
      fillAndInk(ctx, bg, 2.8);
      // Bright bevel highlight on left face
      ctx.beginPath();
      ctx.moveTo(0, -61);
      ctx.lineTo(-6.8, -49);
      ctx.lineTo(-5.8, -9);
      ctx.lineTo(0, -9);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      // Glowing elemental fuller channel
      ctx.beginPath();
      ctx.moveTo(0, -48);
      ctx.lineTo(0, -11);
      ctx.strokeStyle = pal.elemColor;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.strokeStyle = pal.elemLight;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      // Horned crossguard + center gem
      ctx.beginPath();
      ctx.moveTo(-15, -8);
      ctx.quadraticCurveTo(-7, -2, 0, -3);
      ctx.quadraticCurveTo(7, -2, 15, -8);
      ctx.lineTo(12, -12);
      ctx.quadraticCurveTo(0, -7, -12, -12);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.6);
      drawCircle(ctx, 0, -6.5, 3.6, pal.gem, 2.0);
    } else if (style === 'warhammer') {
      // Reinforced long maul haft
      drawRoundBox(ctx, -3, -36, 6, 52, 2.5, pal.grip, 2.5);
      drawCircle(ctx, 0, 16, 4.2, pal.trim, 2.3);
      // Top armor-piercing spike
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.lineTo(4.2, -44);
      ctx.lineTo(-4.2, -44);
      ctx.closePath();
      fillAndInk(ctx, pal.metalHi, 2.5);
      // Heavy chamfered Battleheart warhammer head
      const hg = ctx.createLinearGradient(-18, -45, 18, -24);
      hg.addColorStop(0, pal.metalHi);
      hg.addColorStop(0.55, pal.metal);
      hg.addColorStop(1, pal.metalDark);
      drawRoundBox(ctx, -17, -45, 34, 20, 4, hg, 2.9);
      // Striking face plates
      drawRoundBox(ctx, 13, -47, 6, 24, 2.2, pal.trim, 2.5);
      drawRoundBox(ctx, -19, -47, 6, 24, 2.2, pal.trim, 2.5);
      // Elemental rune core emblem on hammer cheek
      ctx.beginPath();
      ctx.moveTo(0, -41);
      ctx.lineTo(6, -35);
      ctx.lineTo(0, -29);
      ctx.lineTo(-6, -35);
      ctx.closePath();
      fillAndInk(ctx, pal.gem, 2.0);
    } else if (style === 'staff') {
      // Tall arcane spire shaft
      drawRoundBox(ctx, -2.8, -36, 5.6, 56, 2.6, pal.grip, 2.5);
      drawCircle(ctx, 0, 19, 3.8, pal.trim, 2.2);
      // Decorative collar bands
      drawRoundBox(ctx, -5, -36, 10, 5, 2, pal.trim, 2.2);
      // Crescent cradle horns holding the floating crystal
      ctx.beginPath();
      ctx.moveTo(-4, -35);
      ctx.bezierCurveTo(-15, -38, -15, -56, -5, -60);
      ctx.quadraticCurveTo(-9, -51, -7, -43);
      ctx.quadraticCurveTo(-5, -38, 0, -37);
      ctx.quadraticCurveTo(5, -38, 7, -43);
      ctx.quadraticCurveTo(9, -51, 5, -60);
      ctx.bezierCurveTo(15, -56, 15, -38, 4, -35);
      ctx.closePath();
      fillAndInk(ctx, pal.metal, 2.6);
      // Floating faceted elemental crystal orb
      const og = ctx.createRadialGradient(-2.5, -50, 1.5, 0, -48, 9);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.45, pal.elemLight);
      og.addColorStop(1, pal.elemColor);
      ctx.beginPath();
      ctx.moveTo(0, -58);
      ctx.lineTo(7.5, -48);
      ctx.lineTo(0, -39);
      ctx.lineTo(-7.5, -48);
      ctx.closePath();
      fillAndInk(ctx, og, 2.4);
    } else if (style === 'halberd') {
      // Long polearm haft
      drawRoundBox(ctx, -2.6, -46, 5.2, 66, 2.4, pal.grip, 2.4);
      drawCircle(ctx, 0, 20, 3.6, pal.trim, 2.2);
      // Flowing crimson/cloth tassel under head
      ctx.beginPath();
      ctx.moveTo(-3, -29);
      ctx.quadraticCurveTo(-11, -24, -9, -16);
      ctx.lineTo(-4, -19);
      ctx.closePath();
      fillAndInk(ctx, pal.clothHi, 2.0);
      // Rear armor hook (fluke)
      ctx.beginPath();
      ctx.moveTo(-2, -41);
      ctx.quadraticCurveTo(-12, -40, -14, -33);
      ctx.quadraticCurveTo(-8, -35, -2, -35);
      ctx.closePath();
      fillAndInk(ctx, pal.metalDark, 2.4);
      // Broad crescent halberd axe blade (facing right/+X)
      const ag = ctx.createLinearGradient(0, -48, 18, -28);
      ag.addColorStop(0, pal.metalDark);
      ag.addColorStop(0.55, pal.metal);
      ag.addColorStop(1, pal.metalHi);
      ctx.beginPath();
      ctx.moveTo(2, -46);
      ctx.quadraticCurveTo(16, -50, 18, -42);
      ctx.quadraticCurveTo(13, -36, 18, -28);
      ctx.quadraticCurveTo(9, -27, 2, -32);
      ctx.closePath();
      fillAndInk(ctx, ag, 2.7);
      // Glowing edge rune arc
      ctx.beginPath();
      ctx.moveTo(14.5, -43);
      ctx.quadraticCurveTo(11, -36, 14.5, -30);
      ctx.strokeStyle = pal.elemColor;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Tall spear tip spike
      ctx.beginPath();
      ctx.moveTo(0, -65);
      ctx.lineTo(4.8, -45);
      ctx.lineTo(-4.8, -45);
      ctx.closePath();
      fillAndInk(ctx, pal.metalHi, 2.6);
      drawRoundBox(ctx, -5, -46, 10, 5.5, 2, pal.trim, 2.2);
    } else if (style === 'scythe') {
      // Slightly curved reaper snath shaft
      ctx.beginPath();
      ctx.moveTo(-2.5, 20);
      ctx.quadraticCurveTo(2, -10, -1.5, -44);
      ctx.lineTo(3.8, -44);
      ctx.quadraticCurveTo(7.2, -10, 2.8, 20);
      ctx.closePath();
      fillAndInk(ctx, pal.grip, 2.5);
      // Sweeping reaper crescent blade
      const sg = ctx.createLinearGradient(-4, -52, 28, -32);
      sg.addColorStop(0, pal.metalDark);
      sg.addColorStop(0.5, pal.metal);
      sg.addColorStop(1, pal.metalHi);
      ctx.beginPath();
      ctx.moveTo(-5, -49);
      ctx.bezierCurveTo(9, -56, 26, -48, 30, -29);
      ctx.bezierCurveTo(21, -38, 10, -42, -3, -41);
      ctx.closePath();
      fillAndInk(ctx, sg, 2.8);
      // Glowing inner razor edge
      ctx.beginPath();
      ctx.moveTo(1, -42.5);
      ctx.quadraticCurveTo(16, -42, 26.5, -32);
      ctx.strokeStyle = pal.elemColor;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      // Collar + soul gem
      drawRoundBox(ctx, -5.5, -50, 11, 8, 2.5, pal.trim, 2.4);
      drawCircle(ctx, 0, -46, 3.2, pal.gem, 1.9);
    } else if (style === 'twinblades') {
      // Curved duelist sabre/dagger (wielded in BOTH hands on the hero!)
      drawRoundBox(ctx, -2.5, -1, 5, 10, 2, pal.grip, 2.2);
      drawCircle(ctx, 0, 10.5, 3.2, pal.trim, 2.1);
      const tg = ctx.createLinearGradient(-5, -38, 7, -6);
      tg.addColorStop(0, pal.metalHi);
      tg.addColorStop(0.6, pal.metal);
      tg.addColorStop(1, pal.metalDark);
      ctx.beginPath();
      ctx.moveTo(4, -40);
      ctx.quadraticCurveTo(9, -25, 5.5, -6);
      ctx.lineTo(-4.5, -6);
      ctx.quadraticCurveTo(-3.5, -24, 4, -40);
      ctx.closePath();
      fillAndInk(ctx, tg, 2.6);
      ctx.beginPath();
      ctx.moveTo(3.2, -33);
      ctx.quadraticCurveTo(4.2, -20, 1.5, -9);
      ctx.strokeStyle = pal.elemColor;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      // Swept knuckle guard
      ctx.beginPath();
      ctx.moveTo(-8, -6);
      ctx.lineTo(8, -5);
      ctx.quadraticCurveTo(9, 2, 4, 6);
      ctx.lineTo(3, 3);
      ctx.quadraticCurveTo(6, 0, 5, -3);
      ctx.lineTo(-7, -3.5);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.2);
      drawCircle(ctx, 0, -5, 2.5, pal.gem, 1.8);
    } else {
      // Runeblade (iconic Battleheart chunky heroic broadsword!)
      drawRoundBox(ctx, -2.8, -1, 5.6, 12, 2.2, pal.grip, 2.4);
      drawCircle(ctx, 0, 12.5, 3.8, pal.trim, 2.3);
      const rg = ctx.createLinearGradient(-8, -48, 8, -8);
      rg.addColorStop(0, pal.metalHi);
      rg.addColorStop(0.55, pal.metal);
      rg.addColorStop(1, pal.metalDark);
      ctx.beginPath();
      ctx.moveTo(0, -50);
      ctx.lineTo(7.4, -39);
      ctx.lineTo(6.2, -6);
      ctx.lineTo(-6.2, -6);
      ctx.lineTo(-7.4, -39);
      ctx.closePath();
      fillAndInk(ctx, rg, 2.8);
      // Left facet highlight
      ctx.beginPath();
      ctx.moveTo(0, -47);
      ctx.lineTo(-5.2, -38);
      ctx.lineTo(-4.4, -8);
      ctx.lineTo(0, -8);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fill();
      // Glowing rune fuller
      ctx.beginPath();
      ctx.moveTo(0, -37);
      ctx.lineTo(0, -11);
      ctx.strokeStyle = pal.elemColor;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = pal.elemLight;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      // Winged crossguard + center jewel
      ctx.beginPath();
      ctx.moveTo(-12, -8.5);
      ctx.quadraticCurveTo(0, -3, 12, -8.5);
      ctx.lineTo(10, -4);
      ctx.quadraticCurveTo(0, -1, -10, -4);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.5);
      drawCircle(ctx, 0, -5.8, 3.0, pal.gem, 1.9);
    }

    ctx.restore();
  }

  // ===== ARMOR BUST RENDERER (FOR LOOT CARDS & MINI ICONS) =====

  function drawArmorIcon(ctx, item) {
    const pal = resolveItemPalette(item);
    const style = item?.style || 'brigandine';

    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Back cape / mantle silhouette
    ctx.beginPath();
    ctx.moveTo(-14, -14);
    ctx.quadraticCurveTo(-22, 4, -19, 20);
    ctx.quadraticCurveTo(0, 24, 19, 20);
    ctx.quadraticCurveTo(22, 4, 14, -14);
    ctx.closePath();
    fillAndInk(ctx, pal.clothDark, 2.6);

    // Torso / chestplate
    const cg = ctx.createLinearGradient(-14, -14, 14, 16);
    if (style === 'vestments' || style === 'mantle') {
      cg.addColorStop(0, pal.clothHi);
      cg.addColorStop(0.6, pal.cloth);
      cg.addColorStop(1, pal.clothDark);
    } else {
      cg.addColorStop(0, pal.metalHi);
      cg.addColorStop(0.55, pal.metal);
      cg.addColorStop(1, pal.metalDark);
    }

    ctx.beginPath();
    ctx.moveTo(-12, -13);
    ctx.lineTo(12, -13);
    ctx.lineTo(15, 16);
    ctx.quadraticCurveTo(0, 20, -15, 16);
    ctx.closePath();
    fillAndInk(ctx, cg, 2.8);

    // Style-specific chest & shoulder details
    if (style === 'plate') {
      // Heavy riveted pauldrons + knight crest
      drawRoundBox(ctx, -23, -16, 12, 13, 5, pal.metalHi, 2.6);
      drawRoundBox(ctx, 11, -16, 12, 13, 5, pal.metal, 2.6);
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(0, 12);
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 3;
      ctx.stroke();
      // Mini knight greathelm crest on top
      drawRoundBox(ctx, -8, -26, 16, 13, 5, pal.metalHi, 2.5);
      ctx.fillStyle = INK;
      ctx.fillRect(-5, -21, 10, 2.4);
      ctx.fillRect(-1.2, -21, 2.4, 6);
    } else if (style === 'cuirass') {
      // Sculpted pauldrons + center chest jewel + circlet
      drawCircle(ctx, -16, -10, 6.5, pal.trim, 2.5);
      drawCircle(ctx, 16, -10, 6.5, pal.trim, 2.5);
      drawCircle(ctx, 0, -1, 4.2, pal.gem, 2.1);
      ctx.beginPath();
      ctx.moveTo(-9, -19);
      ctx.lineTo(0, -25);
      ctx.lineTo(9, -19);
      ctx.lineTo(6, -15);
      ctx.lineTo(-6, -15);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.3);
    } else if (style === 'vestments') {
      // Robe stole + arcane wizard hat crest
      ctx.beginPath();
      ctx.moveTo(-5, -13);
      ctx.lineTo(-7, 17);
      ctx.lineTo(7, 17);
      ctx.lineTo(5, -13);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.1);
      drawCircle(ctx, 0, -2, 3.6, pal.gem, 1.9);
      // Mini crooked wizard hat top
      ctx.beginPath();
      ctx.moveTo(-13, -15);
      ctx.lineTo(13, -15);
      ctx.lineTo(4, -29);
      ctx.lineTo(-4, -24);
      ctx.closePath();
      fillAndInk(ctx, pal.cloth, 2.4);
    } else if (style === 'carapace') {
      // Spiked monster-scale shoulder horns
      ctx.beginPath();
      ctx.moveTo(-11, -13);
      ctx.lineTo(-24, -23);
      ctx.lineTo(-20, -6);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.4);
      ctx.beginPath();
      ctx.moveTo(11, -13);
      ctx.lineTo(24, -23);
      ctx.lineTo(20, -6);
      ctx.closePath();
      fillAndInk(ctx, pal.trim, 2.4);
      drawCircle(ctx, 0, -1, 4, pal.gem, 2.0);
    } else if (style === 'mantle') {
      // Noble fur/feathered mantle collar + brooch
      drawRoundBox(ctx, -21, -17, 42, 11, 5.5, '#f5efe6', 2.6);
      drawCircle(ctx, 0, -11, 4.2, pal.gem, 2.1);
    } else {
      // Brigandine: studded coat + adventurer scarf
      drawRoundBox(ctx, -18, -15, 9, 10, 4, pal.cloth, 2.4);
      drawRoundBox(ctx, 9, -15, 9, 10, 4, pal.cloth, 2.4);
      drawRoundBox(ctx, -12, -18, 24, 7, 3.5, pal.clothHi, 2.4);
      ctx.fillStyle = pal.trim;
      for (const rx of [-6, 6]) {
        for (const ry of [-4, 4]) {
          ctx.beginPath();
          ctx.arc(rx, ry, 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Belt & buckle
    drawRoundBox(ctx, -14, 7, 28, 5.5, 2, pal.grip, 2.2);
    drawRoundBox(ctx, -4, 6.2, 8, 7, 1.8, pal.trim, 2.0);

    ctx.restore();
  }

  // ===== SHARED MINI LOOT SPRITE GENERATOR (window.ItemSprites) =====

  const iconUrlCache = new Map();

  function drawItemIconToContext(ctx, item, size = 56) {
    if (!item) return;
    const pal = resolveItemPalette(item);
    const half = size / 2;

    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.translate(half, half);

    // Soft elemental/rarity halo
    const rg = ctx.createRadialGradient(0, 0, 2, 0, 0, half * 0.88);
    rg.addColorStop(0, `${pal.elemColor}44`);
    rg.addColorStop(0.65, `${pal.rarityColor}18`);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, half * 0.88, 0, Math.PI * 2);
    ctx.fill();

    if (item.slot === 'armor') {
      const s = size / 56;
      ctx.save();
      ctx.translate(0, 3 * s);
      ctx.scale(s * 0.96, s * 0.96);
      drawArmorIcon(ctx, item);
      ctx.restore();
    } else {
      const s = size / 56;
      const st = item.style || 'runeblade';
      ctx.save();
      if (st === 'twinblades') {
        // Crossed dual blades!
        ctx.save();
        ctx.translate(-4 * s, 6 * s);
        ctx.rotate(-0.62);
        drawVectorWeapon(ctx, item, pal.elemColor, pal.rarityColor, s * 0.82);
        ctx.restore();
        ctx.save();
        ctx.translate(4 * s, 6 * s);
        ctx.rotate(0.62);
        ctx.scale(-1, 1);
        drawVectorWeapon(ctx, item, pal.elemColor, pal.rarityColor, s * 0.82);
        ctx.restore();
      } else {
        const cfg = {
          runeblade: { x: -7, y: 8, rot: 0.72, sc: 0.76 },
          greatsword: { x: -8, y: 10, rot: 0.72, sc: 0.64 },
          warhammer: { x: -7, y: 8, rot: 0.70, sc: 0.68 },
          staff: { x: -6, y: 8, rot: 0.68, sc: 0.64 },
          halberd: { x: -8, y: 10, rot: 0.68, sc: 0.60 },
          scythe: { x: -9, y: 11, rot: 0.56, sc: 0.62 },
        }[st] || { x: -7, y: 8, rot: 0.72, sc: 0.74 };
        ctx.translate(cfg.x * s, cfg.y * s);
        ctx.rotate(cfg.rot);
        drawVectorWeapon(ctx, item, pal.elemColor, pal.rarityColor, s * cfg.sc);
      }
      ctx.restore();
    }

    // Mythic / Epic corner sparkle
    if (item.rarity === 'mythic' || item.rarity === 'epic') {
      drawStarburst(ctx, half * 0.56, -half * 0.56, 5.5, 1.8, 4, pal.rarityColor, 0.95);
    }

    ctx.restore();
  }

  function renderItemDataURL(item, size = 56) {
    if (!item || typeof document === 'undefined') return '';
    const sig = `${item.id || ''}_${item.name || ''}_${item.slot || ''}_${item.style || ''}_${item.element || ''}_${item.rarity || ''}_${item.temper || 0}_${item.visualSeed || 0}_${size}`;
    if (iconUrlCache.has(sig)) return iconUrlCache.get(sig);

    const dpr = 2;
    const c = document.createElement('canvas');
    c.width = size * dpr;
    c.height = size * dpr;
    const cctx = c.getContext('2d');
    cctx.scale(dpr, dpr);
    drawItemIconToContext(cctx, item, size);
    const url = c.toDataURL('image/png');
    if (iconUrlCache.size > 260) iconUrlCache.clear();
    iconUrlCache.set(sig, url);
    return url;
  }

  window.ItemSprites = {
    renderDataURL: renderItemDataURL,
    drawItemIcon: drawItemIconToContext,
    resolveItemPalette,
  };

  // ===== BATTLEHEART ARTICULATED HERO KINEMATICS & RENDERER =====

  function easeOutCubic(x) {
    return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
  }

  function computeHeroPose(player, now, t, wStyle) {
    const alive = player.alive;
    const bob = alive ? Math.sin(t) * 2.4 : 0;

    // Default Battleheart ready pose
    const pose = {
      offX: 0,
      offY: 0,
      hopY: 0,
      torsoLean: 0.03,
      capeFlare: 0,
      frontHandX: 19,
      frontHandY: -28 + bob,
      backHandX: -15,
      backHandY: -27 + bob * 0.9,
      weaponAngle: wStyle === 'staff' ? 0.14 : (wStyle === 'halberd' ? 0.35 : 0.42 + Math.sin(t * 0.8) * 0.05),
      offWeaponAngle: -0.45 - Math.sin(t * 0.8) * 0.05,
      showMainWeapon: true,
      fistGlow: false,
      fistScale: 1.0,
      punchCone: 0,
      swingBlur: 0,
      swingDir: 1,
      castGlow: 0,
      expr: 'normal', // normal | fierce | guard
    };

    // Active Stick of Truth Action Command windup stance!
    if (player.actionCmd) {
      const motion = player.actionCmd.motion || 'slash';
      const pulse = Math.sin(now * 0.018);
      pose.offX += 24;
      pose.capeFlare = 0.45;
      pose.expr = 'fierce';

      if (motion === 'punch') {
        pose.torsoLean = -0.14;
        pose.showMainWeapon = false;
        pose.fistGlow = true;
        pose.fistScale = 1.25;
        pose.frontHandX = -10 + pulse * 2;
        pose.frontHandY = -33 + bob;
        pose.backHandX = 16;
        pose.backHandY = -34 + bob;
      } else if (motion === 'thrust') {
        pose.torsoLean = 0.1;
        pose.frontHandX = -8 + pulse * 2;
        pose.frontHandY = -30 + bob;
        pose.backHandX = 10;
        pose.backHandY = -29 + bob;
        pose.weaponAngle = 1.38;
      } else if (motion === 'cast' || motion === 'support') {
        pose.torsoLean = -0.06;
        pose.frontHandX = 20;
        pose.frontHandY = -38 + bob + pulse * 2;
        pose.weaponAngle = -0.1;
        pose.backHandX = 14;
        pose.backHandY = -34 + bob;
        pose.castGlow = 0.75 + pulse * 0.25;
      } else if (motion === 'slam' || motion === 'heavy_cleave') {
        pose.torsoLean = -0.18;
        pose.frontHandX = -6;
        pose.frontHandY = -48 + bob;
        pose.backHandX = -2;
        pose.backHandY = -44 + bob;
        pose.weaponAngle = -1.85 + pulse * 0.08;
      } else {
        // Sword / twinblades windup behind shoulder
        pose.torsoLean = -0.12;
        pose.frontHandX = 6;
        pose.frontHandY = -44 + bob;
        pose.weaponAngle = -1.45 + pulse * 0.08;
        pose.offWeaponAngle = -1.25 - pulse * 0.08;
      }
      return pose;
    }

    if (!player.anim) return pose;
    const age = (now - player.anim.ts) / 1000;

    if (player.anim.kind === 'block_perfect' || player.anim.kind === 'block_good') {
      if (age < 0.52) {
        const k = 1 - age / 0.52;
        pose.offX -= 7 * k;
        pose.torsoLean = -0.08 * k;
        pose.frontHandX = 22;
        pose.frontHandY = -34 + bob;
        pose.weaponAngle = -0.22;
        pose.expr = 'guard';
      }
      return pose;
    }

    if (player.anim.kind === 'support' && age < 0.56) {
      const k = Math.sin((age / 0.56) * Math.PI);
      pose.hopY = -10 * k;
      pose.frontHandX = 16;
      pose.frontHandY = -48 - 8 * k;
      pose.backHandX = -14;
      pose.backHandY = -46 - 8 * k;
      pose.weaponAngle = -0.08;
      pose.castGlow = k;
      pose.expr = 'fierce';
      return pose;
    }

    if (player.anim.kind === 'attack' && age < 0.48) {
      const u = age / 0.48; // 0..1
      const motion = player.anim.motion || 'slash';
      const step = player.anim.chainStep || 1;
      pose.expr = 'fierce';
      pose.capeFlare = Math.sin(u * Math.PI);

      // Lunge curve: quick dash in (0..0.22), strike hold (0.22..0.62), spring back (0.62..1.0)
      const lunge = u < 0.22
        ? easeOutCubic(u / 0.22)
        : (u < 0.62 ? 1.0 : 1 - easeOutCubic((u - 0.62) / 0.38));
      pose.offX += lunge * (motion === 'cast' ? 28 : 74);

      if (motion === 'punch') {
        // Real boxer punch: coil rear fist -> snap extended elemental punch forward!
        pose.showMainWeapon = false;
        pose.fistGlow = true;
        if (u < 0.18) {
          const p = u / 0.18;
          pose.torsoLean = -0.2 * p;
          pose.frontHandX = 12 - 26 * p;
          pose.frontHandY = -32;
          pose.backHandX = 18;
          pose.backHandY = -34;
          pose.fistScale = 1.15;
        } else if (u < 0.58) {
          const p = easeOutCubic((u - 0.18) / 0.22);
          pose.torsoLean = 0.26 * p;
          pose.frontHandX = -14 + 60 * p;
          pose.frontHandY = -36 - (step % 2 === 0 ? 8 * p : 0);
          pose.backHandX = -14;
          pose.backHandY = -28;
          pose.fistScale = 1.48;
          pose.punchCone = u < 0.48 ? 1 - (u - 0.18) / 0.3 : 0;
        } else {
          const p = (u - 0.58) / 0.42;
          pose.torsoLean = 0.26 * (1 - p);
          pose.frontHandX = 46 - 27 * p;
          pose.frontHandY = -34 + 6 * p;
          pose.fistScale = 1.48 - 0.48 * p;
        }
      } else if (motion === 'thrust') {
        // Halberd two-handed horizontal spear thrust!
        if (u < 0.18) {
          const p = u / 0.18;
          pose.torsoLean = -0.12 * p;
          pose.frontHandX = 14 - 26 * p;
          pose.frontHandY = -30;
          pose.weaponAngle = 1.48;
        } else if (u < 0.62) {
          const p = easeOutCubic(Math.min(1, (u - 0.18) / 0.2));
          pose.torsoLean = 0.22 * p;
          pose.frontHandX = -12 + 54 * p;
          pose.frontHandY = -31;
          pose.backHandX = -2 + 22 * p;
          pose.backHandY = -30;
          pose.weaponAngle = 1.52;
          pose.punchCone = u < 0.46 ? 0.85 : 0;
        } else {
          const p = (u - 0.62) / 0.38;
          pose.torsoLean = 0.22 * (1 - p);
          pose.frontHandX = 42 - 23 * p;
          pose.frontHandY = -30;
          pose.weaponAngle = 1.52 - 1.15 * p;
        }
      } else if (motion === 'slam') {
        // Warhammer high leap + overhead smash!
        pose.hopY = u < 0.42 ? -Math.sin((u / 0.42) * Math.PI) * 28 : 0;
        if (u < 0.28) {
          const p = easeOutCubic(u / 0.28);
          pose.torsoLean = -0.22 * p;
          pose.frontHandX = 10 - 18 * p;
          pose.frontHandY = -32 - 22 * p;
          pose.backHandX = -4;
          pose.backHandY = -48 * p;
          pose.weaponAngle = 0.2 - 2.35 * p;
        } else if (u < 0.62) {
          const p = easeOutCubic(Math.min(1, (u - 0.28) / 0.16));
          pose.torsoLean = -0.22 + 0.48 * p;
          pose.frontHandX = -8 + 38 * p;
          pose.frontHandY = -54 + 36 * p;
          pose.backHandX = -4 + 24 * p;
          pose.backHandY = -44 + 26 * p;
          pose.weaponAngle = -2.15 + 3.68 * p; // Smashes down horizontal-low (+1.53 rad)!
          pose.swingBlur = u < 0.48 ? 1 : 0;
        } else {
          const p = (u - 0.62) / 0.38;
          pose.torsoLean = 0.26 * (1 - p);
          pose.frontHandX = 30 - 11 * p;
          pose.frontHandY = -18 - 10 * p;
          pose.weaponAngle = 1.53 - 1.11 * p;
        }
      } else if (motion === 'cast') {
        // Staff arcane channel + open-palm spell burst
        const k = Math.sin(u * Math.PI);
        pose.hopY = -8 * k;
        pose.torsoLean = 0.12 * k;
        pose.frontHandX = 24 + 8 * k;
        pose.frontHandY = -38 - 6 * k;
        pose.weaponAngle = 0.32 * k;
        pose.backHandX = 28 * k - 10 * (1 - k);
        pose.backHandY = -34;
        pose.castGlow = k;
      } else if (motion === 'flurry') {
        // Twinblades alternating 1-2 dual-hand slash!
        const s1 = u < 0.45 ? Math.sin((u / 0.45) * Math.PI) : 0;
        const s2 = u > 0.22 ? Math.sin(((u - 0.22) / 0.78) * Math.PI) : 0;
        pose.torsoLean = 0.22 * Math.max(s1, s2);
        pose.frontHandX = 16 + 22 * s1;
        pose.frontHandY = -38 + 18 * s1;
        pose.weaponAngle = -1.6 + 3.1 * (u < 0.45 ? easeOutCubic(u / 0.45) : 1 - (u - 0.45) * 0.6);
        pose.backHandX = -10 + 38 * s2;
        pose.backHandY = -38 + 16 * s2;
        pose.offWeaponAngle = -1.5 + 3.0 * Math.max(0, Math.min(1, (u - 0.2) / 0.4));
        pose.swingBlur = Math.max(s1, s2);
      } else {
        // Sword ('slash') & Greatsword/Scythe ('heavy_cleave') true 195° arc!
        const reverse = step % 2 === 0;
        const isHeavy = motion === 'heavy_cleave';
        const startAng = reverse ? 1.55 : (isHeavy ? -2.25 : -1.95);
        const endAng = reverse ? -1.85 : (isHeavy ? 1.62 : 1.48);
        pose.swingDir = reverse ? -1 : 1;

        if (u < 0.16) {
          const p = u / 0.16;
          pose.torsoLean = -0.16 * p;
          pose.frontHandX = 18 - 16 * p;
          pose.frontHandY = reverse ? -20 : (-28 - 18 * p);
          pose.weaponAngle = 0.3 + (startAng - 0.3) * p;
        } else if (u < 0.56) {
          const p = easeOutCubic(Math.min(1, (u - 0.16) / 0.24));
          pose.torsoLean = -0.16 + 0.42 * p;
          pose.frontHandX = 2 + 32 * p;
          pose.frontHandY = reverse ? (-20 - 22 * p) : (-46 + 26 * p);
          if (isHeavy) {
            pose.backHandX = pose.frontHandX - 5;
            pose.backHandY = pose.frontHandY + 3;
          }
          pose.weaponAngle = startAng + (endAng - startAng) * p;
          pose.swingBlur = u < 0.44 ? (1 - (u - 0.16) / 0.28) : 0;
        } else {
          const p = (u - 0.56) / 0.44;
          pose.torsoLean = 0.26 * (1 - p);
          pose.frontHandX = 34 - 15 * p;
          pose.frontHandY = (reverse ? -42 : -20) * (1 - p) + (-28 + bob) * p;
          pose.weaponAngle = endAng + (0.42 - endAng) * easeOutCubic(p);
        }
      }
    }

    return pose;
  }

  function drawHero(ctx, player, x, y, scale, now, isSelf) {
    const w = player.equipped?.weapon || { slot: 'weapon', style: 'runeblade', element: 'pyro', rarity: 'common' };
    const a = player.equipped?.armor || { slot: 'armor', style: 'brigandine', element: 'terra', rarity: 'common' };
    const wPal = resolveItemPalette(w);
    const aPal = resolveItemPalette(a);
    const wStyle = w.style || 'runeblade';
    const aStyle = a.style || (player.classId === 'ironwarden' ? 'plate' : (player.classId === 'stormweaver' ? 'vestments' : 'brigandine'));
    const hair = HAIR_PALETTES[hashString(player.name || player.id) % HAIR_PALETTES.length];

    const alive = player.alive;
    const t = now * 0.0042 + x * 0.015;
    const bob = alive ? Math.sin(t) * 2.4 : 0;
    const pose = computeHeroPose(player, now, t, wStyle);

    ctx.save();
    ctx.translate(x + pose.offX, y + pose.offY);
    if (!alive) {
      ctx.globalAlpha = 0.38;
      ctx.rotate(-0.55);
    }
    ctx.scale(scale, scale);

    // 1. Contact Ground Shadow (shrinks slightly when hero hops!)
    const shadowScale = Math.max(0.68, 1 + pose.hopY * 0.01);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 28 * shadowScale, 8.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Self golden selection ring on arena floor
    if (isSelf && alive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251,191,36,0.62)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 6, 33, 10.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Apply vertical leap/hop offset to the puppet body
    ctx.save();
    ctx.translate(0, pose.hopY);

    // 2. Flowing Battleheart Back Cape
    const capeWave = Math.sin(t * 1.45) * 4 + pose.capeFlare * 16;
    ctx.save();
    const capeGrad = ctx.createLinearGradient(-8, -52, -30 - capeWave, -6);
    capeGrad.addColorStop(0, aPal.clothHi);
    capeGrad.addColorStop(0.55, aPal.cloth);
    capeGrad.addColorStop(1, aPal.clothDark);
    ctx.beginPath();
    ctx.moveTo(-10, -49 + bob);
    ctx.bezierCurveTo(-24 - capeWave * 0.5, -42 + bob, -30 - capeWave, -22, -26 - capeWave, -7);
    ctx.quadraticCurveTo(-14 - capeWave * 0.5, -3, -5, -10);
    ctx.lineTo(6, -46 + bob);
    ctx.closePath();
    fillAndInk(ctx, capeGrad, 3.0);
    // Cape bottom trim stripe
    ctx.beginPath();
    ctx.moveTo(-24 - capeWave * 0.9, -11);
    ctx.quadraticCurveTo(-14 - capeWave * 0.45, -7, -6, -13);
    ctx.strokeStyle = aPal.trim;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 3. Back Arm & Off-Hand (holds 2nd blade for Twinblades or glows during Cast!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-8, -39 + bob);
    ctx.lineTo(pose.backHandX, pose.backHandY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = aPal.clothDark;
    ctx.lineWidth = 4.5;
    ctx.stroke();

    ctx.translate(pose.backHandX, pose.backHandY);
    if (wStyle === 'twinblades' && pose.showMainWeapon) {
      ctx.save();
      ctx.rotate(pose.offWeaponAngle);
      drawVectorWeapon(ctx, w, wPal.elemColor, wPal.rarityColor, 0.92);
      ctx.restore();
    }
    if (pose.castGlow > 0.05) {
      const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, 14);
      cg.addColorStop(0, '#fff');
      cg.addColorStop(0.45, wPal.elemColor);
      cg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCircle(ctx, 0, 0, 5.4, '#f2c79e', 2.6);
    ctx.restore();

    // 4. Stepping Chibi Boots
    const stepShift = pose.offX * 0.08;
    drawRoundBox(ctx, -15 - stepShift * 0.4, -10, 11, 12, 4.5, aPal.grip, 2.8);
    drawRoundBox(ctx, 4 + stepShift * 0.5, -10, 12, 12, 4.5, aPal.grip, 2.8);
    // Boot cuffs
    drawRoundBox(ctx, -15.5 - stepShift * 0.4, -12, 12, 4.5, 2, aPal.trim, 2.2);
    drawRoundBox(ctx, 3.5 + stepShift * 0.5, -12, 13, 4.5, 2, aPal.trim, 2.2);

    // 5. Articulated Torso & Head Group (tilts with pose.torsoLean!)
    ctx.save();
    ctx.translate(0, -14 + bob);
    ctx.rotate(pose.torsoLean);

    // Torso / Armor Body (y: -36 to +4 relative to hip pivot)
    const isClothArmor = aStyle === 'vestments' || aStyle === 'mantle';
    const torsoGrad = ctx.createLinearGradient(-16, -36, 16, 4);
    torsoGrad.addColorStop(0, isClothArmor ? aPal.clothHi : aPal.metalHi);
    torsoGrad.addColorStop(0.55, isClothArmor ? aPal.cloth : aPal.metal);
    torsoGrad.addColorStop(1, isClothArmor ? aPal.clothDark : aPal.metalDark);

    ctx.beginPath();
    ctx.moveTo(-14, -36);
    ctx.lineTo(14, -36);
    ctx.lineTo(16, 3);
    ctx.quadraticCurveTo(0, 7, -16, 3);
    ctx.closePath();
    fillAndInk(ctx, torsoGrad, 3.0);

    // Armor-style chest detailing
    if (aStyle === 'vestments') {
      // Long wizard robe skirt + rune stole
      ctx.beginPath();
      ctx.moveTo(-15, -2);
      ctx.lineTo(15, -2);
      ctx.lineTo(18, 9);
      ctx.quadraticCurveTo(0, 12, -18, 9);
      ctx.closePath();
      fillAndInk(ctx, aPal.cloth, 2.6);
      ctx.beginPath();
      ctx.moveTo(-4.5, -35);
      ctx.lineTo(-6, 9);
      ctx.lineTo(6, 9);
      ctx.lineTo(4.5, -35);
      ctx.closePath();
      fillAndInk(ctx, aPal.trim, 2.0);
      drawCircle(ctx, 0, -21, 3.4, aPal.gem, 1.8);
    } else if (aStyle === 'plate') {
      // Breastplate center ridge + tassets
      ctx.beginPath();
      ctx.moveTo(0, -33);
      ctx.lineTo(0, -5);
      ctx.strokeStyle = aPal.trim;
      ctx.lineWidth = 2.8;
      ctx.stroke();
      drawRoundBox(ctx, -15, -1, 12, 8, 3, aPal.metal, 2.4);
      drawRoundBox(ctx, 3, -1, 12, 8, 3, aPal.metal, 2.4);
    } else if (aStyle === 'cuirass') {
      // Contoured chest crest + radiant center gem
      ctx.beginPath();
      ctx.moveTo(-10, -28);
      ctx.quadraticCurveTo(0, -20, 10, -28);
      ctx.strokeStyle = aPal.trim;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      drawCircle(ctx, 0, -21, 4.0, aPal.gem, 2.0);
    } else if (aStyle === 'carapace') {
      // Layered monster-scale chevrons
      for (const cy of [-25, -17, -9]) {
        ctx.beginPath();
        ctx.moveTo(-11, cy);
        ctx.lineTo(0, cy + 4);
        ctx.lineTo(11, cy);
        ctx.strokeStyle = aPal.trim;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }
    } else if (aStyle === 'mantle') {
      // Noble doublet center seam + gold buttons
      ctx.beginPath();
      ctx.moveTo(0, -32);
      ctx.lineTo(0, 2);
      ctx.strokeStyle = aPal.trim;
      ctx.lineWidth = 2.4;
      ctx.stroke();
    } else {
      // Brigandine: metal studs + cross-strap
      ctx.beginPath();
      ctx.moveTo(-12, -33);
      ctx.lineTo(12, -6);
      ctx.strokeStyle = aPal.grip;
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.fillStyle = aPal.trim;
      for (const sx of [-7, 7]) {
        for (const sy of [-25, -15]) {
          ctx.beginPath();
          ctx.arc(sx, sy, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Heroic Belt & Buckle
    drawRoundBox(ctx, -15.5, -6, 31, 6, 2, aPal.grip, 2.4);
    drawRoundBox(ctx, -4.5, -7, 9, 8, 2, aPal.trim, 2.2);

    // Pauldrons (Shoulders)
    if (aStyle === 'plate') {
      drawRoundBox(ctx, -23, -39, 13, 14, 5.5, aPal.metalHi, 2.8);
      drawRoundBox(ctx, 10, -39, 13, 14, 5.5, aPal.metal, 2.8);
    } else if (aStyle === 'carapace') {
      ctx.beginPath();
      ctx.moveTo(-11, -35);
      ctx.lineTo(-26, -46);
      ctx.lineTo(-20, -27);
      ctx.closePath();
      fillAndInk(ctx, aPal.trim, 2.6);
      ctx.beginPath();
      ctx.moveTo(11, -35);
      ctx.lineTo(26, -46);
      ctx.lineTo(20, -27);
      ctx.closePath();
      fillAndInk(ctx, aPal.trim, 2.6);
    } else if (aStyle === 'mantle') {
      drawRoundBox(ctx, -22, -41, 44, 12, 6, '#f5efe6', 2.8);
      drawCircle(ctx, 0, -35, 4.0, aPal.gem, 2.0);
    } else if (aStyle === 'cuirass') {
      drawCircle(ctx, -16, -33, 6.8, aPal.trim, 2.6);
      drawCircle(ctx, 16, -33, 6.8, aPal.trim, 2.6);
    } else {
      drawRoundBox(ctx, -20, -37, 10, 10, 4.5, aPal.clothHi, 2.5);
      drawRoundBox(ctx, 10, -37, 10, 10, 4.5, aPal.cloth, 2.5);
    }

    // 6. Oversized Battleheart Chibi Head (centered at y = -56 relative to hip)
    ctx.save();
    ctx.translate(0, -56);

    if (aStyle === 'plate') {
      // Battleheart Knight Greathelm + Flowing Top Plume!
      ctx.beginPath();
      ctx.moveTo(-3, -21);
      ctx.bezierCurveTo(-18, -32, -26, -20, -22, -8);
      ctx.quadraticCurveTo(-12, -14, -1, -18);
      ctx.closePath();
      fillAndInk(ctx, aPal.clothHi, 2.6);

      const helmG = ctx.createLinearGradient(-18, -22, 18, 18);
      helmG.addColorStop(0, aPal.metalHi);
      helmG.addColorStop(0.55, aPal.metal);
      helmG.addColorStop(1, aPal.metalDark);
      drawRoundBox(ctx, -19, -20, 38, 37, 15, helmG, 3.1);

      // Brass brow band & visor T-slit with glowing determined eyes!
      drawRoundBox(ctx, -19, -6, 38, 5.5, 2, aPal.trim, 2.3);
      drawRoundBox(ctx, -11, -1, 25, 8, 3.5, '#120c09', 2.0);
      ctx.fillStyle = '#120c09';
      ctx.fillRect(1, 5, 4.5, 10);
      // Glowing Battleheart knight eyes inside visor
      ctx.fillStyle = wPal.elemLight;
      ctx.beginPath();
      ctx.ellipse(-3, 3, 2.6, 1.9, 0, 0, Math.PI * 2);
      ctx.ellipse(8, 3, 2.6, 1.9, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Back hair layer
      ctx.beginPath();
      ctx.arc(-2, -1, 21.5, Math.PI * 0.72, Math.PI * 1.95);
      fillAndInk(ctx, hair.sh, 2.8);

      // Warm cel-shaded chibi face
      const skinG = ctx.createRadialGradient(-4, -5, 3, 0, 0, 22);
      skinG.addColorStop(0, '#fde2c4');
      skinG.addColorStop(0.7, '#f4c79c');
      skinG.addColorStop(1, '#d9a173');
      drawCircle(ctx, 0, 0, 19.5, skinG, 3.1);

      // Subtle warm cheek blush
      ctx.fillStyle = 'rgba(235, 118, 92, 0.28)';
      ctx.beginPath();
      ctx.ellipse(-6, 6, 3.6, 2.1, 0, 0, Math.PI * 2);
      ctx.ellipse(13, 6, 3.2, 2.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive Battleheart oval eyes (shifted slightly right toward enemies!)
      if (aStyle === 'vestments') {
        // Classic Battleheart Mage shadowed upper face + bright glowing arcane eyes!
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, 18.5, Math.PI * 1.02, Math.PI * 1.98);
        ctx.fillStyle = 'rgba(20,14,18,0.62)';
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = wPal.elemLight;
        ctx.shadowColor = wPal.elemColor;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.ellipse(-1.5, 1.5, 3.2, 3.8, 0, 0, Math.PI * 2);
        ctx.ellipse(9.5, 1.5, 3.2, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else {
        // Crisp dark pill eyes with white specular glints
        ctx.fillStyle = '#18100c';
        ctx.beginPath();
        ctx.ellipse(-1.5, 1.5, 2.8, 4.3, 0, 0, Math.PI * 2);
        ctx.ellipse(9.5, 1.5, 2.8, 4.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-2.3, -0.3, 1.25, 0, Math.PI * 2);
        ctx.arc(8.7, -0.3, 1.25, 0, Math.PI * 2);
        ctx.fill();

        if (pose.expr !== 'normal') {
          // Determined angled eyebrows during combat strike/guard!
          ctx.strokeStyle = hair.sh;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(-5.5, -4.5);
          ctx.lineTo(1.5, -2.5);
          ctx.moveTo(13, -4.5);
          ctx.lineTo(6.5, -2.5);
          ctx.stroke();
        }
      }

      // Hair & Headgear per Armor Style!
      if (aStyle === 'vestments') {
        // Tall crooked Battleheart Wizard Hat + golden buckle!
        const hatG = ctx.createLinearGradient(-16, -42, 16, -6);
        hatG.addColorStop(0, aPal.clothHi);
        hatG.addColorStop(0.65, aPal.cloth);
        hatG.addColorStop(1, aPal.clothDark);
        ctx.beginPath();
        ctx.moveTo(-19, -8);
        ctx.quadraticCurveTo(-12, -32, -24, -44);
        ctx.quadraticCurveTo(-4, -40, 17, -9);
        ctx.closePath();
        fillAndInk(ctx, hatG, 2.9);
        // Hat band + buckle
        ctx.beginPath();
        ctx.moveTo(-18, -11);
        ctx.quadraticCurveTo(0, -7, 17, -11);
        ctx.strokeStyle = aPal.trim;
        ctx.lineWidth = 4.5;
        ctx.stroke();
        // Wide curved wizard brim
        ctx.beginPath();
        ctx.moveTo(-27, -7);
        ctx.quadraticCurveTo(0, -14, 27, -6);
        ctx.quadraticCurveTo(0, -2, -27, -7);
        ctx.closePath();
        fillAndInk(ctx, aPal.clothDark, 2.9);
      } else {
        // Swept Battleheart spiky hero hair bangs
        const hg = ctx.createLinearGradient(-16, -24, 14, -4);
        hg.addColorStop(0, hair.hi);
        hg.addColorStop(0.6, hair.main);
        hg.addColorStop(1, hair.sh);
        ctx.beginPath();
        ctx.moveTo(-20, -2);
        ctx.quadraticCurveTo(-22, -19, -7, -23);
        ctx.lineTo(-3, -27);
        ctx.lineTo(3, -22);
        ctx.lineTo(11, -26);
        ctx.lineTo(14, -19);
        ctx.quadraticCurveTo(22, -15, 19, -4);
        ctx.quadraticCurveTo(12, -11, 5, -7);
        ctx.quadraticCurveTo(-1, -12, -7, -6);
        ctx.quadraticCurveTo(-14, -11, -20, -2);
        ctx.closePath();
        fillAndInk(ctx, hg, 2.8);

        if (aStyle === 'brigandine') {
          // Flowing elemental headband + tails!
          ctx.beginPath();
          ctx.moveTo(-19, -11);
          ctx.quadraticCurveTo(-30 - capeWave * 0.4, -16, -33 - capeWave * 0.5, -7);
          ctx.lineTo(-24 - capeWave * 0.3, -4);
          ctx.closePath();
          fillAndInk(ctx, wPal.elemColor, 2.3);
          drawRoundBox(ctx, -19.5, -13.5, 39, 5.5, 2.5, wPal.elemColor, 2.4);
        } else if (aStyle === 'cuirass' || aStyle === 'mantle') {
          // Heroic golden circlet + brow gem
          ctx.beginPath();
          ctx.moveTo(-18, -11);
          ctx.quadraticCurveTo(2, -16, 19, -11);
          ctx.lineTo(18, -7);
          ctx.quadraticCurveTo(2, -11, -18, -7);
          ctx.closePath();
          fillAndInk(ctx, aPal.trim, 2.3);
          drawCircle(ctx, 4, -11, 3.2, aPal.gem, 1.8);
        } else if (aStyle === 'carapace') {
          // Monster-hunter twin brow horns!
          ctx.beginPath();
          ctx.moveTo(-14, -12);
          ctx.quadraticCurveTo(-22, -24, -13, -29);
          ctx.quadraticCurveTo(-12, -19, -8, -13);
          ctx.closePath();
          fillAndInk(ctx, aPal.trim, 2.4);
          ctx.beginPath();
          ctx.moveTo(12, -13);
          ctx.quadraticCurveTo(22, -24, 17, -29);
          ctx.quadraticCurveTo(14, -19, 7, -13);
          ctx.closePath();
          fillAndInk(ctx, aPal.trim, 2.4);
        }
      }
    }
    ctx.restore(); // end head
    ctx.restore(); // end torso/head group

    // 7. Sword Swing Motion Smear / Punch Shock-Cone attached to Hero!
    if (pose.swingBlur > 0.06 && pose.showMainWeapon) {
      ctx.save();
      ctx.translate(10, -32);
      ctx.globalAlpha = Math.min(0.85, pose.swingBlur * 0.9);
      const rOuter = wStyle === 'greatsword' || wStyle === 'scythe' || wStyle === 'halberd' ? 66 : 52;
      const startA = pose.swingDir > 0 ? -1.85 : 1.45;
      const endA = pose.weaponAngle - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(0, 0, rOuter, startA, endA, pose.swingDir < 0);
      ctx.arc(0, 0, rOuter * 0.48, endA, startA, pose.swingDir > 0);
      ctx.closePath();
      const sg = ctx.createRadialGradient(0, 0, rOuter * 0.35, 0, 0, rOuter);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.65, `${wPal.elemColor}88`);
      sg.addColorStop(1, wPal.elemLight);
      ctx.fillStyle = sg;
      ctx.fill();
      ctx.restore();
    }

    // 8. Front Arm, Hand / Punching Fist & Equipped Weapon!
    ctx.save();
    // Arm segment from front shoulder (-2, -40) to frontHand
    ctx.beginPath();
    ctx.moveTo(-2, -39 + bob);
    ctx.lineTo(pose.frontHandX, pose.frontHandY);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 10.5;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.strokeStyle = isClothArmor ? aPal.cloth : aPal.metal;
    ctx.lineWidth = 5.2;
    ctx.stroke();

    ctx.translate(pose.frontHandX, pose.frontHandY);

    if (pose.showMainWeapon) {
      ctx.save();
      ctx.rotate(pose.weaponAngle);
      drawVectorWeapon(ctx, w, wPal.elemColor, wPal.rarityColor, 1.0);
      ctx.restore();
    }

    // Punching Fist / Front Hand
    if (pose.fistGlow) {
      // Glowing elemental brawler aura around extended fist!
      ctx.save();
      ctx.scale(pose.fistScale, pose.fistScale);
      const fg = ctx.createRadialGradient(0, 0, 2, 0, 0, 17);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.45, wPal.elemColor);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(2, 0, 17, 0, Math.PI * 2);
      ctx.fill();

      if (pose.punchCone > 0.05) {
        ctx.globalAlpha = pose.punchCone * 0.85;
        ctx.strokeStyle = wPal.elemLight;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(6, 0, 15, -0.85, 0.85);
        ctx.stroke();
        ctx.strokeStyle = wPal.elemColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(13, 0, 21, -0.65, 0.65);
        ctx.stroke();
      }

      // Chunky Battleheart armored/wrapped punching fist with knuckle ridges
      drawRoundBox(ctx, -6, -6.5, 14, 13, 5.5, '#f4c79c', 2.8);
      drawRoundBox(ctx, -6, -6.5, 7, 13, 3.5, aPal.trim, 2.2);
      ctx.restore();
    } else {
      drawCircle(ctx, 0, 0, 5.8, '#f4c79c', 2.7);
    }
    ctx.restore();

    ctx.restore(); // end hopY puppet wrapper

    // 9. Shield Bubble & Perfect Block Parry Arc
    if (player.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125,211,252,0.8)';
      ctx.fillStyle = 'rgba(56,189,248,0.13)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -44 + bob, 45, 0, Math.PI * 2);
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
      ctx.arc(24, -42, 32 + (1 - k) * 20, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();
      drawStarburst(ctx, 46, -42, 26 * k, 8 * k, 8, '#fef08a', k);
      ctx.restore();
    }

    // 10. Name Plate Above Hero
    ctx.save();
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,8,6,0.78)';
    ctx.beginPath();
    ctx.roundRect(-40, -118 + bob, 80, 17, 5);
    ctx.fill();
    ctx.strokeStyle = isSelf ? 'rgba(251,191,36,0.6)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = isSelf ? '#fde68a' : '#f5efe6';
    ctx.fillText(player.name, 0, -106 + bob);
    ctx.restore();

    // 11. Diegetic HP + Shield + 5 AP Pips Beneath Hero
    ctx.save();
    const bw = 72;
    const bx = -bw / 2;
    const by = 12;
    const hpRatio = Math.max(0, Math.min(1, (player.hp || 0) / Math.max(1, player.maxHp || 1)));
    const shRatio = Math.max(0, Math.min(1, (player.shield || 0) / Math.max(1, player.maxHp || 1)));
    const apCount = Math.max(0, Math.min(player.maxMana || 5, Math.round(player.mana || 0)));
    const maxAp = Math.max(1, player.maxMana || 5);

    ctx.fillStyle = 'rgba(10,8,6,0.9)';
    ctx.beginPath();
    ctx.roundRect(bx - 2, by - 2, bw + 4, 21, 4);
    ctx.fill();
    ctx.strokeStyle = isSelf ? 'rgba(251,191,36,0.85)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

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

  // ===== 6 BATTLEHEART HD VECTOR MONSTER ARCHETYPES =====

  function drawEnemy(ctx, enemy, x, y, scale, now, isTarget = true) {
    if (!enemy) return;
    const t = now * 0.0032;
    const bob = enemy.stunned ? Math.sin(now * 0.025) * 4 : Math.sin(t) * 5;
    const weakColor = ELEM_COLORS[enemy.weakElement] || '#fbbf24';

    let offX = 0;
    let hurtFlash = false;
    let swingPhase = 0; // -1..0 windup, 0..1 strike!

    if (enemy.anim) {
      const age = (now - enemy.anim.ts) / 1000;
      if (enemy.anim.kind === 'hurt' && age < 0.24) {
        offX += Math.sin(age * 46) * 10;
        hurtFlash = age < 0.11;
      } else if (enemy.anim.kind === 'lunge' && age < 0.42) {
        const u = age / 0.42;
        const k = Math.sin(u * Math.PI);
        offX -= k * 82;
        swingPhase = u < 0.45 ? easeOutCubic(u / 0.45) : 1 - (u - 0.45) / 0.55;
      }
    }

    if (enemy.attack) {
      const p = enemy.attack.progress || 0;
      if (p < 0.62) {
        const w = p / 0.62;
        offX += w * 26;
        swingPhase = -w;
      } else {
        const s = (p - 0.62) / 0.38;
        offX -= s * 54;
        swingPhase = s * 0.85;
      }
    }

    ctx.save();
    ctx.translate(x + offX, y);
    const tierScale = enemy.tier === 'boss' ? 1.28 : (enemy.tier === 'elite' ? 1.14 : 1.0);
    ctx.scale(scale * tierScale, scale * tierScale);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 58, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Target selection ring
    if (isTarget) {
      ctx.save();
      ctx.strokeStyle = 'rgba(253,224,71,0.82)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 12, 65, 19, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle Elemental Aura Halo
    const auraColor = enemy.aura ? ELEM_COLORS[enemy.aura.element] : weakColor;
    ctx.save();
    const grad = ctx.createRadialGradient(0, -68, 16, 0, -68, 94);
    grad.addColorStop(0, `${auraColor}44`);
    grad.addColorStop(1, `${auraColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, -68, 94, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const bodyCol = hurtFlash ? '#fff7ed' : (enemy.frozen ? '#38bdf8' : (enemy.color || '#65a30d'));
    const bodyHi = hurtFlash ? '#ffffff' : shadeHex(bodyCol, 38);
    const bodyDark = hurtFlash ? '#fed7aa' : shadeHex(bodyCol, -44);
    const accCol = hurtFlash ? '#ffffff' : (enemy.frozen ? '#e0f2fe' : (enemy.accent || '#fbbf24'));

    const arch = enemy.archetype || 'golem';

    if (arch === 'golem') {
      // Hulking Runic Stone/Basalt Golem with Articulated Punching Stone Fists!
      drawRoundBox(ctx, -28, -22, 20, 28, 7, bodyDark, 3.2);
      drawRoundBox(ctx, 8, -22, 20, 28, 7, bodyDark, 3.2);

      // Back stone fist
      drawRoundBox(ctx, 26, -54 + bob * 0.6, 22, 26, 8, bodyCol, 3.2);

      // Craggy torso boulder + glowing rune core
      const gg = ctx.createLinearGradient(-38, -96, 36, -18);
      gg.addColorStop(0, bodyHi);
      gg.addColorStop(0.55, bodyCol);
      gg.addColorStop(1, bodyDark);
      ctx.beginPath();
      ctx.moveTo(-36, -82 + bob * 0.5);
      ctx.lineTo(-18, -100 + bob * 0.5);
      ctx.lineTo(22, -98 + bob * 0.5);
      ctx.lineTo(38, -76 + bob * 0.5);
      ctx.lineTo(28, -20);
      ctx.lineTo(-28, -20);
      ctx.closePath();
      fillAndInk(ctx, gg, 3.4);

      // Glowing elemental rune core + cracks
      ctx.save();
      ctx.shadowColor = accCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(0, -72 + bob * 0.5);
      ctx.lineTo(11, -58 + bob * 0.5);
      ctx.lineTo(0, -44 + bob * 0.5);
      ctx.lineTo(-11, -58 + bob * 0.5);
      ctx.closePath();
      fillAndInk(ctx, accCol, 2.2);
      ctx.restore();

      // Sunken stone head + fierce glowing eyes
      drawRoundBox(ctx, -22, -116 + bob * 0.6, 40, 26, 9, bodyHi, 3.2);
      ctx.fillStyle = '#18100c';
      ctx.fillRect(-17, -106 + bob * 0.6, 26, 7);
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(-11, -102.5 + bob * 0.6, 3, 0, Math.PI * 2);
      ctx.arc(2, -102.5 + bob * 0.6, 3, 0, Math.PI * 2);
      ctx.fill();

      // Articulated Front Quake Fist (winds right on negative swingPhase, punches left on positive!)
      const fistX = -38 - swingPhase * 42;
      const fistY = -52 + bob * 0.5 - (swingPhase < 0 ? swingPhase * 12 : 0);
      drawRoundBox(ctx, -44, -92 + bob * 0.5, 22, 20, 7, accCol, 3.0); // Shoulder crystal/moss pad
      drawRoundBox(ctx, fistX - 15, fistY - 15, 30, 30, 10, bodyHi, 3.4);
      if (swingPhase > 0.25) {
        ctx.strokeStyle = accCol;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(fistX - 16, fistY, 22, Math.PI * 0.65, Math.PI * 1.35);
        ctx.stroke();
      }
    } else if (arch === 'beast') {
      // Ferocious Dire Wolf / Cinderfang Alpha facing left!
      const pounceY = swingPhase > 0 ? -swingPhase * 18 : 0;
      ctx.save();
      ctx.translate(0, pounceY);

      // Jagged flaming tail
      ctx.beginPath();
      ctx.moveTo(34, -46 + bob * 0.4);
      ctx.quadraticCurveTo(62, -72 + Math.sin(t * 2) * 8, 54, -36);
      ctx.quadraticCurveTo(44, -32, 32, -36);
      ctx.closePath();
      fillAndInk(ctx, accCol, 3.0);

      // Hind & fore legs
      drawRoundBox(ctx, 18, -28, 15, 32, 6, bodyDark, 3.0);
      drawRoundBox(ctx, -28 - swingPhase * 18, -26, 14, 30, 6, bodyCol, 3.0);
      drawRoundBox(ctx, -12 - swingPhase * 10, -24, 14, 28, 6, bodyDark, 3.0);

      // Muscular torso + thick spiky mane
      const bg = ctx.createLinearGradient(-34, -76, 38, -22);
      bg.addColorStop(0, bodyHi);
      bg.addColorStop(0.6, bodyCol);
      bg.addColorStop(1, bodyDark);
      ctx.beginPath();
      ctx.ellipse(6, -46 + bob * 0.4, 38, 23, -0.1, 0, Math.PI * 2);
      fillAndInk(ctx, bg, 3.2);

      // Spiky elemental mane Ruff
      ctx.beginPath();
      ctx.moveTo(-28, -66 + bob * 0.5);
      ctx.lineTo(-10, -88 + bob * 0.5);
      ctx.lineTo(-2, -74 + bob * 0.5);
      ctx.lineTo(14, -84 + bob * 0.5);
      ctx.lineTo(16, -64 + bob * 0.5);
      ctx.quadraticCurveTo(-8, -36, -28, -42);
      ctx.closePath();
      fillAndInk(ctx, accCol, 3.0);

      // Snarling Wolf Head, Ears & Fangs (facing left)
      ctx.save();
      ctx.translate(-30 - swingPhase * 12, -62 + bob * 0.5);
      // Ears
      ctx.beginPath();
      ctx.moveTo(-2, -14);
      ctx.lineTo(6, -34);
      ctx.lineTo(14, -14);
      ctx.closePath();
      fillAndInk(ctx, bodyCol, 2.8);
      // Snout & skull
      ctx.beginPath();
      ctx.moveTo(16, -16);
      ctx.lineTo(-26, -6);
      ctx.lineTo(-22, 7);
      ctx.lineTo(14, 12);
      ctx.closePath();
      fillAndInk(ctx, bodyHi, 3.1);
      // White fangs
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-20, 6);
      ctx.lineTo(-17, 14);
      ctx.lineTo(-13, 6);
      ctx.moveTo(-10, 7);
      ctx.lineTo(-7, 13);
      ctx.lineTo(-4, 7);
      ctx.fill();
      // Glowing predator eye
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(-4, -5, 4.2, 2.8, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    } else if (arch === 'wraith') {
      // Floating Hooded Battleheart Lich / Elemental Revenant!
      const floatY = bob * 1.3;
      ctx.save();
      ctx.translate(0, floatY);

      // Tattered floating robe tails
      const wg = ctx.createLinearGradient(0, -108, 0, -4);
      wg.addColorStop(0, bodyHi);
      wg.addColorStop(0.55, bodyCol);
      wg.addColorStop(1, bodyDark);
      ctx.beginPath();
      ctx.moveTo(-22, -84);
      ctx.lineTo(22, -84);
      ctx.lineTo(32, -12);
      ctx.lineTo(18, -24);
      ctx.lineTo(6, -6);
      ctx.lineTo(-6, -22);
      ctx.lineTo(-20, -6);
      ctx.lineTo(-32, -18);
      ctx.closePath();
      fillAndInk(ctx, wg, 3.1);

      // Arcane rune mantle
      ctx.beginPath();
      ctx.moveTo(-28, -82);
      ctx.quadraticCurveTo(0, -62, 28, -82);
      ctx.lineTo(20, -92);
      ctx.lineTo(-20, -92);
      ctx.closePath();
      fillAndInk(ctx, accCol, 2.8);

      // Deep cowl hood + void face + glowing spectral eyes
      ctx.beginPath();
      ctx.moveTo(-24, -84);
      ctx.quadraticCurveTo(-26, -122, 4, -126);
      ctx.quadraticCurveTo(26, -114, 24, -84);
      ctx.closePath();
      fillAndInk(ctx, bodyHi, 3.1);
      drawCircle(ctx, -3, -98, 15, '#120b10', 2.4);
      ctx.fillStyle = accCol;
      ctx.shadowColor = accCol;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.ellipse(-10, -98, 3.6, 2.6, -0.15, 0, Math.PI * 2);
      ctx.ellipse(2, -98, 3.6, 2.6, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Floating spectral clawed hands + channeling orb
      const handX = -34 - swingPhase * 28;
      drawCircle(ctx, handX, -64, 8, bodyDark, 2.6);
      const orbG = ctx.createRadialGradient(handX - 6, -68, 2, handX - 6, -68, 14);
      orbG.addColorStop(0, '#ffffff');
      orbG.addColorStop(0.5, accCol);
      orbG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = orbG;
      ctx.beginPath();
      ctx.arc(handX - 6, -68, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    } else if (arch === 'dragon') {
      // Scaled Wyrm / Spire Dragon with Articulated Flapping Bat-Wings!
      const flap = Math.sin(t * 2.3);
      ctx.save();
      ctx.translate(0, bob * 0.9);

      // Coiled spiked tail
      ctx.beginPath();
      ctx.moveTo(24, -30);
      ctx.bezierCurveTo(64, -22, 68, -58, 46, -66);
      ctx.bezierCurveTo(56, -50, 48, -36, 22, -44);
      ctx.closePath();
      fillAndInk(ctx, bodyDark, 3.0);

      // Articulated Bat Wing
      const wingTipY = -126 + flap * 26;
      ctx.beginPath();
      ctx.moveTo(6, -74);
      ctx.quadraticCurveTo(22, wingTipY - 12, 56, wingTipY);
      ctx.quadraticCurveTo(42, -88, 52, -68);
      ctx.quadraticCurveTo(32, -74, 24, -56);
      ctx.closePath();
      fillAndInk(ctx, accCol, 3.1);

      // Dragon legs & armored belly
      drawRoundBox(ctx, -20, -26, 16, 28, 6, bodyDark, 3.0);
      drawRoundBox(ctx, 8, -26, 18, 28, 6, bodyCol, 3.0);

      const dg = ctx.createLinearGradient(-32, -92, 34, -20);
      dg.addColorStop(0, bodyHi);
      dg.addColorStop(0.6, bodyCol);
      dg.addColorStop(1, bodyDark);
      ctx.beginPath();
      ctx.ellipse(0, -56, 32, 34, 0.15, 0, Math.PI * 2);
      fillAndInk(ctx, dg, 3.3);

      // Ribbed golden/accent chest scales
      for (let i = 0; i < 4; i++) {
        drawRoundBox(ctx, -24 + i * 1.5, -72 + i * 11, 20, 7, 3, accCol, 2.0);
      }

      // Horned Dragon Head & Breath Glow (facing left)
      ctx.save();
      ctx.translate(-24 - swingPhase * 18, -94);
      // Swept horns
      ctx.beginPath();
      ctx.moveTo(6, -12);
      ctx.quadraticCurveTo(26, -28, 34, -18);
      ctx.quadraticCurveTo(18, -14, 10, -4);
      ctx.closePath();
      fillAndInk(ctx, accCol, 2.8);
      // Snout
      ctx.beginPath();
      ctx.moveTo(16, -14);
      ctx.lineTo(-30, -4);
      ctx.lineTo(-26, 9);
      ctx.lineTo(14, 12);
      ctx.closePath();
      fillAndInk(ctx, bodyHi, 3.2);
      // Glowing maw fire/frost when winding up or lunging!
      if (Math.abs(swingPhase) > 0.15) {
        const mg = ctx.createRadialGradient(-28, 4, 2, -28, 4, 20);
        mg.addColorStop(0, '#fff');
        mg.addColorStop(0.5, accCol);
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mg;
        ctx.beginPath();
        ctx.arc(-28, 4, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(-6, -4, 4.4, 3.0, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    } else {
      // Dark Knight ('knight') & Hollow Crown Sovereign ('boss_king') with Articulated Greatsword Swing!
      const isKing = arch === 'boss_king';

      // Billowing dark war-cape behind right side
      ctx.beginPath();
      ctx.moveTo(10, -88 + bob * 0.5);
      ctx.quadraticCurveTo(44, -68 + bob, 48, -10);
      ctx.quadraticCurveTo(24, -4, 6, -16);
      ctx.closePath();
      fillAndInk(ctx, isKing ? '#4c0519' : bodyDark, 3.1);

      // Armored sabatons
      drawRoundBox(ctx, -22, -22, 16, 26, 5, bodyDark, 3.0);
      drawRoundBox(ctx, 6, -22, 16, 26, 5, bodyDark, 3.0);

      // Towering plate cuirass
      const kg = ctx.createLinearGradient(-28, -90, 28, -16);
      kg.addColorStop(0, bodyHi);
      kg.addColorStop(0.55, bodyCol);
      kg.addColorStop(1, bodyDark);
      ctx.beginPath();
      ctx.moveTo(-26, -86 + bob * 0.5);
      ctx.lineTo(26, -86 + bob * 0.5);
      ctx.lineTo(22, -18);
      ctx.lineTo(-22, -18);
      ctx.closePath();
      fillAndInk(ctx, kg, 3.3);

      // Chest emblem & belt
      drawRoundBox(ctx, -23, -32, 46, 8, 2.5, '#1c1512', 2.4);
      drawCircle(ctx, 0, -60 + bob * 0.5, isKing ? 7 : 5, accCol, 2.4);

      // Spiked Pauldrons
      drawRoundBox(ctx, -36, -92 + bob * 0.5, 18, 18, 6, accCol, 3.0);
      drawRoundBox(ctx, 18, -92 + bob * 0.5, 18, 18, 6, accCol, 3.0);

      // Horned Helm or Levitating Hollow Crown!
      ctx.save();
      ctx.translate(0, -106 + bob * 0.6);
      drawRoundBox(ctx, -20, -18, 40, 34, 12, bodyHi, 3.2);
      drawRoundBox(ctx, -16, -5, 26, 8, 3, '#120a08', 2.0);
      ctx.fillStyle = accCol;
      ctx.beginPath();
      ctx.arc(-9, -1, 2.8, 0, Math.PI * 2);
      ctx.arc(2, -1, 2.8, 0, Math.PI * 2);
      ctx.fill();

      if (isKing) {
        // Levitating jagged golden crown!
        ctx.beginPath();
        ctx.moveTo(-18, -22);
        ctx.lineTo(-16, -38);
        ctx.lineTo(-7, -28);
        ctx.lineTo(0, -42);
        ctx.lineTo(7, -28);
        ctx.lineTo(16, -38);
        ctx.lineTo(18, -22);
        ctx.closePath();
        fillAndInk(ctx, '#fbbf24', 2.8);
      } else {
        // Swept Valkyrie / Templar horns
        ctx.beginPath();
        ctx.moveTo(-16, -12);
        ctx.quadraticCurveTo(-30, -28, -20, -36);
        ctx.quadraticCurveTo(-16, -22, -10, -16);
        ctx.closePath();
        fillAndInk(ctx, accCol, 2.6);
        ctx.beginPath();
        ctx.moveTo(16, -12);
        ctx.quadraticCurveTo(30, -28, 20, -36);
        ctx.quadraticCurveTo(16, -22, 10, -16);
        ctx.closePath();
        fillAndInk(ctx, accCol, 2.6);
      }
      ctx.restore();

      // Articulated Sword Arm swinging toward the party (-X direction)!
      const swordAngle = -0.55 + (swingPhase < 0 ? -swingPhase * 1.15 : -swingPhase * 1.65);
      const handX = -28 - Math.max(0, swingPhase) * 20;
      const handY = -60 + bob * 0.5 + Math.max(0, swingPhase) * 16;
      ctx.save();
      ctx.translate(handX, handY);
      ctx.rotate(swordAngle);
      drawVectorWeapon(
        ctx,
        { slot: 'weapon', style: 'greatsword', element: enemy.weakElement || 'pyro', rarity: isKing ? 'mythic' : 'epic', visualSeed: isKing ? 777 : 333 },
        accCol,
        '#fbbf24',
        isKing ? 1.28 : 1.08
      );
      drawCircle(ctx, 0, 0, 7, bodyDark, 2.8);
      ctx.restore();
    }

    // Stun stars
    if (enemy.stunned) {
      for (let i = 0; i < 3; i++) {
        const ang = now * 0.008 + (i * Math.PI * 2) / 3;
        drawStarburst(ctx, Math.cos(ang) * 34, -140 + Math.sin(ang) * 9, 9, 3, 5, '#fde047', 1);
      }
    }

    // Clean Centered Name + HP Bar + Status Chips + Side Weakness Badge
    ctx.save();
    const ebw = 114;
    const ebx = -ebw / 2;
    const eby = -160 + bob * 0.4;
    const eHpRatio = Math.max(0, Math.min(1, (enemy.hp || 0) / Math.max(1, enemy.maxHp || 1)));
    const weakLabel = (enemy.weakElement || 'pyro').toUpperCase();
    const weakIcons = { pyro: '🔥', cryo: '❄', volt: '⚡', terra: '◆', astral: '✦' };
    const weakIcon = weakIcons[enemy.weakElement] || '✦';

    ctx.fillStyle = 'rgba(12,9,7,0.86)';
    ctx.beginPath();
    ctx.roundRect(ebx - 2, eby - 16, ebw + 4, 31, 5);
    ctx.fill();
    ctx.strokeStyle = isTarget ? '#fde047' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = isTarget ? 2 : 1.2;
    ctx.stroke();

    ctx.font = 'bold 9.5px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isTarget ? '#fef08a' : '#f6eedf';
    const shortName = enemy.name.length > 17 ? enemy.name.slice(0, 16) + '…' : enemy.name;
    ctx.fillText(shortName, 0, eby - 4);

    ctx.fillStyle = '#291515';
    ctx.fillRect(ebx, eby, ebw, 12);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ebx, eby, ebw * eHpRatio, 12);
    ctx.font = 'bold 9px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${enemy.hp}/${enemy.maxHp}`, 0, eby + 9);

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

    // Crisp Weakness Badge on the side of the enemy
    const wx = -100;
    const wy = -90 + bob * 0.4;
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

  // ===== BATTLE RENDERER CLASS (SLASH TRAILS, PUNCH SHOCKWAVES, SPELL BOLTS & LOOT POPS) =====

  class BattleRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.particles = [];
      this.slashes = [];
      this.projectiles = [];
      this.shockwaves = [];
      this.lootPops = [];
      this.ambient = [];
      this.floaters = [];
      this.lastEnemyPositions = {};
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
      const light = ELEM_LIGHT[element] || '#fef3c7';
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 240;
        this.particles.push({
          x: targetX + (Math.random() - 0.5) * 30,
          y: targetY + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.42 + Math.random() * 0.38,
          age: 0,
          size: 3 + Math.random() * 4.8,
          color: i % 3 === 0 ? light : col,
        });
      }
    }

    spawnCombatVFX(evt) {
      const element = evt.element || 'pyro';
      const col = ELEM_COLORS[element] || '#f97316';
      const light = ELEM_LIGHT[element] || '#fef3c7';
      const targetPos = (evt.targetEnemyId && this.lastEnemyPositions[evt.targetEnemyId])
        ? this.lastEnemyPositions[evt.targetEnemyId]
        : this.resolveTargetPos(evt.target || 'enemy');
      const tx = targetPos.x;
      const ty = targetPos.y - 62;
      const motion = evt.motion || 'slash';
      const big = evt.intensity === 'high' || evt.grade === 'perfect';

      this.spawnBurst(tx, ty, element, big ? 24 : 13);

      if (motion === 'support') {
        this.shockwaves.push({
          x: targetPos.x,
          y: targetPos.y - 6,
          r0: 18,
          r1: big ? 110 : 84,
          ryScale: 0.34,
          color: col,
          light,
          age: 0,
          life: 0.55,
        });
        return;
      }

      if (motion === 'punch') {
        // Brawler fist impact: comic starburst + double expanding air-compression rings!
        this.slashes.push({
          kind: 'punch',
          x: tx - 8,
          y: ty,
          radius: big ? 56 : 42,
          color: col,
          light,
          age: 0,
          life: 0.34,
        });
        this.shockwaves.push({
          x: tx - 6,
          y: ty,
          r0: 10,
          r1: big ? 76 : 56,
          ryScale: 0.88,
          color: col,
          light,
          age: 0,
          life: 0.32,
        });
      } else if (motion === 'thrust') {
        // Piercing spear lance streak!
        this.slashes.push({
          kind: 'thrust',
          x: tx,
          y: ty,
          length: big ? 145 : 112,
          color: col,
          light,
          age: 0,
          life: 0.3,
        });
      } else if (motion === 'slam') {
        // Overhead maul smash streak + wide ground shockwave!
        this.slashes.push({
          kind: 'cleave',
          x: tx - 10,
          y: ty,
          angle: 0.15,
          radius: big ? 84 : 68,
          thick: 24,
          color: col,
          light,
          age: 0,
          life: 0.36,
        });
        this.shockwaves.push({
          x: targetPos.x,
          y: targetPos.y + 8,
          r0: 16,
          r1: big ? 124 : 92,
          ryScale: 0.32,
          color: col,
          light,
          age: 0,
          life: 0.45,
        });
      } else if (motion === 'cast') {
        // Arcane bolt shooting from caster to enemy!
        const src = (evt.attackerId && this.lastPositions && this.lastPositions[evt.attackerId])
          ? this.lastPositions[evt.attackerId]
          : { x: (this.width || 960) * 0.28, y: targetPos.y };
        this.projectiles.push({
          x0: src.x + 28,
          y0: src.y - 46,
          x1: tx,
          y1: ty,
          color: col,
          light,
          big,
          age: 0,
          life: 0.24,
        });
        this.shockwaves.push({
          x: tx,
          y: ty,
          r0: 8,
          r1: big ? 72 : 52,
          ryScale: 1.0,
          color: col,
          light,
          age: 0,
          life: 0.36,
        });
      } else if (motion === 'flurry') {
        // Twin crisscrossing X-slashes!
        this.slashes.push({
          kind: 'cleave',
          x: tx,
          y: ty,
          angle: -0.65,
          radius: big ? 68 : 56,
          thick: 15,
          color: col,
          light,
          age: 0,
          life: 0.3,
        });
        this.slashes.push({
          kind: 'cleave',
          x: tx + 4,
          y: ty,
          angle: 0.68,
          radius: big ? 68 : 56,
          thick: 15,
          color: col,
          light,
          age: -0.07,
          life: 0.3,
        });
      } else {
        // Classic sword 'slash' or 'heavy_cleave' crescent blade wave!
        const isHeavy = motion === 'heavy_cleave';
        const step = evt.chainStep || 1;
        this.slashes.push({
          kind: 'cleave',
          x: tx - 6,
          y: ty,
          angle: step % 2 === 0 ? 0.58 : -0.52,
          radius: isHeavy ? (big ? 92 : 76) : (big ? 74 : 60),
          thick: isHeavy ? 24 : 17,
          color: col,
          light,
          age: 0,
          life: isHeavy ? 0.38 : 0.31,
        });
      }
    }

    spawnLootPop(evt) {
      if (!evt || !evt.item) return;
      const pos = this.resolveTargetPos('enemy');
      const spread = (Math.random() - 0.5) * 44;
      this.lootPops.push({
        item: evt.item,
        x: pos.x - 12,
        y: pos.y - 34,
        vx: -28 + spread,
        vy: -210 - Math.random() * 45,
        groundY: pos.y + 4 + (Math.random() - 0.5) * 10,
        age: 0,
        life: 1.25,
      });
    }

    spawnFloater(target, text, sub, color, isCrit, isAuto) {
      const pos = this.resolveTargetPos(target);
      this.floaters.push({
        x: pos.x + (Math.random() - 0.5) * 44,
        y: pos.y - (isAuto ? 50 : 92) + (Math.random() - 0.5) * 20,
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
      if (target && this.lastEnemyPositions && this.lastEnemyPositions[target]) {
        return this.lastEnemyPositions[target];
      }
      if (target === 'enemy') {
        const ids = Object.keys(this.lastEnemyPositions || {});
        if (ids.length > 0) return this.lastEnemyPositions[ids[0]];
        return { x: w * 0.72, y: h * 0.76 };
      }
      if (target === 'party') return { x: w * 0.24, y: h * 0.72 };
      if (this.lastPositions && this.lastPositions[target]) return this.lastPositions[target];
      return { x: w * 0.28, y: h * 0.72 };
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

    drawActiveVFX(ctx, dt) {
      // 1. Ground & Impact Shockwaves
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const sw = this.shockwaves[i];
        sw.age += dt;
        if (sw.age >= sw.life) {
          this.shockwaves.splice(i, 1);
          continue;
        }
        const k = easeOutCubic(sw.age / sw.life);
        const alpha = 1 - sw.age / sw.life;
        const r = sw.r0 + (sw.r1 - sw.r0) * k;
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = sw.light;
        ctx.lineWidth = 4 * alpha + 1.2;
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, r, r * sw.ryScale, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = sw.color;
        ctx.lineWidth = 8 * alpha;
        ctx.globalAlpha = alpha * 0.42;
        ctx.stroke();
        ctx.restore();
      }

      // 2. Arcane Spell Bolts
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.age += dt;
        if (pr.age >= pr.life) {
          this.projectiles.splice(i, 1);
          continue;
        }
        const k = pr.age / pr.life;
        const px = pr.x0 + (pr.x1 - pr.x0) * k;
        const py = pr.y0 + (pr.y1 - pr.y0) * k - Math.sin(k * Math.PI) * 24;
        const tx = pr.x0 + (pr.x1 - pr.x0) * Math.max(0, k - 0.28);
        const ty = pr.y0 + (pr.y1 - pr.y0) * Math.max(0, k - 0.28) - Math.sin(Math.max(0, k - 0.28) * Math.PI) * 24;

        ctx.save();
        const lg = ctx.createLinearGradient(tx, ty, px, py);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.6, pr.color);
        lg.addColorStop(1, '#ffffff');
        ctx.strokeStyle = lg;
        ctx.lineWidth = pr.big ? 11 : 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(px, py);
        ctx.stroke();
        drawStarburst(ctx, px, py, pr.big ? 18 : 13, 5, 6, pr.light, 0.95);
        ctx.restore();
      }

      // 3. Crescent Sword Slashes, Spear Streaks & Punch Impacts
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const sl = this.slashes[i];
        sl.age += dt;
        if (sl.age < 0) continue;
        if (sl.age >= sl.life) {
          this.slashes.splice(i, 1);
          continue;
        }
        const k = sl.age / sl.life;
        const alpha = 1 - Math.pow(k, 1.6);

        ctx.save();
        ctx.translate(sl.x, sl.y);
        ctx.globalAlpha = alpha;

        if (sl.kind === 'punch') {
          const sc = 0.65 + easeOutCubic(k) * 0.55;
          ctx.scale(sc, sc);
          drawStarburst(ctx, 0, 0, sl.radius, sl.radius * 0.38, 9, sl.color, alpha * 0.85);
          drawStarburst(ctx, 0, 0, sl.radius * 0.68, sl.radius * 0.24, 9, '#ffffff', alpha);
        } else if (sl.kind === 'thrust') {
          const ext = easeOutCubic(Math.min(1, k * 1.8));
          const len = sl.length * ext;
          ctx.beginPath();
          ctx.moveTo(-len * 0.65, -9 * (1 - k));
          ctx.lineTo(len * 0.55, 0);
          ctx.lineTo(-len * 0.65, 9 * (1 - k));
          ctx.closePath();
          ctx.fillStyle = sl.color;
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-len * 0.5, -3.5 * (1 - k));
          ctx.lineTo(len * 0.58, 0);
          ctx.lineTo(-len * 0.5, 3.5 * (1 - k));
          ctx.closePath();
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        } else {
          // Crescent Battleheart Sword Slash Wave!
          ctx.rotate(sl.angle);
          const r = sl.radius * (0.82 + easeOutCubic(k) * 0.26);
          const th = sl.thick * (1 - k * 0.55);
          ctx.beginPath();
          ctx.arc(0, 0, r, -1.18, 1.18);
          ctx.arc(-th, 0, Math.max(12, r - th * 0.65), 1.12, -1.12, true);
          ctx.closePath();
          ctx.fillStyle = sl.color;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(3, 0, r * 0.96, -0.92, 0.92);
          ctx.arc(-th * 0.45, 0, Math.max(12, r - th * 0.35), 0.88, -0.88, true);
          ctx.closePath();
          ctx.fillStyle = '#ffffff';
          ctx.fill();
        }
        ctx.restore();
      }

      // 4. Bouncy Dropped Mini Loot Sprites on Defeated Enemy!
      for (let i = this.lootPops.length - 1; i >= 0; i--) {
        const lp = this.lootPops[i];
        lp.age += dt;
        if (lp.age >= lp.life) {
          this.lootPops.splice(i, 1);
          continue;
        }
        lp.x += lp.vx * dt;
        lp.y += lp.vy * dt;
        lp.vy += 620 * dt;
        if (lp.y > lp.groundY) {
          lp.y = lp.groundY;
          lp.vy = -Math.abs(lp.vy) * 0.42;
          lp.vx *= 0.65;
        }
        const pal = resolveItemPalette(lp.item);
        const fade = lp.age < lp.life * 0.8 ? 1 : 1 - (lp.age - lp.life * 0.8) / (lp.life * 0.2);

        ctx.save();
        ctx.globalAlpha = Math.max(0, fade);
        // Rarity light pillar
        const pg = ctx.createLinearGradient(lp.x, lp.y - 68, lp.x, lp.y + 8);
        pg.addColorStop(0, 'rgba(255,255,255,0)');
        pg.addColorStop(1, `${pal.rarityColor}66`);
        ctx.fillStyle = pg;
        ctx.fillRect(lp.x - 16, lp.y - 68, 32, 74);

        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.ellipse(lp.x, lp.groundY + 10, 18, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp mini Battleheart loot badge + item sprite!
        ctx.translate(lp.x - 24, lp.y - 24);
        ctx.fillStyle = 'rgba(18,14,11,0.92)';
        ctx.beginPath();
        ctx.roundRect(0, 0, 48, 48, 11);
        ctx.fill();
        ctx.strokeStyle = pal.rarityColor;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        drawItemIconToContext(ctx, lp.item, 48);
        ctx.restore();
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

      // 1. Painted Arena Background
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

      // 2. Party Formation Positions
      const players = state.players || [];
      const isPortrait = w < 640;
      const floorY = isPortrait ? h * 0.76 : h * 0.80;
      const heroScale = isPortrait
        ? Math.max(0.58, Math.min(0.86, w / 450))
        : Math.max(0.78, Math.min(1.10, h / 425));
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

      // 3. Draw Enemies & Record Exact Enemy Positions
      const livingEnemies = (state.enemies && state.enemies.length > 0
        ? state.enemies
        : (state.enemy ? [state.enemy] : [])).filter((en) => en && en.hp > 0);
      this.enemyHitBoxes = [];
      const enemyPositions = {};
      const selectedId = state.selectedEnemyId || (state.enemy && state.enemy.id);

      const enemyDrawList = [];
      if (livingEnemies.length === 1) {
        const en = livingEnemies[0];
        const ex = w * 0.72;
        const ey = floorY - 8;
        enemyPositions[en.id] = { x: ex, y: ey };
        this.enemyHitBoxes.push({ id: en.id, x: ex, y: ey - 65 * heroScale, r: 75 * heroScale });
        enemyDrawList.push({ en, x: ex, y: ey, sc: heroScale, isTgt: true });
      } else if (livingEnemies.length > 1) {
        const slots = isPortrait
          ? [{ x: w * 0.62, y: floorY - 46 }, { x: w * 0.80, y: floorY + 8 }]
          : [{ x: w * 0.64, y: floorY - 44 }, { x: w * 0.82, y: floorY + 6 }];
        livingEnemies.forEach((en, idx) => {
          const sl = slots[idx] || slots[0];
          const sc = heroScale * 0.86;
          enemyPositions[en.id] = { x: sl.x, y: sl.y };
          this.enemyHitBoxes.push({ id: en.id, x: sl.x, y: sl.y - 60 * sc, r: 68 * sc });
          enemyDrawList.push({ en, x: sl.x, y: sl.y, sc, isTgt: en.id === selectedId });
        });
      }
      if (Object.keys(enemyPositions).length > 0) {
        this.lastEnemyPositions = enemyPositions;
      }

      // Depth-sort heroes & enemies cleanly back-to-front by floor Y (attacking hero draws on top!)
      const actors = [
        ...players.map((p) => {
          const isAttacking = p.anim && p.anim.kind === 'attack' && (serverNow - p.anim.ts) < 480;
          return {
            kind: 'hero',
            ySort: positions[p.id].y + (isAttacking ? 80 : 0),
            p,
            pos: positions[p.id],
          };
        }),
        ...enemyDrawList.map((ed) => ({
          kind: 'enemy',
          ySort: ed.y,
          ...ed,
        })),
      ].sort((a, b) => a.ySort - b.ySort);

      for (const act of actors) {
        if (act.kind === 'hero') {
          drawHero(ctx, act.p, act.pos.x, act.pos.y, heroScale, serverNow, act.p.id === myId);
        } else {
          drawEnemy(ctx, act.en, act.x, act.y, act.sc, serverNow, act.isTgt);
        }
      }

      // 4. Slash Trails, Punch Impacts, Shockwaves, Bolts & Dropped Loot Sprites
      this.drawActiveVFX(ctx, dt);

      // 5. Elemental Spark Particles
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

      // 6. Floating Combat Text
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
