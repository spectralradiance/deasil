// The parts of the site's fades that CSS can't do alone (see motion.css): telling when a picture has
// loaded, and fading from one state of the page to another.

"use client";

import { useLayoutEffect, useState } from "react";
import { flushSync } from "react-dom";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let crossfades = 0;

/**
 * Makes a change to the page with the new fading in over the old, where the browser can do that.
 * `after` runs once the change is on the page, before it's seen, such as to scroll.
 */
export function crossfade(change: () => void, after?: () => void) {
  const update = () => {
    flushSync(change);
    after?.();
  };
  if (typeof document.startViewTransition !== "function" || reducedMotion()) return update();
  const root = document.documentElement;
  const current = ++crossfades;
  root.dataset.crossfade = "";
  const done = () => { if (current === crossfades) delete root.dataset.crossfade; };
  document.startViewTransition(update).finished.then(done, done);
}

// Pictures that have been on the page. They come from the browser's cache, so they needn't fade again.
const seen = new Set<string>();

/**
 * Attributes for a picture that may be taken off the page and put back, as when a list changes
 * layout, so that it's there at once the second time.
 */
export function usePicture(src: string) {
  const [before] = useState(() => seen.has(src));
  return { "data-picture": src, "data-loaded": before ? "before" : undefined };
}

/** Marks pictures as they load, which is when motion.css shows them. */
export default function Motion() {
  useLayoutEffect(() => {
    const settle = ({ target }: Event) => {
      if (!(target instanceof HTMLImageElement) || target.dataset.loaded) return;
      const src = target.dataset.picture || target.currentSrc || target.src;
      target.dataset.loaded = seen.has(src) ? "before" : "now";
      seen.add(src);
    };
    // These events don't bubble, but they can be caught on the way down.
    document.addEventListener("load", settle, true);
    document.addEventListener("error", settle, true);
    for (const img of document.images) if (img.complete) settle({ target: img } as unknown as Event);
    return () => {
      document.removeEventListener("load", settle, true);
      document.removeEventListener("error", settle, true);
    };
  }, []);

  return null;
}
