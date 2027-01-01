// Bandcamp's own player in a corner of every page while an album is on, under a bar with the
// album's name. The bar can shrink the player away or stop it, and the button beside the main menu
// (MusicButton) hides and shows all of it. Hiding never takes the iframe off the page: that, or
// changing its src, would stop the music.

"use client";

import { useState } from "react";
import { useTheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import AlbumIcon from "@mui/icons-material/Album";
import CloseIcon from "@mui/icons-material/Close";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { useMusic, type MusicAlbum } from "../MusicContext";

// The edge of the site's 1200px column (less its 24px padding), as in the header and most pages.
const CONTENT_RIGHT = "max(12px, calc(50% - 576px))";

/** Shows or hides the floating player. Only there while an album is on. */
export function MusicButton() {
  const { album, shown, setShown } = useMusic();
  if (!album) return null;
  const label = shown ? "Hide the music player" : "Show the music player";
  return (
    <IconButton
      onClick={() => setShown(!shown)}
      aria-expanded={shown}
      aria-label={label}
      title={`${label} (${album.title} by ${album.creator})`}
      sx={{ color: "primary.main" }}
    >
      <AlbumIcon />
    </IconButton>
  );
}

function Player({ album }: { album: MusicAlbum }) {
  const { shown, small, setSmall, stop } = useMusic();
  const dark = useTheme().palette.mode === "dark";
  // Fixed when the album loads, so switching theme doesn't reload the player.
  // "facebook.com=1" makes the player start by itself, which is how Bandcamp's Facebook shares
  // behave. It is undocumented and the only way to start it from outside; if Bandcamp drops it,
  // the album still loads here and waits for its own play button.
  const [src] = useState(
    () =>
      `https://bandcamp.com/EmbeddedPlayer/album=${album.id}/size=large/artwork=small/` +
      (dark ? "bgcol=333333/linkcol=ffffff/" : "bgcol=ffffff/linkcol=0687f5/") +
      "facebook.com=1/",
  );
  return (
    <Paper
      elevation={8}
      role="region"
      aria-label="Music player"
      sx={{
        position: "fixed",
        right: CONTENT_RIGHT,
        bottom: 12,
        zIndex: "speedDial",
        width: "min(360px, 100vw - 24px)",
        overflow: "hidden",
        viewTransitionName: "music-player",
        transition: "opacity 200ms, visibility 200ms",
        ...(shown ? {} : { opacity: 0, visibility: "hidden" }),
        "@media print": { visibility: "hidden" },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", pl: 1.5, pr: 0.5, py: 0.5, fontSize: "0.8rem" }}>
        <Box sx={{ flex: "1 1 0", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {album.title} <Box component="span" sx={{ color: "text.secondary" }}>{album.creator}</Box>
        </Box>
        {album.url && (
          <IconButton size="small" component="a" href={album.url} target="_blank" rel="noreferrer" aria-label="Open on Bandcamp" title="Open on Bandcamp">
            <OpenInNewIcon fontSize="inherit" />
          </IconButton>
        )}
        <IconButton
          size="small"
          onClick={() => setSmall(!small)}
          aria-expanded={!small}
          aria-label={small ? "Open up the player" : "Shrink the player"}
          title={small ? "Open up the player" : "Shrink the player (it goes on playing)"}
        >
          {small ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
        </IconButton>
        <IconButton size="small" onClick={stop} aria-label="Stop and close" title="Stop and close">
          <CloseIcon fontSize="small" />
        </IconButton>
      </Box>
      <iframe
        title={`${album.title} by ${album.creator} on Bandcamp`}
        src={src}
        allow="autoplay"
        // Shrunk, it has no height, and its buttons are out of the tab order.
        tabIndex={small ? -1 : undefined}
        style={{ display: "block", border: 0, width: "100%", height: small ? 0 : "min(274px, 100dvh - 120px)" }}
      />
    </Paper>
  );
}

export default function MusicPlayer() {
  const { album } = useMusic();
  return album && <Player key={album.id} album={album} />;
}
