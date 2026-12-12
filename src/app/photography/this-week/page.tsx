// Photos taken within a few days of today's date in previous years, grouped by year.

"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { SanityImageSource } from "@sanity/image-url";
import { client } from "../../sanity-client";
import { builder, smugmugResize } from "../[...slug]/utils";
import { buildQuery, buildWindows } from "./windows";

type WeekPhoto = {
  _id: string;
  title: string | null;
  captureDateTime: string;
  width: number | null;
  height: number | null;
  sourceUrl: string | null;
  image: SanityImageSource | null;
};

type YearGroup = { year: number; photos: WeekPhoto[] };

const FIRST_PHOTO_YEAR_QUERY = `*[_type == "photograph" && defined(captureDateTime)] | order(captureDateTime asc)[0].captureDateTime`;

// Results only change at midnight, so keep them per calendar day (and per window size).
const cache = new Map<string, YearGroup[]>();

async function loadGroups(today: Date, radius: number): Promise<YearGroup[]> {
  const key = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}:${radius}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const first = await client.fetch<string | null>(FIRST_PHOTO_YEAR_QUERY);
  if (!first) return [];
  const firstYear = new Date(first).getUTCFullYear();
  const years: number[] = [];
  for (let y = firstYear; y < today.getFullYear(); y++) years.push(y);
  if (years.length === 0) return [];

  const windows = buildWindows(today.getMonth(), today.getDate(), years, radius, radius);
  const { query, params } = buildQuery(windows);
  const photos = await client.fetch<WeekPhoto[]>(query, params);

  const byYear = new Map<number, WeekPhoto[]>();
  for (const p of photos ?? []) {
    const y = new Date(p.captureDateTime).getUTCFullYear();
    byYear.set(y, [...(byYear.get(y) ?? []), p]);
  }
  const groups = [...byYear.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, photos: list }));
  cache.set(key, groups);
  return groups;
}

function tileUrl(p: WeekPhoto): string {
  if (p.image) return builder.image(p.image).width(1200).auto("format").url();
  if (p.sourceUrl) return smugmugResize(p.sourceUrl, "L");
  return "";
}

export default function ThisWeekPage() {
  const [groups, setGroups] = useState<YearGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [radius, setRadius] = useState(3);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    loadGroups(new Date(), radius)
      .then((g) => !cancelled && setGroups(g))
      .catch((e) => {
        console.error("Error fetching photos of the week:", e);
        if (!cancelled) setError(true);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [radius]);

  const todayLabel = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric" });

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>Photos of the week</h1>
      <Link href="/photography" style={{ color: "#007ACC", textDecoration: "none", fontSize: "14px", display: "inline-block" }}>
        ← Back to Photos
      </Link>
      <p style={{ color: "#888", fontSize: "14px", margin: "8px 0 24px" }}>
        Photos from within {radius} days of {todayLabel} in earlier years.
      </p>

      {loading && <p>Loading...</p>}
      {error && <p style={{ color: "#888" }}>Couldn&apos;t load photos right now.</p>}

      {!loading && !error && groups.length === 0 && (
        <div style={{ color: "#888" }}>
          <p>No photos from this time of year yet.</p>
          {radius < 7 && (
            <button
              type="button"
              onClick={() => setRadius(7)}
              style={{ background: "none", border: "none", padding: 0, color: "#007ACC", cursor: "pointer", font: "inherit" }}
            >
              Widen to ±7 days
            </button>
          )}
        </div>
      )}

      {groups.map((group, gi) => (
        <section key={group.year} style={{ marginTop: 32 }}>
          <h2 style={{ marginBottom: 16 }}>{group.year}</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
            {group.photos.map((p, pi) => {
              const src = tileUrl(p);
              if (!src) return null;
              const ratio = p.width && p.height ? `${p.width} / ${p.height}` : "3 / 2";
              const eager = gi === 0 && pi < 4;
              return (
                <figure key={p._id} style={{ margin: 0 }}>
                  <div style={{ position: "relative", width: "100%", aspectRatio: ratio, overflow: "hidden", borderRadius: 4, background: "#222" }}>
                    {p.image ? (
                      <Image
                        src={src}
                        alt={p.title ?? ""}
                        fill
                        sizes="(max-width: 600px) 50vw, 25vw"
                        loading={eager ? "eager" : "lazy"}
                        style={{ objectFit: "cover" }}
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={src}
                        alt={p.title ?? ""}
                        loading={eager ? "eager" : "lazy"}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    )}
                  </div>
                  <figcaption style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                    {new Date(p.captureDateTime).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}
                    {p.title ? ` · ${p.title}` : ""}
                  </figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </main>
  );
}
