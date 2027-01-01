// Manages shared state (time, location, display prefs) and composes the clock sections and dialogs.
'use client';

import React, { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Box } from '@mui/material';
import { calcSunTimes } from './lib/astro';
import { lookupTimezone } from './lib/sundial-geo';
import CalendarDialog from './dialogs/CalendarDialog';
import LocationDialog from './dialogs/LocationDialog';
import SundialTimestamp from './SundialTimestamp';
import SundialStickyBar from './SundialStickyBar';
import DailyClockSection from './clocks/DailyClockSection';
import MoonClockSection from './clocks/MoonClockSection';
import YearClockSection from './clocks/YearClockSection';
import AstroClockSection from './clocks/AstroClockSection';

const CLOCKS = ['daily', 'moon', 'year', 'astro'] as const;
type ClockKey = typeof CLOCKS[number];
const panelsAll = (open: boolean) =>
  Object.fromEntries(CLOCKS.map(k => [k, open])) as Record<ClockKey, boolean>;

export default function SundialPage() {
  const [time, setTime]     = useState(new Date());
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [paused, setPaused]             = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [timezone, setTimezone]         = useState('');
  const [use24h, setUse24h]             = useState(false);
  const [useDMY, setUseDMY]             = useState(false);

  const [panels, setPanels]             = useState(() => panelsAll(false));
  const timestampRef = useRef<HTMLDivElement>(null);
  const clocksRef    = useRef<HTMLDivElement>(null);

  const allPanelsOpen = CLOCKS.every(k => panels[k]);
  const panelProps = (key: ClockKey) => ({
    infoOpen: panels[key],
    onInfoOpenChange: (open: boolean) => setPanels(p => ({ ...p, [key]: open })),
  });

  // On narrow screens the panels open below their clocks and push the page down, so the clock
  // being looked at is held in place until the panels have finished sliding.
  const held = useRef<{ clock: Element; top: number } | null>(null);
  const toggleAllPanels = () => {
    const clock = Array.from(clocksRef.current?.children ?? [])
      .find(el => el.getBoundingClientRect().bottom > window.innerHeight / 3);
    held.current = clock ? { clock, top: clock.getBoundingClientRect().top } : null;
    setPanels(panelsAll(!allPanelsOpen));
  };
  useLayoutEffect(() => {
    if (!held.current) return;
    const { clock, top } = held.current;
    held.current = null;
    const start = performance.now();
    let id = requestAnimationFrame(function hold() {
      window.scrollBy(0, clock.getBoundingClientRect().top - top);
      // A little longer than the panels' 0.45s transition
      if (performance.now() - start < 600) id = requestAnimationFrame(hold);
    });
    return () => cancelAnimationFrame(id);
  }, [panels]);

  // Load persisted coords immediately; geolocation will overwrite with live position
  useEffect(() => {
    const stored = localStorage.getItem('sundial-coords');
    if (stored) {
      try {
        const { lat, lon, tz } = JSON.parse(stored);
        setCoords({ lat, lon });
        if (tz) setTimezone(tz);
      } catch {}
    }
    if (localStorage.getItem('sundial-24h') === 'true') setUse24h(true);
    if (localStorage.getItem('sundial-dmy') === 'true') setUseDMY(true);
  }, []);

  useEffect(() => {
    if (coords) {
      (async () => {
        const tz = timezone || await lookupTimezone(coords.lat, coords.lon);
        localStorage.setItem('sundial-coords', JSON.stringify({ ...coords, tz }));
      })();
    }
  }, [coords, timezone]);

  // Tick once per frame for smooth hand movement; stops when paused
  useEffect(() => {
    if (paused) return;
    let id = requestAnimationFrame(function tick() {
      setTime(new Date());
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [paused]);

  // Request geolocation once for sunrise/sunset calculation
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          const { latitude: lat, longitude: lon } = pos.coords;
          setCoords({ lat, lon });
          lookupTimezone(lat, lon).then(tz => { if (tz) setTimezone(tz); });
        },
        () => {},
      );
    }
  }, []);

  // Recompute sun times only when the date or location changes (not every ms)
  const [year, month, day] = [time.getFullYear(), time.getMonth(), time.getDate()];
  const sunTimes = useMemo(
    () => coords
      ? calcSunTimes(time, coords.lat, coords.lon)
      : { sunrise: null, sunset: null, solarNoon: null, solarMidnight: null },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [coords, year, month, day],
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', p: 4, gap: 6 }}>
      <h1>Sundial</h1>

      <SundialTimestamp
        time={time}
        use24h={use24h}
        useDMY={useDMY}
        paused={paused}
        coords={coords}
        timezone={timezone}
        timeRef={timestampRef}
        onPauseToggle={() => setPaused(p => !p)}
        onCalendarOpen={() => setCalendarOpen(true)}
        onLocationOpen={() => setLocationOpen(true)}
      />

      <SundialStickyBar
        time={time}
        use24h={use24h}
        useDMY={useDMY}
        timestampRef={timestampRef}
        panelsOpen={allPanelsOpen}
        onPanelsToggle={toggleAllPanels}
      />

      <CalendarDialog
        open={calendarOpen}
        initialTime={time}
        use24h={use24h}
        useDMY={useDMY}
        onUse24hChange={(v) => { setUse24h(v); localStorage.setItem('sundial-24h', String(v)); }}
        onUseDMYChange={(v) => { setUseDMY(v); localStorage.setItem('sundial-dmy', String(v)); }}
        onAccept={(date) => { setTime(date); setPaused(true); }}
        onClose={() => setCalendarOpen(false)}
      />

      <LocationDialog
        open={locationOpen}
        coords={coords}
        timezone={timezone}
        onSet={(lat, lon, tz) => { setCoords({ lat, lon }); setTimezone(tz); }}
        onClose={() => setLocationOpen(false)}
      />

      <Box ref={clocksRef} data-reveal-children sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: '100%' }}>
        <DailyClockSection time={time} sunTimes={sunTimes} use24h={use24h} coords={coords} {...panelProps('daily')} />
        <MoonClockSection  time={time} use24h={use24h} {...panelProps('moon')} />
        <YearClockSection  time={time} use24h={use24h} {...panelProps('year')} />
        <AstroClockSection time={time} use24h={use24h} {...panelProps('astro')} />
      </Box>
    </Box>
  );
}
