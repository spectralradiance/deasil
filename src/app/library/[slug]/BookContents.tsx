"use client";

import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import {
  Box, Collapse, List, ListItem, ListItemText, IconButton,
  Dialog, DialogTitle, DialogContent, useMediaQuery, useTheme,
} from '@mui/material';
import TocIcon from '@mui/icons-material/Toc';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';
import CloseIcon from '@mui/icons-material/Close';
import { TocContext } from '../../TocContext';
import type { TocEntry } from '../types';

interface Chapter extends TocEntry {
  subheadings: TocEntry[];
}

// Group headings under the shallowest level used more than once (a lone h1 is the book title)
function groupChapters(toc: TocEntry[]): Chapter[] {
  const levels = toc.map(t => t.level);
  const minLevel = Math.min(...levels);
  const entries = levels.filter(l => l === minLevel).length === 1 && toc.length > 1
    ? toc.filter(t => t.level !== minLevel)
    : toc;
  const top = Math.min(...entries.map(t => t.level));
  return entries.reduce<Chapter[]>((acc, entry) => {
    if (entry.level === top || acc.length === 0) acc.push({ ...entry, subheadings: [] });
    else acc[acc.length - 1].subheadings.push(entry);
    return acc;
  }, []);
}

// Width of the reading column, which the desktop panel sits beside;
// below roughly this column plus room for the panel, contents open in a dialog
const COLUMN = 760;
const PANEL_FITS = `(min-width: ${COLUMN + 2 * 240}px)`;

export default function BookContents({ toc }: { toc: TocEntry[] }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { tocOpen, setTocOpen, setHasToc } = useContext(TocContext);
  const theme = useTheme();
  const isMobile = !useMediaQuery(PANEL_FITS);
  // The app bar only shows its contents button on phones
  const appBarHasButton = useMediaQuery(theme.breakpoints.down('sm'));
  const chapters = useMemo(() => groupChapters(toc), [toc]);
  const pendingRef = useRef<string | null>(null);

  useEffect(() => {
    setHasToc(true);
    return () => setHasToc(false);
  }, [setHasToc]);

  if (chapters.length === 0) return null;

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  const jump = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    history.replaceState(null, '', `#${id}`);
    if (isMobile) {
      // The dialog's scroll lock restores the old position as it closes, so scroll once it has
      pendingRef.current = id;
      setTocOpen(false);
    } else {
      scrollTo(id);
    }
  };

  const toggle = (id: string) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const linkSx = { color: 'inherit', textDecoration: 'none', flex: 1, '&:hover': { color: 'primary.main' } };

  const list = (
    <List dense disablePadding>
      {chapters.map(chapter => (
        <React.Fragment key={chapter.id}>
          <ListItem disablePadding>
            <Box sx={{ display: 'flex', alignItems: 'flex-start', width: '100%', gap: 0.5 }}>
              <Box component="a" href={`#${chapter.id}`} onClick={(e: React.MouseEvent<HTMLAnchorElement>) => jump(e, chapter.id)} sx={linkSx}>
                <ListItemText primary={chapter.text} primaryTypographyProps={{ sx: { textWrap: 'balance' } }} />
              </Box>
              {chapter.subheadings.length > 0 && (
                <IconButton size="small" onClick={() => toggle(chapter.id)} sx={{ p: 0, flexShrink: 0, mt: 0.5 }}>
                  {expanded.has(chapter.id) ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                </IconButton>
              )}
            </Box>
          </ListItem>
          <Collapse in={expanded.has(chapter.id)} timeout={250} unmountOnExit>
            {chapter.subheadings.map(sub => (
              <ListItem key={sub.id} disablePadding sx={{ pl: 2 * (sub.level - chapter.level) }}>
                <Box component="a" href={`#${sub.id}`} onClick={(e: React.MouseEvent<HTMLAnchorElement>) => jump(e, sub.id)} sx={linkSx}>
                  <ListItemText primary={sub.text} primaryTypographyProps={{ sx: { textWrap: 'balance' } }} />
                </Box>
              </ListItem>
            ))}
          </Collapse>
        </React.Fragment>
      ))}
    </List>
  );

  if (isMobile) {
    return (
      <>
        {!appBarHasButton && (
          <IconButton
            onClick={() => setTocOpen(true)}
            title="Show contents"
            sx={{ position: 'fixed', left: 16, top: 'calc(108px + var(--music-bar, 0px))', zIndex: 1001, bgcolor: 'background.default' }}
          >
            <TocIcon />
          </IconButton>
        )}
        <Dialog
          open={tocOpen}
          onClose={() => setTocOpen(false)}
          fullWidth
          maxWidth="sm"
          TransitionProps={{
            onExited: () => {
              if (pendingRef.current) scrollTo(pendingRef.current);
              pendingRef.current = null;
            },
          }}
        >
          <DialogTitle sx={{ pr: 6 }}>
            Contents
            <IconButton onClick={() => setTocOpen(false)} sx={{ position: 'absolute', right: 8, top: 8 }}>
              <CloseIcon />
            </IconButton>
          </DialogTitle>
          <DialogContent>{list}</DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <IconButton
        onClick={() => setPanelOpen(v => !v)}
        title={panelOpen ? 'Hide contents' : 'Show contents'}
        sx={{ position: 'fixed', right: `calc(50vw + ${COLUMN / 2}px + 4px)`, top: 'calc(108px + var(--music-bar, 0px))', zIndex: 1001 }}
      >
        <TocIcon />
      </IconButton>
      <Box sx={{
        position: 'fixed',
        right: `calc(50vw + ${COLUMN / 2}px + 4px)`,
        top: 'calc(156px + var(--music-bar, 0px))',
        width: 'max-content',
        minWidth: 160,
        maxWidth: `min(300px, calc(50vw - ${COLUMN / 2}px - 24px))`,
        maxHeight: 'calc(100vh - 172px - var(--music-bar, 0px))',
        overflowY: 'auto',
        zIndex: 1000,
        transform: panelOpen ? 'translateY(0)' : 'translateY(-12px)',
        opacity: panelOpen ? 1 : 0,
        pointerEvents: panelOpen ? 'auto' : 'none',
        transition: 'transform 0.35s cubic-bezier(0.4,0,0.2,1), opacity 0.35s, top 225ms ease-out',
      }}>
        {list}
      </Box>
    </>
  );
}
