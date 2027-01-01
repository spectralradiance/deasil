// A two-armed spiral galaxy seen at a slant, turning sunwise with its arms trailing.

import { BLUE, LEAF, PINK, centred, clamp01, drawStar, hash, noise, tierGlyph, type Scene } from "./core";

const TIERS = [".", ".:", ":-+", "+*ox", "xsoae", "XO08%", "#@8%"];
const ROLL = -0.42; // tilt across the picture
const SQUASH = 0.5; // how edge-on the disc is
const WIND = 3.1; // how tightly the arms wrap

const EDGE = 0.92;

export const galaxy: Scene = (grid) => {
  const { toX, toY } = centred(grid);
  const { cols, rows } = grid;
  const cosRoll = Math.cos(ROLL);
  const sinRoll = Math.sin(ROLL);

  return (frame, t) => {
    const spin = t * 0.16;
    const cosSpin = Math.cos(spin);
    const sinSpin = Math.sin(spin);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const sx = toX(c);
        const sy = toY(r);
        // Onto the plane of the disc, then into coordinates that turn with it.
        const px = sx * cosRoll + sy * sinRoll;
        const py = (sy * cosRoll - sx * sinRoll) / SQUASH;
        const d = Math.hypot(px, py);
        const h = hash(c, r);
        if (d > EDGE) {
          drawStar(frame, c, r, t);
          continue;
        }
        const x = px * cosSpin + py * sinSpin;
        const y = py * cosSpin - px * sinSpin;

        const phase = 2 * (Math.atan2(y, x) + WIND * Math.log(d + 0.03)) + (noise(x * 7 + 20, y * 7) - 0.5) * 1.1;
        const arm = (0.5 + 0.5 * Math.cos(phase)) ** 1.6;
        const dust = Math.max(0, Math.cos(phase - 1.1)) ** 6 * 0.35; // dark lane beside each arm
        const clouds = 0.65 + 0.7 * noise(x * 17 + 40, y * 17 + 40);
        const grain = noise(x * 60 + 90, y * 60 + 90);
        const fade = clamp01((EDGE - d) / 0.35);
        const core = Math.exp(-((d / 0.08) ** 2)) * 0.5 + Math.exp(-d / 0.12) * 0.55;
        const disc = Math.exp(-d / 0.55) * clamp01(d / 0.16) * fade * (0.12 + arm * 1.15 * clouds - dust) * (0.55 + grain * 0.9);
        const twinkle = grain > 0.8 ? 0.2 * Math.sin(t * 2 + h * 40) : 0;
        const v = core + disc + twinkle * arm * fade;

        if (v < 0.07 + h * 0.09) {
          if (d > 0.45) drawStar(frame, c, r, t);
          continue;
        }
        const pick = hash(r * cols + c, Math.floor(t * 0.8 + h * 50));
        const nursery = arm > 0.45 && d > 0.14 && noise(x * 26 + 7, y * 26 + 70) > 0.76;
        const ramp = core > disc * (0.6 + h * 0.8) ? LEAF : nursery ? PINK : BLUE;
        frame.set(c, r, tierGlyph(TIERS, v, pick), ramp, 0.2 + v * 0.85);
      }
    }
  };
};
