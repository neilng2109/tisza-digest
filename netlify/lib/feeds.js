import { XMLParser } from 'fast-xml-parser';
import { isRelevant, limitItems } from './rules.js';

export const MAX_PER_CHANNEL = 5; // newest videos kept from each YouTube channel
const MAX_SUMMARY = 400;

// Entities are decoded in plainText() below, so the parser leaves them alone
const parser = new XMLParser({
  processEntities: false,
  parseTagValue: false,
  isArray: name => name === 'item' || name === 'entry',
});

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', bdquo: '„' };

function decodeEntities(text) {
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex, dec, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

function plainText(value) {
  const raw = Array.isArray(value) ? value[0] : value;
  const text = typeof raw === 'object' && raw ? raw['#text'] : raw;
  // Feeds often carry escaped HTML: decode it, drop the tags, decode what's left
  return decodeEntities(
    decodeEntities(String(text ?? ''))
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\/?(?:a|b|i|em|strong|span)\b[^>]*>/gi, '') // inline tags sit inside sentences
      .replace(/<\/?[a-z!][^>]*>/gi, ' ')
  ).replace(/\s+/g, ' ').trim();
}

function shorten(text) {
  if (text.length <= MAX_SUMMARY) return text;
  return text.slice(0, MAX_SUMMARY + 1).replace(/\s+\S*$/, '') + '…';
}

function toDate(value, now) {
  const date = new Date(plainText(value));
  return (Number.isNaN(date.getTime()) || date > now ? now : date).toISOString();
}

function readNews(entry) {
  const summary = plainText(entry.description) || plainText(entry['content:encoded']);
  return {
    url: plainText(entry.link),
    title: entry.title,
    summary: summary.replace(/\s*Artykuł .* pochodzi z serwisu VSquare\.org\.?$/, ''),
    date: entry.pubDate,
  };
}

function readVideo(entry) {
  const videoId = plainText(entry['yt:videoId']);
  const description = plainText(entry['media:group']?.['media:description']);
  return {
    url: /^[\w-]+$/.test(videoId) ? `https://www.youtube.com/watch?v=${videoId}` : '',
    videoId,
    title: entry.title,
    // Everything after the first link or pointer is channel promotion
    summary: description.split(/https?:|👉|🔴/u)[0].trim(),
    date: entry.published,
  };
}

export function parseFeed(xml, source, now) {
  const doc = parser.parse(xml);
  if (!doc.rss && !doc.feed) throw new Error('Not a feed');

  const isVideo = source.type === 'youtube';
  const entries = (isVideo ? doc.feed?.entry : doc.rss?.channel?.item) ?? [];

  const rawItems = entries.map(isVideo ? readVideo : readNews);
  // The same description on several items is promotion, not a summary
  const isRepeated = summary => rawItems.filter(raw => raw.summary === summary).length > 1;

  const items = rawItems.map(raw => {
    const origTitle = plainText(raw.title);
    const origSummary = isRepeated(raw.summary) ? '' : shorten(raw.summary);
    return {
      url: raw.url,
      ...(raw.videoId && { videoId: raw.videoId }),
      source: source.name,
      type: source.type,
      lang: source.lang,
      published: toDate(raw.date, now),
      origTitle,
      origSummary: origSummary === origTitle ? '' : origSummary,
    };
  }).filter(item =>
    /^https?:\/\//i.test(item.url)
    && item.origTitle
    && (source.all || isRelevant({ title: item.origTitle, description: item.origSummary }, source.lang))
  );

  return isVideo ? limitItems(items, MAX_PER_CHANNEL) : items;
}
