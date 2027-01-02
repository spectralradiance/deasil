// Find a cover for every book and album in src/app/inspirations/picks.json and record its address and
// size in images.json there, by title. The pictures themselves stay where they are hosted.
// Rerun after changing picks.json.
//
//   node scripts/inspirations/fetch-images.mjs
//
// A book gives its own `picture` or an Open Library `cover` id. Albums use their Bandcamp art.

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/app/inspirations');

const get = async url => {
  const res = await fetch(url, { headers: { 'User-Agent': 'deasil-library/0.1 (personal site)' }, signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res;
};

async function find({ picture, cover, album }) {
  if (picture) return picture;
  if (cover) return `https://covers.openlibrary.org/b/id/${cover}-L.jpg`;
  // From the embedded player, since album pages move
  const player = await (await get(`https://bandcamp.com/EmbeddedPlayer/album=${album}/size=large/`)).text();
  return `https://${player.match(/f4\.bcbits\.com\/img\/a\d+_/)[0]}2.jpg`;
}

const { authors, music } = JSON.parse(await readFile(path.join(DIR, 'picks.json'), 'utf8'));
const items = [...authors.flatMap(a => a.books), ...music.flatMap(m => m.albums)];
const images = await Promise.all(items.map(async item => {
  const src = await find(item);
  const { width, height } = await sharp(Buffer.from(await (await get(src)).arrayBuffer())).metadata();
  return [item.title, { src, width, height }];
}));
await writeFile(path.join(DIR, 'images.json'), `{\n${images.map(([title, image]) => `  ${JSON.stringify(title)}: ${JSON.stringify(image)}`).join(',\n')}\n}\n`);
console.log(`images.json: ${images.length} pictures`);
