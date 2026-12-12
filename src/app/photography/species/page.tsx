// Index of every species that has at least one photo, grouped the way the Lightroom keyword tree groups them.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { SanityImageSource } from "@sanity/image-url";
import { client } from "../../sanity-client";
import { builder, smugmugResize } from "../[...slug]/utils";

type SpeciesItem = {
  _id: string;
  title: string;
  slug: string;
  scientificName: string | null;
  matchStatus: string | null;
  groupPath: string[] | null;
  count: number;
  cover: { image: SanityImageSource | null; sourceUrl: string | null } | null;
};

const QUERY = `
  *[_type == "species" && defined(slug.current)] {
    _id,
    title,
    "slug": slug.current,
    scientificName,
    matchStatus,
    groupPath,
    "count": count(*[_type == "photograph" && references(^._id)]),
    "cover": *[_type == "photograph" && references(^._id)] | order(captureDateTime desc)[0] { image, sourceUrl }
  }[count > 0] | order(title asc)
`;

function coverUrl(item: SpeciesItem): string | null {
  if (item.cover?.image) return builder.image(item.cover.image).width(400).height(400).auto("format").url();
  if (item.cover?.sourceUrl) return smugmugResize(item.cover.sourceUrl, "M");
  return null;
}

/** "Animal > Bird > Corvids" files under "Bird"; a species directly under "Animal" files under "Animal". */
function sectionOf(item: SpeciesItem): string {
  const path = item.groupPath ?? [];
  return path[1] ?? path[0] ?? "Other";
}

export default function SpeciesIndexPage() {
  const [items, setItems] = useState<SpeciesItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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

  const sections = new Map<string, SpeciesItem[]>();
  for (const item of items) {
    const key = sectionOf(item);
    sections.set(key, [...(sections.get(key) ?? []), item]);
  }
  const ordered = [...sections.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>Species</h1>
      <Link href="/photography" style={{ color: "#007ACC", textDecoration: "none", fontSize: "14px", display: "inline-block" }}>
        ← Back to Photos
      </Link>

      {loading && <p>Loading...</p>}
      {error && <p style={{ color: "#888" }}>Couldn&apos;t load species right now.</p>}
      {!loading && !error && items.length === 0 && <p style={{ color: "#888" }}>No species yet.</p>}
      {!loading && items.length > 0 && (
        <p style={{ color: "#888", fontSize: "14px", margin: "8px 0 0" }}>{items.length} species</p>
      )}

      {ordered.map(([section, list]) => (
        <section key={section} style={{ marginTop: 32 }}>
          <h2 style={{ marginBottom: 16 }}>{section}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 16 }}>
            {list.map((item) => {
              const src = coverUrl(item);
              return (
                <Link key={item._id} href={`/photography/species/${item.slug}`} style={{ textDecoration: "none", color: "inherit" }}>
                  <div style={{ width: "100%", aspectRatio: "1 / 1", overflow: "hidden", borderRadius: 8, background: "#222" }}>
                    {src && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={src} alt={item.title} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    )}
                  </div>
                  <div style={{ marginTop: 8, fontSize: "0.9em", fontWeight: 500 }}>{item.title}</div>
                  {item.scientificName && item.matchStatus !== "check" && (
                    <div style={{ fontSize: "0.8em", fontStyle: "italic", color: "#888" }}>{item.scientificName}</div>
                  )}
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
