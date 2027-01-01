// Index of every species that has at least one photo, in masonry, grid or rows view, grouped the
// way the Lightroom keyword tree groups them (or by kingdom, or not at all).

"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { SanityImageSource } from "@sanity/image-url";
import { client } from "../../sanity-client";
import Collection, { groupBy, type CollectionItem, type ViewMode } from "../../components/collection/Collection";
import ViewControls, { useStoredState, VIEW_MODES } from "../../components/collection/ViewControls";
import { builder, smugmugResize } from "../[...slug]/utils";

type SpeciesItem = {
  _id: string;
  title: string;
  slug: string;
  scientificName: string | null;
  matchStatus: string | null;
  groupPath: string[] | null;
  nonNative: boolean | null;
  summary: string | null;
  count: number;
  cover: { image: SanityImageSource | null; sourceUrl: string | null; dims: { width: number; height: number } | null } | null;
};

const QUERY = `
  *[_type == "species" && defined(slug.current)] {
    _id,
    title,
    "slug": slug.current,
    scientificName,
    matchStatus,
    groupPath,
    nonNative,
    "summary": referenceSummary,
    "count": count(*[_type == "photograph" && references(^._id)]),
    "cover": *[_type == "photograph" && references(^._id)] | order(captureDateTime desc)[0] {
      image, sourceUrl, "dims": image.asset->metadata.dimensions
    }
  }[count > 0] | order(title asc)
`;

const muted = "var(--muted)";

/** "Animal > Bird > Corvids" files under "Bird"; a species directly under "Animal" files under "Animal". */
function sectionOf(item: SpeciesItem): string {
  const path = item.groupPath ?? [];
  return path[1] ?? path[0] ?? "Other";
}

const GROUPS = [
  { value: "group", label: "Group", key: sectionOf },
  { value: "kingdom", label: "Kingdom", key: (i: SpeciesItem) => i.groupPath?.[0] ?? "Other" },
];

const showName = (item: SpeciesItem) => item.scientificName && item.matchStatus !== "check";

function SpeciesDetails({ item, href }: { item: SpeciesItem; href: string }) {
  return (
    <div style={{ fontSize: 14, lineHeight: 1.6 }}>
      <h3 style={{ margin: 0, fontSize: "1.2em" }}>
        <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>{item.title}</Link>
      </h3>
      {showName(item) && <div style={{ fontStyle: "italic", color: muted }}>{item.scientificName}</div>}
      <div style={{ color: muted, fontSize: 13, margin: "4px 0 10px" }}>
        {(item.groupPath ?? []).join(" › ")}
        {item.nonNative && <span style={{ color: "#c77700" }}> · Non-native</span>}
        {" · "}{item.count} {item.count === 1 ? "photo" : "photos"}
      </div>
      {item.summary && item.matchStatus !== "check" && (
        <p style={{ margin: "0 0 10px", display: "-webkit-box", WebkitLineClamp: 5, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {item.summary}
        </p>
      )}
      <Link href={href} style={{ color: "var(--link)", textDecoration: "none", fontSize: 13 }}>Species page →</Link>
    </div>
  );
}

function toItem(item: SpeciesItem): CollectionItem {
  const href = `/photography/species/${item.slug}`;
  const img = item.cover?.image;
  return {
    id: item._id,
    title: item.title,
    subtitle: showName(item) ? item.scientificName! : `${item.count} ${item.count === 1 ? "photo" : "photos"}`,
    href,
    thumb: img ? builder.image(img).width(600).auto("format").url() : item.cover?.sourceUrl ? smugmugResize(item.cover.sourceUrl, "L") : "",
    large: img ? builder.image(img).width(1000).auto("format").url() : undefined,
    width: item.cover?.dims?.width ?? 1500,
    height: item.cover?.dims?.height ?? 1000,
    optimized: false,
    details: <SpeciesDetails item={item} href={href} />,
  };
}

export default function SpeciesIndexPage() {
  const [items, setItems] = useState<SpeciesItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [view, setView] = useStoredState<ViewMode>("species:view", "grid", VIEW_MODES);
  const [groupChoice, setGroup] = useStoredState<string>("species:group", "group");

  useEffect(() => {
    client
      .fetch<SpeciesItem[]>(QUERY)
      .then((data) => setItems(data ?? []))
      .catch((e) => {
        console.error("Error fetching species:", e);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const active = GROUPS.find((g) => g.value === groupChoice);
  const sections = useMemo(
    () =>
      (active ? groupBy(items, active.key) : [{ label: null, items }]).map((s) => ({ label: s.label, items: s.items.map(toItem) })),
    [items, active],
  );

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>Species</h1>
      <Link href="/photography" style={{ color: "var(--link)", textDecoration: "none", fontSize: "14px", display: "inline-block" }}>
        ← Back to Photos
      </Link>

      {loading && <p className="loading">Loading...</p>}
      {error && <p style={{ color: "var(--muted)" }}>Couldn&apos;t load species right now.</p>}
      {!loading && !error && items.length === 0 && <p style={{ color: "var(--muted)" }}>No species yet.</p>}
      {!loading && items.length > 0 && (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, margin: "8px 0 24px" }}>
            <span style={{ color: "var(--muted)", fontSize: 14 }}>{items.length} species</span>
            <ViewControls view={view} onView={setView} group={active?.value ?? "none"} onGroup={setGroup} groups={GROUPS} />
          </div>
          <Collection sections={sections} view={view} captions="always" />
        </>
      )}
    </main>
  );
}
