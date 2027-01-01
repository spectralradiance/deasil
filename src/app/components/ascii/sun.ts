// The sun: a churning disc with drifting dark spots, inside a corona whose rays turn sunwise.

import { FIRE, centred, drawStar, hash, lineGlyph, noise, tierGlyph, type Scene } from "./core";

const DISC_TIERS = [":;~", "csoxe", "oaexSC", "XO08B&", "0#%8@$"];
const RAY_TIERS = [".", ".:", ":+", "+*x"];
const RADIUS = 0.25;

export const sun: Scene = (grid) => {
  const { toX, toY } = centred(grid);
  const { cols, rows } = grid;

  return (frame, t) => {
    for (let r = 0; r < rows; r++) {
      const y = toY(r);
      for (let c = 0; c < cols; c++) {
        const x = toX(c);
        const d = Math.hypot(x, y);
        const h = hash(c, r);
        const pick = hash(r * cols + c, Math.floor(t * 1.1 + h * 50));

        if (d < RADIUS) {
          // Wrap the surface pattern round a turning ball.
          const nx = x / RADIUS;
          const ny = y / RADIUS;
          const facing = Math.sqrt(1 - nx * nx - ny * ny);
          const lon = Math.atan2(nx, facing) - t * 0.09;
          const swirl = noise(lon * 3 + 50, ny * 4 + t * 0.12) * 1.6;
          const cells = noise(lon * 9 + swirl, ny * 10 + swirl - t * 0.25);
          const spots = noise(lon * 3.2 + 9, ny * 4.5 + 3);
          let v = 0.42 + facing * 0.32 + (cells - 0.5) * 0.55 + (h - 0.5) * 0.12;
          if (spots > 0.72) v -= (spots - 0.72) * 3.2;
          frame.set(c, r, tierGlyph(DISC_TIERS, v, pick), FIRE, Math.max(0.26, v));
          continue;
        }

        const a = Math.atan2(y, x) - t * 0.07;
        const out = (d - RADIUS) / (0.5 - RADIUS); // 0 at the rim, 1 at the picture's edge
        const long = 0.5 + 0.5 * Math.sin(a * 12 + 1.5 * Math.sin(a * 3 - t * 0.23));
        const fine = 0.5 + 0.5 * Math.sin(a * 31 + 2 * Math.sin(a * 5 + t * 0.31));
        const reach = 0.3 + long * long * 0.62 + fine * 0.16;
        const pulse = 0.82 + 0.18 * Math.sin(out * 16 - t * 2.4 + Math.sin(a * 4) * 2);
        const v = (1 - out / reach) * pulse;
        if (v > 0.04 && h < 0.3 + v * 1.3) {
          const glyph = h * 7 % 1 < 0.55 ? lineGlyph(x, y) : tierGlyph(RAY_TIERS, v, pick);
          frame.set(c, r, glyph, FIRE, 0.12 + v * 0.62);
        } else if (out > 0.6) {
          drawStar(frame, c, r, t, 0.6);
        }
      }
    }
  };
};
