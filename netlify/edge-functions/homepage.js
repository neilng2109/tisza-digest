import { injectBriefing } from '../lib/briefing-page.js';
import { openBriefings } from '../lib/briefings.js';
import { injectFeed } from '../lib/render.js';
import { readDigest } from '../lib/store.js';

// Adds the latest stories and briefing to public/index.html before it is sent.
// If either fails, visitors still get the rest of the page.
export default async function homepage(
  request,
  context,
  readNews = readDigest,
  readBriefing = async () => openBriefings(context).latestPublished()
) {
  const response = await context.next();
  if (request.method !== 'GET' || response.status !== 200) return response;

  let html = await response.text();
  const [news, briefing] = await Promise.allSettled([readNews(), readBriefing()]);
  const add = (result, inject) => {
    try {
      if (result.status === 'rejected') throw result.reason;
      html = inject(html, result.value);
    } catch (e) {
      console.error(`Could not run ${inject.name}:`, e.message);
    }
  };
  add(news, injectFeed);
  add(briefing, injectBriefing);

  const headers = new Headers(response.headers);
  headers.delete('etag');
  headers.delete('content-length');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(html, { status: 200, headers });
}

export const config = { path: ['/', '/index.html'], onError: 'bypass' };
