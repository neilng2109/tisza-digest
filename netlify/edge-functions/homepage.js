import { injectBriefing } from '../lib/briefing-page.js';
import { openBriefings } from '../lib/briefings.js';
import { readGroups } from '../lib/groups.js';
import { injectFeed } from '../lib/render.js';
import { readDigest } from '../lib/store.js';

// Adds the latest stories and briefing to public/index.html before it is sent.
// If either fails, visitors still get the rest of the page.
export default async function homepage(
  request,
  context,
  readNews = readDigest,
  readBriefing = async () => openBriefings(context).latestPublished(),
  readSavedGroups = async () => readGroups(context)
) {
  const response = await context.next();
  if (request.method !== 'GET' || response.status !== 200) return response;

  let html = await response.text();
  const [news, briefing, grouping] = await Promise.allSettled([readNews(), readBriefing(), readSavedGroups()]);
  const add = (result, inject) => {
    try {
      if (result.status === 'rejected') throw result.reason;
      html = inject(html, result.value);
    } catch (e) {
      console.error(`Could not run ${inject.name}:`, e.message);
    }
  };
  if (grouping.status === 'rejected') console.error('Stories not grouped:', grouping.reason.message);
  const groups = grouping.value?.groups ?? [];
  add(news, function injectNews(page, digest) { return injectFeed(page, digest, groups); });
  add(briefing, injectBriefing);

  const headers = new Headers(response.headers);
  headers.delete('etag');
  headers.delete('content-length');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(html, { status: 200, headers });
}

export const config = { path: ['/', '/index.html'], onError: 'bypass' };
