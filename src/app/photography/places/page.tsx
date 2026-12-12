// The regions (top-level places), each linking to its own page.

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { client } from "../../sanity-client";

type Region = {
  _id: string;
  title: string;
  slug: string;
  count: number;
  places: { title: string; slug: string }[];
};

const QUERY = `
  *[_type == "location" && !defined(parentSlug) && defined(slug.current)] | order(title asc) {
    _id,
    title,
    "slug": slug.current,
    "count": count(*[_type == "photograph" && ^.slug.current in locationSlugs]),
    "places": *[_type == "location" && parentSlug == ^.slug.current
      && count(*[_type == "photograph" && ^.slug.current in locationSlugs]) > 0] | order(title asc) {
      title, "slug": slug.current
    }
  }[count > 0]
`;

const link = { color: "#007ACC", textDecoration: "none" };

export default function PlacesIndexPage() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    client
      .fetch<Region[]>(QUERY)
      .then((data) => setRegions(data ?? []))
      .catch((e) => {
        console.error("Error fetching places:", e);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>Places</h1>
      <Link href="/photography" style={{ ...link, fontSize: "14px", display: "inline-block" }}>← Back to Photos</Link>

      {loading && <p>Loading...</p>}
      {error && <p style={{ color: "#888" }}>Couldn&apos;t load places right now.</p>}
      {!loading && !error && regions.length === 0 && <p style={{ color: "#888" }}>No places yet.</p>}

      {regions.map((region) => (
        <section key={region._id} style={{ marginTop: 32 }}>
          <h2 style={{ marginBottom: 4 }}>
            <Link href={`/photography/places/${region.slug}`} style={{ color: "inherit", textDecoration: "none" }}>{region.title}</Link>
          </h2>
          <p style={{ color: "#888", fontSize: 14, margin: "0 0 12px" }}>
            {region.count} {region.count === 1 ? "photo" : "photos"}
          </p>
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexWrap: "wrap", gap: "8px 20px" }}>
            {region.places.map((p) => (
              <li key={p.slug}>
                <Link href={`/photography/places/${p.slug}`} style={link}>{p.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </main>
  );
}
