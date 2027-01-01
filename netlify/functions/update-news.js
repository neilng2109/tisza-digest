import { updateDigest } from '../lib/digest.js';
import { SOURCES } from '../lib/sources.js';
import { readDigest, writeDigest } from '../lib/store.js';
import { googleTranslator } from '../lib/translate.js';

const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept': 'application/rss+xml,application/atom+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-GB,en;q=0.9,hu;q=0.8',
};

async function fetchText(url) {
  const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

export default async function updateNews(request, context) {
  const digest = await updateDigest({
    previous: await readDigest({ consistency: 'strong' }),
    sources: SOURCES,
    fetchText,
    translate: googleTranslator(process.env.GOOGLE_TRANSLATE_API_KEY),
    now: new Date(),
  });
  await writeDigest(digest);

  const waiting = digest.items.filter(i => !i.title).length;
  console.log(`Saved ${digest.items.length} stories, ${waiting} waiting for translation, ${digest.usage.chars} characters translated this month`);

  // Runs on its own, so a problem there can't affect the news
  try {
    await fetch(new URL('/api/group-stories', context.site.url), {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.BRIEFING_PASSWORD}` },
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    console.error(`Could not start grouping: ${e.message}`);
  }
}

export const config = { schedule: '*/30 * * * *' };
