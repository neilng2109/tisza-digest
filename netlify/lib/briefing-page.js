import { longDate } from './dates.js';
import { esc, PAGE_HEADERS, replaceBlock } from './html.js';
import { maskSwearing } from './mask.js';

const SITE = 'https://tiszadigest.com';
const show = text => esc(maskSwearing(text));

function layout({ title, description, path, body, head = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${show(title)} | Tisza Digest</title>
<meta name="description" content="${show(description)}">
${path ? `<link rel="canonical" href="${SITE}${path}">
<meta property="og:url" content="${SITE}${path}">` : '<meta name="robots" content="noindex">'}
<meta property="og:type" content="article">
<meta property="og:site_name" content="Tisza Digest">
<meta property="og:title" content="${show(title)}">
<meta property="og:description" content="${show(description)}">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/briefing.css">
<link rel="stylesheet" href="/privacy-choice.css">
<script src="/privacy-choice.js" defer></script>
${head}</head>
<body>
<script>try { if (localStorage.getItem('tisza_dark') === '1') document.body.classList.add('dark'); } catch(e) {}</script>
<header><a class="name" href="/">Tisza <span>Digest</span></a></header>
<main>${body}</main>
<footer><button type="button" class="consent-link" id="analyticsToggle" hidden></button><br><a href="/">Latest news</a> · <a href="/briefing">All briefings</a> · <a href="/privacy.html">Privacy</a> · <a href="mailto:news@tiszadigest.com">news@tiszadigest.com</a></footer>
</body>
</html>`;
}

function articleData(b) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: maskSwearing(b.headline),
    description: maskSwearing(b.intro),
    datePublished: b.publishedAt ?? b.createdAt,
    mainEntityOfPage: `${SITE}/briefing/${b.date}`,
    image: `${SITE}/og-image.png`,
    author: { '@type': 'Organization', name: 'Tisza Digest', url: SITE },
    publisher: { '@type': 'Organization', name: 'Tisza Digest', url: SITE },
  };
  // "<" is written as an escape so the text can never close the script tag
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n`;
}

export const renderBriefing = b => layout({
  title: b.headline,
  description: b.intro,
  path: `/briefing/${b.date}`,
  head: articleData(b),
  body: `
  <p class="eyebrow">Daily briefing · <time datetime="${b.date}">${longDate(b.date)}</time></p>
  <h1>${show(b.headline)}</h1>
  <p class="intro">${show(b.intro)}</p>
  <ol>${b.items.map((item, i) => `
    <li id="item-${i + 1}"><h2>${show(item.title)}</h2>
      <p>${show(item.text)}</p>
      <p class="sources">Sources: ${item.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${show(s.name)}</a>`).join(', ')}</p></li>`).join('')}
  </ol>
  <p class="method">Drafted with AI from the linked reports and checked by an editor. Spotted a mistake? Email <a href="mailto:news@tiszadigest.com">news@tiszadigest.com</a>.</p>`,
});

export const renderBriefingList = briefings => layout({
  title: 'Daily briefings on Hungarian politics',
  description: 'A short daily summary of Hungarian politics in plain English, with links to the original reports.',
  path: '/briefing',
  body: `
  <h1>Daily briefings</h1>
  ${briefings.length
    ? `<ul class="list">${briefings.map(b => `
    <li><p class="eyebrow">${longDate(b.date)}</p><h2><a href="/briefing/${b.date}">${show(b.headline)}</a></h2><p>${show(b.intro)}</p></li>`).join('')}</ul>`
    : '<p>No briefings yet. The first one is on its way.</p>'}`,
});

const notFound = () => layout({
  title: 'Briefing not found',
  description: 'There is no briefing at this address.',
  body: '<h1>Briefing not found</h1><p>There is no briefing for this date. <a href="/briefing">See all briefings</a>.</p>',
});

// date is undefined for the list of all briefings
export async function handleBriefing(date, store) {
  const respond = (html, status = 200) =>
    new Response(html, { status, headers: { ...PAGE_HEADERS, 'Cache-Control': 'public, max-age=0, must-revalidate' } });
  if (date === undefined) return respond(renderBriefingList(await store.listPublished()));
  const briefing = await store.get(date);
  return briefing?.status === 'published' ? respond(renderBriefing(briefing)) : respond(notFound(), 404);
}

export function renderSitemap(briefings) {
  const pages = ['/', '/privacy.html', '/briefing', ...briefings.map(b => `/briefing/${b.date}`)];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(path => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`;
}

// Adds the latest briefing to the homepage
export function injectBriefing(html, b) {
  if (!b) return html;
  return replaceBlock(html, 'BRIEFING', `<section class="briefing">
  <p class="briefing-label">Daily briefing · ${longDate(b.date)}</p>
  <h2><a href="/briefing/${b.date}">${show(b.headline)}</a></h2>
  <ol>${b.items.map((item, i) => `
    <li><a href="/briefing/${b.date}#item-${i + 1}">${show(item.title)}</a></li>`).join('')}
  </ol>
  <p class="briefing-links"><a href="/briefing/${b.date}">Read the briefing →</a> <a href="/briefing">All briefings</a></p>
</section>`);
}
