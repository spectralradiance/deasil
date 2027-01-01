"use client";

import Link from 'next/link';
import { Box, Typography } from '@mui/material';
import CreateOutlined from '@mui/icons-material/CreateOutlined';
import PhotoCameraOutlined from '@mui/icons-material/PhotoCameraOutlined';
import AsciiArt from './components/ascii/AsciiArt';
import AltarIcon from './programs/AltarIcon';
import SundialIcon from './programs/SundialIcon';

const sections = [
  { href: '/writing', title: 'Writing', description: 'Articles and essays', icon: <CreateOutlined sx={{ fontSize: 40 }} /> },
  {
    href: '/photography',
    title: 'Photography',
    description: 'A catalogue of species and the places they live',
    icon: <PhotoCameraOutlined sx={{ fontSize: 40 }} />,
  },
  { href: '/programs/altar', title: 'Altar', description: 'Tarot, runes, and ogham divination', icon: <AltarIcon /> },
  { href: '/programs/sundial', title: 'Sundial', description: 'Solar, lunar, and yearly clocks', icon: <SundialIcon /> },
];

export default function Home() {
  return (
    <Box sx={{ width: '100%', display: 'flex', justifyContent: 'center' }}>
      <Box sx={{ width: '100%', maxWidth: 1200, px: 2, pt: { xs: 2, sm: 4 }, pb: { xs: 4, sm: 8 }, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Box sx={{ width: '100%', maxWidth: 560 }}>
          <AsciiArt />
        </Box>
        <h1 className="home-heading" style={{ fontSize: '3rem', margin: '16px 0 8px' }}>Deasil</h1>
        <Typography variant="body1" align="center" sx={{ maxWidth: 560, opacity: 0.8 }}>
          Writing, photography and tools for spiritual ecology.
          Deasil means to move sunwise, the natural direction of the day.
        </Typography>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%', maxWidth: 420, mt: { xs: 4, sm: 6 } }} data-reveal-children>
          {sections.map((section) => (
            <Link key={section.href} href={section.href} className="card-link" style={{ textDecoration: 'none', color: 'inherit' }}>
              <Box sx={{
                display: 'flex', alignItems: 'center', gap: 2, p: 2, borderRadius: 2,
                border: '1px solid transparent', transition: 'border-color 150ms',
                '&:hover': { borderColor: 'var(--foreground)' },
              }}>
                <Box className="card-icon" sx={{ width: 48, height: 48, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {section.icon}
                </Box>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '1.3em' }}>{section.title}</div>
                  <div style={{ fontSize: '1em', opacity: 0.65, marginTop: 2 }}>{section.description}</div>
                </div>
              </Box>
            </Link>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
