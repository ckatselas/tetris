// Draws the game onto a 160x144 canvas — the Game Boy's native resolution,
// laid out on its 20x18 grid of 8x8 tiles.
import { PIECES } from './pieces.js';
import { W, H } from './engine.js';
import { drawText, textWidth } from './font.js';

export const SCREEN_W = 160;
export const SCREEN_H = 144;

// UI palette (Game Boy greens, lifted) — pieces get full colour.
const C = {
  ink: '#16200f',
  dark: '#3f5a2a',
  mid: '#8fa860',
  light: '#c9d9a1',
  paper: '#f1f6df',
  well: '#f6f9ea',
  ghostLine: '#e3ebcd',
};

// [light, base, dark] per piece id.
const PIECE_COLOURS = {
  1: ['#bff6f8', '#2ec4d6', '#0d5260'], // I cyan
  2: ['#fff6a6', '#f2c616', '#7a5a00'], // O yellow
  3: ['#e6c2fb', '#9a52d4', '#3d1566'], // T purple
  4: ['#c4f6ad', '#43b22e', '#11500d'], // S green
  5: ['#ffb9b0', '#e2382a', '#661008'], // Z red
  6: ['#b3cdfb', '#2f5fd8', '#0f2766'], // J blue
  7: ['#ffd7a8', '#f27f1f', '#6e2e06'], // L orange
};

// 8x8 textures: D dark, B base, L light. Each piece has its own pattern,
// like the original's per-piece tiles.
const PATTERNS = {
  1: ['DDDDDDDD', 'DLLLLLLD', 'DLBBBBBD', 'DLBBBBBD', 'DLBBBBBD', 'DLBBBBBD', 'DBBBBBBD', 'DDDDDDDD'],
  2: ['DDDDDDDD', 'DBBBBBBD', 'DBLLLLBD', 'DBLBBLBD', 'DBLBBLBD', 'DBLLLLBD', 'DBBBBBBD', 'DDDDDDDD'],
  3: ['DDDDDDDD', 'DLLLLLBD', 'DLBBBBBD', 'DLBDDBBD', 'DLBDDBBD', 'DLBBBBBD', 'DBBBBBBD', 'DDDDDDDD'],
  4: ['DDDDDDDD', 'DBBBBBBD', 'DBLBBLBD', 'DBBBBBBD', 'DBBBBBBD', 'DBLBBLBD', 'DBBBBBBD', 'DDDDDDDD'],
  5: ['DDDDDDDD', 'DLLLLLLD', 'DLBBBBDD', 'DLBBBBDD', 'DLBBBBDD', 'DLBBBBDD', 'DLDDDDDD', 'DDDDDDDD'],
  6: ['DDDDDDDD', 'DBBBBBBD', 'DBBBBBBD', 'DBBLLBBD', 'DBBLLBBD', 'DBBBBBBD', 'DBBBBBBD', 'DDDDDDDD'],
  7: ['DDDDDDDD', 'DLBLBLBD', 'DBLBLBLD', 'DLBLBLBD', 'DBLBLBLD', 'DLBLBLBD', 'DBLBLBLD', 'DDDDDDDD'],
};

const BRICK = {
  pattern: ['HHHHHHHM', 'KKKKKKKM', 'KKKKKKKM', 'MMMMMMMM', 'HHHMHHHH', 'KKKMKKKK', 'KKKMKKKK', 'MMMMMMMM'],
  colours: { H: '#e0906a', K: '#b2502e', M: '#3e1a0e' },
};

const CURTAIN = {
  pattern: ['LLLLLLLL', 'BBBBBBBB', 'BBBBBBBB', 'DDDDDDDD', 'LLLLLLLL', 'BBBBBBBB', 'BBBBBBBB', 'DDDDDDDD'],
  colours: { L: '#9fb4d8', B: '#4f6aa8', D: '#1d2a4c' },
};

function makeTile(pattern, colours) {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = 8;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      g.fillStyle = colours[pattern[y][x]];
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

let tiles = null;
function getTiles() {
  if (tiles) return tiles;
  tiles = { piece: {} };
  for (let id = 1; id <= 7; id++) {
    const [L, B, D] = PIECE_COLOURS[id];
    tiles.piece[id] = makeTile(PATTERNS[id], { L, B, D });
  }
  tiles.brick = makeTile(BRICK.pattern, BRICK.colours);
  tiles.curtain = makeTile(CURTAIN.pattern, CURTAIN.colours);
  return tiles;
}

// Rounded box with a 1px ink border.
function box(ctx, x, y, w, h, fill = C.paper) {
  ctx.fillStyle = C.ink;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = fill;
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = C.ink;
  ctx.fillRect(x + 1, y + 1, 1, 1);
  ctx.fillRect(x + w - 2, y + 1, 1, 1);
  ctx.fillRect(x + 1, y + h - 2, 1, 1);
  ctx.fillRect(x + w - 2, y + h - 2, 1, 1);
}

const centerText = (ctx, str, cx, y, col = C.ink, scale = 1) =>
  drawText(ctx, str, Math.round(cx - textWidth(str, scale) / 2 + scale), y, col, scale);

function panelBackground(ctx) {
  ctx.fillStyle = C.light;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  // subtle dotted texture like the original side panel
  ctx.fillStyle = C.mid;
  for (let y = 0; y < SCREEN_H; y += 4) {
    for (let x = (y / 4) % 2 ? 2 : 0; x < SCREEN_W; x += 4) ctx.fillRect(x, y, 1, 1);
  }
}

function brickRow(ctx, ty) {
  const t = getTiles();
  for (let tx = 0; tx < 20; tx++) ctx.drawImage(t.brick, tx * 8, ty * 8);
}

function drawPieceAt(ctx, id, r, px, py) {
  const t = getTiles();
  const states = PIECES[id];
  for (const [x, y] of states[r % states.length]) ctx.drawImage(t.piece[id], px + x * 8, py + y * 8);
}

// ---------- screens ----------

// block glyphs for the title logo (5 rows tall)
const LOGO = [
  ['###', '..#', '.#.', '#..', '###'], // Z
  ['#...#', '##.##', '#.#.#', '#...#', '#...#'], // M
  ['#.#', '#.#', '.#.', '.#.', '.#.'], // Y
  ['#.#', '#.#', '.#.', '#.#', '#.#'], // X
  ['###', '#.#', '#.#', '#.#', '###'], // O
];

function drawTitle(ctx, game) {
  panelBackground(ctx);
  brickRow(ctx, 0);
  brickRow(ctx, 17);
  box(ctx, 2, 10, 156, 60);

  // ZMYXO logo built from piece tiles, one colour per letter
  const t = getTiles();
  const ids = [5, 7, 2, 4, 6];
  let lx = 6;
  LOGO.forEach((glyph, li) => {
    glyph.forEach((row, ry) => {
      for (let rx = 0; rx < row.length; rx++) {
        if (row[rx] === '#') ctx.drawImage(t.piece[ids[li]], lx + rx * 8, 16 + ry * 8);
      }
    });
    lx += glyph[0].length * 8 + 3;
  });
  centerText(ctx, 'BLOCK PUZZLE', 80, 59, C.dark);

  // a little row of pieces
  const show = [6, 3, 1, 2, 4, 7, 5];
  for (let i = 0; i < show.length; i++) ctx.drawImage(t.piece[show[i]], 24 + i * 16, 76);
  for (let i = 0; i < show.length; i++) ctx.drawImage(t.piece[show[(i + 3) % 7]], 32 + i * 16, 84);

  box(ctx, 36, 98, 88, 16);
  drawText(ctx, '>', 42, 103, C.ink);
  drawText(ctx, '1PLAYER', 54, 103, C.ink);
  if ((game.frame >> 5) % 2 === 0) centerText(ctx, 'PUSH START', 80, 122, C.ink);
}

function optionCell(ctx, label, x, y, w, selected, focused, frame) {
  const blinkOff = focused && (frame >> 4) % 2 === 1;
  if (selected && !blinkOff) {
    box(ctx, x, y, w, 14, '#f27f1f');
    centerText(ctx, label, x + w / 2, y + 4, C.paper);
  } else {
    centerText(ctx, label, x + w / 2, y + 4, C.ink);
  }
}

function drawGameType(ctx, game) {
  panelBackground(ctx);
  brickRow(ctx, 0);
  brickRow(ctx, 17);

  box(ctx, 8, 14, 144, 50);
  centerText(ctx, 'GAME TYPE', 80, 20, C.ink);
  optionCell(ctx, 'A-TYPE', 14, 40, 62, game.gameType === 0, game.typeFocus === 0, game.frame);
  optionCell(ctx, 'B-TYPE', 84, 40, 62, game.gameType === 1, game.typeFocus === 0, game.frame);

  box(ctx, 8, 72, 144, 50);
  centerText(ctx, 'MUSIC TYPE', 80, 78, C.ink);
  optionCell(ctx, 'A-TYPE', 14, 98, 62, game.musicOn, game.typeFocus === 1, game.frame);
  optionCell(ctx, 'OFF', 84, 98, 62, !game.musicOn, game.typeFocus === 1, game.frame);
}

function numberGrid(ctx, x, y, cols, count, value, focused, frame) {
  for (let i = 0; i < count; i++) {
    const cx = x + (i % cols) * 16;
    const cy = y + Math.floor(i / cols) * 16;
    const sel = i === value;
    const blinkOff = focused && (frame >> 4) % 2 === 1;
    if (sel && !blinkOff) {
      box(ctx, cx, cy, 16, 16, '#f27f1f');
      drawText(ctx, String(i), cx + 5, cy + 4, C.paper);
    } else {
      ctx.strokeStyle = C.mid;
      drawText(ctx, String(i), cx + 5, cy + 4, C.ink);
    }
  }
}

function drawLevelSelect(ctx, game) {
  panelBackground(ctx);
  brickRow(ctx, 17);
  const isB = game.gameType === 1;

  box(ctx, 44, 2, 72, 14);
  centerText(ctx, isB ? 'B-TYPE' : 'A-TYPE', 80, 5, C.ink);

  if (!isB) {
    box(ctx, 32, 22, 96, 54);
    centerText(ctx, 'LEVEL', 80, 27, C.ink);
    numberGrid(ctx, 40, 40, 5, 10, game.level, true, game.frame);
  } else {
    box(ctx, 4, 22, 92, 54);
    centerText(ctx, 'LEVEL', 50, 27, C.ink);
    numberGrid(ctx, 10, 40, 5, 10, game.level, game.levelFocus === 0, game.frame);
    box(ctx, 100, 22, 56, 54);
    centerText(ctx, 'HIGH', 128, 27, C.ink);
    numberGrid(ctx, 104, 40, 3, 6, game.high, game.levelFocus === 1, game.frame);
  }

  box(ctx, 24, 80, 112, 54);
  centerText(ctx, 'TOP SCORE', 80, 85, C.ink);
  const list = game.scores[isB ? 'B' : 'A'];
  for (let i = 0; i < 3; i++) {
    drawText(ctx, `${i + 1}.`, 36, 98 + i * 11, C.dark);
    const s = String(list[i] || 0).padStart(6, ' ');
    drawText(ctx, s, 124 - textWidth(s), 98 + i * 11, C.ink);
  }
}

function drawPlay(ctx, game) {
  const t = getTiles();
  panelBackground(ctx);

  // walls: two columns on the left, one on the right of the well
  for (let ty = 0; ty < 18; ty++) {
    ctx.drawImage(t.brick, 0, ty * 8);
    ctx.drawImage(t.brick, 8, ty * 8);
    ctx.drawImage(t.brick, 96, ty * 8);
  }

  // well
  const WX = 16;
  ctx.fillStyle = C.well;
  ctx.fillRect(WX, 0, W * 8, H * 8);

  if (game.paused) {
    box(ctx, WX + 4, 52, 72, 36);
    centerText(ctx, 'PAUSE', WX + 40, 58, C.ink);
    centerText(ctx, 'HIT START', WX + 40, 74, C.dark);
  } else {
    const flashOff = game.phase === 'clear' && Math.floor(game.timer / 8) % 2 === 0;
    for (let y = 0; y < H; y++) {
      const clearing = game.clearing.includes(y);
      for (let x = 0; x < W; x++) {
        const id = game.board[y][x];
        if (!id) continue;
        if (clearing && flashOff) continue;
        ctx.drawImage(t.piece[id], WX + x * 8, y * 8);
      }
      if (clearing && flashOff) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(WX, y * 8, W * 8, 8);
      }
    }
    if (game.cur && game.phase === 'fall') {
      for (const [x, y] of game.cells(game.cur)) {
        if (y >= 0) ctx.drawImage(t.piece[game.cur.id], WX + x * 8, y * 8);
      }
    }
  }

  if (game.phase === 'end') {
    for (let y = 0; y < game.curtain; y++) {
      for (let x = 0; x < W; x++) ctx.drawImage(t.curtain, WX + x * 8, y * 8);
    }
    if (game.curtain >= H) {
      if (game.result === 'win') {
        box(ctx, WX + 4, 28, 72, 30);
        centerText(ctx, 'WELL', WX + 40, 34, C.ink);
        centerText(ctx, 'DONE!', WX + 40, 46, '#e2382a');
      } else {
        box(ctx, WX + 4, 28, 72, 30);
        centerText(ctx, 'GAME', WX + 40, 34, C.ink);
        centerText(ctx, 'OVER', WX + 40, 46, C.ink);
      }
      box(ctx, WX + 4, 72, 72, 42);
      centerText(ctx, 'PLEASE', WX + 40, 78, C.ink);
      centerText(ctx, 'TRY', WX + 40, 89, C.ink);
      centerText(ctx, 'AGAIN', WX + 40, 100, C.ink);
    }
  }

  // ---- side panel ----
  const PX = 105;
  const PW = 53;
  box(ctx, PX, 2, PW, 30);
  centerText(ctx, 'SCORE', PX + PW / 2, 7, C.ink);
  const sc = String(game.score);
  drawText(ctx, sc, PX + PW - 3 - textWidth(sc), 20, C.ink);

  box(ctx, PX, 38, PW, 24);
  centerText(ctx, 'LEVEL', PX + PW / 2, 42, C.ink);
  const lv = String(game.curLevel);
  drawText(ctx, lv, PX + PW - 3 - textWidth(lv), 52, C.ink);

  box(ctx, PX, 66, PW, 24);
  centerText(ctx, 'LINES', PX + PW / 2, 70, C.ink);
  const ln = String(game.lines);
  drawText(ctx, ln, PX + PW - 3 - textWidth(ln), 80, C.ink);

  // next piece window
  const NX = 111;
  const NY = 98;
  box(ctx, NX, NY, 42, 42, C.paper);
  if (game.showNext && game.next && !game.paused) {
    const cells = PIECES[game.next][0];
    const xs = cells.map((c) => c[0]);
    const ys = cells.map((c) => c[1]);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const wPx = (Math.max(...xs) - minX + 1) * 8;
    const hPx = (Math.max(...ys) - minY + 1) * 8;
    const ox = NX + Math.round((42 - wPx) / 2) - minX * 8;
    const oy = NY + Math.round((42 - hPx) / 2) - minY * 8;
    drawPieceAt(ctx, game.next, 0, ox, oy);
  }
}

export function render(ctx, game) {
  ctx.imageSmoothingEnabled = false;
  switch (game.screen) {
    case 'title': drawTitle(ctx, game); break;
    case 'gametype': drawGameType(ctx, game); break;
    case 'level': drawLevelSelect(ctx, game); break;
    case 'play': drawPlay(ctx, game); break;
    default: break;
  }
}
