// One species: its description (yours, or until you write one, the Wikipedia summary), classification,
// when and where it was photographed, reference links, and every photo of it.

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
  taxonomy: Partial<Record<(typeof RANKS)[number], string>> | null;
  conservationStatus: string | null;
  description: PortableTextBlock[] | null;
  referenceSummary: string | null;
  wikipediaUrl: string | null;
  inaturalistUrl: string | null;
  places: { title: string; slug: string }[];
  photographs: Photograph[];
};

const RANKS = ["kingdom", "phylum", "class", "order", "family", "genus", "species"] as const;
const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const QUERY = `
  *[_type == "species" && slug.current == $slug][0] {
    _id,
    title,
    scientificName,
    matchStatus,
    rank,
    nonNative,
    groupPath,
    taxonomy,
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

const link = { color: "var(--link)", textDecoration: "none" };
const muted = "var(--muted)";
const rule = "1px solid rgba(128,128,128,0.25)";

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={{ fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: muted, margin: "0 0 10px" }}>
      {children}
    </h2>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return <section style={{ borderTop: rule, padding: "18px 0" }}>{children}</section>;
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: "warn" }) {
  return (
    <span
      style={{
        display: "inline-block", fontSize: 12, padding: "3px 9px", borderRadius: 999,
        border: tone === "warn" ? "1px solid rgba(230,150,40,0.6)" : rule,
        color: tone === "warn" ? "rgb(230,150,40)" : "inherit",
      }}
    >
      {children}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

/** Twelve cells, one per month, filled in for months with at least one photo. */
function MonthStrip({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(12, 1fr)", gap: 3 }} data-reveal-children aria-label="Months photographed">
      {counts.map((n, i) => (
        <div key={i} title={`${MONTH_NAMES[i]}: ${n} ${n === 1 ? "photo" : "photos"}`} style={{ textAlign: "center" }}>
          <div
            style={{
              height: 22, borderRadius: 3,
              background: n ? `color-mix(in srgb, var(--link) ${35 + 65 * (n / max)}%, transparent)` : "rgba(128,128,128,0.15)",
            }}
          />
          <div style={{ fontSize: 10, color: muted, marginTop: 3 }}>{MONTHS[i]}</div>
        </div>
      ))}
    </div>
  );
}

function SpeciesInfo({ species }: { species: SpeciesDoc }) {
  // An unreviewed iNaturalist match might be the wrong taxon, so its name, summary and links stay hidden.
  const reviewed = species.matchStatus !== "check";
  const photos = species.photographs ?? [];
  const dated = photos.map((p) => p.captureDateTime).filter((d): d is string => !!d).sort();
  const months = Array<number>(12).fill(0);
  for (const d of dated) months[new Date(d).getMonth()]++;
  const ladder = reviewed ? RANKS.filter((r) => species.taxonomy?.[r]) : [];

  return (
    <div>
      {reviewed && species.scientificName && (
        <p style={{ fontStyle: "italic", fontSize: "1.25em", margin: "0 0 10px" }}>{species.scientificName}</p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0 0 18px" }}>
        {species.groupPath?.length ? <Chip>{species.groupPath[species.groupPath.length - 1]}</Chip> : null}
        {reviewed && species.rank && species.rank !== "species" && <Chip>{species.rank}</Chip>}
        {species.nonNative && <Chip tone="warn">Non-native</Chip>}
        {reviewed && species.conservationStatus && <Chip>{species.conservationStatus}</Chip>}
      </div>

      {species.description?.length ? (
        <div style={{ lineHeight: 1.6, marginBottom: 18 }}>
          <PortableText value={species.description} />
        </div>
      ) : (
        reviewed &&
        species.referenceSummary && (
          <div style={{ marginBottom: 18 }}>
            <p style={{ lineHeight: 1.6, margin: 0 }}>{species.referenceSummary}</p>
            <p style={{ color: muted, fontSize: 12, margin: "8px 0 0" }}>
              From{" "}
              {species.wikipediaUrl ? (
                <a href={species.wikipediaUrl} target="_blank" rel="noopener noreferrer" style={link}>Wikipedia</a>
              ) : (
                "Wikipedia"
              )}
              , CC BY-SA 4.0
            </p>
          </div>
        )
      )}

      <Section>
        <Heading>Sightings</Heading>
        <p style={{ margin: "0 0 12px", fontSize: 14 }}>
          {photos.length} {photos.length === 1 ? "photo" : "photos"}
          {dated.length > 0 && (
            <span style={{ color: muted }}>
              {" · "}
              {dated.length === 1 || formatDate(dated[0]) === formatDate(dated[dated.length - 1])
                ? formatDate(dated[0])
                : `${formatDate(dated[0])} – ${formatDate(dated[dated.length - 1])}`}
            </span>
          )}
        </p>
        {dated.length > 0 && <MonthStrip counts={months} />}
        {species.places.length > 0 && (
          <p style={{ fontSize: 14, margin: "14px 0 0", lineHeight: 1.7 }}>
            {species.places.map((p, i) => (
              <span key={p.slug}>
                {i > 0 && <span style={{ color: muted }}> · </span>}
                <Link href={`/photography/places/${p.slug}`} style={link}>{p.title}</Link>
              </span>
            ))}
          </p>
        )}
      </Section>

      {ladder.length > 0 && (
        <Section>
          <Heading>Classification</Heading>
          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 16px", margin: 0, fontSize: 14 }}>
            {ladder.map((r) => (
              <div key={r} style={{ display: "contents" }}>
                <dt style={{ color: muted, textTransform: "capitalize" }}>{r}</dt>
                <dd style={{ margin: 0, fontStyle: r === "genus" || r === "species" ? "italic" : "normal" }}>
                  {species.taxonomy?.[r]}
                </dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {reviewed && (species.inaturalistUrl || species.wikipediaUrl) && (
        <Section>
          <Heading>Learn more</Heading>
          <p style={{ fontSize: 14, margin: 0, display: "flex", gap: 16 }}>
            {species.inaturalistUrl && (
              <a href={species.inaturalistUrl} target="_blank" rel="noopener noreferrer" style={link}>iNaturalist ↗</a>
            )}
            {species.wikipediaUrl && (
              <a href={species.wikipediaUrl} target="_blank" rel="noopener noreferrer" style={link}>Wikipedia ↗</a>
            )}
          </p>
        </Section>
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
    return <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}><p className="loading">Loading...</p></main>;
  }

  if (!species) {
    return (
      <main style={{ maxWidth: 1200, margin: "0 auto", padding: 24 }}>
        <Link href="/photography/species" style={{ ...link, fontSize: 14 }}>← All species</Link>
        <p style={{ color: "var(--muted)", marginTop: 16 }}>Species not found.</p>
      </main>
    );
  }

  return (
    <AlbumView
      albumData={{ _id: species._id, title: species.title, photographs: species.photographs ?? [] }}
      currentPath={`/photography/species/${slug}`}
      backHref="/photography/species"
      backLabel="All species"
      photoHref={photoPath}
      aside={<SpeciesInfo species={species} />}
      hideGroups={["species"]}
    />
  );
}
