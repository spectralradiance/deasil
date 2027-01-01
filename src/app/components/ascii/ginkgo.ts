// An autumn ginkgo: a swaying canopy, and falling leaves that settle on the ground.
//
// Measured in "tree units": 1 is the width of the canopy, x is 0 at the trunk, and y is 0 at the
// ground (negative is up).

import { BARK, LEAF, clamp01, drawStar, glyphIndex, hash, lineGlyph, noise, seededRandom, tierGlyph, type Scene } from "./core";

const LEAF_COUNT = 420;
const LEAF_TIERS = [":!|\\", "ritlfcv", "sxouaeyc", "yaeVxfYs", "VXY08%#e"];
const GROUND_GLYPHS = "--~~::../voxsa";
const FALLING_GLYPHS = "yvoaefxY";

// ---- The tree ----
type Clump = { x: number; y: number; rx: number; ry: number; droop: number; z: number; tone: number };
type Limb = { x0: number; y0: number; x1: number; y1: number; w0: number; w1: number };

/** Leaf clumps in nested arcs, which together make the umbrella shape. */
function makeClumps(): Clump[] {
  const rand = seededRandom(11);
  const clumps: Clump[] = [];
  const arcs = [
    { r: 1, n: 25 },
    { r: 0.8, n: 20 },
    { r: 0.58, n: 14 },
    { r: 0.34, n: 8 },
  ];
  for (const { r, n } of arcs) {
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (-0.03 + 1.06 * ((i + rand() * 0.7) / (n - 0.3)));
      const reach = r * (0.95 + rand() * 0.12);
      const x = Math.cos(a) * 0.44 * reach + (rand() - 0.5) * 0.03;
      const y = -0.39 - Math.max(0, Math.sin(a)) ** 1.3 * 0.42 * reach + (rand() - 0.5) * 0.04;
      if (Math.abs(x) < 0.1 && y > -0.47) continue; // leave the fork of the trunk open
      const size = 0.65 + rand() * 0.6;
      clumps.push({ x, y, rx: 0.062 * size, ry: 0.052 * size, droop: 0.06 + rand() * 0.075, z: rand(), tone: 0.55 + rand() * 0.65 });
    }
  }
  return clumps;
}

/** The trunk and its limbs, fanning up into the canopy. */
function makeLimbs(): Limb[] {
  const rand = seededRandom(5);
  const limbs: Limb[] = [
    { x0: 0, y0: 0.012, x1: 0.004, y1: -0.07, w0: 0.066, w1: 0.042 },
    { x0: 0.004, y0: -0.07, x1: 0, y1: -0.34, w0: 0.042, w1: 0.038 },
  ];
  const grow = (x: number, y: number, angle: number, length: number, width: number, depth: number) => {
    const x1 = x + Math.cos(angle) * length;
    const y1 = y + Math.sin(angle) * length * 0.9;
    limbs.push({ x0: x, y0: y, x1, y1, w0: width, w1: width * 0.6 });
    if (depth === 0) return;
    grow(x1, y1, angle - 0.2 - rand() * 0.35, length * 0.75, width * 0.6, depth - 1);
    grow(x1, y1, angle + 0.2 + rand() * 0.35, length * 0.75, width * 0.6, depth - 1);
  };
  for (const a of [-2.75, -2.3, -1.85, -1.4, -0.95, -0.42]) {
    grow((rand() - 0.5) * 0.04, -0.31 - rand() * 0.05, a, 0.17, 0.022, 2);
  }
  return limbs;
}

const CLUMPS = makeClumps();
const LIMBS = makeLimbs();

type Leaf = { x: number; y: number; vy: number; phase: number; glyph: number; tone: number; rest: number };

function dropLeaf(leaf: Leaf) {
  const from = CLUMPS[Math.floor(Math.random() * CLUMPS.length)];
  leaf.x = from.x + (Math.random() - 0.5) * 0.12;
  leaf.y = Math.max(from.y, -0.5) + Math.random() * 0.15;
  leaf.vy = 0.035 + Math.random() * 0.05;
  leaf.phase = Math.random() * Math.PI * 2;
  leaf.glyph = glyphIndex(FALLING_GLYPHS[Math.floor(Math.random() * FALLING_GLYPHS.length)]);
  leaf.tone = 0.5 + Math.random() * 0.5;
  leaf.rest = 0;
}

const breeze = (t: number, x: number, y: number) =>
  Math.sin(t * 0.8 + x * 4) * 0.009 + Math.sin(t * 1.9 + y * 11 + x * 3) * 0.004 + (noise(t * 0.25, 3) - 0.5) * 0.02;

function moveLeaves(leaves: Leaf[], t: number, dt: number) {
  const gust = 0.012 + (noise(t * 0.25, 3) - 0.5) * 0.09;
  for (const leaf of leaves) {
    if (leaf.y < 0.005 + (leaf.phase / 6.3) * 0.045) {
      leaf.y += leaf.vy * (1 + 0.5 * Math.sin(t * 2.2 + leaf.phase)) * dt;
      leaf.x += (gust + Math.sin(t * 1.6 + leaf.phase) * 0.035) * dt;
    } else {
      leaf.rest += dt / 5; // settled: fade into the ground
      if (leaf.rest >= 1) dropLeaf(leaf);
    }
  }
}

export const ginkgo: Scene = ({ width, height, cw, ch, cols, rows }) => {
  const unit = Math.min(width * 0.95, height / 1.08); // pixels per tree unit
  const groundY = Math.min(height - unit * 0.07, height / 2 + unit * 0.46);
  const toX = (c: number) => ((c + 0.5) * cw - width / 2) / unit;
  const toY = (r: number) => ((r + 0.5) * ch - groundY) / unit;
  const toCol = (x: number) => Math.floor((x * unit + width / 2) / cw);
  const toRow = (y: number) => Math.floor((y * unit + groundY) / ch);

  const depth = new Float32Array(cols * rows);
  const light = new Float32Array(cols * rows);
  // Bark doesn't move, so it is worked out once: a glyph (or -1) and a brightness per cell.
  const barkGlyph = new Int16Array(cols * rows).fill(-1);
  const barkShade = new Float32Array(cols * rows);
  for (const limb of LIMBS) {
    const dx = limb.x1 - limb.x0;
    const dy = limb.y1 - limb.y0;
    const along = lineGlyph(dx, dy);
    const pad = limb.w0 + cw / unit;
    const r1 = Math.min(rows - 1, toRow(Math.max(limb.y0, limb.y1) + pad));
    const c1 = Math.min(cols - 1, toCol(Math.max(limb.x0, limb.x1) + pad));
    for (let r = Math.max(0, toRow(Math.min(limb.y0, limb.y1) - pad)); r <= r1; r++) {
      for (let c = Math.max(0, toCol(Math.min(limb.x0, limb.x1) - pad)); c <= c1; c++) {
        if (toY(r) > 0.018) continue; // the trunk stops at the ground
        const px = toX(c) - limb.x0;
        const py = toY(r) - limb.y0;
        const k = clamp01((px * dx + py * dy) / (dx * dx + dy * dy));
        const half = Math.max(limb.w0 + (limb.w1 - limb.w0) * k, (cw / unit) * 0.6);
        const side = (px - dx * k) / half;
        if (Math.hypot(px - dx * k, py - dy * k) > half) continue;
        const h = hash(c, r);
        const other = h < 0.76 ? "|" : "x\\r!v/"[Math.floor(((h - 0.76) / 0.24) * 6)];
        const i = r * cols + c;
        barkGlyph[i] = h < 0.62 ? along : glyphIndex(other);
        // Ridges run up the bark; the left side catches the light.
        barkShade[i] = 0.25 + 0.4 * noise(toX(c) * 110, toY(r) * 14) + 0.25 * hash(r, c) - side * 0.16;
      }
    }
  }

  const leaves = Array.from({ length: LEAF_COUNT }, () => {
    const leaf = {} as Leaf;
    dropLeaf(leaf);
    return leaf;
  });
  // Run the leaves ahead, so they are already spread evenly between tree, air and ground.
  for (let t = -60; t < 0; t += 0.1) moveLeaves(leaves, t, 0.1);

  return (frame, t, dt) => {
    moveLeaves(leaves, t, dt);

    // Canopy: the frontmost clump covering each cell decides how brightly it is lit.
    depth.fill(-1);
    for (const clump of CLUMPS) {
      const lift = 0.5 + -clump.y; // the top of the tree moves more
      const cx = clump.x + breeze(t, clump.x, clump.y) * lift;
      const cy = clump.y + Math.sin(t * 1.1 + clump.x * 9) * 0.003;
      const c1 = Math.min(cols - 1, toCol(cx + clump.rx));
      const r1 = Math.min(rows - 1, toRow(cy + clump.droop));
      for (let r = Math.max(0, toRow(cy - clump.ry)); r <= r1; r++) {
        const dy = toY(r) - cy;
        const ny = dy > 0 ? dy / clump.droop : dy / clump.ry;
        for (let c = Math.max(0, toCol(cx - clump.rx)); c <= c1; c++) {
          const nx = (toX(c) - cx) / clump.rx;
          const d = nx * nx + ny * ny;
          // Leaves hang in strands of uneven length, so the underside frays by column.
          if (ny > 0 && ny > 0.35 + hash(c, 7) * 0.75) continue;
          if (d > 1 - hash(c, r) * 0.55) continue; // ragged edges
          const up = Math.sqrt(1 - d);
          const z = up * 0.6 + clump.z;
          const i = r * cols + c;
          if (z <= depth[i]) continue;
          depth[i] = z;
          light[i] = clump.tone * (0.16 + 1.05 * Math.max(0, up * 0.6 - ny * 0.55 - nx * 0.25));
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      const y = toY(r);
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const h = hash(c, r);
        const x = toX(c);

        if (depth[i] >= 0) {
          // Patches of light drift slowly across the leaves.
          const patch = noise(x * 6 - t * 0.22, y * 6 + t * 0.07);
          const lit = light[i] * (0.4 + 1.2 * patch);
          const v = (lit * 1.3) / (0.6 + lit) + (h - 0.5) * 0.26; // eases off so few cells reach white
          if (v > 0.16) {
            // Each cell swaps its letter now and then, out of step with its neighbours.
            const pick = hash(i, Math.floor(t * 0.7 + h * 50));
            frame.set(c, r, tierGlyph(LEAF_TIERS, v * 1.15, pick), LEAF, 0.12 + v * 0.88);
            continue;
          }
        }

        if (barkGlyph[i] >= 0) {
          frame.set(c, r, barkGlyph[i], BARK, barkShade[i]);
          continue;
        }
        if (depth[i] >= 0) continue; // a dark gap in the leaves

        if (y > -0.012) {
          // Ground: dense near the horizon, thinning towards the viewer.
          const cover = noise(x * 16, y * 60) * 0.7 + 0.45 - Math.abs(y - 0.018) * 13;
          if (h < cover) {
            const glyph = GROUND_GLYPHS[Math.floor(hash(r, c) * GROUND_GLYPHS.length)];
            const glint = noise(x * 9 - t * 0.35, y * 30);
            frame.set(c, r, glyphIndex(glyph), hash(c + 7, r) < 0.3 ? LEAF : BARK, 0.15 + glint * 0.55);
          }
        } else {
          drawStar(frame, c, r, t, y > -0.25 ? 0.5 : 1);
        }
      }
    }

    // Coarser grids (small screens) get fewer leaves, so the air looks equally full.
    const leafCount = Math.round(leaves.length * Math.min(1, (unit / cw / 128) ** 1.5));
    for (const leaf of leaves.slice(0, leafCount)) {
      const c = toCol(leaf.x);
      const r = toRow(leaf.y);
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue;
      if (depth[r * cols + c] >= 0) continue; // still among the leaves
      const flutter = 0.75 + 0.25 * Math.sin(t * 3 + leaf.phase);
      frame.set(c, r, leaf.glyph, LEAF, leaf.tone * flutter * (1 - leaf.rest));
    }
  };
};
