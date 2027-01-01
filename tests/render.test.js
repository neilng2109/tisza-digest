import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { injectFeed } from '../netlify/lib/render.js';
import homepage from '../netlify/edge-functions/homepage.js';

const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const item = over => ({ url: 'https://telex.hu/1', source: 'Telex', type: 'news', lang: 'hu', published: '2027-01-01T23:30:00.000Z', origTitle: 'Magyar Péter', origSummary: 'Költségvetés', title: 'Péter Magyar', summary: 'Budget', topics: ['economy'], ...over });
const digest = (...items) => ({ updated: '2027-01-02T10:00:00.000Z', items });

test('puts English headlines in the page itself', () => {
  const html = injectFeed(page, digest(item()));
  assert.match(html, /<a href="https:\/\/telex\.hu\/1"[^>]*>Péter Magyar<\/a>/);
  assert.match(html, /data-topics="economy"/);
  assert.match(html, /lang="hu"[^>]*>Magyar Péter/);
});

test('uses Budapest time for days and hours', () => {
  const html = injectFeed(page, digest(item()));
  assert.match(html, /Saturday,? 2 January 2027/);
  assert.match(html, />00:30</);
  assert.match(html, /Updated 11:00/);
});

test('escapes everything that came from a feed', () => {
  const x = `"><img src=x onerror=alert(1)>'$&`;
  const html = injectFeed(page, digest(item({ title: x, summary: x, origTitle: x, origSummary: x, source: x, url: 'https://telex.hu/"><img src=x>' })));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes("&#39;$&amp;"));
});

test('an untranslated story is shown and marked as Hungarian', () => {
  const html = injectFeed(page, digest(item({ title: null, summary: null })));
  assert.match(html, /<h2 class="card-title" lang="hu">/);
});

test('without news the page is left as it is', () => {
  assert.equal(injectFeed(page, null), page);
  assert.equal(injectFeed(page, digest()), page);
});

test('the page no longer fetches or translates anything itself', () => {
  for (const s of ['translate.googleapis', 'corsproxy', 'allorigins', 'fetch-rss', 'fetch-article', 'Readability', 'DOMPurify', 'jsdelivr', 'readerOverlay'])
    assert.ok(!page.includes(s), s);
});

const run = (method = 'GET', read = async () => digest(item())) =>
  homepage(new Request('https://tiszadigest.com/', { method }), { next: async () => new Response(page, { headers: { 'content-type': 'text/html', etag: '"a"', 'content-length': '5' } }) }, read);

test('homepage function serves the finished page', async () => {
  const res = await run();
  assert.ok((await res.text()).includes('Péter Magyar</a>'));
  assert.equal(res.headers.get('etag'), null);
  assert.equal(res.headers.get('content-length'), null);
});

test('homepage falls back to the plain page if storage fails', async () => {
  const res = await run('GET', async () => { throw new Error('storage down'); });
  assert.equal(res.status, 200);
  assert.equal(await res.text(), page);
});
