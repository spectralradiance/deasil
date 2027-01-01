// Shared pieces for the ASCII animations: glyphs, colours, noise, and the grid of cells a scene fills.

// ---- Glyphs ----
/** Every character a scene may use. */
export const glyphList = [...new Set(".,:;-~=+*!|/\\#%&@$0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ")];
export const GLYPH_COUNT = glyphList.length;
const GLYPH_INDEX = new Map(glyphList.map((g, i) => [g, i]));
export const glyphIndex = (glyph: string) => GLYPH_INDEX.get(glyph) ?? 0;

/** Picks from tiers of glyphs, faint to dense, by brightness (0..1); `pick` (0..1) chooses within the tier. */
export function tierGlyph(tiers: string[], v: number, pick: number) {
  const tier = tiers[Math.min(tiers.length - 1, Math.floor(clamp01(v) * tiers.length))];
  return glyphIndex(tier[Math.floor(pick * tier.length)]);
}

/** The line character that best follows a direction (y down). */
export function lineGlyph(dx: number, dy: number) {
  const steep = Math.abs(dy) / (Math.abs(dx) + 1e-6);
  return glyphIndex(steep > 2.4 ? "|" : steep < 0.42 ? "-" : dx * dy > 0 ? "\\" : "/");
}

// ---- Colours: each ramp runs dark to bright in SHADES steps ----
export const SHADES = 20;
type RGB = [number, number, number];
export const RAMPS: RGB[][] = [
  [[34, 18, 8], [122, 70, 24], [206, 142, 40], [240, 205, 70], [250, 232, 140], [255, 255, 250]],
  [[24, 13, 9], [96, 58, 38], [176, 112, 66]],
  [[20, 20, 24], [120, 122, 130], [245, 246, 255]],
  [[40, 8, 4], [150, 36, 8], [232, 104, 16], [255, 178, 40], [255, 226, 120], [255, 255, 240]],
  [[14, 14, 40], [50, 58, 140], [104, 128, 220], [176, 200, 255], [250, 252, 255]],
  [[40, 10, 30], [160, 50, 100], [255, 140, 180]],
  [[36, 20, 18], [126, 70, 54], [208, 138, 104], [244, 206, 172], [255, 250, 240]],
];
export const LEAF = 0;
export const BARK = 1;
export const SKY = 2;
export const FIRE = 3;
export const BLUE = 4;
export const PINK = 5;
export const PEARL = 6;

export function rampColor(stops: RGB[], v: number) {
  const p = v * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(p));
  const c = stops[i].map((a, k) => Math.round(a + (stops[i + 1][k] - a) * (p - i)));
  return `rgb(${c.join(",")})`;
}

// ---- Randomness ----
export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A repeatable random number in 0..1 for a pair of integers. */
export function hash(x: number, y: number) {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise in 0..1. */
export function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const top = hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u;
  const bottom = hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u;
  return top * (1 - v) + bottom * v;
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---- The grid ----
/** Size of the picture in pixels, and of the character cells it is divided into. */
export type Grid = { width: number; height: number; cw: number; ch: number; cols: number; rows: number };

/** One picture: what each cell shows. */
export class Frame {
  readonly glyphs: Int16Array; // -1 is an empty cell
  readonly shades: Uint8Array; // row in the glyph atlas: ramp * SHADES + shade
  halos: { c: number; r: number; alpha: number }[] = []; // soft lights around flaring stars

  constructor(readonly grid: Grid) {
    this.glyphs = new Int16Array(grid.cols * grid.rows);
    this.shades = new Uint8Array(grid.cols * grid.rows);
  }

  clear() {
    this.glyphs.fill(-1);
    this.halos = [];
  }

  set(c: number, r: number, glyph: number, ramp: number, v: number) {
    const i = r * this.grid.cols + c;
    this.glyphs[i] = glyph;
    this.shades[i] = ramp * SHADES + Math.round(clamp01(v) * (SHADES - 1));
  }
}

/** Draws one frame at `t` seconds, `dt` seconds after the last one. The frame arrives cleared. */
export type Draw = (frame: Frame, t: number, dt: number) => void;
/** Sets a scene up for one grid size. */
export type Scene = (grid: Grid) => Draw;

/** Converts cells to centred coordinates, where the picture's shorter side is 1 long and y points down. */
export function centred({ width, height, cw, ch }: Grid) {
  const unit = Math.min(width, height);
  return {
    toX: (c: number) => ((c + 0.5) * cw - width / 2) / unit,
    toY: (r: number) => ((r + 0.5) * ch - height / 2) / unit,
  };
}

const STAR_GLYPHS = "...+*";

/** Perhaps draws a twinkling star in this cell; `dim` scales its brightness. */
export function drawStar(frame: Frame, c: number, r: number, t: number, dim = 1) {
  const h = hash(c, r);
  if (h >= 0.05) return;
  const wave = 0.5 + 0.5 * Math.sin(t * (0.5 + h * 40) + h * 5000);
  const strength = hash(r, c);
  const v = strength > 0.75 ? 0.25 + wave * 0.75 : 0.12 + wave * strength * 0.45;
  frame.set(c, r, glyphIndex(STAR_GLYPHS[Math.floor(hash(c, r + 99) * STAR_GLYPHS.length)]), SKY, v * dim);
  if (v > 0.6 && dim === 1) frame.halos.push({ c, r, alpha: (v - 0.6) * 1.1 });
}
