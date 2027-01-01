// One place: its description, the places inside it, the species seen there, and every photo from it or anywhere inside it.

"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { PortableText } from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import { client } from "../../../sanity-client";
import type { Photograph } from "../../[...slug]/types";
import { PHOTO_FIELDS, photoPath } from "../../[...slug]/utils";
import AlbumView from "../../[...slug]/AlbumView";

type Named = { title: string; slug: string };

type PlaceDoc = {
  _id: string;
  title: string;
  description: PortableTextBlock[] | null;
  parent: Named | null;
  children: Named[];
  species: Named[];
  photographs: Photograph[];
};

const QUERY = `
  *[_type == "location" && slug.current == $slug][0] {
    _id,
    title,
    description,
    "parent": *[_type == "location" && slug.current == ^.parentSlug][0] { title, "slug": slug.current },
    "children": *[_type == "location" && parentSlug == $slug
      && count(*[_type == "photograph" && ^.slug.current in locationSlugs]) > 0] | order(title asc) {
      title, "slug": slug.current
    },
    "species": *[_type == "species" && _id in *[_type == "photograph" && $slug in locationSlugs].species[]._ref] | order(title asc) {
      title, "slug": slug.current
    },
    "photographs": *[_type == "photograph" && $slug in locationSlugs] | order(captureDateTime desc) { ${PHOTO_FIELDS} }
  }
`;

const link = { color: "var(--link)", textDecoration: "none" };

function LinkList({ label, items, base }: { label: string; items: Named[]; base: string }) {
  if (items.length === 0) return null;
  return (
    <p style={{ fontSize: 14, margin: "0 0 8px" }}>
      <span style={{ color: "var(--muted)" }}>{label} </span>
      {items.map((item, i) => (
        <span key={item.slug}>
          {i > 0 && ", "}
          <Link href={`${base}/${item.slug}`} style={link}>{item.title}</Link>
        </span>
      ))}
    </p>
  );
}

export default function PlacePage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug: slugArr } = use(params);
  const slug = slugArr.join("/");
  const [place, setPlace] = useState<PlaceDoc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    client
      .fetch<PlaceDoc | null>(QUERY, { slug })
      .then(setPlace)
      .catch((e) => console.error("Error fetching place:", e))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}><p className="loading">Loading...</p></main>;
  }

  if (!place) {
    return (
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        <Link href="/photography/places" style={{ ...link, fontSize: 14 }}>← All places</Link>
        <p style={{ color: "var(--muted)", marginTop: 16 }}>Place not found.</p>
      </main>
    );
  }

  return (
    <AlbumView
      albumData={{ _id: place._id, title: place.title, photographs: place.photographs ?? [] }}
      currentPath={`/photography/places/${slug}`}
      backHref={place.parent ? `/photography/places/${place.parent.slug}` : "/photography/places"}
      backLabel={place.parent ? place.parent.title : "All places"}
      photoHref={photoPath}
      intro={
        <div style={{ maxWidth: 720, margin: "16px 0 0" }}>
          {place.description?.length ? <PortableText value={place.description} /> : null}
          <LinkList label="Within it:" items={place.children} base="/photography/places" />
          <LinkList label="Species seen here:" items={place.species} base="/photography/species" />
        </div>
      }
    />
  );
}
