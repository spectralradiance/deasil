// Reusable layouts for a collection of image items: masonry, a square grid with titles, or rows of
// image + details. Items can be split into titled groups. Photo pages use it today; anything that
// can describe its items as CollectionItem (albums, species, places) can use it too.

"use client";

import Image from "next/image";
import Link from "next/link";
import Masonry from "@mui/lab/Masonry";

export type ViewMode = "masonry" | "grid" | "rows";

export type CollectionItem = {
  id: string;
  title: string;
  /** The item's own page. */
  href?: string;
  /** Image URL at grid/masonry size, and a larger one for rows. */
  thumb: string;
  large?: string;
  width: number;
  height: number;
  /** false for images next/image can't optimise (hotlinked from elsewhere). */
  optimized?: boolean;
  /** The right-hand column in rows view. */
  details?: React.ReactNode;
};

export type CollectionSection = { label: string | null; items: CollectionItem[] };

type Props = {
  sections: CollectionSection[];
  view: ViewMode;
  /** Called with the item's position across all sections, in display order. */
  onOpen?: (index: number) => void;
  /** Masonry columns per breakpoint. */
  columns?: { xs: number; sm: number; md: number; lg: number };
  /** Narrower space (beside a side column): smaller grid tiles. */
  compact?: boolean;
};

const muted = "rgba(128,128,128,0.95)";

function Img({ item, src, sizes, style }: { item: CollectionItem; src: string; sizes: string; style: React.CSSProperties }) {
  return item.optimized === false ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={item.title} width={item.width} height={item.height} loading="lazy" style={style} />
  ) : (
    <Image src={src} alt={item.title} width={item.width} height={item.height} sizes={sizes} style={style} />
  );
}

function Title({ item }: { item: CollectionItem }) {
  return item.href ? (
    <Link href={item.href} style={{ color: "inherit", textDecoration: "none" }}>{item.title}</Link>
  ) : (
    <>{item.title}</>
  );
}

function MasonryLayout({ items, offset, onOpen, columns }: { items: CollectionItem[]; offset: number; onOpen?: Props["onOpen"]; columns: NonNullable<Props["columns"]> }) {
  return (
    <Masonry columns={columns} spacing={1} sx={{ m: 0 }}>
      {items.map((item, i) => (
        <div
          key={item.id}
          className="collection-tile"
          style={{ position: "relative", cursor: onOpen ? "pointer" : undefined, borderRadius: 4, overflow: "hidden", animationDelay: `${Math.min(i, 20) * 40}ms` }}
          onClick={() => onOpen?.(offset + i)}
        >
          <Img item={item} src={item.thumb} sizes="(max-width: 600px) 50vw, 25vw" style={{ width: "100%", height: "auto", display: "block" }} />
          <div className="collection-caption">
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{item.title}</span>
            {item.href && (
              <Link href={item.href} onClick={(e) => e.stopPropagation()} style={{ color: "white", fontSize: 12, textDecoration: "none", flexShrink: 0 }}>
                Details →
              </Link>
            )}
          </div>
        </div>
      ))}
    </Masonry>
  );
}

function GridLayout({ items, offset, onOpen, compact }: { items: CollectionItem[]; offset: number; onOpen?: Props["onOpen"]; compact?: boolean }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${compact ? 130 : 160}px, 1fr))`, gap: "18px 12px" }}>
      {items.map((item, i) => (
        <div key={item.id} className="collection-tile" style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}>
          <div
            style={{ position: "relative", aspectRatio: "1 / 1", borderRadius: 6, overflow: "hidden", background: "rgba(128,128,128,0.15)", cursor: onOpen ? "pointer" : undefined }}
            onClick={() => onOpen?.(offset + i)}
          >
            <Img
              item={item}
              src={item.thumb}
              sizes="(max-width: 600px) 50vw, 200px"
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
          <div style={{ marginTop: 6, fontSize: 13, lineHeight: 1.35, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            <Title item={item} />
          </div>
        </div>
      ))}
    </div>
  );
}

function RowsLayout({ items, offset, onOpen }: { items: CollectionItem[]; offset: number; onOpen?: Props["onOpen"] }) {
  return (
    <div>
      {items.map((item, i) => (
        <div key={item.id} className="collection-row collection-tile" style={{ animationDelay: `${Math.min(i, 10) * 50}ms` }}>
          <div style={{ cursor: onOpen ? "pointer" : undefined }} onClick={() => onOpen?.(offset + i)}>
            <Img
              item={item}
              src={item.large ?? item.thumb}
              sizes="(max-width: 700px) 100vw, 60vw"
              style={{ width: "100%", height: "auto", maxHeight: "75vh", objectFit: "contain", objectPosition: "left top", display: "block", borderRadius: 4 }}
            />
          </div>
          <div>
            {item.details ?? (
              <h3 style={{ margin: 0, fontSize: "1.05em" }}><Title item={item} /></h3>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function Collection({ sections, view, onOpen, columns = { xs: 2, sm: 3, md: 4, lg: 5 }, compact }: Props) {
  let offset = 0;
  const grouped = sections.length > 1 || (sections[0]?.label ?? null) !== null;
  return (
    <div>
      <style>{`
        @keyframes collectionFadeIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
        .collection-tile { animation: collectionFadeIn 0.3s ease both; }
        .collection-caption {
          position: absolute; bottom: 0; left: 0; right: 0; display: flex; justify-content: space-between;
          align-items: center; gap: 8px; padding: 6px 8px; font-size: 13px; color: white;
          background: rgba(0,0,0,0.55); opacity: 0; transition: opacity 0.2s;
        }
        .collection-tile:hover .collection-caption { opacity: 1; }
        .collection-row {
          display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 24px; align-items: start;
          padding: 20px 0; border-top: 1px solid rgba(128,128,128,0.25);
        }
        .collection-row:first-child { border-top: none; padding-top: 0; }
        @media (max-width: 700px) { .collection-row { grid-template-columns: 1fr; gap: 12px; } }
      `}</style>
      {sections.map((section) => {
        const start = offset;
        offset += section.items.length;
        return (
          <section key={section.label ?? "all"} style={{ marginBottom: grouped ? 32 : 0 }}>
            {grouped && (
              <h2 style={{ fontSize: 15, fontWeight: 600, margin: "0 0 12px", display: "flex", gap: 8, alignItems: "baseline" }}>
                {section.label ?? "Other"}
                <span style={{ color: muted, fontWeight: 400, fontSize: 13 }}>{section.items.length}</span>
              </h2>
            )}
            {view === "masonry" && <MasonryLayout items={section.items} offset={start} onOpen={onOpen} columns={columns} />}
            {view === "grid" && <GridLayout items={section.items} offset={start} onOpen={onOpen} compact={compact} />}
            {view === "rows" && <RowsLayout items={section.items} offset={start} onOpen={onOpen} />}
          </section>
        );
      })}
    </div>
  );
}

/**
 * Splits items into titled groups by a key. Items without a value go last (label null).
 * `order` "desc" suits years (newest first); "asc" suits names.
 */
export function groupBy<T>(items: T[], keyOf: (item: T) => string | null | undefined, order: "asc" | "desc" = "asc") {
  const map = new Map<string, T[]>();
  const rest: T[] = [];
  for (const item of items) {
    const k = keyOf(item);
    if (k) map.set(k, [...(map.get(k) ?? []), item]);
    else rest.push(item);
  }
  const keys = [...map.keys()].sort((a, b) => (order === "desc" ? b.localeCompare(a) : a.localeCompare(b)));
  const groups: { label: string | null; items: T[] }[] = keys.map((k) => ({ label: k, items: map.get(k)! }));
  if (rest.length) groups.push({ label: null, items: rest });
  return groups;
}
