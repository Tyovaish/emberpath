// Procedural Web Audio API synthesizer for tactile Stick of Truth & RPG sound effects
(function () {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone({ freq = 440, endFreq = null, dur = 0.14, type = 'triangle', vol = 0.16, delay = 0 }) {
    const c = ensureCtx();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(0.001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.12, vol = 0.1, filterFreq = 1200 }) {
    const c = ensureCtx();
    if (!c) return;
    const bufSize = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, bufSize, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.value = vol;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start();
  }

  const AudioFX = {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    unlock: () => ensureCtx(),
    play(sound, opts = {}) {
      if (muted) return;
      switch (sound) {
        case 'windup':
          tone({ freq: 240, endFreq: 420, dur: 0.14, type: 'sine', vol: 0.09 });
          break;
        case 'enemy_windup':
          tone({ freq: 180, endFreq: 110, dur: 0.25, type: 'sawtooth', vol: 0.08 });
          break;
        case 'boss_windup':
          tone({ freq: 130, endFreq: 85, dur: 0.45, type: 'sawtooth', vol: 0.11 });
          tone({ freq: 195, endFreq: 128, dur: 0.42, type: 'triangle', vol: 0.08 });
          break;
        case 'hit':
          noise({ dur: 0.08, vol: 0.14, filterFreq: 900 });
          tone({ freq: 150, endFreq: 65, dur: 0.1, type: 'triangle', vol: 0.14 });
          break;
        case 'good_hit':
          noise({ dur: 0.09, vol: 0.13, filterFreq: 1500 });
          tone({ freq: 330, endFreq: 480, dur: 0.12, type: 'triangle', vol: 0.14 });
          break;
        case 'perfect':
          noise({ dur: 0.1, vol: 0.14, filterFreq: 2100 });
          tone({ freq: 587, endFreq: 880, dur: 0.18, type: 'triangle', vol: 0.16 });
          tone({ freq: 880, endFreq: 1175, dur: 0.22, type: 'sine', vol: 0.11, delay: 0.05 });
          break;
        case 'parry':
          tone({ freq: 920, endFreq: 1380, dur: 0.22, type: 'triangle', vol: 0.18 });
          tone({ freq: 1380, endFreq: 1840, dur: 0.28, type: 'sine', vol: 0.12, delay: 0.04 });
          noise({ dur: 0.06, vol: 0.12, filterFreq: 3200 });
          break;
        case 'reaction':
          tone({ freq: 440, endFreq: 660, dur: 0.18, type: 'triangle', vol: 0.15 });
          tone({ freq: 660, endFreq: 990, dur: 0.24, type: 'triangle', vol: 0.14, delay: 0.06 });
          noise({ dur: 0.14, vol: 0.12, filterFreq: 1800 });
          break;
        case 'break':
          noise({ dur: 0.22, vol: 0.18, filterFreq: 1200 });
          tone({ freq: 220, endFreq: 55, dur: 0.35, type: 'sawtooth', vol: 0.14 });
          tone({ freq: 660, endFreq: 990, dur: 0.28, type: 'triangle', vol: 0.14, delay: 0.05 });
          break;
        case 'charge_tick': {
          const pitch = opts.pitch || 1;
          tone({ freq: 340 * pitch, endFreq: 420 * pitch, dur: 0.06, type: 'triangle', vol: 0.1 });
          break;
        }
        case 'whiff':
          tone({ freq: 220, endFreq: 120, dur: 0.11, type: 'sine', vol: 0.09 });
          break;
        case 'heal':
          tone({ freq: 523, dur: 0.16, type: 'sine', vol: 0.12 });
          tone({ freq: 659, dur: 0.18, type: 'sine', vol: 0.12, delay: 0.07 });
          tone({ freq: 784, dur: 0.26, type: 'sine', vol: 0.12, delay: 0.14 });
          break;
        case 'shield':
          tone({ freq: 392, endFreq: 523, dur: 0.2, type: 'triangle', vol: 0.13 });
          break;
        case 'node_click':
          tone({ freq: 480, endFreq: 620, dur: 0.08, type: 'triangle', vol: 0.1 });
          break;
        case 'equip':
        case 'anvil':
          tone({ freq: 880, endFreq: 440, dur: 0.14, type: 'square', vol: 0.07 });
          tone({ freq: 1320, endFreq: 980, dur: 0.22, type: 'sine', vol: 0.1, delay: 0.03 });
          break;
        case 'coin':
          tone({ freq: 988, dur: 0.08, type: 'sine', vol: 0.11 });
          tone({ freq: 1319, dur: 0.16, type: 'sine', vol: 0.11, delay: 0.06 });
          break;
        case 'loot_fanfare':
        case 'victory':
          [523, 659, 784, 1046].forEach((f, i) => {
            tone({ freq: f, dur: i === 3 ? 0.45 : 0.18, type: 'triangle', vol: 0.13, delay: i * 0.09 });
          });
          break;
        case 'horn':
        case 'battle_start':
          tone({ freq: 196, endFreq: 220, dur: 0.35, type: 'sawtooth', vol: 0.08 });
          tone({ freq: 294, dur: 0.4, type: 'triangle', vol: 0.1, delay: 0.08 });
          break;
        case 'boss_horn':
          tone({ freq: 130, endFreq: 120, dur: 0.7, type: 'sawtooth', vol: 0.1 });
          tone({ freq: 195, dur: 0.7, type: 'triangle', vol: 0.09, delay: 0.05 });
          break;
        case 'campfire':
          tone({ freq: 330, dur: 0.25, type: 'sine', vol: 0.1 });
          tone({ freq: 440, dur: 0.35, type: 'sine', vol: 0.09, delay: 0.12 });
          break;
        case 'defeat':
          [330, 294, 247, 196].forEach((f, i) => {
            tone({ freq: f, dur: 0.32, type: 'triangle', vol: 0.11, delay: i * 0.15 });
          });
          break;
        default:
          break;
      }
    },
  };

  window.AudioFX = AudioFX;
})();
