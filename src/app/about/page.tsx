"use client";

import * as React from 'react';
import { Box, Typography } from '@mui/material';
import SolSvg from '../SolSvg';

const sections = [
  {
    title: 'The name',
    text: 'Deasil comes from the Scottish Gaelic deiseil, sunwise: the way the sun crosses the sky, seen from the northern hemisphere. In old Irish custom, turning with the sun was in keeping with the order of the world, and brought good fortune.',
  },
  {
    title: 'How it speaks',
    text: 'The writing here draws on natural history, religion and folklore. It tries to describe each tradition fairly, to keep what is known apart from what is believed, and to leave the conclusions to you. You don’t have to believe anything to read it. When a piece argues for a view of its own, it says so.',
  },
  {
    title: 'The photographs',
    text: 'The photographs are a catalogue of species: animals, plants and fungi, each with its names, where it was seen and when. They are here to help people get to know the life near them, and the catalogue is meant to grow with other people’s sightings, credited to whoever made them.',
  },
];

// Described from their own sites, in alphabetical order.
const organizations = [
  {
    name: 'A Rocha',
    url: 'https://arocha.org/',
    text: 'A Christian family of conservation organizations in many countries, running field studies, conservation projects and environmental education.',
  },
  {
    name: 'Adamah',
    url: 'https://adamah.org/',
    text: 'A Jewish environmental organization in the United States, with retreat centers, farming fellowships and a library on Jewish tradition and sustainability.',
  },
  {
    name: 'Animas Valley Institute',
    url: 'https://www.animas.org/',
    text: 'Wilderness programs based in southwest Colorado that draw on depth psychology and contemporary rites, founded in 1980.',
  },
  {
    name: 'Center for Humans & Nature',
    url: 'https://humansandnature.org/',
    text: 'A press and a farm north of Chicago, exploring what it means to be human in an interconnected world.',
  },
  {
    name: 'Circle Sanctuary',
    url: 'https://www.circlesanctuary.org/',
    text: 'A Pagan and nature spirituality church with a 200-acre nature preserve in southwestern Wisconsin, founded in 1974.',
  },
  {
    name: 'The Cultural Conservancy',
    url: 'https://www.nativeland.org/',
    text: 'A Native-led organization based in the San Francisco Bay Area, working with Indigenous communities to protect and restore their cultures and their knowledge of ancestral lands.',
  },
  {
    name: 'International Society for the Study of Religion, Nature and Culture',
    url: 'https://www.issrnc.org/',
    text: 'A community of scholars from many disciplines, which holds conferences on religion, nature and culture.',
  },
  {
    name: 'Islamic Foundation for Ecology and Environmental Sciences',
    url: 'https://www.ifees.org.uk/',
    text: 'A charity in the United Kingdom that teaches care for the Earth from Islamic sources, through research, training and teaching materials.',
  },
  {
    name: 'One Earth Sangha',
    url: 'https://oneearthsangha.org/',
    text: 'A Buddhist network, mostly online, that brings Buddhist teaching and practice to ecological concerns.',
  },
  {
    name: 'Order of Bards, Ovates & Druids',
    url: 'https://druidry.org/',
    text: 'A worldwide Druid order founded in Britain, which teaches Druidry as a spiritual path and encourages storytelling, folklore and tree planting.',
  },
  {
    name: 'Religious Naturalist Association',
    url: 'https://religious-naturalist-association.org/',
    text: 'A worldwide community for people who find meaning in nature and science.',
  },
  {
    name: 'Spiritual Naturalist Society',
    url: 'https://www.snsociety.org/',
    text: 'A community for spiritual practice without the supernatural, drawing on traditions such as Buddhism, Stoicism and Taoism. It publishes articles, offers a course and holds events.',
  },
  {
    name: 'Weaving Earth',
    url: 'https://weavingearth.org/',
    text: 'A center for nature-based education in Sonoma County, California, with programs for children, teenagers and adults, in person and online.',
  },
  {
    name: 'Wild Church Network',
    url: 'https://www.wildchurchnetwork.com/',
    text: 'A network of communities that gather outdoors, with the living world as part of the congregation. Some are Christian, some belong to other traditions or to none. It has a map for finding one nearby.',
  },
  {
    name: 'Yale Forum on Religion and Ecology',
    url: 'https://fore.yale.edu/',
    text: 'A multireligious academic project, founded in 1998, that explores what the world’s religions say about the environment through conferences, publications and a newsletter.',
  },
];

const author = {
  title: 'The author',
  text: 'Deasil is made by Ateles. The name belongs to the spider monkeys, and comes from the Greek for incomplete, or without end. Ateles also works in animal protection, which is worth knowing when a piece here is about other animals.',
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box component="section" data-reveal sx={{ mt: 5 }}>
      <Typography variant="h6" component="h2" gutterBottom>{title}</Typography>
      {children}
    </Box>
  );
}

const Text = ({ children }: { children: React.ReactNode }) => (
  <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>{children}</Typography>
);

export default function AboutPage() {
  return (
    <Box component="main" sx={{ maxWidth: 640, mx: 'auto', px: 2, pt: { xs: 4, sm: 6 }, pb: { xs: 6, sm: 10 } }}>
      <SolSvg data-reveal style={{ width: 72, height: 72, color: 'var(--primary)' }} />
      <Typography variant="h4" component="h1" sx={{ mt: 2, mb: 2 }}>
        About Deasil
      </Typography>
      <Typography variant="h6" component="p" sx={{ fontWeight: 400, lineHeight: 1.5 }}>
        Deasil is a place for spiritual ecology: how people find meaning in the living world, and how that
        meaning shapes the way they live in it.
      </Typography>
      {sections.map(({ title, text }) => (
        <Section key={title} title={title}><Text>{text}</Text></Section>
      ))}
      <Section title={author.title}><Text>{author.text}</Text></Section>
      <Section title="Related organizations">
        <Text>Other groups, from many traditions, that bring nature together with spiritual life or the study of it. Deasil has no official affiliation with any of them.</Text>
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {organizations.map(({ name, url, text }) => (
            <Box component="li" key={name} sx={{ mt: 2.5 }}>
              <Typography variant="body1" sx={{ fontWeight: 600 }}>
                <a href={url} target="_blank" rel="noopener noreferrer">{name} ↗</a>
              </Typography>
              <Text>{text}</Text>
            </Box>
          ))}
        </Box>
      </Section>
    </Box>
  );
}
