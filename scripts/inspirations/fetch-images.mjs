// Find a picture for everything on the inspirations page and record its address and size in
// src/app/inspirations/images.json. The pictures themselves stay where they are hosted.
// Rerun after adding items in Sanity or any of the JSON lists there; an item without a picture shows as a blank tile.
//
//   node scripts/inspirations/fetch-images.mjs         # items that have no picture yet
//   node scripts/inspirations/fetch-images.mjs --all   # look everything up again
//
// An item's own `picture` comes first. Albums use their Bandcamp art, books an Open Library cover, anime
// its AniList poster, articles and podcasts the preview picture their page names, and the rest their
// Wikipedia image.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/app/inspirations');
const OUT = path.join(DIR, 'images.json');
const SANITY = 'https://ijvdggci.api.sanity.io/v2024-01-01/data/query/production';
const QUERY = `*[_type == "inspiration" && defined(title) && !("game" in coalesce(tags, []))]{_id, title, year, tags, url, preview, wikipediaTitle, bandcampAlbumId}`;

const openLibrary = id => ({ src: `https://covers.openlibrary.org/b/id/${id}-L.jpg` });
const coverArt = id => ({ src: `https://coverartarchive.org/release-group/${id}/front-500` });

// Hand-picked pictures, by "title" of the Sanity item
const PICKED = {
  'A Brief History of Time': openLibrary(14817169),
  'Beowulf': openLibrary(14652212),
  'The Consolation of Philosophy': openLibrary(15264490),
  'The Hero with a Thousand Faces': openLibrary(443668),
  'The Prose Edda': openLibrary(8941917),
  'Unweaving the Rainbow': openLibrary(99719),
  // The 2.0 re-release poster; the original's shows a nude figure
  'Ghost in the Shell': { src: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx4672-NFXxVPGXSZQB.png' },
  // AniList doesn't find it by its English title
  'Nausicaä of the Valley of the Wind': { src: 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx572-ZE3kHBA6U0X1.jpg' },
  // Open Library only has a placeholder for it
  'Sacred Nature': { src: 'https://images1.penguinrandomhouse.com/cover/9780593319437' },
  // No picture on Wikipedia; the poster on the film's own site
  'Seed: The Untold Story': { src: 'https://images.squarespace-cdn.com/content/v1/577f53c6414fb5b2350d52c7/1480709063418-SEZCY4O0J7QTM70B8TFI/image-asset.png' },
  'White Tomb': coverArt('204f3932-69fc-3b83-a95b-64767796df5f'),
  'Mammal': coverArt('9d6aedcf-234c-446d-8978-f80d83046f89'),
  'Of Dirt': coverArt('c55536e5-7062-41a8-9638-cea59e7aa23f'),
};

const get = async url => {
  const res = await fetch(url, { headers: { 'User-Agent': 'deasil-library/0.1 (personal site)' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res;
};

// From the embedded player, since album pages move
async function bandcamp(id) {
  const art = (await (await get(`https://bandcamp.com/EmbeddedPlayer/album=${id}/size=large/`)).text()).match(/f4\.bcbits\.com\/img\/a\d+_/)?.[0];
  return art && { src: `https://${art}2.jpg`, large: `https://${art}16.jpg` };
}

async function anilist({ title, year }) {
  const query = 'query($s:String){Media(search:$s,type:ANIME){startDate{year} coverImage{extraLarge}}}';
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { s: title } }),
    signal: AbortSignal.timeout(30000),
  });
  const media = (await res.json()).data?.Media;
  return media && Math.abs(media.startDate.year - year) <= 2 ? { src: media.coverImage.extraLarge } : null;
}

async function wikipedia({ title, url, wikipediaTitle }) {
  const fromUrl = url?.match(/en\.wikipedia\.org\/wiki\/([^#?]+)/)?.[1];
  const article = wikipediaTitle ?? (fromUrl ? decodeURIComponent(fromUrl) : title);
  const data = await (await get('https://en.wikipedia.org/w/api.php?format=json&action=query&prop=pageimages' +
    `&piprop=thumbnail&pithumbsize=600&pilicense=any&redirects=1&titles=${encodeURIComponent(article)}`)).json();
  const src = Object.values(data.query.pages)[0].thumbnail?.source;
  return src && { src: src.split('?')[0] };
}

// WordPress keeps a copy of each big upload that fits in 1024 x 1024, with its size in the name
async function smaller(src) {
  if (!/\/uploads\/.*\.jpe?g$/i.test(src)) return src;
  const { width, height } = await sharp(Buffer.from(await (await get(src)).arrayBuffer())).metadata();
  const scale = 1024 / Math.max(width, height);
  if (scale >= 1) return src;
  const copy = src.replace(/(?:-scaled)?(\.jpe?g)$/i, `-${Math.round(width * scale)}x${Math.round(height * scale)}$1`);
  return get(copy).then(() => copy, () => src);
}

// The picture a page offers for link previews, smaller where the host can resize it
async function preview({ url }) {
  const html = await (await get(url)).text();
  const tag = html.match(/<meta[^>]+property=["']og:image["'][^>]*>/i)?.[0];
  const src = tag?.match(/content=["']([^"']+)/i)?.[1].replace(/&amp;/g, '&').replace(/^http:/, 'https:');
  return src && { src: await smaller(src.replace('format=1500w', 'format=750w')) };
}

async function find(item) {
  if (item.picture) return { src: item.picture };
  if (item.cover) return openLibrary(item.cover);
  if (PICKED[item.title]) return PICKED[item.title];
  if (item.tags.includes('article') || item.tags.includes('podcast')) return preview(item);
  if (item.bandcampAlbumId) return bandcamp(item.bandcampAlbumId);
  if (item.tags.includes('anime')) return anilist(item);
  return wikipedia(item);
}

const { result } = await (await get(`${SANITY}?query=${encodeURIComponent(QUERY)}`)).json();
// The start of an item's id, as page.tsx makes it, and the list it's for
const LISTS = { article: 'articles.json', podcast: 'podcasts.json', book: 'books.json', other: 'other.json' };
const local = (await Promise.all(Object.entries(LISTS).map(async ([kind, file]) =>
  JSON.parse(await readFile(path.join(DIR, file), 'utf8')).map(i => ({ ...i, _id: `${kind}:${i.title}` }))))).flat();
const hidden = JSON.parse(await readFile(path.join(DIR, 'hidden.json'), 'utf8'));
const items = [...result.filter(i => !hidden.includes(i._id)), ...local];

// Keep what an earlier run found, so one failed request doesn't lose a picture
const images = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const all = process.argv.includes('--all');
const queue = items.filter(i => all || !images[i._id]);
// Few at a time: Wikipedia and AniList turn away bursts
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let item; (item = queue.shift());) {
    try {
      const image = await find(item);
      if (!image) throw new Error('no picture found');
      const { width, height } = await sharp(Buffer.from(await (await get(image.src)).arrayBuffer())).metadata();
      images[item._id] = { ...image, width, height };
    } catch (err) {
      console.error(`✗ ${item.title}: ${err.message}${images[item._id] ? ' (kept the earlier one)' : ''}`);
    }
  }
}));

const found = items.filter(i => images[i._id]).map(i => [i._id, images[i._id]]).sort(([a], [b]) => a.localeCompare(b));
await writeFile(OUT, `{\n${found.map(([id, image]) => `  ${JSON.stringify(id)}: ${JSON.stringify(image)}`).join(',\n')}\n}\n`);
console.log(`images.json: ${found.length} of ${items.length} items`);
