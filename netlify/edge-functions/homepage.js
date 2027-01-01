import { injectFeed } from '../lib/render.js';
import { readDigest } from '../lib/store.js';

// Adds the latest stories to public/index.html before it is sent.
// If anything goes wrong, visitors still get the plain page.
export default async function homepage(request, context, read = readDigest) {
  const response = await context.next();
  if (request.method !== 'GET' || response.status !== 200) return response;

  const page = await response.text();
  let html = page;
  try {
    html = injectFeed(page, await read());
  } catch (e) {
    console.error('Could not add stories:', e.message);
  }

  const headers = new Headers(response.headers);
  headers.delete('etag');
  headers.delete('content-length');
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  return new Response(html, { status: 200, headers });
}

export const config = { path: ['/', '/index.html'], onError: 'bypass' };
