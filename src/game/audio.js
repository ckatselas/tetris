// Web Audio chiptune: square-wave lead + triangle bass playing
// Korobeiniki (traditional Russian folk song, public domain), plus SFX.

const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = (n) => {
  const m = n.match(/^([A-G]#?)(\d)$/);
  const midi = 12 * (Number(m[2]) + 1) + SEMI[m[1]];
  return 440 * 2 ** ((midi - 69) / 12);
};

// Melody: [note | 'R', length in eighths]
const P1 = [
  ['E5', 2], ['B4', 1], ['C5', 1], ['D5', 2], ['C5', 1], ['B4', 1],
  ['A4', 2], ['A4', 1], ['C5', 1], ['E5', 2], ['D5', 1], ['C5', 1],
  ['B4', 3], ['C5', 1], ['D5', 2], ['E5', 2],
  ['C5', 2], ['A4', 2], ['A4', 2], ['R', 2],
];
const P2 = [
  ['R', 1], ['D5', 2], ['F5', 1], ['A5', 2], ['G5', 1], ['F5', 1],
  ['E5', 3], ['C5', 1], ['E5', 2], ['D5', 1], ['C5', 1],
  ['B4', 2], ['B4', 1], ['C5', 1], ['D5', 2], ['E5', 2],
  ['C5', 2], ['A4', 2], ['A4', 2], ['R', 2],
];
const BRIDGE = [
  ['E5', 4], ['C5', 4], ['D5', 4], ['B4', 4],
  ['C5', 4], ['A4', 4], ['G#4', 4], ['B4', 2], ['R', 2],
  ['E5', 4], ['C5', 4], ['D5', 4], ['B4', 4],
  ['C5', 2], ['E5', 2], ['A5', 4], ['G#5', 8],
];
const MELODY = [...P1, ...P2, ...P1, ...P2, ...BRIDGE];
// Bass root per bar (8 eighths each), octave-pumping.
const BASS_BARS = [
  'E', 'A', 'E', 'A', 'D', 'C', 'E', 'A',
  'E', 'A', 'E', 'A', 'D', 'C', 'E', 'A',
  'A', 'E', 'A', 'E', 'A', 'E', 'A', 'E',
];

function buildSong() {
  const ev = [];
  let t = 0;
  for (const [n, len] of MELODY) {
    if (n !== 'R') ev.push({ t, len, f: freq(n), v: 'lead' });
    t += len;
  }
  const total = t;
  BASS_BARS.forEach((root, bar) => {
    for (let i = 0; i < 8; i++) {
      ev.push({ t: bar * 8 + i, len: 1, f: freq(`${root}${i % 2 ? 3 : 2}`), v: 'bass' });
    }
  });
  ev.sort((a, b) => a.t - b.t);
  return { ev, total };
}

// iOS treats Web Audio as "ambient", so the ring/silent switch mutes it.
// Marking the page's audio session as "playback" (Safari 16.4+) makes it
// play like music/video. On older iOS, a looping silent <audio> element
// does the same job by putting the page into media-playback mode.
let silentEl = null;
function silentWavUrl() {
  const rate = 8000;
  const n = rate / 2; // 0.5 s of silence
  const buf = new ArrayBuffer(44 + n);
  const v = new DataView(buf);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true);
  v.setUint16(34, 8, true); str(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128); // 8-bit silence
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

function enablePlaybackMode() {
  try {
    if (navigator.audioSession) {
      navigator.audioSession.type = 'playback';
      return;
    }
  } catch (e) { /* fall through */ }
  try {
    if (!silentEl) {
      silentEl = document.createElement('audio');
      silentEl.setAttribute('playsinline', '');
      silentEl.setAttribute('x-webkit-airplay', 'deny');
      silentEl.loop = true;
      silentEl.preload = 'auto';
      silentEl.src = silentWavUrl();
    }
    if (silentEl.paused) silentEl.play().catch(() => {});
  } catch (e) { /* ignore */ }
}

export function suspendPlaybackMode() {
  try { if (silentEl && !silentEl.paused) silentEl.pause(); } catch (e) { /* ignore */ }
}

export function createAudio() {
  let ctx = null;
  let master;
  let musicBus;
  let sfxBus;
  let muted = false;
  const song = buildSong();
  const EIGHTH = 0.2; // ~150 bpm
  let timer = null;
  let idx = 0;
  let loopStart = 0;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.22;
      musicBus.connect(master);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.3;
      sfxBus.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(f, start, dur, { type = 'square', bus, vol = 1, slide } = {}) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, start);
    if (slide) o.frequency.linearRampToValueAtTime(slide, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(vol, start + 0.005);
    g.gain.setValueAtTime(vol * 0.8, start + dur * 0.6);
    g.gain.linearRampToValueAtTime(0.0001, start + dur);
    o.connect(g);
    g.connect(bus || sfxBus);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  function noise(start, dur, vol = 0.6) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = vol;
    s.connect(g);
    g.connect(sfxBus);
    s.start(start);
  }

  function schedule() {
    const ahead = ctx.currentTime + 0.15;
    for (;;) {
      if (idx >= song.ev.length) {
        idx = 0;
        loopStart += song.total * EIGHTH;
      }
      const e = song.ev[idx];
      const when = loopStart + e.t * EIGHTH;
      if (when > ahead) break;
      if (when >= ctx.currentTime - 0.05) {
        if (e.v === 'lead') tone(e.f, when, e.len * EIGHTH * 0.92, { bus: musicBus, vol: 0.5 });
        else tone(e.f, when, EIGHTH * 0.8, { type: 'triangle', bus: musicBus, vol: 0.9 });
      }
      idx++;
    }
  }

  const api = {
    unlock() {
      enablePlaybackMode();
      if (!ensure()) return;
      // iOS: play a silent buffer inside the gesture to fully unlock.
      const b = ctx.createBuffer(1, 1, 22050);
      const s = ctx.createBufferSource();
      s.buffer = b;
      s.connect(ctx.destination);
      s.start(0);
    },
    startMusic() {
      if (!ensure()) return;
      api.stopMusic();
      idx = 0;
      loopStart = ctx.currentTime + 0.05;
      schedule();
      timer = setInterval(schedule, 40);
    },
    stopMusic() {
      if (timer) clearInterval(timer);
      timer = null;
    },
    setMuted(m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : 0.6;
    },
    isMuted: () => muted,
    sfx(name) {
      if (!ctx || muted) return;
      const t = ctx.currentTime + 0.001;
      switch (name) {
        case 'move': tone(1046, t, 0.03, { vol: 0.35 }); break;
        case 'rotate': tone(784, t, 0.05, { vol: 0.4, slide: 1175 }); break;
        case 'lock': noise(t, 0.07, 0.5); tone(110, t, 0.06, { vol: 0.5, type: 'triangle' }); break;
        case 'select': tone(1318, t, 0.06, { vol: 0.4 }); tone(1760, t + 0.06, 0.08, { vol: 0.4 }); break;
        case 'pause': tone(988, t, 0.06, { vol: 0.4 }); tone(1318, t + 0.07, 0.06, { vol: 0.4 }); break;
        case 'line':
          [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.06, 0.07, { vol: 0.45 }));
          break;
        case 'tetris':
          [523, 659, 784, 1046, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, t + i * 0.06, 0.08, { vol: 0.5 }));
          break;
        case 'levelup':
          [784, 988, 1175, 1568].forEach((f, i) => tone(f, t + 0.5 + i * 0.08, 0.09, { vol: 0.4 }));
          break;
        case 'gameover':
          [659, 587, 523, 494, 440, 415, 330].forEach((f, i) => tone(f, t + i * 0.14, 0.13, { vol: 0.45 }));
          break;
        case 'win':
          [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, t + i * 0.12, 0.12, { vol: 0.45 }));
          break;
        default: break;
      }
    },
  };
  return api;
}
