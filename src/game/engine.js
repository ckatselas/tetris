// Zmyxo rules engine (Game Boy rules). Runs at the Game Boy's 59.73 fps and is
// stepped one frame at a time by the React shell.
import { PIECES } from './pieces.js';

export const W = 10;
export const H = 18;
export const FPS = 59.73;

// Frames per row at each level (Game Boy table, levels 0–20).
export const GRAVITY = [53, 49, 45, 41, 37, 33, 28, 22, 17, 11, 10, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3];
const LINE_SCORE = [0, 40, 100, 300, 1200];
const DAS_DELAY = 24; // frames before auto-repeat
const DAS_REPEAT = 9; // frames between auto-repeat moves
const SOFT_DROP = 3; // 1/3G
const ARE = 2; // entry delay
const CLEAR_FRAMES = 91; // line clear animation (93 incl. ARE)
const MAX_SCORE = 999999;
const SPAWN_X = 3;
const SPAWN_Y = -1;

const SCORE_KEY = 'zmyxo-scores-v1';
const OLD_SCORE_KEY = 'gb-tetris-scores-v1'; // carried over from before the rename

function loadScores() {
  try {
    const s = JSON.parse(localStorage.getItem(SCORE_KEY) || localStorage.getItem(OLD_SCORE_KEY));
    if (s && Array.isArray(s.A) && Array.isArray(s.B)) return s;
  } catch (e) { /* storage unavailable */ }
  return { A: [0, 0, 0], B: [0, 0, 0] };
}

function saveScores(s) {
  try { localStorage.setItem(SCORE_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ }
}

const emptyBoard = () => Array.from({ length: H }, () => Array(W).fill(0));

export class Game {
  constructor(audio) {
    this.audio = audio;
    this.screen = 'title'; // title | gametype | level | play
    this.frame = 0;
    this.gameType = 0; // 0 = A-TYPE, 1 = B-TYPE
    this.musicOn = true;
    this.typeFocus = 0; // 0 game type row, 1 music row
    this.level = 0;
    this.high = 0;
    this.levelFocus = 0; // B-TYPE: 0 level grid, 1 high grid
    this.scores = loadScores();
    this.showNext = true;
    this.board = emptyBoard();
    this.h1 = 0;
    this.h2 = 0;
  }

  // ---------- frame step ----------
  step(inp) {
    this.frame++;
    switch (this.screen) {
      case 'title': return this.stepTitle(inp);
      case 'gametype': return this.stepGameType(inp);
      case 'level': return this.stepLevel(inp);
      case 'play': return this.stepPlay(inp);
      default: return undefined;
    }
  }

  stepTitle({ pressed }) {
    if (pressed.start || pressed.a) {
      this.audio.sfx('select');
      this.screen = 'gametype';
    }
  }

  stepGameType({ pressed }) {
    if (pressed.up || pressed.down) {
      this.typeFocus ^= 1;
      this.audio.sfx('move');
    }
    if (pressed.left || pressed.right) {
      if (this.typeFocus === 0) this.gameType ^= 1;
      else this.musicOn = !this.musicOn;
      this.audio.sfx('move');
    }
    if (pressed.start || pressed.a) {
      this.audio.sfx('select');
      this.levelFocus = 0;
      this.screen = 'level';
    } else if (pressed.b) {
      this.screen = 'title';
    }
  }

  stepLevel({ pressed }) {
    const grid = (val, cols, count) => {
      let v = val;
      if (pressed.left && v % cols > 0) v--;
      if (pressed.right && v % cols < cols - 1 && v + 1 < count) v++;
      if (pressed.up && v - cols >= 0) v -= cols;
      if (pressed.down && v + cols < count) v += cols;
      if (v !== val) this.audio.sfx('move');
      return v;
    };
    if (this.gameType === 1 && this.levelFocus === 1) this.high = grid(this.high, 3, 6);
    else this.level = grid(this.level, 5, 10);

    if (pressed.start) return this.startGame();
    if (pressed.a) {
      if (this.gameType === 1 && this.levelFocus === 0) {
        this.levelFocus = 1;
        this.audio.sfx('select');
      } else {
        this.startGame();
      }
    } else if (pressed.b) {
      if (this.gameType === 1 && this.levelFocus === 1) this.levelFocus = 0;
      else this.screen = 'gametype';
    }
    return undefined;
  }

  // ---------- game setup ----------
  rand() {
    // Game Boy's randomizer re-rolls to reduce repeats; approximate with
    // up to three tries to avoid matching the last two pieces.
    let p = 1;
    for (let i = 0; i < 3; i++) {
      p = 1 + Math.floor(Math.random() * 7);
      if (p !== this.h1 && p !== this.h2) break;
    }
    this.h2 = this.h1;
    this.h1 = p;
    return p;
  }

  startGame() {
    this.board = emptyBoard();
    this.score = 0;
    this.startLevel = this.level;
    this.curLevel = this.level;
    this.lines = this.gameType === 1 ? 25 : 0;
    this.linesCleared = 0;
    this.paused = false;
    this.clearing = [];
    this.curtain = 0;
    this.result = null; // 'over' | 'win'
    this.dasCnt = 0;
    this.gravCnt = 0;
    this.softCnt = 0;
    this.softRows = 0;
    this.h1 = 0;
    this.h2 = 0;
    if (this.gameType === 1) this.addGarbage(this.high * 2);
    this.next = this.rand();
    this.screen = 'play';
    this.audio.sfx('select');
    if (this.musicOn) this.audio.startMusic();
    this.spawn(false);
  }

  addGarbage(rows) {
    for (let r = 0; r < rows; r++) {
      const y = H - 1 - r;
      let filled = 0;
      do {
        filled = 0;
        for (let x = 0; x < W; x++) {
          const on = Math.random() < 0.55;
          this.board[y][x] = on ? 1 + Math.floor(Math.random() * 7) : 0;
          if (on) filled++;
        }
      } while (filled === 0 || filled === W);
    }
  }

  spawn(downHeld) {
    this.cur = { id: this.next, r: 0, x: SPAWN_X, y: SPAWN_Y };
    this.next = this.rand();
    this.gravCnt = 0;
    this.softCnt = 0;
    this.softRows = 0;
    // Down must be re-pressed for each new piece.
    this.downLock = !!downHeld;
    this.phase = 'fall';
    if (this.collides(this.cur)) {
      this.endGame('over');
    }
  }

  cells(p) {
    const states = PIECES[p.id];
    return states[p.r % states.length].map(([x, y]) => [p.x + x, p.y + y]);
  }

  collides(p) {
    for (const [x, y] of this.cells(p)) {
      if (x < 0 || x >= W || y >= H) return true;
      if (y >= 0 && this.board[y][x]) return true;
    }
    return false;
  }

  tryMove(dx, dy) {
    const p = { ...this.cur, x: this.cur.x + dx, y: this.cur.y + dy };
    if (this.collides(p)) return false;
    this.cur = p;
    return true;
  }

  tryRotate(dir) {
    const n = PIECES[this.cur.id].length;
    if (n === 1) return;
    const p = { ...this.cur, r: (this.cur.r + dir + n) % n };
    if (!this.collides(p)) {
      this.cur = p;
      this.audio.sfx('rotate');
    }
  }

  // ---------- gameplay ----------
  stepPlay(inp) {
    const { pressed, held } = inp;

    if (this.phase === 'end') {
      if (this.curtain < H) {
        if (this.frame % 4 === 0) this.curtain++;
      } else if (pressed.start || pressed.a) {
        this.audio.sfx('select');
        this.screen = 'level';
        this.levelFocus = 0;
      }
      return;
    }

    if (pressed.start) {
      this.paused = !this.paused;
      this.audio.sfx('pause');
      if (this.musicOn) {
        if (this.paused) this.audio.stopMusic();
        else this.audio.startMusic();
      }
      return;
    }
    if (this.paused) return;
    if (pressed.select) this.showNext = !this.showNext;

    if (this.phase === 'fall') this.stepFall(inp);
    else if (this.phase === 'clear') {
      if (--this.timer <= 0) this.removeLines(held.down);
    } else if (this.phase === 'are') {
      if (--this.timer <= 0) this.spawn(held.down);
    }
  }

  stepFall({ pressed, held }) {
    // Rotation: A = clockwise, B = counter-clockwise. No wall kicks.
    if (pressed.a) this.tryRotate(1);
    if (pressed.b) this.tryRotate(-1);

    // Horizontal movement with DAS (24 frame delay, 9 frame repeat).
    let dir = 0;
    if (held.left && !held.right) dir = -1;
    else if (held.right && !held.left) dir = 1;
    if ((pressed.left && dir === -1) || (pressed.right && dir === 1)) {
      this.dasCnt = 0;
      if (this.tryMove(dir, 0)) this.audio.sfx('move');
    } else if (dir !== 0) {
      this.dasCnt++;
      if (this.dasCnt >= DAS_DELAY) {
        this.dasCnt = DAS_DELAY - DAS_REPEAT;
        if (this.tryMove(dir, 0)) this.audio.sfx('move');
      }
    } else {
      this.dasCnt = 0;
    }

    // Vertical: gravity, or soft drop at 1/3G while Down is held.
    if (!held.down) this.downLock = false;
    const soft = held.down && !this.downLock;
    if (!soft) this.softRows = 0;
    const g = GRAVITY[Math.min(this.curLevel, 20)];
    const rate = soft ? Math.min(SOFT_DROP, g) : g;
    this.gravCnt++;
    if (this.gravCnt >= rate) {
      this.gravCnt = 0;
      if (this.tryMove(0, 1)) {
        if (soft) this.softRows++;
      } else {
        this.lock();
      }
    }
  }

  lock() {
    let topOut = false;
    for (const [x, y] of this.cells(this.cur)) {
      if (y < 0) topOut = true;
      else this.board[y][x] = this.cur.id;
    }
    this.cur = null;
    // Soft drop ("push down") points.
    this.addScore(this.softRows);
    this.softRows = 0;
    if (topOut) return this.endGame('over');

    const full = [];
    for (let y = 0; y < H; y++) if (this.board[y].every((c) => c)) full.push(y);
    if (full.length) {
      this.clearing = full;
      this.phase = 'clear';
      this.timer = CLEAR_FRAMES;
      this.audio.sfx(full.length === 4 ? 'quad' : 'line');
    } else {
      this.audio.sfx('lock');
      this.phase = 'are';
      this.timer = ARE;
    }
    return undefined;
  }

  addScore(n) {
    this.score = Math.min(MAX_SCORE, this.score + n);
  }

  removeLines(downHeld) {
    const n = this.clearing.length;
    this.addScore(LINE_SCORE[n] * (this.curLevel + 1));
    const keep = this.board.filter((_, y) => !this.clearing.includes(y));
    while (keep.length < H) keep.unshift(Array(W).fill(0));
    this.board = keep;
    this.clearing = [];
    this.linesCleared += n;

    if (this.gameType === 0) {
      this.lines = Math.min(9999, this.lines + n);
      const lvl = Math.min(20, Math.max(this.startLevel, Math.floor(this.lines / 10)));
      if (lvl > this.curLevel) {
        this.curLevel = lvl;
        this.audio.sfx('levelup');
      }
    } else {
      this.lines = Math.max(0, this.lines - n);
      if (this.lines === 0) {
        this.endGame('win');
        return;
      }
    }
    this.phase = 'are';
    this.timer = ARE;
    if (ARE <= 0) this.spawn(downHeld);
  }

  endGame(result) {
    this.result = result;
    this.phase = 'end';
    this.curtain = 0;
    this.cur = null;
    this.audio.stopMusic();
    this.audio.sfx(result === 'win' ? 'win' : 'gameover');
    const key = this.gameType === 0 ? 'A' : 'B';
    const list = [...this.scores[key], this.score].sort((a, b) => b - a).slice(0, 3);
    this.scores = { ...this.scores, [key]: list };
    saveScores(this.scores);
  }

  // Called when the page is hidden.
  autoPause() {
    if (this.screen === 'play' && this.phase !== 'end' && !this.paused) {
      this.paused = true;
      this.audio.stopMusic();
    }
  }
}
