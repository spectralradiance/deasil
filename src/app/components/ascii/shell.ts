// A nautilus shell cut in half, turning sunwise while light runs outward through its chambers.
//
// The outer wall is a logarithmic spiral, radius = exp(GROWTH * turn), where `turn` is the total
// angle wound since the centre. Every cell belongs to one point along that winding.

import { PEARL, centred, clamp01, drawStar, hash, lineGlyph, noise, tierGlyph, type Scene } from "./core";

const TIERS = [".", ".:", ":-~", "ics", "oxea", "XO08", "8%#@"];
const TAU = Math.PI * 2;
const GROWTH = Math.log(2.9) / TAU;
const END = TAU * 3.6; // where the shell opens
const LAST_WALL = END - 1.7; // the living chamber beyond this has no walls
const CHAMBER = TAU / 13;
const OUTER = 0.62; // distance from the start of the spiral to the opening

// The spiral is lopsided. This is the middle of the smallest circle round its last winding, found by
// repeatedly stepping towards the farthest point.
const MIDDLE = (() => {
  const outline = Array.from({ length: 120 }, (_, i) => {
    const turn = END - 0.6 - (i / 119) * TAU;
    const d = OUTER * Math.exp(GROWTH * (turn - END));
    return { x: Math.cos(turn) * d, y: Math.sin(turn) * d };
  });
  const middle = { x: 0, y: 0 };
  for (let step = 1; step <= 400; step++) {
    const far = outline.reduce((a, b) =>
      Math.hypot(a.x - middle.x, a.y - middle.y) > Math.hypot(b.x - middle.x, b.y - middle.y) ? a : b);
    middle.x += (far.x - middle.x) / (step + 1);
    middle.y += (far.y - middle.y) / (step + 1);
  }
  return middle;
})();

export const shell: Scene = (grid) => {
  const { toX, toY } = centred(grid);
  const { cols, rows } = grid;
  const pixel = (grid.cw * 1.1) / Math.min(grid.width, grid.height); // about one cell, in scene units

  return (frame, t) => {
    const spin = t * 0.1;
    // Keep the shell, rather than the start of its spiral, in the centre as it turns.
    const ox = MIDDLE.x * Math.cos(spin) - MIDDLE.y * Math.sin(spin);
    const oy = MIDDLE.x * Math.sin(spin) + MIDDLE.y * Math.cos(spin);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = toX(c) + ox;
        const y = toY(r) + oy;
        const d = Math.hypot(x, y) + 1e-6;
        const angle = (((Math.atan2(y, x) - spin) % TAU) + TAU) % TAU;
        // The first winding whose outer wall lies beyond this cell.
        const needed = END + Math.log(d / OUTER) / GROWTH;
        const turn = angle + Math.max(0, Math.ceil((needed - angle) / TAU)) * TAU;
        const wall = OUTER * Math.exp(GROWTH * (turn - END));
        const inner = turn > TAU ? wall / 2.9 : 0;
        const across = clamp01((d - inner) / (wall - inner)); // 0 at the inner wall, 1 at the outer
        const lip = END - 0.75 * across ** 3 - 0.25 * (1 - across) ** 3; // the opening has a rounded edge
        if (turn > lip) {
          drawStar(frame, c, r, t, 0.7);
          continue;
        }
        const h = hash(c, r);
        const sweep = turn - t * 2.2;
        const shine = Math.exp(-(((((sweep % 9) + 9) % 9) - 4.5) ** 2) * 0.9); // travelling light

        const thick = Math.max(pixel, wall * 0.045);
        if (wall - d < thick || (lip - turn) * d < pixel || (d - inner < pixel * 0.8 && turn > TAU)) {
          frame.set(c, r, h < 0.7 ? lineGlyph(-y, x) : tierGlyph(TIERS, 0.8, h), PEARL, 0.68 + shine * 0.32);
          continue;
        }

        const bowed = turn + Math.sin(across * Math.PI) * 0.42; // chamber walls curve back
        const along = (((bowed % CHAMBER) + CHAMBER) % CHAMBER) / CHAMBER;
        const isWall = turn < LAST_WALL && along * CHAMBER * d < pixel * 1.3;
        if (isWall) {
          frame.set(c, r, tierGlyph(TIERS, 0.72 + shine * 0.25, h), PEARL, 0.66 + shine * 0.34);
          continue;
        }

        const living = turn >= LAST_WALL;
        const depth = living ? 0.2 + 0.24 * across : 0.12 + 0.36 * along; // each chamber darkens towards its wall
        const v = depth + shine * 0.38 + (noise(across * 6, turn * 5) - 0.5) * 0.16 + (h - 0.5) * 0.1;
        if (v < 0.08) continue;
        frame.set(c, r, tierGlyph(TIERS, v, hash(r * cols + c, Math.floor(t * 0.6 + h * 50))), PEARL, v);
      }
    }
  };
};
