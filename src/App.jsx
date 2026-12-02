import { useEffect, useRef, useState, useCallback } from 'react';
import { Game, FPS } from './game/engine.js';
import { render, SCREEN_W, SCREEN_H } from './game/render.js';
import { createAudio, suspendPlaybackMode } from './game/audio.js';

const BUTTONS = ['left', 'right', 'up', 'down', 'a', 'b', 'start', 'select'];

const KEYMAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyX: 'a',
  KeyK: 'a',
  KeyZ: 'b',
  KeyJ: 'b',
  Enter: 'start',
  Space: 'start',
  ShiftLeft: 'select',
  ShiftRight: 'select',
  Backspace: 'select',
};

function makeInput() {
  const held = {};
  const pressed = {};
  BUTTONS.forEach((b) => { held[b] = false; pressed[b] = false; });
  return { held, pressed };
}

export default function App() {
  const canvasRef = useRef(null);
  const inputRef = useRef(makeInput());
  const audioRef = useRef(null);
  const gameRef = useRef(null);
  const [muted, setMuted] = useState(() => {
    try { return (localStorage.getItem('zmyxo-muted') ?? localStorage.getItem('gb-tetris-muted')) === '1'; } catch (e) { return false; }
  });

  if (!audioRef.current) {
    audioRef.current = createAudio();
    audioRef.current.setMuted(muted);
  }
  if (!gameRef.current) gameRef.current = new Game(audioRef.current);

  const mutedRef = useRef(muted);
  const toggleMute = useCallback(() => {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);
    audioRef.current.setMuted(next);
    if (!next) {
      audioRef.current.unlock();
      audioRef.current.sfx('select');
    }
    try { localStorage.setItem('zmyxo-muted', next ? '1' : '0'); } catch (e) { /* ignore */ }
  }, []);

  const press = useCallback((btn) => {
    const inp = inputRef.current;
    audioRef.current.unlock();
    if (!inp.held[btn]) inp.pressed[btn] = true;
    inp.held[btn] = true;
  }, []);

  const release = useCallback((btn) => {
    inputRef.current.held[btn] = false;
  }, []);

  // Main loop: fixed 59.73 Hz simulation, render every animation frame.
  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    const game = gameRef.current;
    const step = 1000 / FPS;
    let acc = 0;
    let last = performance.now();
    let raf = 0;
    const loop = (now) => {
      acc += Math.min(now - last, 250);
      last = now;
      let n = 0;
      while (acc >= step && n < 8) {
        const inp = inputRef.current;
        game.step(inp);
        BUTTONS.forEach((b) => { inp.pressed[b] = false; });
        acc -= step;
        n++;
      }
      if (n === 8) acc = 0;
      render(ctx, game);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Keyboard
  useEffect(() => {
    const down = (e) => {
      if (e.code === 'KeyM' && !e.repeat) {
        toggleMute();
        return;
      }
      const b = KEYMAP[e.code];
      if (!b) return;
      e.preventDefault();
      if (!e.repeat) press(b);
    };
    const up = (e) => {
      const b = KEYMAP[e.code];
      if (!b) return;
      e.preventDefault();
      release(b);
    };
    const blur = () => BUTTONS.forEach(release);
    const vis = () => {
      if (document.hidden) {
        blur();
        gameRef.current.autoPause();
        suspendPlaybackMode();
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [press, release, toggleMute]);


  return (
    <div className="app">
      <div className="shell">
        <div className="shell-left">
        <div className="bezel">
          <div className="bezel-label">
            <span className="stripe" />
            <span className="bezel-text">COLOUR DOT MATRIX</span>
            <span className="stripe" />
          </div>
          <div className="bezel-inner">
            <div className="led-col">
              <span className="led" />
              <span className="led-label">BATTERY</span>
            </div>
            <div className="screen">
              <canvas ref={canvasRef} width={SCREEN_W} height={SCREEN_H} />
            </div>
          </div>
        </div>

        <div className="brand">
          <span className="brand-a">BRICK</span>
          <span className="brand-b"> BOY</span>
          <span className="brand-c"> COLOUR</span>
        </div>
        </div>

        <div className="shell-right">
        <Controls press={press} release={release} muted={muted} toggleMute={toggleMute} />

        <div className="shell-foot">
          <div className="speaker" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => <span key={i} />)}
          </div>
        </div>
        </div>
      </div>

      <p className="keys">
        Keys: ← → move · ↓ soft drop · X rotate right · Z rotate left · Enter start/pause · Shift select (hide next) · M mute
      </p>
    </div>
  );
}

// ---------- touch controls ----------

function useButton(btn, press, release) {
  const onPointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.currentTarget.classList.add('down');
    press(btn);
  };
  const end = (e) => {
    e.currentTarget.classList.remove('down');
    release(btn);
  };
  return { onPointerDown, onPointerUp: end, onPointerCancel: end, onLostPointerCapture: end };
}

function RoundButton({ btn, label, press, release, className }) {
  const h = useButton(btn, press, release);
  return (
    <div className={`btn-wrap ${className}`}>
      <div className="round-btn" role="button" aria-label={label} {...h} />
      <span className="btn-label">{label}</span>
    </div>
  );
}

function PillButton({ btn, label, press, release }) {
  const h = useButton(btn, press, release);
  return (
    <div className="pill-wrap">
      <div className="pill" role="button" aria-label={label} {...h} />
      <span className="btn-label">{label}</span>
    </div>
  );
}

function DPad({ press, release }) {
  const ref = useRef(null);
  const active = useRef(new Map()); // pointerId -> direction

  const dirFrom = (e) => {
    const r = ref.current.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.1) return null;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  };

  const setDir = (id, dir) => {
    const prev = active.current.get(id);
    if (prev === dir) return;
    if (prev) release(prev);
    if (dir) {
      active.current.set(id, dir);
      press(dir);
    } else {
      active.current.delete(id);
    }
    ref.current.dataset.dir = [...active.current.values()].join(' ');
  };

  const tracking = useRef(new Set());

  const onPointerDown = (e) => {
    e.preventDefault();
    ref.current.setPointerCapture?.(e.pointerId);
    tracking.current.add(e.pointerId);
    setDir(e.pointerId, dirFrom(e));
  };
  const onPointerMove = (e) => {
    if (!tracking.current.has(e.pointerId)) return;
    setDir(e.pointerId, dirFrom(e));
  };
  const end = (e) => {
    tracking.current.delete(e.pointerId);
    setDir(e.pointerId, null);
  };

  return (
    <div
      className="dpad"
      ref={ref}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      role="group"
      aria-label="Direction pad"
    >
      <div className="dpad-h" />
      <div className="dpad-v" />
      <div className="dpad-c" />
      <span className="arr up">▲</span>
      <span className="arr down">▼</span>
      <span className="arr left">◀</span>
      <span className="arr right">▶</span>
    </div>
  );
}

function MuteButton({ muted, toggleMute }) {
  const onPointerDown = (e) => {
    e.preventDefault();
    e.currentTarget.classList.add('down');
    toggleMute();
  };
  const up = (e) => e.currentTarget.classList.remove('down');
  return (
    <div className="pill-wrap">
      <div
        className={`pill mute-pill${muted ? ' is-muted' : ''}`}
        role="switch"
        aria-checked={!muted}
        aria-label={muted ? 'Sound off' : 'Sound on'}
        onPointerDown={onPointerDown}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
      />
      <span className="btn-label">{muted ? 'MUTE' : 'SOUND'}</span>
    </div>
  );
}

function Controls({ press, release, muted, toggleMute }) {
  return (
    <div className="controls">
      <div className="row-main">
        <DPad press={press} release={release} />
        <div className="ab">
          <RoundButton btn="b" label="B" press={press} release={release} className="b" />
          <RoundButton btn="a" label="A" press={press} release={release} className="a" />
        </div>
      </div>
      <div className="row-ss">
        <PillButton btn="select" label="SELECT" press={press} release={release} />
        <PillButton btn="start" label="START" press={press} release={release} />
        <MuteButton muted={muted} toggleMute={toggleMute} />
      </div>
    </div>
  );
}
