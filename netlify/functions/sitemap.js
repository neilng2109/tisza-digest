import { renderSitemap } from '../lib/briefing-page.js';
import { openBriefings } from '../lib/briefings.js';

export default async (request, context) =>
  new Response(renderSitemap(await openBriefings(context).listPublished()), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });

export const config = { path: '/sitemap.xml', method: 'GET' };
