// Shared type definitions for the photo hierarchy (folders, albums, individual photos).

import type { SanityImageSource } from "@sanity/image-url";

export type FolderItem = {
  _id: string;
  _type: string;
  title: string;
  slug: string | null;
  photoCount: number | null;
  coverImage: SanityImageSource | null;
  coverSourceUrl: string | null;
  childCount: number | null;
  coverDimensions?: { width: number; height: number } | null;
  /** Photos in it and in its direct children. */
  total?: number | null;
  /** A few photos from inside, for rows view. */
  previews?: { image: SanityImageSource | null; sourceUrl: string | null }[] | null;
};

export type FolderData = {
  _id: string;
  title: string;
  children: FolderItem[];
};

export type Photograph = {
  _id: string;
  title: string;
  slug: string | null;
  image: SanityImageSource | null;
  sourceUrl: string | null;
  width: number | null;
  height: number | null;
  dimensions: { width: number; height: number } | null;
  shutterSpeed?: string;
  aperture?: string;
  focalLength?: number;
  cameraBody?: string;
  cameraLens?: string;
  captureDateTime?: string;
  caption?: string | null;
  /** Who took it, when it was someone other than Ateles. */
  contributor?: string | null;
  species?: SpeciesLink[] | null;
  location?: LocationLink | null;
};

export type SpeciesLink = {
  title: string;
  slug: string;
  scientificName: string | null;
  matchStatus: string | null;
};

export type LocationLink = {
  title: string;
  slug: string;
};

export type AlbumData = {
  _id: string;
  title: string;
  photographs: Photograph[];
};

export type PhotoData = {
  _id: string;
  title: string;
  caption?: string | null;
  /** Who took it, when it was someone other than Ateles. */
  contributor?: string | null;
  species?: SpeciesLink[] | null;
  location?: LocationLink | null;
  image: SanityImageSource | null;
  sourceUrl: string | null;
  dimensions: { width: number; height: number } | null;
  shutterSpeed?: string;
  aperture?: string;
  focalLength?: number;
  cameraBody?: string;
  cameraLens?: string;
  captureDateTime?: string;
};
