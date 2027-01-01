// The Listen button under a book's title, a small one that stands in for it further down the page,
// and the bar of controls while the book is being read aloud.

"use client";

import * as React from 'react';
import { Box, Button, Fab, IconButton, MenuItem, Paper, Select, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import HeadphonesIcon from '@mui/icons-material/Headphones';
import PauseIcon from '@mui/icons-material/Pause';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import SkipNextIcon from '@mui/icons-material/SkipNext';
import SkipPreviousIcon from '@mui/icons-material/SkipPrevious';
import { useMusic } from '../../MusicContext';
import { HIGHLIGHT, RATES, useSpeech } from '../speech';

// The paragraph being read. Here because Turbopack's CSS parser rejects ::highlight() in a stylesheet.
const HIGHLIGHT_CSS =
  `::highlight(${HIGHLIGHT}) { background-color: color-mix(in srgb, var(--primary) 28%, transparent); }`;

const selectSx = { fontSize: '0.875rem', '& .MuiSelect-select': { py: 0.5 } };

export default function ListenControls({ bookRef }: { bookRef: React.RefObject<HTMLElement | null> }) {
  const speech = useSpeech(() => bookRef.current);
  const { supported, status, error, voices, voice, rate } = speech;
  const { album, shown } = useMusic();
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const [scrolledPast, setScrolledPast] = React.useState(false);

  React.useEffect(() => {
    if (!buttonRef.current) return;
    const observer = new IntersectionObserver(([entry]) => setScrolledPast(!entry.isIntersecting));
    observer.observe(buttonRef.current);
    return () => observer.disconnect();
  }, [supported]);

  if (!supported) return null;

  const stopped = status === 'stopped';
  const playing = status === 'playing';

  return (
    <>
      <style>{HIGHLIGHT_CSS}</style>
      <Button
        ref={buttonRef}
        variant="outlined"
        size="small"
        startIcon={<HeadphonesIcon />}
        onClick={stopped ? speech.start : speech.stop}
        sx={{ mt: 2 }}
      >
        {stopped ? 'Listen' : 'Stop listening'}
      </Button>

      {stopped && scrolledPast && (
        <Fab
          size="small"
          onClick={speech.start}
          aria-label="Listen from here"
          title="Listen from here"
          sx={{ position: 'fixed', left: 16, bottom: 16, zIndex: 1001, '@media print': { display: 'none' } }}
        >
          <HeadphonesIcon fontSize="small" />
        </Fab>
      )}

      {!stopped && (
        <Paper
          elevation={8}
          role="region"
          aria-label="Read aloud"
          sx={{
            position: 'fixed',
            left: '50%',
            transform: 'translateX(-50%)',
            // Above the music player's bar, which there isn't room beside
            bottom: album && shown ? 64 : 16,
            zIndex: 1001,
            width: 'max-content',
            maxWidth: 'calc(100vw - 16px)',
            px: 1,
            py: 0.5,
            '@media print': { display: 'none' },
          }}
        >
          {error && <Typography role="alert" variant="body2" color="error" sx={{ px: 1, pt: 0.5 }}>{error}</Typography>}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0, sm: 0.5 } }}>
            <IconButton size="small" onClick={() => speech.skip(-1)} aria-label="Previous paragraph" title="Previous paragraph">
              <SkipPreviousIcon />
            </IconButton>
            <IconButton
              color="primary"
              onClick={playing ? speech.pause : speech.resume}
              aria-label={playing ? 'Pause' : 'Play'}
              title={playing ? 'Pause' : 'Play'}
            >
              {playing ? <PauseIcon /> : <PlayArrowIcon />}
            </IconButton>
            <IconButton size="small" onClick={() => speech.skip(1)} aria-label="Next paragraph" title="Next paragraph">
              <SkipNextIcon />
            </IconButton>
            <Select
              variant="standard"
              disableUnderline
              value={rate}
              onChange={e => speech.setRate(Number(e.target.value))}
              inputProps={{ 'aria-label': 'Speed' }}
              sx={{ ...selectSx, ml: 1, flexShrink: 0 }}
            >
              {RATES.map(r => <MenuItem key={r} value={r}>{r}×</MenuItem>)}
            </Select>
            {voice && (
              <Select
                variant="standard"
                disableUnderline
                value={voice.voiceURI}
                onChange={e => speech.setVoice(e.target.value)}
                inputProps={{ 'aria-label': 'Voice' }}
                sx={{ ...selectSx, ml: 1, minWidth: 0, maxWidth: 220 }}
              >
                {voices.map(v => (
                  <MenuItem key={v.voiceURI} value={v.voiceURI}>
                    {v.name}{v.localService ? '' : ' (online)'}
                  </MenuItem>
                ))}
              </Select>
            )}
            <IconButton size="small" onClick={speech.stop} aria-label="Stop listening" title="Stop listening">
              <CloseIcon fontSize="small" />
            </IconButton>
          </Box>
        </Paper>
      )}
    </>
  );
}
