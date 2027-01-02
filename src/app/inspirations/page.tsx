// Articles, podcasts, films, shows, books and albums that inspired the site, from the `inspiration` documents in
// Sanity (games there are left out, and the ids in hidden.json, which are off the page's theme of
// spiritual ecology), plus the books in books.json, the films, shows and albums
// in other.json, and the articles and podcasts in articles.json and podcasts.json. Ported from the Media List in mcdev.
//
// A book with a Project Gutenberg edition (scripts/library/books.json) can be read at
// /library/<slug> or downloaded; any other book links to a search for a copy. In books.json,
// `cover` is an Open Library cover id and `slug` names the Gutenberg edition.
//
// Articles and podcasts link to where they were first published, or to the author's or publisher's own
// page, never to a copy; `source` is that place's name. Newer books link to their publisher the same way.
// Podcasts are tagged `show` or `episode`.
//
// Grouped by kind, the most relevant to spiritual ecology first: the titles in relevance.json, in that
// order, then the rest tagged `ecology`, then everything else. The whole list shows the first few of
// each kind, with a link to the rest.
//
// Shown as masonry, a grid or rows, like the photo pages, with pictures from images.json
// (scripts/inspirations/fetch-images.mjs). Clicking an item slides out its description and tags under
// it; in rows they're always there, long ones cut short. The description is the intro of
// its Wikipedia article, fetched live, or our own text from books.json or albumDescriptions.ts.
// Albums also have a button that plays them in Bandcamp's player, in a bar under the main menu, which keeps
// playing on other pages.
//
// One category is shown at a time, picked from a menu beside the list (a dropdown on phones). It is
// kept in the URL hash (#tags=book,ecology), so it can be linked to and the back button works.

"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import CloseIcon from "@mui/icons-material/Close";
import { client } from "../sanity-client";
import { useMusic, type MusicAlbum } from "../MusicContext";
import { crossfade } from "../components/Motion";
import Collection, { type CollectionItem, type ViewMode } from "../components/collection/Collection";
import ViewControls, { useStoredState, VIEW_MODES } from "../components/collection/ViewControls";
import { epubUrl, type BookInfo } from "../library/types";
import { ALBUM_DESCRIPTIONS } from "./albumDescriptions";
import localArticles from "./articles.json";
import localBooks from "./books.json";
import localOthers from "./other.json";
import localPodcasts from "./podcasts.json";
import relevance from "./relevance.json";
import hidden from "./hidden.json";
import images from "./images.json";

type Item = {
  _id: string;
  title: string;
  creator: string;
  year: number;
  tags: string[];
  url: string | null;
  /** Whose page `url` is, to name in the link. */
  source?: string;
  preview: "wikipedia" | "bandcamp" | "none";
  wikipediaTitle: string | null;
  bandcampAlbumId: string | null;
  note: string | null;
  description?: string;
  edition?: BookInfo;
};

type LocalItem = Pick<Item, "title" | "creator" | "year" | "tags" | "description"> & {
  /** Books: Open Library cover id, for fetch-images.mjs. */
  cover?: number;
  /** Address of a picture, for fetch-images.mjs. */
  picture?: string;
  wikipediaTitle?: string;
  /** Articles, podcasts and books: the original. Albums: the Bandcamp page. */
  url?: string;
  source?: string;
  bandcampAlbumId?: string;
  slug?: string;
};

const QUERY = `
  *[_type == "inspiration" && defined(title) && !("game" in coalesce(tags, [])) && !(_id in $hidden)] {
    _id, title,
    "creator": coalesce(creator, ""),
    "year": coalesce(year, 0),
    "tags": coalesce(tags, []),
    url,
    "preview": coalesce(preview, "wikipedia"),
    wikipediaTitle, bandcampAlbumId, note
  }
`;

// Put on every book that has a Gutenberg edition.
const FREE_TO_READ = "free to read";

type Category = { label: string; tags: string[]; has: (item: Item) => boolean; parent?: Category };

const tagged = (tag: string) => (item: Item) => item.tags.includes(tag);

function category(label: string, tag: string, has: Category["has"], children: [label: string, tag: string][] = []): Category[] {
  const parent: Category = { label, tags: [tag], has };
  return [
    parent,
    ...children.map(([name, t]) => ({ label: name, tags: [tag, t], has: (i: Item) => has(i) && i.tags.includes(t), parent })),
  ];
}

// The menu, in order, each category followed by its subcategories.
const ALL: Category = { label: "All", tags: [], has: () => true };
const CATEGORIES: Category[] = [
  ALL,
  ...category("Articles", "article", tagged("article"), [
    ["Kinship", "kinship"],
    ["Place", "place"],
    ["The sacred", "sacred"],
    ["Time", "time"],
  ]),
  ...category("Podcasts", "podcast", tagged("podcast"), [
    ["Shows", "show"],
    ["Episodes", "episode"],
  ]),
  ...category("Books", "book", tagged("book"), [
    ["Ecology", "ecology"],
    ["Mythology", "myth"],
    ["Philosophy", "philosophy"],
    ["Poetry", "poetry"],
    ["Science", "science"],
    ["Free to read", FREE_TO_READ],
  ]),
  ...category("Films & shows", "film", (i) => ["film", "tv", "anime"].some((t) => i.tags.includes(t))),
  ...category("Music", "music", tagged("music"), [
    ["Electronic", "electronica"],
    ["Metal", "metal"],
  ]),
];

const muted = "var(--muted)";

// The Sanity items and the local ones as one list, each book with its Gutenberg edition if any.
function withLocal(inspirations: Item[], editions: BookInfo[]): Item[] {
  const toItem = (kind: string) => ({ title, creator, year, tags, description, slug, wikipediaTitle, url, source, bandcampAlbumId }: LocalItem): Item => ({
    title, creator, year, tags, description, source,
    _id: `${kind}:${title}`,
    url: url ?? null,
    preview: bandcampAlbumId ? "bandcamp" : "wikipedia",
    wikipediaTitle: wikipediaTitle ?? null,
    bandcampAlbumId: bandcampAlbumId ?? null,
    note: null,
    edition: slug ? editions.find((e) => e.slug === slug) : undefined,
  });
  const local = [
    ...(localArticles as LocalItem[]).map(toItem("article")),
    ...(localPodcasts as LocalItem[]).map(toItem("podcast")),
    ...(localBooks as LocalItem[]).map(toItem("book")),
    ...(localOthers as LocalItem[]).map(toItem("other")),
  ];
  return [...inspirations.map((i) => ({ ...i, edition: editions.find((e) => e.inspiration === i._id) })), ...local].map(
    (i) => (i.edition ? { ...i, tags: [...i.tags, FREE_TO_READ] } : i),
  );
}

// ---------------------------------------------------------------------------
// Sorting and grouping

const compareText = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base" });

type SortKey = "relevance" | "creator" | "year" | "title";

/** Lower is closer to spiritual ecology. */
function relevanceOf({ title, tags }: Item) {
  const picked = relevance.indexOf(title);
  if (picked >= 0) return picked;
  if (tags.includes("ecology")) return relevance.length;
  return relevance.length + (["myth", "philosophy", "poetry"].some((t) => tags.includes(t)) ? 1 : 2);
}

const SORTS: Record<SortKey, { label: string; compare: (a: Item, b: Item) => number }> = {
  relevance: { label: "Relevance", compare: (a, b) => relevanceOf(a) - relevanceOf(b) || compareText(a.creator, b.creator) || a.year - b.year },
  creator: { label: "Creator", compare: (a, b) => compareText(a.creator, b.creator) || a.year - b.year },
  year: { label: "Year", compare: (a, b) => a.year - b.year || compareText(a.title, b.title) },
  title: { label: "Title", compare: (a, b) => compareText(a.title, b.title) },
};

/** How many of each kind the whole list shows. */
const PREVIEW = 12;

const KINDS = CATEGORIES.filter((c) => c !== ALL && !c.parent);

// Sections come out in the order of `rank`.
const GROUPS: { value: string; label: string; of: (i: Item) => string; rank: (i: Item) => number }[] = [
  {
    value: "kind",
    label: "Kind",
    of: (i) => KINDS.find((k) => k.has(i))?.label ?? "Other",
    rank: (i) => { const k = KINDS.findIndex((c) => c.has(i)); return k < 0 ? KINDS.length : k; },
  },
  {
    value: "decade",
    label: "Decade",
    // Decades help for modern work; for medieval texts they'd be noise.
    of: (i) => (i.year < 1900 ? "Before 1900" : `${Math.floor(i.year / 10) * 10}s`),
    rank: (i) => i.year,
  },
];

function toSections(items: Item[], sort: SortKey, group: string): { label: string | null; items: Item[] }[] {
  const sorted = [...items].sort(SORTS[sort].compare);
  const by = GROUPS.find((g) => g.value === group);
  if (!by) return [{ label: null, items: sorted }];
  const labels = [...new Set([...items].sort((a, b) => by.rank(a) - by.rank(b)).map(by.of))];
  return labels.map((label) => ({ label, items: sorted.filter((i) => by.of(i) === label) }));
}

// ---------------------------------------------------------------------------
// Filtering

function matchesSearch(item: Item, query: string) {
  if (!query) return true;
  const q = query.toLowerCase();
  return [item.title, item.creator, ...item.tags].some((s) => s.toLowerCase().includes(q));
}

// ---------------------------------------------------------------------------
// URL hash

const hashOf = (c: Category) => `#tags=${c.tags.map(encodeURIComponent).join(",")}`;

// The most specific category the hash names. The tags can be in any order.
function readHash(): Category {
  const m = /^#tags=([^&]*)$/.exec(window.location.hash);
  if (!m) return ALL;
  // Shows used to have a category of their own, #tags=tv.
  const tags = m[1].split(",").map(decodeURIComponent).map((t) => (t === "tv" ? "film" : t));
  return (
    CATEGORIES.find((c) => c.parent && tags.includes(c.tags[1])) ??
    KINDS.find((c) => tags.includes(c.tags[0])) ??
    ALL
  );
}

// ---------------------------------------------------------------------------
// Wikipedia

function wikipediaTitle(item: Item): string | null {
  if (item.description) return null;
  if (item.preview === "bandcamp") {
    const about = ALBUM_DESCRIPTIONS[item.bandcampAlbumId ?? ""];
    return about && "wikipedia" in about ? about.wikipedia : null;
  }
  if (item.preview !== "wikipedia") return null;
  if (item.wikipediaTitle) return item.wikipediaTitle;
  const m = /^https?:\/\/en\.wikipedia\.org\/wiki\/([^#?]+)/.exec(item.url ?? "");
  if (!m) return item.title;
  try {
    return decodeURIComponent(m[1]).replace(/_/g, " ");
  } catch {
    return m[1].replace(/_/g, " ");
  }
}

type Summary = { status: "idle" | "loading" | "ok" | "error"; text: string };

type Page = { title: string; extract?: string };
type Alias = { from: string; to: string };

/** Article intros by the title asked for. Wikipedia gives at most 20 per request. */
async function fetchIntros(titles: string[]): Promise<Record<string, string>> {
  const url =
    "https://en.wikipedia.org/w/api.php?origin=*&format=json&action=query" +
    "&prop=extracts&exintro&explaintext&exlimit=20&redirects=1&titles=" +
    encodeURIComponent(titles.join("|"));
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const { query } = await r.json();
  const pages: Page[] = Object.values(query?.pages ?? {});
  const aliases: Alias[] = [...(query?.normalized ?? []), ...(query?.redirects ?? [])];
  const follow = (title: string) => aliases.reduce((t, a) => (a.from === t ? a.to : t), title);
  return Object.fromEntries(titles.map((t) => [t, pages.find((p) => p.title === follow(t))?.extract ?? ""]));
}

/** What to say about each item: our own text, or its Wikipedia intro once that has loaded. */
function useSummaries(items: Item[]): (item: Item) => Summary {
  const [intros, setIntros] = useState<Record<string, string | null>>({});
  useEffect(() => {
    const titles = [...new Set(items.map(wikipediaTitle).filter((t) => t !== null))];
    let stale = false;
    for (let i = 0; i < titles.length; i += 20) {
      const batch = titles.slice(i, i + 20);
      fetchIntros(batch)
        .catch(() => Object.fromEntries(batch.map((t) => [t, null])))
        .then((found) => { if (!stale) setIntros((all) => ({ ...all, ...found })); });
    }
    return () => { stale = true; };
  }, [items]);

  return (item) => {
    const title = wikipediaTitle(item);
    if (!title) {
      const about = ALBUM_DESCRIPTIONS[item.bandcampAlbumId ?? ""];
      const text = item.description ?? (about && "text" in about ? about.text : "");
      return { status: text ? "ok" : "idle", text };
    }
    const intro = intros[title];
    if (intro === undefined) return { status: "loading", text: "" };
    if (intro === null) return { status: "error", text: "Could not load the Wikipedia summary." };
    if (!intro) return { status: "error", text: "No Wikipedia summary found for this one." };
    return { status: "ok", text: intro };
  };
}

// ---------------------------------------------------------------------------
// Components

type CategoryNavProps = { current: Category; count: (c: Category) => number; onPick: (c: Category) => void };

/** The categories as a plain list of links, all of them always shown. */
function CategoryMenu({ current, count, onPick }: CategoryNavProps) {
  return (
    <Box
      component="nav"
      aria-label="Categories"
      sx={{
        display: { xs: "none", md: "block" },
        flex: "0 0 170px",
        position: "sticky",
        top: "calc(24px + var(--music-bar, 0px))",
        "& a": { display: "flex", justifyContent: "space-between", py: "5px", color: "inherit", textDecoration: "none", transition: "color 200ms" },
        transition: "top 225ms ease-out",
        "& a:hover": { textDecoration: "underline" },
        "& a[aria-current]": { color: "primary.main", fontWeight: 600 },
      }}
    >
      {CATEGORIES.map((c) => (
        <a
          key={hashOf(c)}
          href={hashOf(c)}
          aria-current={c === current ? "true" : undefined}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            onPick(c);
          }}
          style={c.parent ? { paddingLeft: 16, fontSize: "0.9em" } : { marginTop: c === ALL ? 0 : 10 }}
        >
          {c.label}
          <span style={{ color: muted, fontWeight: 400, fontSize: "0.85em" }}>{count(c)}</span>
        </a>
      ))}
    </Box>
  );
}

/** The same categories as a dropdown, for narrow screens. */
function CategorySelect({ current, count, onPick }: CategoryNavProps) {
  return (
    <TextField
      select
      size="small"
      label="Category"
      value={CATEGORIES.indexOf(current)}
      onChange={(e) => onPick(CATEGORIES[Number(e.target.value)])}
      sx={{ display: { xs: "flex", md: "none" }, flex: "1 1 100%" }}
    >
      {CATEGORIES.map((c, i) => (
        <MenuItem key={hashOf(c)} value={i} sx={{ pl: c.parent ? 4 : 2 }}>
          {c.label} ({count(c)})
        </MenuItem>
      ))}
    </TextField>
  );
}

// The album to hand to the music player, if the item is one.
function albumOf(item: Item): MusicAlbum | null {
  if (item.preview !== "bandcamp" || !item.bandcampAlbumId) return null;
  return { id: item.bandcampAlbumId, title: item.title, creator: item.creator, url: item.url };
}

// Open Library lists editions to borrow or buy. It doesn't match subtitles or editor credits.
function findCopyUrl({ title, creator }: Item) {
  const author = creator.replace(/^edited by |, with .*$|\s*\(.*\)$/g, "");
  return `https://openlibrary.org/search?${new URLSearchParams({ title: title.split(":")[0], ...(author !== "Unknown" && { author }) })}`;
}

function BookLinks({ item }: { item: Item }) {
  const { edition } = item;
  const color = useTheme().palette.primary.main;
  const outside = { target: "_blank", rel: "noreferrer", style: { color } };
  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0.25rem 1rem", marginTop: "0.75rem" }}>
      {edition ? (
        <>
          <Button component={Link} href={`/library/${edition.slug}`} variant="outlined" size="small">
            Read here
          </Button>
          <a href={epubUrl(edition)} style={{ color }}>Download EPUB</a>
          <a href={edition.source} {...outside}>Project Gutenberg ⤤</a>
          {edition.translator && (
            <span style={{ flexBasis: "100%", color: muted }}>
              Translated by {edition.translator}, {edition.year}
            </span>
          )}
        </>
      ) : (
        <a href={findCopyUrl(item)} {...outside}>Find a copy ⤤</a>
      )}
    </div>
  );
}

/** What the link to an item's own page says. */
function linkLabel({ tags, url, source }: Item) {
  if (source) return tags.includes("article") ? `Read it at ${source}` : tags.includes("podcast") ? `Listen at ${source}` : source;
  if (tags.includes("music")) return "Bandcamp";
  return url && /wikipedia\.org/.test(url) ? "Wikipedia" : "More";
}

// An item's title, description, tags and links: beside its picture in rows view, and in its panel.
function Details({ item, summary, onTag, cut }: {
  item: Item;
  summary: Summary;
  /** Shows everything with the tag. */
  onTag: (tag: string) => void;
  /** Rows view: cuts long text short, with a button for the rest. */
  cut?: boolean;
}) {
  const [whole, setWhole] = useState(false);
  const { album: loaded, playAlbum, stop } = useMusic();
  const color = useTheme().palette.primary.main;
  const album = albumOf(item);
  const long = !!cut && summary.text.length > 420;
  const clamp = long && !whole
    ? { display: "-webkit-box", WebkitLineClamp: 5, WebkitBoxOrient: "vertical" as const, overflow: "hidden" }
    : { whiteSpace: "pre-line" as const };
  return (
    <div style={{ fontSize: "0.95em", lineHeight: 1.6 }}>
      <h3 style={{ margin: 0, fontSize: "1.3em", lineHeight: 1.3 }}>{item.title}</h3>
      <p style={{ margin: "0 0 0.75rem", color: muted }}>
        {[item.creator, item.year < 0 ? `${-item.year} BC` : item.year || null].filter(Boolean).join(" · ")}
      </p>
      {album && (
        <div style={{ margin: "0.75rem 0" }}>
          <Button variant="outlined" size="small" onClick={() => playAlbum(album)}>
            {loaded?.id === album.id ? "Show player" : "Play"}
          </Button>
          {loaded?.id === album.id && (
            <Button size="small" onClick={stop} sx={{ ml: 1 }}>
              Stop
            </Button>
          )}
        </div>
      )}
      {item.note && <p style={{ marginTop: 0, whiteSpace: "pre-line" }}>{item.note}</p>}
      {summary.status === "loading" && <p className="loading" style={{ color: muted, margin: 0 }}>Loading summary…</p>}
      {summary.status === "error" && <p style={{ color: muted, margin: 0 }}>{summary.text}</p>}
      {summary.status === "ok" && (
        // 8em is the five lines it's cut to
        <Collapse in={!long || whole} collapsedSize={long ? "8em" : 0}>
          <p style={{ margin: 0, maxWidth: "75ch", ...clamp }}>{summary.text}</p>
        </Collapse>
      )}
      {long && (
        <Button
          size="small"
          onClick={() => setWhole(!whole)}
          aria-expanded={whole}
          aria-label={`Read ${whole ? "less" : "more"} about ${item.title}`}
          sx={{ px: 0, minWidth: 0 }}
        >
          Read {whole ? "less" : "more"}
        </Button>
      )}
      {item.tags.length > 0 && (
        <Box component="ul" aria-label="Tags" sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, listStyle: "none", p: 0, m: 0, mt: 1.5 }}>
          {[...new Set(item.tags)].map((tag) => (
            <li key={tag}>
              <Chip label={tag} size="small" variant="outlined" onClick={() => onTag(tag)} title={`Show everything tagged ${tag}`} />
            </li>
          ))}
        </Box>
      )}
      {item.tags.includes("book") && <BookLinks item={item} />}
      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          style={{ display: "inline-block", marginTop: "0.75rem", color }}
        >
          {linkLabel(item)} ⤤
        </a>
      )}
    </div>
  );
}

type Picture = { src: string; large?: string; width: number; height: number };
const pictureOf = (item: Item): Picture | undefined => (images as Record<string, Picture>)[item._id];

/** What slides out under an item. In masonry it's only as wide as the item's column. */
function ItemPanel({ item, narrow, onClose, ...details }: {
  item: Item;
  summary: Summary;
  narrow: boolean;
  onTag: (tag: string) => void;
  onClose: () => void;
}) {
  const picture = pictureOf(item);
  return (
    <Box
      role="region"
      aria-label={item.title}
      sx={{ position: "relative", display: "flex", gap: 3, p: narrow ? 1.5 : 2.5, pr: narrow ? 1.5 : 6, borderRadius: narrow ? 0 : 1.5, bgcolor: "rgba(128,128,128,0.12)" }}
    >
      {!narrow && picture && (
        <Box
          component="img"
          src={picture.large ?? picture.src}
          alt=""
          sx={{ display: { xs: "none", sm: "block" }, flex: "0 0 auto", alignSelf: "flex-start", maxWidth: "min(280px, 35%)", maxHeight: 340, borderRadius: 1 }}
        />
      )}
      <Box sx={{ flex: "1 1 0", minWidth: 0, overflowWrap: "break-word", ...(narrow && { fontSize: "0.9em", maxHeight: 420, overflowY: "auto" }) }}>
        <Details item={item} {...details} />
      </Box>
      {!narrow && (
        <IconButton aria-label={`Close ${item.title}`} title="Close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      )}
    </Box>
  );
}

export default function InspirationsPage() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [current, setCurrent] = useState<Category>(ALL);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("relevance");
  const [group, setGroup] = useStoredState<string>("inspirations:grouping", "kind");
  const [view, setView] = useStoredState<ViewMode>("inspirations:layout", "grid", VIEW_MODES);
  // The item whose panel is out.
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Inspirations · Deasil";
    // Without the editions the list still works; books just can't be read here.
    const editions = fetch("/library/index.json")
      .then((r): Promise<BookInfo[]> => (r.ok ? r.json() : Promise.reject()))
      .catch((): BookInfo[] => []);
    Promise.all([client.fetch<Item[]>(QUERY, { hidden }), editions])
      .then(([inspirations, books]) => setItems(withLocal(inspirations, books)))
      .catch(() => setFailed(true));
  }, []);

  // Links from elsewhere, the back button, and hashes edited by hand.
  useLayoutEffect(() => {
    setCurrent(readHash());
    const follow = () => crossfade(() => setCurrent(readHash()));
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  const pick = (c: Category, also?: () => void) => {
    if (c === current && !also) return;
    // pushState, as a plain hash link would leave an entry Next can't come back to from another page.
    if (c !== current) window.history.pushState(null, "", c === ALL ? window.location.pathname + window.location.search : hashOf(c));
    crossfade(() => { also?.(); setCurrent(c); }, toTop);
  };

  // From far down the old list, start at the top of the new one.
  const toTop = () => {
    if (listRef.current && listRef.current.getBoundingClientRect().top < 0) listRef.current.scrollIntoView();
  };

  const all = useMemo(() => items ?? [], [items]);
  const found = useMemo(() => all.filter((item) => matchesSearch(item, query.trim())), [all, query]);
  const visible = useMemo(() => found.filter(current.has), [found, current]);
  const nav = { current, count: (c: Category) => found.filter(c.has).length, onPick: pick };
  const sections = useMemo(() => {
    // Within one kind, a heading for that kind would only repeat the menu.
    const grouped = toSections(visible, sort, group === "kind" && current !== ALL ? "none" : group);
    return grouped.map(({ label, items: inSection }) => {
      const kind = group === "kind" && current === ALL && !query.trim() ? KINDS.find((k) => k.label === label) : undefined;
      const few = kind && inSection.length > PREVIEW;
      return {
        label,
        shown: few ? inSection.slice(0, PREVIEW) : inSection,
        count: inSection.length,
        kind: few ? kind : undefined,
      };
    });
  }, [visible, sort, group, current, query]);
  const shown = sections.flatMap((s) => s.shown);
  const summaryOf = useSummaries(all);

  // Tags are among what the search looks in.
  const showTag = (tag: string) => pick(ALL, () => { setOpenId(null); setQuery(tag); });

  const toCollectionItem = (item: Item): CollectionItem => {
    const picture = pictureOf(item);
    const isMedia = item.tags.includes("article") || item.tags.includes("podcast");
    return {
      id: item._id,
      title: item.title,
      subtitle: item.creator,
      thumb: picture?.src ?? "",
      large: picture?.large,
      width: picture?.width ?? 300,
      height: picture?.height ?? 300,
      optimized: false,
      // Covers carry their own titles; a picture from an article doesn't.
      captions: isMedia || !picture ? "always" : undefined,
      // Covers and posters are shown whole; photos fill their tile.
      fit: isMedia ? "cover" : undefined,
      details: view === "rows" && <Details item={item} summary={summaryOf(item)} onTag={showTag} cut />,
      panel: view !== "rows" && (
        <ItemPanel item={item} summary={summaryOf(item)} narrow={view === "masonry"} onTag={showTag} onClose={() => setOpenId(null)} />
      ),
    };
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "2rem 1rem" }}>
      <h1 style={{ marginBottom: "0.5rem" }}>Inspirations</h1>
      <p style={{ opacity: 0.65, marginBottom: "2rem", textAlign: "center", maxWidth: 480 }}>
        Articles, podcasts, books, films and albums that shaped this place. Many of the books can be read here,
        and articles and podcasts open where they were published.
      </p>
      {failed && <p style={{ opacity: 0.65 }}>The list couldn&apos;t be loaded.</p>}
      {items && (
        <div ref={listRef} data-reveal style={{ scrollMarginTop: 72, display: "flex", alignItems: "flex-start", gap: 40, width: "100%", maxWidth: 1320 }}>
          <CategoryMenu {...nav} />
          <div style={{ flex: "1 1 0", minWidth: 0 }}>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 }}>
              <CategorySelect {...nav} />
              <TextField
                type="search"
                size="small"
                label="Search"
                placeholder="Title, creator or subject"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                sx={{ flex: "1 1 200px" }}
              />
              <TextField
                select
                size="small"
                label="Sort by"
                value={sort}
                onChange={(e) => crossfade(() => setSort(e.target.value as SortKey))}
                sx={{ minWidth: 130 }}
              >
                {(Object.keys(SORTS) as SortKey[]).map((key) => (
                  <MenuItem key={key} value={key}>
                    {SORTS[key].label}
                  </MenuItem>
                ))}
              </TextField>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12, margin: "12px 0 24px" }}>
              <span style={{ fontSize: "0.8em", color: muted }} aria-live="polite">
                {visible.length} {visible.length === 1 ? "item" : "items"}
              </span>
              <ViewControls view={view} onView={setView} group={group} onGroup={setGroup} groups={GROUPS} />
            </div>

            {visible.length === 0 && <p style={{ color: muted }}>Nothing matches.</p>}
            <Collection
              sections={sections.map((s) => ({
                label: s.label,
                count: s.count,
                items: s.shown.map(toCollectionItem),
                more: s.kind && { label: `See all ${s.count}`, href: hashOf(s.kind), onClick: () => pick(s.kind!) },
              }))}
              view={view}
              columns={{ xs: 2, sm: 3, md: 3, lg: 4 }}
              onOpen={view === "rows" ? undefined : (index) => setOpenId((open) => (open === shown[index]._id ? null : shown[index]._id))}
              openId={openId}
              fit="contain"
              rowHeight={260}
            />
          </div>
        </div>
      )}
    </div>
  );
}
