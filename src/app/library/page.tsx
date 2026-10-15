"use client";

import * as React from 'react';
import Link from 'next/link';
import { byline, type BookInfo } from './types';

export default function LibraryPage() {
  const [books, setBooks] = React.useState<BookInfo[] | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    document.title = 'Library · Deasil';
    fetch('/library/index.json')
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(setBooks)
      .catch(() => setFailed(true));
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '2rem 1rem' }}>
      <h1 style={{ marginBottom: '0.5rem' }}>Library</h1>
      <p style={{ opacity: 0.65, marginBottom: '2rem', textAlign: 'center', maxWidth: 480 }}>
        Myths, sagas and epics from the North and its neighbours, from Project Gutenberg.
      </p>
      {failed && <p style={{ opacity: 0.65 }}>The library couldn&apos;t be loaded.</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', width: '100%', maxWidth: 520 }}>
        {books?.map(book => (
          <Link key={book.slug} href={`/library/${book.slug}`} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ padding: '0.75rem 1rem', borderRadius: 8 }}>
              <div style={{ fontWeight: 600, fontSize: '1.3em' }}>{book.title}</div>
              <div style={{ fontSize: '1em', opacity: 0.65, marginTop: 2 }}>
                {byline(book)} · {book.year}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
