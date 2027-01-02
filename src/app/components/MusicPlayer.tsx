// Bandcamp's own player in a bar under the main menu while an album is on. The button beside the
// menu (MusicButton) opens and closes the bar. Closing it only takes away its height: removing the
// iframe, or changing its src, would stop the music. With no album the bar stays, closed and empty,
// so that it can slide open for the first one and closed when the music is stopped.
//
// The bar stays at the top of the window as the page scrolls. What else is pinned there sits below
// it, by the --music-bar variable, which is its height while it's open.

"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import AlbumIcon from "@mui/icons-material/Album";
import CloseIcon from "@mui/icons-material/Close";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import { useMusic } from "../MusicContext";

/** The height of Bandcamp's player without its list of songs. */
const HEIGHT = 120;

/** Opens or closes the music bar. Only there while an album is on. */
export function MusicButton() {
  const { album, shown, setShown } = useMusic();
  // Still named while the button shrinks away
  const [last, setLast] = useState(album);
  if (album && album !== last) setLast(album);
  const label = shown ? "Hide the music player" : "Show the music player";
  return (
    <Collapse orientation="horizontal" in={!!album} unmountOnExit sx={{ flexShrink: 0 }}>
    <IconButton
      onClick={() => setShown(!shown)}
      aria-expanded={shown}
      aria-label={label}
      title={`${label} (${last?.title} by ${last?.creator})`}
      sx={{ color: "primary.main" }}
    >
      <AlbumIcon />
    </IconButton>
    </Collapse>
  );
}

/** `belowHeader`: the header is pinned to the top of the window, as on phones when scrolling up. */
export default function MusicBar({ belowHeader }: { belowHeader: boolean }) {
  const { album, shown, setShown, stop } = useMusic();
  // Fixed when an album loads, as the player's colors are in its src. The bar keeps to them.
  const darkNow = useTheme().palette.mode === "dark";
  const [look, setLook] = useState({ id: "", dark: darkNow });
  if (album && look.id !== album.id) setLook({ id: album.id, dark: darkNow });
  else if (!album && look.id) setLook({ ...look, id: "" });
  const { dark } = look;
  // "facebook.com=1" makes the player start by itself, which is how Bandcamp's Facebook shares
  // behave. It is undocumented and the only way to start it from outside; if Bandcamp drops it,
  // the album still loads here and waits for its own play button. Bandcamp's slimmer players
  // (size=small) don't do this, and can't skip songs.
  const src = album &&
    `https://bandcamp.com/EmbeddedPlayer/album=${album.id}/size=large/artwork=small/tracklist=false/` +
    (dark ? "bgcol=333333/linkcol=ffffff/" : "bgcol=ffffff/linkcol=0687f5/") +
    "facebook.com=1/";

  useEffect(() => {
    if (!shown) return;
    const root = document.documentElement.style;
    root.setProperty("--music-bar", `${HEIGHT}px`);
    return () => void root.removeProperty("--music-bar");
  }, [shown]);

  return (
    <Box
      role="region"
      aria-label="Music player"
      className="music-bar"
      sx={{
        position: "sticky",
        // The header on phones, with its border. It's shorter in landscape.
        top: belowHeader ? 57 : 0,
        "@media (orientation: landscape)": { top: belowHeader ? 49 : 0 },
        zIndex: (theme) => theme.zIndex.appBar - 1,
        width: "100%",
        maxWidth: 1200,
        mx: "auto",
        height: shown ? HEIGHT : 0,
        overflow: "hidden",
        visibility: shown ? "visible" : "hidden",
        transition: "height 225ms ease-out, top 225ms ease-out, visibility 225ms",
        "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        "@media print": { height: 0, visibility: "hidden" },
        viewTransitionName: "music-player",
        bgcolor: dark ? "#333" : "#fff",
        color: dark ? "#fff" : "#171717",
      }}
    >
      <Box sx={{ display: "flex", justifyContent: "space-between", height: HEIGHT, borderBottom: "1px solid rgba(128,128,128,0.4)" }}>
        {/* 700px is as wide as the player gets */}
        <Box sx={{ flex: "1 1 0", minWidth: 0, maxWidth: 700 }}>
          {album && src && (
            <iframe
              key={album.id}
              data-reveal
              title={`${album.title} by ${album.creator} on Bandcamp`}
              src={src}
              allow="autoplay"
              style={{ display: "block", border: 0, width: "100%", height: "100%" }}
            />
          )}
        </Box>
        <Box sx={{ display: "flex", flexDirection: "column", justifyContent: "space-evenly", px: { xs: 0, sm: 1.5 } }}>
          <IconButton color="inherit" onClick={stop} aria-label="Stop and close" title="Stop and close">
            <CloseIcon fontSize="small" />
          </IconButton>
          {/* For when the page has scrolled and the button beside the menu is out of reach */}
          <IconButton color="inherit" onClick={() => setShown(false)} aria-label="Close the bar" title="Close the bar (it goes on playing)">
            <ExpandLessIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>
    </Box>
  );
}
