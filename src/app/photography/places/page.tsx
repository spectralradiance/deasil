// A map of the places, then the places grouped under their regions (top-level places), in masonry, grid or rows view.

"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { SanityImageSource } from "@sanity/image-url";
import { client } from "../../sanity-client";
import Collection, { type CollectionItem, type CollectionSection, type ViewMode } from "../../components/collection/Collection";
import ViewControls, { useStoredState, VIEW_MODES } from "../../components/collection/ViewControls";
import { builder, smugmugResize } from "../[...slug]/utils";
import type { MapPlace } from "./PlacesMap";

const PlacesMap = dynamic(() => import("./PlacesMap"), { ssr: false });

type Cover = { image: SanityImageSource | null; sourceUrl: string | null; dims: { width: number; height: number } | null } | null;

type Place = {
  _id: string;
  title: string;
  slug: string;
  count: number;
  speciesCount: number;
  cover: Cover;
  places: MapPlace[];
};

type Region = Place & { children: Place[] };

/** A place: its photo count, newest photo, and the places inside it that have photos. */
const PLACE_FIELDS = `
  _id,
  title,
  "slug": slug.current,
  "count": count(*[_type == "photograph" && ^.slug.current in locationSlugs]),
  "speciesCount": count(array::unique(*[_type == "photograph" && ^.slug.current in locationSlugs].species[]._ref)),
  "cover": *[_type == "photograph" && ^.slug.current in locationSlugs] | order(captureDateTime desc)[0] {
    image, sourceUrl, "dims": image.asset->metadata.dimensions
  },
  "places": *[_type == "location" && parentSlug == ^.slug.current
    && count(*[_type == "photograph" && ^.slug.current in locationSlugs]) > 0] | order(title asc) {
    title, "slug": slug.current, "count": count(*[_type == "photograph" && ^.slug.current in locationSlugs])
  }
`;

const QUERY = `
  *[_type == "location" && !defined(parentSlug) && defined(slug.current)] | order(title asc) {
    ${PLACE_FIELDS},
    "children": *[_type == "location" && parentSlug == ^.slug.current] | order(title asc) { ${PLACE_FIELDS} }[count > 0]
  }[count > 0]
`;

const link = { color: "var(--link)", textDecoration: "none" };
const muted = "var(--muted)";
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const hrefOf = (p: { slug: string }) => `/photography/places/${p.slug}`;

function PlaceDetails({ place }: { place: Place }) {
  return (
    <div style={{ fontSize: 14, lineHeight: 1.6 }}>
      <h3 style={{ margin: 0, fontSize: "1.2em" }}>
        <Link href={hrefOf(place)} style={{ color: "inherit", textDecoration: "none" }}>{place.title}</Link>
      </h3>
      <div style={{ color: muted, marginBottom: 10 }}>
        {plural(place.count, "photo")}
        {place.speciesCount > 0 && ` · ${plural(place.speciesCount, "species").replace("speciess", "species")}`}
      </div>
      {place.places.length > 0 && (
        <p style={{ margin: "0 0 10px" }}>
          {place.places.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ", "}
              <Link href={hrefOf(p)} style={link}>{p.title}</Link>
            </span>
          ))}
        </p>
      )}
      <Link href={hrefOf(place)} style={{ ...link, fontSize: 13 }}>Place page →</Link>
    </div>
  );
}

function toItem(place: Place): CollectionItem {
  const img = place.cover?.image;
  return {
    id: place._id,
    title: place.title,
    subtitle: plural(place.count, "photo"),
    href: hrefOf(place),
    thumb: img ? builder.image(img).width(600).auto("format").url() : place.cover?.sourceUrl ? smugmugResize(place.cover.sourceUrl, "L") : "",
    large: img ? builder.image(img).width(1000).auto("format").url() : undefined,
    width: place.cover?.dims?.width ?? 1500,
    height: place.cover?.dims?.height ?? 1000,
    optimized: false,
    details: <PlaceDetails place={place} />,
  };
}

export default function PlacesIndexPage() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [view, setView] = useStoredState<ViewMode>("places:view", "grid", VIEW_MODES);
  const [groupChoice, setGroup] = useStoredState<string>("places:group", "region");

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

  // A region with no places inside shows as a tile of its own.
  const sections = useMemo<CollectionSection[]>(() => {
    const byRegion = regions.map((r) => ({
      label: r.title,
      href: hrefOf(r),
      items: (r.children.length ? r.children : [r]).map(toItem),
    }));
    if (groupChoice === "region") return byRegion;
    const all = byRegion.flatMap((s) => s.items).sort((a, b) => a.title.localeCompare(b.title));
    return [{ label: null, items: all }];
  }, [regions, groupChoice]);
  const mapPlaces = useMemo<MapPlace[]>(
    () => regions.flatMap((r) => [r, ...r.children.flatMap((c) => [c, ...c.places])]).map(({ title, slug, count }) => ({ title, slug, count })),
    [regions],
  );
  const total = sections.reduce((n, s) => n + s.items.length, 0);

  return (
    <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
      <h1 style={{ margin: "0 0 12px 0" }}>Places</h1>
      <Link href="/photography" style={{ ...link, fontSize: "14px", display: "inline-block" }}>← Back to Photos</Link>

      {loading && <p className="loading">Loading...</p>}
      {error && <p style={{ color: "var(--muted)" }}>Couldn&apos;t load places right now.</p>}
      {!loading && !error && regions.length === 0 && <p style={{ color: "var(--muted)" }}>No places yet.</p>}
      {!loading && regions.length > 0 && (
        <>
          <div style={{ marginTop: 16 }}><PlacesMap places={mapPlaces} /></div>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, margin: "8px 0 24px" }}>
            <span style={{ color: "var(--muted)", fontSize: 14 }}>{plural(total, "place")}</span>
            <ViewControls
              view={view}
              onView={setView}
              group={groupChoice === "region" ? "region" : "none"}
              onGroup={setGroup}
              groups={[{ value: "region", label: "Region" }]}
            />
          </div>
          <Collection sections={sections} view={view} captions="always" />
        </>
      )}
    </main>
  );
}
