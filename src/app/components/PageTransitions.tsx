// Fades the old page out and the new one in on every in-site link click, using the browser's
// View Transitions API around the client-side navigation. The animation itself is in globals.css.
// The back and forward buttons just fade the new page in.
// Browsers without the API, and visitors who prefer reduced motion, navigate as usual.

"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { reducedMotion } from "./Motion";

export default function PageTransitions() {
  const router = useRouter();
  const pathname = usePathname();
  const finish = useRef<(() => void) | null>(null);

  // Not by a link, so there's no view transition under way: fade the new page in, from before it's painted.
  const shown = useRef(pathname);
  useLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (finish.current || reducedMotion()) return;
    document.querySelector(".page")?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
  }, [pathname]);

  // The new page has rendered: let the browser capture it and run the fade-in.
  useEffect(() => {
    finish.current?.();
    finish.current = null;
  }, [pathname]);

  useEffect(() => {
    if (typeof document.startViewTransition !== "function") return;

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a || !a.href || a.hasAttribute("download")) return;
      if (a.target && a.target !== "_self") return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // Same page (a #section link or only the query changing): no page change to fade.
      if (url.pathname === window.location.pathname) return;
      // Files served as-is, not pages.
      if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return;
      if (reducedMotion()) return;

      // Stops next/link's own handler (it skips clicks that are already handled).
      e.preventDefault();
      document.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            finish.current = resolve;
            router.push(url.pathname + url.search + url.hash);
            setTimeout(resolve, 2500); // never leave the page frozen if something goes wrong
          }),
      );
    };

    // Capture phase, so this runs before next/link's click handler.
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [router]);

  return null;
}
