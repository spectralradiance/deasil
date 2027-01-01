// The albums for the music section of the main menu: the ones on the inspirations page, from
// Sanity and from inspirations/other.json.

import type { MusicAlbum } from "./MusicContext";
import { client } from "./sanity-client";

const QUERY = `
  *[_type == "inspiration" && preview == "bandcamp" && defined(bandcampAlbumId) && defined(title)] {
    "id": bandcampAlbumId, title, "creator": coalesce(creator, ""), url
  }
`;

export async function fetchAlbums(): Promise<MusicAlbum[]> {
  const [kept, { default: others }] = await Promise.all([
    client.fetch<MusicAlbum[]>(QUERY),
    import("./inspirations/other.json"),
  ]);
  const local = (others as (Omit<MusicAlbum, "id"> & { bandcampAlbumId?: string })[]).flatMap(
    ({ bandcampAlbumId: id, title, creator, url }) => (id ? [{ id, title, creator, url }] : []),
  );
  return [...kept, ...local].sort((a, b) => a.creator.localeCompare(b.creator) || a.title.localeCompare(b.title));
}
