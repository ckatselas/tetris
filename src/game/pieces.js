// Tetromino definitions — Game Boy Tetris (1989) uses the left-handed
// Nintendo Rotation System: no wall kicks, T/J/L spawn flat-side up,
// and the vertical I/S/Z states sit in the left-centre column.
//
// Piece ids: 1 I, 2 O, 3 T, 4 S, 5 Z, 6 J, 7 L
// Cells are [x, y] inside the piece's frame (y grows downward).

// Clockwise rotation about the frame cell (1,1).
const cw = (cells) => cells.map(([x, y]) => [2 - y, x]);

const fourStates = (s0) => {
  const s1 = cw(s0);
  const s2 = cw(s1);
  const s3 = cw(s2);
  return [s0, s1, s2, s3];
};

export const PIECES = {
  1: [
    [[0, 1], [1, 1], [2, 1], [3, 1]], // I horizontal
    [[1, 0], [1, 1], [1, 2], [1, 3]], // I vertical (left-handed)
  ],
  2: [[[1, 1], [2, 1], [1, 2], [2, 2]]], // O
  3: fourStates([[0, 1], [1, 1], [2, 1], [1, 2]]), // T (points down at spawn)
  4: [
    [[1, 1], [2, 1], [0, 2], [1, 2]], // S horizontal
    [[0, 0], [0, 1], [1, 1], [1, 2]], // S vertical (left-handed)
  ],
  5: [
    [[0, 1], [1, 1], [1, 2], [2, 2]], // Z horizontal
    [[1, 0], [0, 1], [1, 1], [0, 2]], // Z vertical (left-handed)
  ],
  6: fourStates([[0, 1], [1, 1], [2, 1], [2, 2]]), // J
  7: fourStates([[0, 1], [1, 1], [2, 1], [0, 2]]), // L
};

export const PIECE_NAMES = ['', 'I', 'O', 'T', 'S', 'Z', 'J', 'L'];
