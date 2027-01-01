// A panel of animations drawn entirely in monospace characters. It moves on to the next scene every
// so often, cell by cell; choosing one with the dots stays on it. Its width comes from the parent.

"use client";

import { useEffect, useRef, useState } from "react";
import { IBM_Plex_Mono } from "next/font/google";
import { Frame, GLYPH_COUNT, RAMPS, SHADES, glyphList, hash, noise, rampColor, type Draw, type Grid, type Scene } from "./core";
import { galaxy } from "./galaxy";
import { ginkgo } from "./ginkgo";
import { moon } from "./moon";
import { shell } from "./shell";
import { sun } from "./sun";

const mono = IBM_Plex_Mono({ weight: "500", subsets: ["latin"], display: "swap" });

const SCENES: { name: string; label: string; scene: Scene }[] = [
  { name: "Sun", label: "The sun, its corona slowly turning", scene: sun },
  { name: "Ginkgo", label: "A golden ginkgo tree dropping its leaves under the stars", scene: ginkgo },
  { name: "Galaxy", label: "A spiral galaxy turning", scene: galaxy },
  { name: "Moon", label: "The moon passing through its phases", scene: moon },
  { name: "Shell", label: "A nautilus shell turning", scene: shell },
];
const FRAME_MS = 1000 / 30;
const SCENE_MS = 14000;
const DISSOLVE_SECONDS = 1.6;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** Turns frames of characters into pixels for one canvas size. */
function makeRenderer(ctx: CanvasRenderingContext2D, width: number, height: number, dpr: number, fontFamily: string) {
  const cw = Math.max(5, Math.round(4.2 * dpr), Math.round(Math.min(width, height) / 128));
  const ch = Math.round(cw * 1.5);
  const cols = Math.ceil(width / cw);
  const rows = Math.ceil(height / ch);
  const grid: Grid = { width, height, cw, ch, cols, rows };

  // Every glyph in every shade, drawn once. Cells are then copied as raw pixels, which is far
  // quicker than thousands of drawImage calls.
  const atlas = makeCanvas(GLYPH_COUNT * cw, RAMPS.length * SHADES * ch);
  atlas.ctx.fillStyle = "#000";
  atlas.ctx.fillRect(0, 0, atlas.canvas.width, atlas.canvas.height);
  atlas.ctx.font = `500 ${ch * 0.95}px ${fontFamily}`;
  atlas.ctx.textAlign = "center";
  atlas.ctx.textBaseline = "middle";
  RAMPS.forEach((stops, ramp) => {
    for (let s = 0; s < SHADES; s++) {
      atlas.ctx.fillStyle = rampColor(stops, s / (SHADES - 1));
      glyphList.forEach((g, i) => atlas.ctx.fillText(g, (i + 0.5) * cw, (ramp * SHADES + s + 0.5) * ch));
    }
  });
  const atlasWidth = atlas.canvas.width;
  const atlasPixels = new Uint32Array(atlas.ctx.getImageData(0, 0, atlasWidth, atlas.canvas.height).data.buffer);

  const image = new ImageData(cols * cw, rows * ch);
  const pixels = new Uint32Array(image.data.buffer);
  const glows = [1.5, 5].map((n) => makeCanvas(Math.ceil(width / (cw * n)), Math.ceil(height / (cw * n))));

  const halo = makeCanvas(48, 48);
  const gradient = halo.ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  gradient.addColorStop(0, "rgba(225,230,255,0.9)");
  gradient.addColorStop(1, "rgba(225,230,255,0)");
  halo.ctx.fillStyle = gradient;
  halo.ctx.fillRect(0, 0, 48, 48);

  // When each cell changes over (0..1) as one scene dissolves into the next: patchy, not uniform.
  const order = new Float32Array(cols * rows);
  for (let i = 0; i < order.length; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    order[i] = hash(c + 31, r + 17) * 0.45 + noise(c * 0.09, r * 0.13) * 0.55;
  }

  /** Draws `next`, or a mix of `previous` and `next` when `mix` is below 1. */
  const render = (next: Frame, previous: Frame | null, mix: number) => {
    const source = (i: number) => (previous && order[i] >= mix ? previous : next);

    pixels.fill(0xff000000); // opaque black
    const rowWidth = cols * cw;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const frame = source(i);
        const glyph = frame.glyphs[i];
        if (glyph < 0) continue;
        let from = frame.shades[i] * ch * atlasWidth + glyph * cw;
        let to = r * ch * rowWidth + c * cw;
        for (let row = 0; row < ch; row++) {
          for (let k = 0; k < cw; k++) pixels[to + k] = atlasPixels[from + k];
          from += atlasWidth;
          to += rowWidth;
        }
      }
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.putImageData(image, 0, 0);

    // Glow: shrink the picture, square it so only bright cells survive, and add it back enlarged.
    ctx.imageSmoothingEnabled = true;
    for (const { canvas, ctx: g } of glows) {
      g.globalCompositeOperation = "source-over";
      g.imageSmoothingQuality = "high";
      g.drawImage(ctx.canvas, 0, 0, canvas.width, canvas.height);
      g.globalCompositeOperation = "multiply";
      g.drawImage(canvas, 0, 0);
    }
    ctx.globalCompositeOperation = "lighter";
    glows.forEach(({ canvas }, i) => {
      ctx.globalAlpha = i === 0 ? 0.45 : 0.6;
      ctx.drawImage(canvas, 0, 0, width, height);
    });
    for (const frame of previous ? [previous, next] : [next]) {
      for (const { c, r, alpha } of frame.halos) {
        if (source(r * cols + c) !== frame) continue;
        ctx.globalAlpha = alpha;
        ctx.drawImage(halo.canvas, (c - 1) * cw, (r - 0.5) * ch, cw * 3, ch * 2);
      }
    }
    ctx.globalAlpha = 1;
  };

  return { grid, render };
}

type Playing = { index: number; t: number; draw: Draw; frame: Frame };

export default function AsciiArt() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const showRef = useRef<(index: number) => void>(() => {});
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState(false); // the visitor picked a scene, so stop moving on

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: false });
    if (!canvas || !ctx) return;

    const fontFamily = mono.style.fontFamily;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let renderer: ReturnType<typeof makeRenderer> | null = null;
    let current: Playing | null = null;
    let previous: Playing | null = null;
    let wanted = 0;
    let raf = 0;
    let last = 0;
    let visible = true;
    let disposed = false;

    const play = (i: number, grid: Grid, t = 0): Playing => ({ index: i, t, draw: SCENES[i].scene(grid), frame: new Frame(grid) });

    const step = (dt: number) => {
      if (!renderer || !current) return;
      for (const playing of [previous, current]) {
        if (!playing) continue;
        playing.t += dt;
        playing.frame.clear();
        playing.draw(playing.frame, playing.t, dt);
      }
      const mix = current.t / DISSOLVE_SECONDS;
      if (mix >= 1) previous = null;
      renderer.render(current.frame, previous?.frame ?? null, mix);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const elapsed = now - last;
      if (elapsed < FRAME_MS - 2) return;
      last = now;
      step(Math.min(elapsed, 100) / 1000);
    };

    const updateRunning = () => {
      cancelAnimationFrame(raf);
      if (visible && !reducedMotion.matches) raf = requestAnimationFrame(tick);
    };

    showRef.current = (i) => {
      wanted = i;
      if (!renderer || !current || current.index === i) return;
      previous = reducedMotion.matches ? null : current;
      current = play(i, renderer.grid);
      if (reducedMotion.matches) step(0);
    };

    const rebuild = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * dpr);
      const height = Math.round(canvas.clientHeight * dpr);
      if (disposed || !width || !height) return;
      canvas.width = width;
      canvas.height = height;
      renderer = makeRenderer(ctx, width, height, dpr, fontFamily);
      previous = null;
      current = play(wanted, renderer.grid, current?.t);
      step(0);
    };

    const resize = new ResizeObserver(rebuild);
    resize.observe(canvas);
    const onScreen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updateRunning();
    });
    onScreen.observe(canvas);
    reducedMotion.addEventListener("change", updateRunning);
    document.fonts.load(`500 16px ${fontFamily}`).then(rebuild, () => {});

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      onScreen.disconnect();
      reducedMotion.removeEventListener("change", updateRunning);
    };
  }, []);

  useEffect(() => {
    showRef.current(index);
    if (chosen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setIndex((index + 1) % SCENES.length), SCENE_MS);
    return () => clearTimeout(timer);
  }, [index, chosen]);

  return (
    <div style={{ width: "100%" }}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${SCENES[index].label}, drawn in text characters`}
        style={{ display: "block", width: "100%", aspectRatio: "4 / 3", background: "#000", borderRadius: 12 }}
      />
      <div role="group" aria-label="Choose an animation" style={{ display: "flex", justifyContent: "center", marginTop: 4 }}>
        {SCENES.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i);
              setChosen(true);
            }}
            style={{ padding: 10, border: "none", background: "none", color: "inherit", cursor: "pointer" }}
          >
            <span
              style={{
                display: "block", width: 8, height: 8, borderRadius: "50%",
                background: i === index ? "var(--primary)" : "currentColor", opacity: i === index ? 1 : 0.35,
              }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
