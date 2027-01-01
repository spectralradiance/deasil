// Compact date and time pinned to the top of the window. Fades in once the full timestamp has
// scrolled away, with a button that opens or closes every clock's info panel together.

'use client';
import { RefObject, useEffect, useState } from 'react';
import { Box, Fade, IconButton, useMediaQuery, useScrollTrigger, useTheme } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import MenuOpenIcon from '@mui/icons-material/MenuOpen';
import { TimestampText } from './SundialTimestamp';

interface Props {
  time: Date;
  use24h: boolean;
  useDMY: boolean;
  /** The full timestamp; the bar shows while this is above the window */
  timestampRef: RefObject<HTMLElement | null>;
  panelsOpen: boolean;
  onPanelsToggle: () => void;
}

export default function SundialStickyBar({ time, use24h, useDMY, timestampRef, panelsOpen, onPanelsToggle }: Props) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const scrollingDown = useScrollTrigger();
  const [visible, setVisible] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(0);

  useEffect(() => {
    const el = timestampRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) =>
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, [timestampRef]);

  // On phones the site header slides back in when scrolling up, so sit below it then.
  // Its height varies, because the music player can add a row.
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('header.MuiAppBar-root');
    if (!isMobile || !header) { setHeaderHeight(0); return; }
    const observer = new ResizeObserver(() => setHeaderHeight(header.offsetHeight));
    observer.observe(header);
    return () => observer.disconnect();
  }, [isMobile]);

  const label = panelsOpen ? 'Close all clock details' : 'Open all clock details';

  return (
    <Fade in={visible} timeout={350}>
      <Box
        sx={{
          position: 'fixed', top: 0, left: 0, right: 0,
          zIndex: theme.zIndex.appBar - 1,
          bgcolor: 'background.default',
          borderBottom: '1px solid', borderColor: 'divider',
          '@media print': { display: 'none' },
        }}
      >
        <Box
          sx={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative',
            boxSizing: 'content-box', maxWidth: 1088, height: 48, mx: 'auto', px: 7,
            // Padding, not `top`, so nothing shows through behind the header as it slides
            pt: isMobile && !scrollingDown ? `${headerHeight}px` : 0,
            transition: 'padding-top 0.225s ease-out',
          }}
        >
          <TimestampText time={time} use24h={use24h} useDMY={useDMY} variant="h6" />
          <IconButton
            onClick={onPanelsToggle}
            title={label} aria-label={label} aria-expanded={panelsOpen}
            sx={{ position: 'absolute', right: 8, bottom: 4 }}
          >
            {panelsOpen ? <MenuOpenIcon /> : <MenuIcon />}
          </IconButton>
        </Box>
      </Box>
    </Fade>
  );
}
