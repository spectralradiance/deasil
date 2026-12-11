// One species: your description (or, until you write one, the Wikipedia summary), reference links, and every photo of it.

"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { PortableText } from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import { client } from "../../../sanity-client";
import type { Photograph } from "../../[...slug]/types";
import { PHOTO_FIELDS, photoPath } from "../../[...slug]/utils";
import AlbumView from "../../[...slug]/AlbumView";

type SpeciesDoc = {
  _id: string;
  title: string;
  scientificName: string | null;
  matchStatus: string | null;
  rank: string | null;
  nonNative: boolean | null;
  groupPath: string[] | null;
  family: string | null;
  conservationStatus: string | null;
  description: PortableTextBlock[] | null;
  referenceSummary: string | null;
  wikipediaUrl: string | null;
  inaturalistUrl: string | null;
  places: { title: string; slug: string }[];
  photographs: Photograph[];
};

const QUERY = `
  *[_type == "species" && slug.current == $slug][0] {
    _id,
    title,
    scientificName,
    matchStatus,
    rank,
    nonNative,
    groupPath,
    "family": taxonomy.family,
    conservationStatus,
    description,
    referenceSummary,
    wikipediaUrl,
    inaturalistUrl,
    "places": *[_type == "location" && _id in *[_type == "photograph" && references(^.^._id)].location._ref] | order(title asc) {
      title, "slug": slug.current
    },
    "photographs": *[_type == "photograph" && references(^._id)] | order(captureDateTime desc) { ${PHOTO_FIELDS} }
  }
`;

const link = { color: "#007ACC", textDecoration: "none" };

function Intro({ species }: { species: SpeciesDoc }) {
  // An unreviewed iNaturalist match might be the wrong taxon, so its name, summary and links stay hidden.
  const reviewed = species.matchStatus !== "check";
  const facts = [
    species.groupPath?.join(" › "),
    reviewed && species.family && species.rank === "species" ? `Family ${species.family}` : null,
    species.nonNative ? "Non-native" : null,
    reviewed && species.conservationStatus ? `Conservation status: ${species.conservationStatus}` : null,
  ].filter(Boolean);

  return (
    <div style={{ maxWidth: 720, margin: "16px 0 0" }}>
      {reviewed && species.scientificName && (
        <p style={{ fontStyle: "italic", fontSize: "1.1em", margin: "0 0 4px" }}>{species.scientificName}</p>
      )}
      {facts.length > 0 && <p style={{ color: "#888", fontSize: 14, margin: "0 0 16px" }}>{facts.join(" · ")}</p>}

      {species.description?.length ? (
        <PortableText value={species.description} />
      ) : (
        reviewed &&
        species.referenceSummary && (
          <blockquote style={{ margin: "0 0 16px", paddingLeft: 16, borderLeft: "3px solid rgba(128,128,128,0.3)" }}>
            <p style={{ margin: 0 }}>{species.referenceSummary}</p>
            <footer style={{ color: "#888", fontSize: 13, marginTop: 6 }}>
              From{" "}
              {species.wikipediaUrl ? (
                <a href={species.wikipediaUrl} target="_blank" rel="noopener noreferrer" style={link}>Wikipedia</a>
              ) : (
                "Wikipedia"
              )}
              , CC BY-SA 4.0
            </footer>
          </blockquote>
        )
      )}

      {species.places.length > 0 && (
        <p style={{ fontSize: 14, margin: "0 0 8px" }}>
          <span style={{ color: "#888" }}>Photographed at </span>
          {species.places.map((p, i) => (
            <span key={p.slug}>
              {i > 0 && ", "}
              <Link href={`/photos/places/${p.slug}`} style={link}>{p.title}</Link>
            </span>
          ))}
        </p>
      )}

      {reviewed && (species.inaturalistUrl || (species.wikipediaUrl && species.description?.length)) && (
        <p style={{ fontSize: 14, margin: 0, display: "flex", gap: 16 }}>
          {species.inaturalistUrl && (
            <a href={species.inaturalistUrl} target="_blank" rel="noopener noreferrer" style={link}>iNaturalist</a>
          )}
          {species.wikipediaUrl && species.description?.length ? (
            <a href={species.wikipediaUrl} target="_blank" rel="noopener noreferrer" style={link}>Wikipedia</a>
          ) : null}
        </p>
      )}
    </div>
  );
}

export default function SpeciesPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [species, setSpecies] = useState<SpeciesDoc | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    client
      .fetch<SpeciesDoc | null>(QUERY, { slug })
      .then(setSpecies)
      .catch((e) => console.error("Error fetching species:", e))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}><p>Loading...</p></main>;
  }

  if (!species) {
    return (
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        <Link href="/photos/species" style={{ ...link, fontSize: 14 }}>← All species</Link>
        <p style={{ color: "#888", marginTop: 16 }}>Species not found.</p>
      </main>
    );
  }

  return (
    <AlbumView
      albumData={{ _id: species._id, title: species.title, photographs: species.photographs ?? [] }}
      currentPath={`/photos/species/${slug}`}
      backHref="/photos/species"
      backLabel="All species"
      photoHref={photoPath}
      intro={<Intro species={species} />}
    />
  );
}
