// The moon running through its phases, lit from the right as it waxes (as seen from the north).

import { SKY, centred, clamp01, drawStar, hash, noise, seededRandom, tierGlyph, type Scene } from "./core";

const TIERS = [".", ".:", ":-~", "+=co", "oxsae", "XO08&", "8%#@"];
const RADIUS = 0.38;
const CYCLE = 32; // seconds from new moon to new moon

const CRATERS = (() => {
  const rand = seededRandom(23);
  return Array.from({ length: 34 }, () => {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * 0.93;
    return { x: Math.cos(a) * d, y: Math.sin(a) * d, size: 0.05 + rand() ** 3 * 0.15 };
  });
})();

export const moon: Scene = (grid) => {
  const { toX, toY } = centred(grid);
  const { cols, rows } = grid;

  // The face never turns, so its markings and relief are worked out once.
  const tone = new Float32Array(cols * rows);
  const tilt = new Float32Array(cols * rows); // how far craters lean the ground left (-) or right (+)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = toX(c) / RADIUS;
      const y = toY(r) / RADIUS;
      if (x * x + y * y > 1) continue;
      const i = r * cols + c;
      const seas = noise(x * 2.1 + 4.3, y * 2.1 + 8.1) * 0.7 + noise(x * 5 + 30, y * 5) * 0.3;
      tone[i] = 0.92 - clamp01((seas - 0.47) * 6) * 0.42 + (noise(x * 16, y * 16) - 0.5) * 0.2;
      for (const crater of CRATERS) {
        const dx = (x - crater.x) / crater.size;
        const dy = (y - crater.y) / crater.size;
        const d = Math.hypot(dx, dy);
        if (d > 1.25) continue;
        if (d < 1) tilt[i] -= dx * d * 0.6; // inside, walls face the centre
        else tone[i] += 0.14; // bright rim
      }
    }
  }

  return (frame, t) => {
    const phase = (t / CYCLE + 0.14) * Math.PI * 2; // opens on a crescent
    const lx = Math.sin(phase);
    const lz = -Math.cos(phase);
    for (let r = 0; r < rows; r++) {
      const y = toY(r) / RADIUS;
      for (let c = 0; c < cols; c++) {
        const x = toX(c) / RADIUS;
        const d = x * x + y * y;
        if (d > 1) {
          drawStar(frame, c, r, t);
          continue;
        }
        const i = r * cols + c;
        const h = hash(c, r);
        const facing = x * lx + Math.sqrt(1 - d) * lz;
        const relief = tilt[i] * lx * clamp01(1.3 - facing); // shadows are longest at the terminator
        const lit = clamp01((facing + 0.03) * 2.6) ** 0.7 * (tone[i] + relief);
        const v = Math.max(lit, 0.07 + tone[i] * 0.05) + (h - 0.5) * 0.08; // earthshine on the dark side
        frame.set(c, r, tierGlyph(TIERS, v, hash(i, Math.floor(t * 0.35 + h * 50))), SKY, v * 0.95);
      }
    }
  };
};
