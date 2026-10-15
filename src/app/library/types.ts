// Shapes of the files written by scripts/library/fetch-books.mjs

export interface TocEntry {
  level: number;
  id: string;
  text: string;
}

export interface BookInfo {
  slug: string;
  gutenberg: number;
  title: string;
  translator?: string;
  author?: string;
  year: number;
  source: string;
}

export interface BookMeta extends BookInfo {
  toc: TocEntry[];
}

export const bookFile = (slug: string, file: string) => `/library/${slug}/${file}`;

export const byline = (book: BookInfo) =>
  book.translator ? `translated by ${book.translator}` : book.author ? `by ${book.author}` : '';
