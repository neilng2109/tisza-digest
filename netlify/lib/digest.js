import { parseFeed, MAX_PER_CHANNEL } from './feeds.js';
import { getTopics, limitItems } from './rules.js';

// Google's free allowance is 500,000 characters a month; stop safely below it
export const MONTHLY_CHAR_LIMIT = 450_000;
const KEEP_DAYS = 7; // how long a story stays after leaving its feed

const normalise = text => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 50);

function removeDuplicates(items) {
  const seen = new Set();
  return items.filter(item => {
    const keys = [item.url, normalise(item.origTitle) || item.url];
    if (keys.some(k => seen.has(k))) return false;
    keys.forEach(k => seen.add(k));
    return true;
  });
}

function limitChannels(items, sources) {
  const channels = new Set(sources.filter(s => s.type === 'youtube').map(s => s.name));
  return [
    ...items.filter(i => !channels.has(i.source)),
    ...[...channels].flatMap(name => limitItems(items.filter(i => i.source === name), MAX_PER_CHANNEL)),
  ];
}

async function addTranslations(items, usage, translate, log) {
  const pending = [];
  let chars = 0;
  for (const item of items) {
    if (item.title) continue;
    const size = item.origTitle.length + item.origSummary.length;
    if (usage.chars + chars + size > MONTHLY_CHAR_LIMIT) {
      log('Monthly translation limit reached');
      break;
    }
    pending.push(item);
    chars += size;
  }
  if (!pending.length) return;

  const texts = pending.flatMap(i => (i.origSummary ? [i.origTitle, i.origSummary] : [i.origTitle]));
  try {
    const results = await translate(texts);
    for (const item of pending) {
      item.title = results.shift();
      item.summary = item.origSummary ? results.shift() : '';
    }
    usage.chars += chars;
  } catch (e) {
    log(`Translation failed, will retry next run: ${e.message}`);
  }
}

// Builds the next version of the digest from the previous one.
// Throws if no source could be read, so the caller keeps the last good version.
export async function updateDigest({ previous, sources, fetchText, translate, now, log = console.log }) {
  const results = await Promise.allSettled(
    sources.map(async source => parseFeed(await fetchText(source.url), source, now))
  );
  const failedSources = sources.filter((s, i) => results[i].status === 'rejected').map(s => s.name);
  results.forEach((r, i) => { if (r.status === 'rejected') log(`${sources[i].name}: ${r.reason.message}`); });
  if (failedSources.length === sources.length) throw new Error('No source could be read');

  const fresh = results.flatMap(r => (r.status === 'fulfilled' ? r.value : []));
  const old = previous?.items ?? [];
  const cutoff = new Date(now - KEEP_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const active = new Set(sources.map(s => s.name));
  const kept = old.filter(i => active.has(i.source) && (i.published >= cutoff || failedSources.includes(i.source)));

  // Fresh copies come first, so an edited headline replaces the old one
  const byNewest = (a, b) => b.published.localeCompare(a.published);
  const items = limitChannels(removeDuplicates([...fresh.sort(byNewest), ...kept]), sources).sort(byNewest);

  const translated = new Map(old.filter(i => i.title).map(i => [i.url, i]));
  for (const item of items) {
    const before = translated.get(item.url);
    const unchanged = before?.origTitle === item.origTitle && before?.origSummary === item.origSummary;
    if (item.lang === 'en') Object.assign(item, { title: item.origTitle, summary: item.origSummary });
    else Object.assign(item, { title: unchanged ? before.title : null, summary: unchanged ? before.summary : null });
    item.topics = getTopics(`${item.origTitle} ${item.origSummary}`).map(t => t.id);
  }

  const month = now.toISOString().slice(0, 7);
  const usage = previous?.usage?.month === month ? { ...previous.usage } : { month, chars: 0 };
  await addTranslations(items, usage, translate, log);

  return { updated: now.toISOString(), items, usage, failedSources };
}
