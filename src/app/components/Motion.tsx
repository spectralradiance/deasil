// Lets what's on a page rise into place as it first comes into view, one thing after another.
// Headings and text do this by themselves. For anything else, put `data-reveal` on it, or
// `data-reveal-children` on what it's in. Hover and other motion is in motion.css.
//
// Each element waits on the first frame of a paused animation, set before it's ever painted, rather
// than being hidden with CSS: without this script, or once it has run, nothing is left on the page.

"use client";

import { useLayoutEffect } from "react";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const MARKED = "[data-reveal], [data-reveal-children] > *, .collection-tile, h1";
const TEXT = "h2, h3, h4, p, ul, ol, dl, blockquote, figure, table, pre";
// What moves in its own way, and whole books, which have thousands of paragraphs.
const LEAVE = "header, .MuiModal-root, .MuiPopper-root, .yarl__root, .leaflet-container, .gutenberg-book, [data-still]";

/** The programs are tools whose text is always changing, so only what they mark is revealed. */
const inProgram = () => /^\/programs\/./.test(window.location.pathname);

const ID = "reveal";

export default function Motion() {
  useLayoutEffect(() => {
    if (reducedMotion()) return;

    const seen = new WeakSet<Element>();
    const waiting = new WeakMap<Element, Animation>();

    const inView = new IntersectionObserver((entries) => {
      entries
        .filter((e) => e.isIntersecting)
        // They don't come in any order of their own.
        .sort(({ boundingClientRect: a }, { boundingClientRect: b }) => a.top - b.top || a.left - b.left)
        .forEach(({ target }, order) => {
          inView.unobserve(target);
          const animation = waiting.get(target);
          animation?.effect?.updateTiming({ delay: Math.min(order, 12) * 45 });
          animation?.play();
        });
    });

    const scan = (root: Element) => {
      const selector = inProgram() ? MARKED : `${MARKED}, ${TEXT}`;
      for (const el of [root, ...root.querySelectorAll(selector)]) {
        // Within something that's revealed as a whole, or already done: sorting a list moves its items.
        if (seen.has(el) || !el.matches(selector) || el.parentElement?.closest(selector) || el.closest(LEAVE)) continue;
        seen.add(el);
        const animation = el.animate([{ opacity: 0, translate: "0 16px" }], {
          id: ID, duration: 550, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "backwards",
        });
        animation.pause();
        waiting.set(el, animation);
        inView.observe(el);
      }
    };

    // Runs after React has changed the page but before the browser paints it.
    const added = new MutationObserver((changes) => {
      for (const { addedNodes } of changes) {
        for (const node of addedNodes) if (node instanceof Element && node.isConnected) scan(node);
      }
    });
    scan(document.body);
    added.observe(document.body, { childList: true, subtree: true });

    const showAll = () => document.getAnimations().filter((a) => a.id === ID).forEach((a) => a.cancel());
    window.addEventListener("beforeprint", showAll);
    return () => {
      added.disconnect();
      inView.disconnect();
      window.removeEventListener("beforeprint", showAll);
      showAll();
    };
  }, []);

  return null;
}
