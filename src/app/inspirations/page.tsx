// The few authors, organizations and artists the site draws on most, from picks.json, with pictures from images.json
// (scripts/inspirations/fetch-images.mjs). What the page used to list is in scripts/inspirations/later.
//
// Books link to a search for a copy, or to their publisher. Albums play in Bandcamp's player, in a bar
// under the main menu, which keeps playing on other pages.

"use client";

import { useEffect } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { useMusic } from "../MusicContext";
import picks from "./picks.json";
import images from "./images.json";

type Book = {
  title: string;
  year: number;
  description: string;
  /** Who else wrote it. */
  with?: string;
  /** Who wrote it, where the heading names several people. */
  by?: string;
  /** Where to find it, if Open Library's search doesn't. With `source`, the page is its publisher's. */
  url?: string;
  source?: string;
};
type Author = { name: string; about: string; books: Book[] };
type Album = { title: string; creator: string; year: number; album: string; url: string; description: string };

const muted = { color: "var(--muted)" };
const link = { color: "var(--link)" };
const pictureOf = (title: string) => (images as Record<string, { src: string; width: number; height: number }>)[title];

// Open Library lists editions to borrow or buy. It doesn't match subtitles.
const findCopyUrl = (title: string, author: string) =>
  `https://openlibrary.org/search?${new URLSearchParams({ title, author })}`;

function Heading({ name, about }: { name: string; about: string }) {
  return (
    <>
      <h3 style={{ fontSize: "1.5rem", lineHeight: 1.25 }}>{name}</h3>
      <p style={{ marginTop: 8, lineHeight: 1.6, maxWidth: "65ch" }}>{about}</p>
    </>
  );
}

function BookEntry({ book, author }: { book: Book; author: string }) {
  const picture = pictureOf(book.title);
  const byline = [book.by ?? (book.with && `With ${book.with}`), book.year].filter(Boolean).join(" · ");
  return (
    <li style={{ display: "flex", gap: 20, alignItems: "flex-start" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...picture} alt="" loading="lazy" style={{ flex: "0 0 auto", width: 96, height: "auto", borderRadius: 3 }} />
      <div style={{ minWidth: 0 }}>
        <h4 style={{ fontSize: "1.1rem", lineHeight: 1.3 }}>{book.title}</h4>
        <p style={{ ...muted, fontSize: "0.9rem" }}>{byline}</p>
        <p style={{ margin: "6px 0", lineHeight: 1.6, maxWidth: "60ch" }}>{book.description}</p>
        <a href={book.url ?? findCopyUrl(book.title, author)} target="_blank" rel="noreferrer" style={{ ...link, fontSize: "0.9rem" }}>
          {book.source ?? "Find a copy"} ⤤
        </a>
      </div>
    </li>
  );
}

function AlbumEntry({ title, creator, year, album, url, description }: Album) {
  const { album: on, playAlbum, stop } = useMusic();
  const playing = on?.id === album;
  return (
    <li style={{ display: "flex", flexDirection: "column" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img {...pictureOf(title)} alt="" loading="lazy" style={{ width: "100%", height: "auto", aspectRatio: "1", objectFit: "cover", borderRadius: 3 }} />
      <h4 style={{ marginTop: 10, lineHeight: 1.3 }}>{title}</h4>
      <p style={{ ...muted, fontSize: "0.9rem" }}>{creator} · {year}</p>
      <p style={{ margin: "6px 0 10px", fontSize: "0.95rem", lineHeight: 1.5 }}>{description}</p>
      <div style={{ marginTop: "auto", display: "flex", alignItems: "center", gap: 14 }}>
        <Button
          variant="outlined"
          size="small"
          aria-label={`${playing ? "Stop" : "Play"} ${title}`}
          onClick={() => (playing ? stop() : playAlbum({ id: album, title, creator, url }))}
        >
          {playing ? "Stop" : "Play"}
        </Button>
        <a href={url} target="_blank" rel="noreferrer" aria-label={`${title} on Bandcamp`} style={{ ...link, fontSize: "0.9rem" }}>Bandcamp ⤤</a>
      </div>
    </li>
  );
}

const sectionTitle = { fontSize: "1rem", fontWeight: 400, ...muted, borderBottom: "1px solid rgba(128,128,128,0.3)", paddingBottom: 6 };

export default function InspirationsPage() {
  useEffect(() => {
    document.title = "Inspirations · Deasil";
  }, []);

  return (
    <Box component="main" sx={{ maxWidth: 860, mx: "auto", px: 2, pt: { xs: 4, sm: 6 }, pb: { xs: 6, sm: 10 } }}>
      <h1>Inspirations</h1>
      <p style={{ marginTop: 8, maxWidth: "65ch", lineHeight: 1.6 }}>
        Spiritual ecology is where many fields meet, among them religion, ecology, philosophy, cosmology and
        Indigenous knowledge. These are a few good places to begin.
      </p>

      <Box component="section" sx={{ mt: 6 }}>
        <h2 style={sectionTitle}>Books</h2>
        {(picks.authors as Author[]).map(({ name, about, books }) => (
          <Box component="section" key={name} sx={{ mt: 5 }}>
            <Heading name={name} about={about} />
            <Box component="ul" sx={{ listStyle: "none", mt: 3, display: "grid", gap: 3.5 }}>
              {books.map((book) => <BookEntry key={book.title} book={book} author={book.by?.replace(/^Edited by /, "") ?? name.replace(/ \(.*/, "")} />)}
            </Box>
          </Box>
        ))}
      </Box>

      <Box component="section" sx={{ mt: 9 }}>
        <h2 style={sectionTitle}>Organizations</h2>
        <p style={{ ...muted, marginTop: 16, fontSize: "0.95rem" }}>Deasil has no official affiliation with any of these.</p>
        <Box component="ul" sx={{ listStyle: "none", mt: 3, display: "grid", gap: 3 }}>
          {picks.organizations.map(({ name, url, text }) => (
            <li key={name}>
              <h3 style={{ fontSize: "1.1rem", lineHeight: 1.3 }}>
                <a href={url} target="_blank" rel="noreferrer" style={link}>{name} ⤤</a>
              </h3>
              <p style={{ marginTop: 4, lineHeight: 1.6, maxWidth: "65ch" }}>{text}</p>
            </li>
          ))}
        </Box>
        <p style={{ marginTop: 24, lineHeight: 1.6, maxWidth: "65ch" }}>
          For many more books and websites, see{" "}
          <a href="https://religiousnaturalism.org/varieties-of-religious-naturalism/" target="_blank" rel="noreferrer" style={link}>
            Varieties of Religious Naturalism ⤤
          </a>
        </p>
      </Box>

      <Box component="section" sx={{ mt: 9 }}>
        <h2 style={sectionTitle}>Music</h2>
        {picks.music.map(({ name, about, albums }) => (
          <Box component="section" key={name} sx={{ mt: 5 }}>
            <Heading name={name} about={about} />
            <Box component="ul" sx={{ listStyle: "none", mt: 3, display: "grid", gap: 3, gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(3, 1fr)" } }}>
              {albums.map((album) => <AlbumEntry key={album.album} {...album} />)}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
