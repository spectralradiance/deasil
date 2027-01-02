'use client'

import * as React from 'react';
import { useContext } from 'react';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import MuiAppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Slide from '@mui/material/Slide';
import useScrollTrigger from '@mui/material/useScrollTrigger';
import TocIcon from '@mui/icons-material/Toc';
import SolSvg from './SolSvg';
import ShellSvg from './ShellSvg';
import Link from 'next/link';
import { TocContext } from './TocContext';
import SiteMenu from './SiteMenu';
import MusicBar, { MusicButton } from './components/MusicPlayer';

export default function AppBar() {
  const [logo, setLogo] = React.useState('shell');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { hasToc, setTocOpen } = useContext(TocContext);
  const trigger = useScrollTrigger();

  const handleLogoToggle = () => setLogo(logo === 'sol' ? 'shell' : 'sol');

  const menuOptions = [
    { label: 'writing',      href: '/writing'  },
    { label: 'photography',  href: '/photography'   },
    { label: 'programs',     href: '/programs' },
    { label: 'inspirations', href: '/inspirations' },
    { label: 'about',        href: '/about' },
  ];

  const noRipple = { '&:hover': { backgroundColor: 'transparent' }, '&:active': { backgroundColor: 'transparent' } };

  return (
    <>
      <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
        <Box sx={{ width: '100%', maxWidth: 1200 }}>
          <Slide appear={false} direction="down" in={!isMobile || !trigger}>
            <MuiAppBar position={isMobile ? 'fixed' : 'static'} sx={{ backgroundColor: 'background.default', boxShadow: 'none', borderBottom: '1px solid var(--foreground)', viewTransitionName: 'site-header' }}>
            <Toolbar>
              <Typography variant="h6" component="div" sx={{ display: 'flex', alignItems: 'center', flexGrow: 1, fontFamily: 'Baloo 2, cursive', fontSize: { xs: '1.2rem', sm: '1.5rem', md: '1.8rem' } }}>
                <Link href="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', color: 'inherit' }}>
                  <span className="logo-mark" style={{ display: 'grid', marginRight: 8, color: 'var(--foreground)', cursor: 'pointer' }} onClick={handleLogoToggle}>
                    {/* One on top of the other, to fade between them */}
                    <SolSvg style={{ gridArea: '1 / 1', width: 40, height: 40, opacity: logo === 'sol' ? 1 : 0 }} />
                    <ShellSvg style={{ gridArea: '1 / 1', width: 40, height: 40, opacity: logo === 'sol' ? 0 : 1 }} />
                  </span>
                  Deasil
                </Link>
              </Typography>

              {!isMobile && menuOptions.map((item) => (
                <Button key={item.label} component={Link} href={item.href} color="inherit"
                  sx={{ textTransform: 'lowercase', '&:hover': { backgroundColor: 'transparent' } }}
                >
                  {item.label}
                </Button>
              ))}

              {isMobile && hasToc && (
                <IconButton onClick={() => setTocOpen(true)} color="inherit" aria-label="table of contents" sx={noRipple}>
                  <TocIcon />
                </IconButton>
              )}

              <MusicButton />
              <SiteMenu links={isMobile ? menuOptions : []} />
            </Toolbar>
            </MuiAppBar>
          </Slide>
        </Box>
      </Box>
      {/* Spacer so content doesn't hide under the fixed AppBar on mobile */}
      {isMobile && <Toolbar />}
      <MusicBar belowHeader={isMobile && !trigger} />
    </>
  );
}
