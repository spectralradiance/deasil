// The Bandcamp album that's on, shared by the whole site. Albums are started from the main menu
// (SiteMenu.tsx) and the inspirations page; the player itself is components/MusicPlayer.tsx.

"use client";

import React from "react";

export type MusicAlbum = {
  /** Bandcamp's number for it */
  id: string;
  title: string;
  creator: string;
  /** Its page on Bandcamp */
  url?: string | null;
};

const MusicContext = React.createContext<{
  album: MusicAlbum | null;
  /** Whether the floating player is in view. It goes on playing out of view. */
  shown: boolean;
  setShown: (shown: boolean) => void;
  /** Whether the player is shrunk to its bar. */
  small: boolean;
  setSmall: (small: boolean) => void;
  /** Opens up the player and starts the album, replacing any other. If it's already loaded it carries on. */
  playAlbum: (album: MusicAlbum) => void;
  stop: () => void;
}>({ album: null, shown: false, setShown: () => {}, small: false, setSmall: () => {}, playAlbum: () => {}, stop: () => {} });

export const useMusic = () => React.useContext(MusicContext);

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const [album, setAlbum] = React.useState<MusicAlbum | null>(null);
  const [shown, setShown] = React.useState(false);
  const [small, setSmall] = React.useState(false);

  const value = React.useMemo(
    () => ({
      album,
      shown,
      setShown,
      small,
      setSmall,
      playAlbum: (next: MusicAlbum) => {
        setAlbum(next);
        setShown(true);
        setSmall(false);
      },
      stop: () => {
        setAlbum(null);
        setShown(false);
      },
    }),
    [album, shown, small],
  );
  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}
