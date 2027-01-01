// Reads a book aloud with the browser's own voices (the Web Speech API): nothing to download or
// host. The controls are in [slug]/ListenControls.tsx.

import * as React from 'react';
import { musicBarHeight } from '../MusicContext';

// ---- What to read ----

/** A paragraph, line of verse or heading: a run of text within one block element. */
export interface Passage {
  text: string;
  range: Range;
}

// A stanza whose lines are each a paragraph of their own is better read, and skipped, as a whole
const STANZA = '.lgouter';
const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, li, dt, dd, td, th, blockquote, pre, figcaption, div, section';

// Things on the page that aren't part of the reading: page, verse and paragraph numbers, notes,
// indexes, tables of contents, and the transcribers' remarks. Class names vary by book.
const UNREAD = [
  'style', 'script', 'sup > a', 'a > sup',
  '.pagenum', '.pageNum', '.tocPagenum', '.tocPageNum', '.tocright', '.pageref', '.verseNum', '.parNum',
  '.footnote', '.footnotes', '.endNotes', 'div.note', 'p:has(> a.footnote)',
  '.index', '.toc', '.TOC', '.tocList', 'p.contents', 'table:has(a[href^="#"])',
  '.mynote', '.transnote', '.trans-note', '.transcribernote',
].join(', ');

// A link that is only a number or symbol is the marker of a footnote
const NOTE_MARKER = /^\s*\[?(\d+|[*†‡]+)\]?\s*$/;

// The same sort of thing typed into the text itself: [22], {1e}, line numbers such as
// (ll. 197-200), and the bar in the middle of each line of the Poetic Edda
const INLINE_MARKS = /\[\d{1,3}\]|\{\d+[a-z]?\}|\(ll?\. ?\d[^)]*\)|\|/g;

const isUnread = (el: Element) => el.matches(UNREAD) || (el.tagName === 'A' && NOTE_MARKER.test(el.textContent ?? ''));

export function findPassages(root: Element): Passage[] {
  const passages: Passage[] = [];
  let block: Element | null = null;
  let nodes: Text[] = [];
  let text = '';

  const finish = () => {
    const clean = text.replace(INLINE_MARKS, ' ').replace(/\s+/g, ' ').trim();
    if (/[\p{L}\p{N}]/u.test(clean) && !/^contents\.?$/i.test(clean)) {
      const range = document.createRange();
      range.setStart(nodes[0], 0);
      range.setEnd(nodes[nodes.length - 1], nodes[nodes.length - 1].length);
      passages.push({ text: clean, range });
    }
    nodes = [];
    text = '';
  };

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, node =>
    node instanceof Element && isUnread(node) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node instanceof Element) {
      if (node.tagName === 'BR') text += ' ';
      continue;
    }
    if (!node.nodeValue?.trim()) {
      text += ' ';
      continue;
    }
    const parent = node.parentElement!.closest(STANZA) ?? node.parentElement!.closest(BLOCKS);
    if (parent !== block) {
      finish();
      block = parent;
    }
    nodes.push(node as Text);
    text += node.nodeValue;
  }
  finish();
  return passages;
}

// Some browsers cut off an utterance after about 15 seconds, so passages are spoken in pieces
const MAX_PIECE = 220;

function splitSentences(text: string): string[] {
  if (typeof Intl.Segmenter === 'function') {
    return Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text), s => s.segment);
  }
  return text.match(/[^.!?]+[.!?]*["'”’)]*\s*/g) ?? [text];
}

export function splitPassage(text: string): string[] {
  const pieces: string[] = [];
  let piece = '';
  const add = (part: string) => {
    if (piece && piece.length + part.length > MAX_PIECE) {
      pieces.push(piece.trim());
      piece = '';
    }
    piece += part;
  };
  for (const sentence of splitSentences(text)) {
    if (sentence.length <= MAX_PIECE) add(sentence);
    // Too long for one piece: break it at its punctuation, or failing that between words
    else for (const clause of sentence.match(/[,;:—]*[^,;:—]+[,;:—]*\s*/g) ?? [sentence]) {
      if (clause.length <= MAX_PIECE) add(clause);
      else for (const word of clause.match(/\S+\s*/g) ?? []) add(word);
    }
  }
  if (piece.trim()) pieces.push(piece.trim());
  return pieces;
}

// ---- Voices and settings ----

export const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2];

const VOICE_KEY = 'library:voice';
const RATE_KEY = 'library:rate';

const load = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const save = (key: string, value: string) => {
  try { localStorage.setItem(key, value); } catch { /* storage unavailable */ }
};

/** The English voices, as the books are all in English. They can arrive some time after the page. */
function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = React.useState<SpeechSynthesisVoice[]>([]);
  React.useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = () => setVoices(speechSynthesis.getVoices().filter(v => /^en\b/i.test(v.lang.replace('_', '-'))));
    update();
    // Not every browser has addEventListener on speechSynthesis
    speechSynthesis.addEventListener?.('voiceschanged', update);
    return () => speechSynthesis.removeEventListener?.('voiceschanged', update);
  }, []);
  return voices;
}

// How browsers name their better voices: "Natural" in Edge, "Enhanced" and "Premium" on Apple devices
const NATURAL = /\b(natural|neural|enhanced|premium)\b/i;

/** The voice for someone who hasn't chosen one: a natural one if there is one, in their own accent if possible. */
function defaultVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  // Edge's natural voices are online ones
  const natural = voices.filter(v => NATURAL.test(v.name) && (v.localService || navigator.onLine));
  const speaking = (lang: string) => natural.find(v => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  return speaking(navigator.language) ?? speaking('en-US') ?? natural[0]
    ?? voices.find(v => v.default) ?? voices[0] ?? null;
}

// ---- Reading ----

/** Name of the CSS highlight on the passage being read. */
export const HIGHLIGHT = 'listening';
// Room for the app bar and any music player above, and the controls below
const topRoom = () => 90 + musicBarHeight();
const BOTTOM = 110;

function highlight(passage: Passage | null) {
  if (typeof Highlight === 'undefined' || !CSS.highlights) return;
  if (passage) CSS.highlights.set(HIGHLIGHT, new Highlight(passage.range));
  else CSS.highlights.delete(HIGHLIGHT);
}

const onScreen = ({ range }: Passage) => {
  const { top, bottom } = range.getBoundingClientRect();
  return bottom > topRoom() && top < window.innerHeight - BOTTOM;
};

function bringIntoView({ range }: Passage) {
  const { top, bottom } = range.getBoundingClientRect();
  if (top >= topRoom() && bottom <= window.innerHeight - BOTTOM) return;
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.scrollBy({ top: top - topRoom() - 30, behavior: smooth ? 'smooth' : 'auto' });
}

export type SpeechStatus = 'stopped' | 'playing' | 'paused';

/** Reads the element aloud, starting from whatever is at the top of the screen. */
export function useSpeech(getRoot: () => Element | null) {
  const [supported, setSupported] = React.useState(false);
  const [status, setStatus] = React.useState<SpeechStatus>('stopped');
  const [error, setError] = React.useState<string | null>(null);
  const [rate, setRateState] = React.useState(1);
  const [voiceURI, setVoiceURI] = React.useState<string | null>(null);
  const voices = useVoices();
  const voice = voices.find(v => v.voiceURI === voiceURI) ?? defaultVoice(voices);

  // Where the reading is. `run` goes up whenever speech is interrupted, so that late events from
  // an utterance that was cut off are ignored.
  const at = React.useRef({ passages: [] as Passage[], passage: 0, pieces: [] as string[], piece: 0, run: 0 });
  // Kept so the browser doesn't discard the utterance, and its events, before it finishes
  const utterance = React.useRef<SpeechSynthesisUtterance | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);

  const interrupt = () => {
    at.current.run++;
    clearTimeout(timer.current);
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  };

  const stop = () => {
    interrupt();
    highlight(null);
    setStatus('stopped');
  };

  const speak = (settings: { voice: SpeechSynthesisVoice | null; rate: number }) => {
    const state = at.current;
    const run = state.run;
    const fail = () => {
      if (state.run !== run) return;
      interrupt();
      setStatus('paused');
      setError('This voice isn’t working. Try another one.');
    };

    const next = new SpeechSynthesisUtterance(state.pieces[state.piece]);
    next.voice = settings.voice;
    next.lang = settings.voice?.lang ?? 'en';
    next.rate = settings.rate;
    const asked = Date.now();
    let started = false;
    next.onstart = () => {
      started = true;
      if (state.run === run) clearTimeout(timer.current);
    };
    next.onend = () => {
      if (state.run !== run) return;
      clearTimeout(timer.current);
      // A browser that can't make sound may "finish" at once, which would race through the book
      if (!started && Date.now() - asked < 150) return fail();
      if (++state.piece < state.pieces.length) speak(settings);
      else if (state.passage + 1 < state.passages.length) {
        // Follow along, unless the reader has scrolled off to look at something else
        const follow = onScreen(state.passages[state.passage]);
        goTo(state.passage + 1, follow);
        speak(settings);
      } else stop();
    };
    next.onerror = fail;
    utterance.current = next;
    // Some voices fail without saying so
    clearTimeout(timer.current);
    timer.current = setTimeout(fail, 10000);
    speechSynthesis.speak(next);
  };

  const goTo = (index: number, scroll: boolean) => {
    const state = at.current;
    state.passage = index;
    state.pieces = splitPassage(state.passages[index].text);
    state.piece = 0;
    highlight(state.passages[index]);
    if (scroll) bringIntoView(state.passages[index]);
  };

  const start = () => {
    const root = getRoot();
    if (!root) return;
    interrupt();
    const passages = findPassages(root);
    if (passages.length === 0) return;
    at.current.passages = passages;
    const from = topRoom() - 20;
    const first = passages.findIndex(p => p.range.getBoundingClientRect().top >= from);
    // Where a long paragraph fills the screen, nothing may begin on it: read that paragraph
    const index = first === -1 ? passages.length - 1
      : first > 0 && !onScreen(passages[first]) ? first - 1
      : first;
    goTo(index, true);
    setError(null);
    setStatus('playing');
    speak({ voice, rate });
  };

  // Pausing stops the speech and resuming repeats the piece it was on, because the browser's own
  // pause() doesn't work on Android or with some voices
  const pause = () => {
    interrupt();
    setStatus('paused');
  };

  const resume = () => {
    interrupt();
    setError(null);
    setStatus('playing');
    speak({ voice, rate });
  };

  const skip = (by: number) => {
    const { passages, passage } = at.current;
    interrupt();
    goTo(Math.min(Math.max(passage + by, 0), passages.length - 1), true);
    if (status === 'playing') speak({ voice, rate });
  };

  const setRate = (value: number) => {
    setRateState(value);
    save(RATE_KEY, String(value));
    if (status !== 'playing') return;
    interrupt();
    speak({ voice, rate: value });
  };

  const setVoice = (uri: string) => {
    setVoiceURI(uri);
    save(VOICE_KEY, uri);
    setError(null);
    if (status !== 'playing') return;
    interrupt();
    speak({ voice: voices.find(v => v.voiceURI === uri) ?? null, rate });
  };

  React.useEffect(() => {
    setSupported('speechSynthesis' in window);
    const savedRate = Number(load(RATE_KEY));
    if (RATES.includes(savedRate)) setRateState(savedRate);
    setVoiceURI(load(VOICE_KEY));

    // Speech belongs to the browser, not the page, so it would carry on after leaving
    const state = at.current;
    const silence = () => {
      state.run++;
      clearTimeout(timer.current);
      window.speechSynthesis?.cancel();
      highlight(null);
    };
    const onPageHide = () => {
      silence();
      setStatus('stopped');
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      silence();
    };
  }, []);

  return { supported, status, error, voices, voice, rate, start, pause, resume, stop, skip, setRate, setVoice };
}
