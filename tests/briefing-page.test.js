import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { handleBriefing, injectBriefing, renderSitemap } from '../netlify/lib/briefing-page.js';
import homepage from '../netlify/edge-functions/homepage.js';
import { briefingStore } from '../netlify/lib/briefings.js';
import { memoryBlobs, sampleBriefing } from './helpers.js';

const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const open = async (date, ...briefings) => {
  const store = briefingStore(memoryBlobs());
  for (const b of briefings) await store.save(b);
  const res = await handleBriefing(date, store);
  return { status: res.status, html: await res.text(), res };
};

test('shows a published briefing with its sources', async () => {
  const { status, html, res } = await open('2027-01-02', sampleBriefing());
  assert.equal(status, 200);
  assert.match(html, /<h1[^>]*>Government sets out its plans<\/h1>/);
  assert.match(html, /<a href="https:\/\/telex\.hu\/1"[^>]*>Telex<\/a>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/tiszadigest\.com\/briefing\/2027-01-02">/);
  assert.match(html, /Drafted with AI from the linked reports and checked by an editor\./);
  assert.equal(JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@type'], 'NewsArticle');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('drafts, discarded briefings and unknown dates are not public', async () => {
  for (const status of ['draft', 'discarded']) {
    const r = await open('2027-01-02', sampleBriefing({ status }));
    assert.equal(r.status, 404);
    assert.ok(!r.html.includes('Government sets out'));
  }
  for (const d of ['2027-01-09', 'index', '<script>']) assert.equal((await open(d, sampleBriefing())).status, 404);
});

test('lists published briefings, and explains when there are none', async () => {
  const { html } = await open(undefined, sampleBriefing(), sampleBriefing({ date: '2027-01-03', headline: 'Second' }), sampleBriefing({ date: '2027-01-04', headline: 'Hidden', status: 'draft' }));
  assert.ok(html.indexOf('Second') < html.indexOf('Government sets out') && html.includes('href="/briefing/2027-01-02"') && !html.includes('Hidden'));
  assert.match((await open(undefined)).html, /No briefings yet/);
});

test('escapes and masks text everywhere', async () => {
  const x = `</script><img src=x onerror=alert(1)>"' what shit`;
  const b = sampleBriefing({ headline: x, intro: x, items: [{ title: x, text: x, sources: [{ name: x, url: 'https://telex.hu/"><img src=x>' }] }] });
  for (const html of [(await open('2027-01-02', b)).html, (await open(undefined, b)).html, injectBriefing(page, b)])
    assert.ok(!html.includes('<img src=x') && !/\bshit\b/.test(html) && html.includes('s**t'));
});

test('the sitemap keeps the existing pages and adds briefings', () => {
  const xml = renderSitemap([sampleBriefing()]);
  for (const u of ['https://tiszadigest.com/', 'https://tiszadigest.com/privacy.html', 'https://tiszadigest.com/briefing', 'https://tiszadigest.com/briefing/2027-01-02'])
    assert.ok(xml.includes(`<loc>${u}</loc>`), u);
  assert.ok(!existsSync(new URL('../public/sitemap.xml', import.meta.url)));
});

const digest = { updated: '2027-01-02T10:00:00Z', items: [{ url: 'https://telex.hu/1', source: 'Telex', type: 'news', lang: 'en', published: '2027-01-02T09:00:00Z', origTitle: 'News', origSummary: '', title: 'News', summary: '', topics: [] }] };
const home = readBriefing => homepage(new Request('https://tiszadigest.com/'), { next: async () => new Response(page) }, async () => digest, readBriefing).then(r => r.text());

test('the homepage shows the latest briefing above the news', async () => {
  const html = await home(async () => sampleBriefing());
  assert.ok(html.includes('href="/briefing/2027-01-02"') && html.indexOf('Government sets out') < html.indexOf('<article'));
});

test('the homepage still shows the news without a briefing or if its storage fails', async () => {
  for (const read of [async () => null, async () => { throw new Error('down'); }]) {
    const html = await home(read);
    assert.ok(html.includes('<article') && !html.includes('href="/briefing/2027'));
  }
});

test('the homepage box lists the briefing headlines, each linked to its place on the page', async () => {
  const box = injectBriefing(page, sampleBriefing());
  assert.match(box, /<li><a href="\/briefing\/2027-01-02#item-1">Growth forecast<\/a><\/li>/);
  assert.match(box, /<li><a href="\/briefing\/2027-01-02#item-2">Balloons<\/a><\/li>/);
  const { html } = await open('2027-01-02', sampleBriefing());
  assert.ok(html.indexOf('id="item-1"') < html.indexOf('Growth forecast') && html.indexOf('id="item-2"') < html.indexOf('Balloons') && html.includes('id="item-2"'));
});

test('the masthead says in plain English what the site is', () => {
  assert.match(page, /<div class="masthead-sub">Hungarian politics in English, updated through the day<\/div>/);
});

test('a briefing read back from storage reaches the homepage with its headlines', async () => {
  const store = briefingStore(memoryBlobs());
  await store.save(sampleBriefing());
  await store.save(sampleBriefing({ date: '2027-01-03', headline: 'Still a draft', status: 'draft' }));
  const html = await home(() => store.latestPublished());
  assert.ok(html.includes('#item-1">Growth forecast</a>') && !html.includes('Still a draft'));
});
