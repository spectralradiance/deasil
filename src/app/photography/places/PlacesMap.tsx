// The places on a map: outlined regions and name tags, each opening its place page.
// Which ones show depends on the zoom: a region's inner places appear once it's big enough on screen.
// Shapes come from placeOutlines.json (see scripts/places/fetch-outlines.mjs).
// Uses Leaflet, which needs the browser, so load this with next/dynamic and ssr: false.

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import L from "leaflet";
import { useTheme } from "@mui/material/styles";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import outlinesJson from "./placeOutlines.json";

export type MapPlace = { title: string; slug: string; count: number };

type LatLon = [number, number];
type Outline = { point?: LatLon; rings?: LatLon[][]; approximate?: boolean };
type Mapped = MapPlace & { depth: number; bounds: L.LatLngBounds; outline: Outline };

const OUTLINES = outlinesJson as unknown as Record<string, Outline>;

/** A region at least this many pixels across shows the places inside it. */
const OPEN_AT = 150;
const TAG_HEIGHT = 24;

const hrefOf = (slug: string) => `/photography/places/${slug}`;
const photos = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

function toMapped(place: MapPlace): Mapped {
  const outline = OUTLINES[place.slug];
  const bounds = outline.point ? L.latLngBounds([outline.point]) : L.latLngBounds(outline.rings!.flat());
  return { ...place, outline, bounds, depth: place.slug.split("/").length };
}

function pixelBox(map: L.Map, bounds: L.LatLngBounds) {
  const a = map.latLngToContainerPoint(bounds.getNorthWest());
  const b = map.latLngToContainerPoint(bounds.getSouthEast());
  return { width: b.x - a.x, height: b.y - a.y };
}

/** The places to draw at this zoom: none whose parent is still small, no region that overfills the view. */
function placesInView(map: L.Map, places: Mapped[]) {
  const bySlug = new Map(places.map((p) => [p.slug, p]));
  const view = map.getSize();
  const inView = map.getBounds();
  return places.filter((p) => {
    if (!inView.intersects(p.bounds)) return false;
    const parts = p.slug.split("/");
    for (let i = 1; i < parts.length; i++) {
      const parent = bySlug.get(parts.slice(0, i).join("/"));
      if (!parent) continue;
      const box = pixelBox(map, parent.bounds);
      if (Math.max(box.width, box.height) < OPEN_AT) return false;
    }
    const box = pixelBox(map, p.bounds);
    const hasInner = places.some((q) => q.slug.startsWith(`${p.slug}/`));
    return !(hasInner && box.width > view.x && box.height > view.y);
  });
}

function PlaceLayers({ places, color }: { places: Mapped[]; color: string }) {
  const map = useMap();
  const router = useRouter();

  useEffect(() => {
    const group = L.layerGroup().addTo(map);

    // PageTransitions fades between pages on link clicks; when it doesn't take the click, navigate here.
    const onTagClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      router.push((e.currentTarget as HTMLAnchorElement).pathname);
    };

    const draw = () => {
      group.clearLayers();
      const shown = placesInView(map, places);
      const taken: { x: number; y: number; w: number }[] = [];
      const tags = new Map<string, HTMLAnchorElement>();
      const shapes = new Map<string, L.Polygon>();

      const highlight = (slug: string, on: boolean) => {
        tags.get(slug)?.classList.toggle("is-active", on);
        const approximate = shapes.get(slug)?.options.dashArray;
        shapes.get(slug)?.setStyle({ weight: on ? 3 : 1.5, fillOpacity: on ? 0.35 : approximate ? 0.06 : 0.16 });
      };

      // Biggest first, so a region inside another stays on top and clickable.
      const area = (p: Mapped) => {
        const box = pixelBox(map, p.bounds);
        return box.width * box.height;
      };
      for (const p of shown.filter((s) => s.outline.rings).sort((a, b) => area(b) - area(a))) {
        const shape = L.polygon(p.outline.rings!.map((r) => [r]), {
          color,
          fillColor: color,
          dashArray: p.outline.approximate ? "5 6" : undefined,
        });
        shapes.set(p.slug, shape);
        shape
          .bindTooltip(photos(p.count), { sticky: true, className: "place-tooltip" })
          .on("mouseover", () => highlight(p.slug, true))
          .on("mouseout", () => highlight(p.slug, false))
          .on("click", () => tags.get(p.slug)?.click())
          .addTo(group);
        highlight(p.slug, false);
      }

      // Outer regions get their names first, then the places with most photos; the rest become dots.
      for (const p of [...shown].sort((a, b) => a.depth - b.depth || b.count - a.count)) {
        // A region showing its inner places is named at its top edge, leaving the middle to them.
        const open = shown.some((q) => q.slug.startsWith(`${p.slug}/`));
        const middle = p.bounds.getCenter();
        const at = open ? L.latLng(p.bounds.getNorth(), middle.lng) : middle;
        const { x, y } = map.latLngToContainerPoint(at);
        const w = p.title.length * 7.5 + 46;
        const fits = taken.every((t) => Math.abs(t.x - x) > (t.w + w) / 2 || Math.abs(t.y - y) > TAG_HEIGHT);
        if (fits) taken.push({ x, y, w });

        const tag = document.createElement("a");
        tag.href = hrefOf(p.slug);
        tag.draggable = false;
        tag.className = fits ? "place-tag" : "place-tag place-dot";
        tag.title = `${p.title}, ${photos(p.count)}`;
        tag.setAttribute("aria-label", tag.title);
        const name = document.createElement("span");
        name.textContent = p.title;
        const count = document.createElement("small");
        count.textContent = String(p.count);
        tag.append(name, count);
        tag.addEventListener("click", onTagClick);
        for (const on of ["mouseenter", "focus"]) tag.addEventListener(on, () => highlight(p.slug, true));
        for (const off of ["mouseleave", "blur"]) tag.addEventListener(off, () => highlight(p.slug, false));
        L.DomEvent.disableClickPropagation(tag); // pressing a tag shouldn't start dragging the map
        tags.set(p.slug, tag);

        L.marker(at, {
          icon: L.divIcon({ className: "place-tag-anchor", html: tag, iconSize: [0, 0] }),
          interactive: false,
          keyboard: false,
          zIndexOffset: fits ? 1000 : 0,
        }).addTo(group);
      }
    };

    draw();
    map.on("moveend resize", draw);
    return () => {
      map.off("moveend resize", draw);
      group.remove();
    };
  }, [map, places, color, router]);

  return null;
}

/** Wheel zoom only after pressing on the map, so scrolling down the page doesn't get stuck on it. */
function WheelAfterPress() {
  const map = useMap();
  useEffect(() => {
    const on = () => map.scrollWheelZoom.enable();
    const off = () => map.scrollWheelZoom.disable();
    map.on("mousedown", on).on("mouseout", off);
    return () => void map.off("mousedown", on).off("mouseout", off);
  }, [map]);
  return null;
}

export default function PlacesMap({ places }: { places: MapPlace[] }) {
  const { palette } = useTheme();
  const isDark = palette.mode === "dark";
  const [map, setMap] = useState<L.Map | null>(null);

  const mapped = useMemo(() => places.filter((p) => p.slug in OUTLINES).map(toMapped), [places]);
  const regions = mapped.filter((p) => p.depth === 1);
  const unmapped = places.filter((p) => !(p.slug in OUTLINES));
  if (mapped.length === 0) return null;

  const everywhere = mapped.reduce((b, p) => b.extend(p.bounds), L.latLngBounds([]));
  const main = [...regions].sort((a, b) => b.count - a.count)[0];
  const jumps = [...regions.map((r) => ({ label: r.title, bounds: r.bounds })), { label: "Everywhere", bounds: everywhere }];

  return (
    <section aria-label="Map of places" style={{ marginBottom: 32 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, fontSize: 13, marginBottom: 8 }}>
        <span style={{ color: "var(--muted)" }}>Zoom to</span>
        {jumps.map((j) => (
          <button key={j.label} type="button" className="place-jump" onClick={() => map?.fitBounds(j.bounds, { padding: [16, 16] })}>
            {j.label}
          </button>
        ))}
      </div>
      {/* isolation keeps Leaflet's high z-indexes under the app bar and menus */}
      <div style={{ isolation: "isolate" }}>
        <MapContainer
          ref={setMap}
          bounds={main?.bounds ?? everywhere}
          scrollWheelZoom={false}
          style={{ width: "100%", height: "min(520px, 65vh)", borderRadius: 4 }}
        >
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            maxZoom={19}
            className={isDark ? "leaflet-tiles-dark" : undefined}
          />
          <PlaceLayers places={mapped} color="var(--marker)" />
          <WheelAfterPress />
        </MapContainer>
      </div>
      {unmapped.length > 0 && (
        <p style={{ color: "var(--muted)", fontSize: 13, margin: "8px 0 0" }}>
          Not on the map:{" "}
          {unmapped.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ", "}
              <Link href={hrefOf(p.slug)} style={{ color: "var(--link)", textDecoration: "none" }}>{p.title}</Link>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}
