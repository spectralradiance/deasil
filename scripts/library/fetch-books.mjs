// Download Project Gutenberg books listed in books.json and write cleaned copies
// to public/library/<slug>/ (content.html, style.css, meta.json, images/).
//
//   node scripts/library/fetch-books.mjs              # every book
//   node scripts/library/fetch-books.mjs beowulf ...  # just these slugs
//
// Raw downloads are cached in .library-cache/<gutenberg id>/ so reruns don't
// hit gutenberg.org again. Requests are made one at a time with a pause between.

import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, '.library-cache');
const OUT = path.join(ROOT, 'public', 'library');
const UA = 'deasil-library/0.1 (personal site; one-time downloads)';
const PAUSE_MS = 1500;

const books = JSON.parse(await readFile(path.join(ROOT, 'scripts/library/books.json'), 'utf8'));

const exists = p => access(p).then(() => true, () => false);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// Fetch a URL into a cache file, unless it is already there
async function cached(url, file, binary = false) {
  if (await exists(file)) return readFile(file, binary ? undefined : 'utf8');
  await sleep(PAUSE_MS);
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`);
  const data = binary ? Buffer.from(await res.arrayBuffer()) : await res.text();
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
  return data;
}

// The book text sits between Gutenberg's license header and footer
function extractBody(html) {
  const headerEnd = html.search(/<\/header>/i);
  const footerStart = html.search(/<footer[^>]*id="pg-footer"/i);
  if (headerEnd !== -1 && footerStart > headerEnd) {
    return html.slice(headerEnd + '</header>'.length, footerStart);
  }
  // Older files: fall back to the *** START / *** END marker lines
  const start = html.search(/\*\*\* ?START OF (THE|THIS) PROJECT GUTENBERG/i);
  const end = html.search(/\*\*\* ?END OF (THE|THIS) PROJECT GUTENBERG/i);
  if (start === -1 || end === -1) throw new Error('could not find start/end of book text');
  const afterStart = html.indexOf('\n', html.indexOf('***', start + 3));
  const beforeEnd = html.lastIndexOf('<', end);
  return html.slice(afterStart, beforeEnd);
}

function clean(body) {
  return body
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+="[^"]*"/gi, '')
    .replace(/<div style="text-align:center"><\/div>/g, '')
    .trim();
}

const stripTags = s => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Collect h1–h3 headings for a table of contents, adding ids where missing
function buildToc(body) {
  const toc = [];
  let n = 0;
  const html = body.replace(/<h([1-3])([^>]*)>([\s\S]*?)<\/h\1>/gi, (m, level, attrs, inner) => {
    const text = stripTags(inner.replace(/<a[^>]*class="noteRef[^"]*"[^>]*>[\s\S]*?<\/a>/gi, ''));
    if (!text) return m;
    let id = attrs.match(/\sid="([^"]+)"/)?.[1];
    if (!id) {
      id = `h-${++n}`;
      attrs += ` id="${id}"`;
    }
    toc.push({ level: Number(level), id, text });
    return `<h${level}${attrs}>${inner}</h${level}>`;
  });
  return { html, toc };
}

async function build(book) {
  const id = book.gutenberg;
  const base = `https://www.gutenberg.org/cache/epub/${id}`;
  const raw = await cached(`${base}/pg${id}-images.html`, path.join(CACHE, String(id), `pg${id}-images.html`));

  const css = [...raw.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(m => m[1]).join('\n');
  let body = clean(extractBody(raw));

  // Images: download each one and point src at our copy
  const outDir = path.join(OUT, book.slug);
  const srcs = [...new Set([...body.matchAll(/\ssrc="([^"]+)"/gi)].map(m => m[1]))]
    .filter(s => !/^(https?:|data:)/i.test(s));
  for (const src of srcs) {
    const rel = src.replace(/^\.\//, '');
    const bytes = await cached(`${base}/${rel}`, path.join(CACHE, String(id), rel), true);
    await mkdir(path.dirname(path.join(outDir, rel)), { recursive: true });
    await writeFile(path.join(outDir, rel), bytes);
  }
  body = body.replace(/(\s(?:src|href)=")(images\/[^"]+)"/gi, `$1/library/${book.slug}/$2"`);

  const { html, toc } = buildToc(body);
  const meta = {
    ...book,
    source: `https://www.gutenberg.org/ebooks/${id}`,
    images: srcs.length,
    bytes: Buffer.byteLength(html),
    toc,
  };

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, 'content.html'), html);
  await writeFile(path.join(outDir, 'style.css'), css);
  await writeFile(path.join(outDir, 'meta.json'), JSON.stringify(meta, null, 2));
  return meta;
}

// Rewrite the index from whatever books are currently built
async function writeIndex() {
  const index = [];
  for (const book of books) {
    const metaFile = path.join(OUT, book.slug, 'meta.json');
    if (!(await exists(metaFile))) continue;
    const { toc, ...meta } = JSON.parse(await readFile(metaFile, 'utf8'));
    index.push({ ...meta, sections: toc.length });
  }
  await writeFile(path.join(OUT, 'index.json'), JSON.stringify(index, null, 2));
  return index.length;
}

const wanted = process.argv.slice(2);
const unknown = wanted.filter(s => !books.some(b => b.slug === s));
if (unknown.length) {
  console.error(`unknown slug(s): ${unknown.join(', ')}`);
  process.exit(1);
}

let failed = 0;
for (const book of books.filter(b => !wanted.length || wanted.includes(b.slug))) {
  try {
    const m = await build(book);
    console.log(`✓ ${book.slug.padEnd(22)} #${m.gutenberg}  ${(m.bytes / 1024).toFixed(0).padStart(5)} KB  ${String(m.toc.length).padStart(4)} headings  ${m.images} images`);
  } catch (err) {
    failed++;
    console.error(`✗ ${book.slug}: ${err.message}`);
  }
}
console.log(`index.json: ${await writeIndex()} books`);
process.exit(failed ? 1 : 0);
