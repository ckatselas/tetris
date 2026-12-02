# Zmyxo

**Play:** https://ckatselas.github.io/zmyxo/

Zmyxo is a falling-block puzzle game in React. It plays by the rules of the 1989 Game Boy classic, with a coloured palette. It's built to play in a phone browser, with an on-screen D-pad, A/B and START/SELECT.

## How faithful is it

- **Playfield:** 10 × 18, on the Game Boy's 160 × 144 screen with its 20 × 18 tile layout
- **Rotation:** left-handed Nintendo Rotation System with no wall kicks. T, J and L spawn flat-side up. **A** rotates clockwise and **B** rotates counter-clockwise.
- **Gravity:** the Game Boy frames-per-row table for levels 0–20, at 59.73 fps
- **Movement:** DAS waits 24 frames, then repeats every 9 frames. Soft drop runs at 1/3G, and you have to press Down again for each new piece.
- **No hold and no hard drop.** There is one next-piece preview, and SELECT hides it, as on the original.
- **Scoring:** 40 / 100 / 300 / 1200 × (level + 1), plus 1 point per row of soft drop, capped at 999,999
- **A-TYPE:** endless. Start at level 0–9. The first level-up comes at (start × 10 + 10) lines, then one level every 10 lines.
- **B-TYPE:** clear 25 lines. Starting garbage is HIGH 0–5 × 2 rows.
- **Line clear:** a 91-frame flash plus 2 frames of entry delay
- **Music:** Korobeiniki (traditional, public domain) as a square-wave chiptune

## Controls

| Game Boy | Keyboard |
|---|---|
| D-pad | Arrow keys |
| A (rotate ↻) | X or K |
| B (rotate ↺) | Z or J |
| START (pause) | Enter or Space |
| SELECT (hide next) | Shift or Backspace |

## Run locally

```bash
npm install
npm run dev
```

## Deploy to GitHub Pages

1. Push this folder to the `main` branch of a GitHub repo (for example `ckatselas/zmyxo`).
2. In the repo, open **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Each push to `main` builds the game and deploys it to `https://<user>.github.io/<repo>/`.

Tip: on iPhone, open the game in Safari, tap Share, then **Add to Home Screen** to play it full-screen.
