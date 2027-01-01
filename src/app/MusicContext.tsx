// The Bandcamp album that's on, shared by the whole site. Albums are started from the
// inspirations page; the player itself is components/MusicPlayer.tsx.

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
  /** Whether the player's bar is open under the main menu. It goes on playing closed. */
  shown: boolean;
  setShown: (shown: boolean) => void;
  /** Opens the bar and starts the album, replacing any other. If it's already loaded it carries on. */
  playAlbum: (album: MusicAlbum) => void;
  stop: () => void;
}>({ album: null, shown: false, setShown: () => {}, playAlbum: () => {}, stop: () => {} });

export const useMusic = () => React.useContext(MusicContext);

/** How much of the top of the window the player's bar takes up, for working out where to scroll to. */
export const musicBarHeight = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--music-bar")) || 0;

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const [album, setAlbum] = React.useState<MusicAlbum | null>(null);
  const [shown, setShown] = React.useState(false);

  const value = React.useMemo(
    () => ({
      album,
      shown,
      setShown,
      playAlbum: (next: MusicAlbum) => {
        setAlbum(next);
        setShown(true);
      },
      stop: () => {
        setAlbum(null);
        setShown(false);
      },
    }),
    [album, shown],
  );
  return <MusicContext.Provider value={value}>{children}</MusicContext.Provider>;
}
