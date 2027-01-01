import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed } from '../netlify/lib/feeds.js';

const now = new Date('2027-01-02T12:00:00Z');
const rss = items => `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>${items}</channel></rss>`;
const item = (title, desc = '', link = 'https://telex.hu/a', date = 'Fri, 01 Jan 2027 12:29:05 +0100') =>
  `<item><title>${title}</title><description>${desc}</description><link>${link}</link><pubDate>${date}</pubDate></item>`;
const telex = { name: 'Telex', lang: 'hu', type: 'news' };
const channel = { name: 'ATV (YouTube)', lang: 'hu', type: 'youtube' };

test('keeps relevant stories and drops the rest', () => {
  const items = parseFeed(rss(item('Magyar Péter beszélt') + item('Időjárás')), telex, now);
  assert.deepEqual(items.map(i => i.origTitle), ['Magyar Péter beszélt']);
  assert.equal(items[0].published, '2027-01-01T11:29:05.000Z');
});

test('strips markup and decodes entities', () => {
  const [i] = parseFeed(rss(item('Magyar Péter &amp; a k&#246;z', '<![CDATA[<p>Els&#337; <b>mondat</b>&nbsp;itt</p><script>x()</script>]]>')), telex, now);
  assert.equal(i.origTitle, 'Magyar Péter & a köz');
  assert.equal(i.origSummary, 'Első mondat itt');
});

test('rejects links that are not http(s)', () => {
  assert.equal(parseFeed(rss(item('Magyar Péter', '', 'javascript:alert(1)')), telex, now).length, 0);
});

test('bad or future dates become the current time', () => {
  const dates = ['nonsense', 'Fri, 01 Jan 2038 12:00:00 GMT'].map(d => parseFeed(rss(item('Magyar Péter', '', undefined, d)), telex, now)[0].published);
  assert.deepEqual(dates, [now.toISOString(), now.toISOString()]);
});

test('removes syndication boilerplate', () => {
  const [i] = parseFeed(rss(item('Hungary government', '<![CDATA[<p>Story <em>here</em>.</p><p>Artykuł <a href="https://vsquare.org/a/">Hungary government</a> pochodzi z serwisu <a href="https://vsquare.org">VSquare.org</a>.</p>\n]]>')), { name: 'VSquare', lang: 'en', type: 'news' }, now);
  assert.equal(i.origSummary, 'Story here.');
});

test('shortens long summaries at a word boundary', () => {
  const [i] = parseFeed(rss(item('Magyar Péter', 'szavak '.repeat(200))), telex, now);
  assert.ok(i.origSummary.length <= 401 && i.origSummary.endsWith('szavak…'));
});

const entry = (n, title, desc = '') => `<entry><yt:videoId>vid_${n}-abc</yt:videoId><title>${title}</title><published>2026-12-${10 + n}T10:00:00+00:00</published><media:group><media:description>${desc}</media:description></media:group></entry>`;
const atom = e => `<feed xmlns:yt="y" xmlns:media="m" xmlns="http://www.w3.org/2005/Atom"><published>2011-04-05T11:20:12+00:00</published>${e}</feed>`;

test('reads YouTube feeds and keeps only the newest five', () => {
  const items = parseFeed(atom([1, 2, 3, 4, 5, 6, 7].map(n => entry(n, 'Magyar Péter ' + n)).join('')), channel, now);
  assert.deepEqual(items.map(i => i.origTitle.slice(-1)), ['7', '6', '5', '4', '3']);
  assert.equal(items[0].url, 'https://www.youtube.com/watch?v=vid_7-abc');
  assert.equal(items[0].videoId, 'vid_7-abc');
});

test('drops promotional links from video descriptions', () => {
  const [i] = parseFeed(atom(entry(1, 'Magyar Péter', 'Valódi leírás. 👉 Web: http://www.atv.hu Kövess minket')), channel, now);
  assert.equal(i.origSummary, 'Valódi leírás.');
});

test('a response that is not a feed is an error', () => {
  assert.throws(() => parseFeed('<html><body>Blocked</body></html>', telex, now));
});

test('drops a description that is repeated across videos', () => {
  const items = parseFeed(atom(entry(1, 'Magyar Péter 1', 'Könyvreklám') + entry(2, 'Magyar Péter 2', 'Könyvreklám') + entry(3, 'Magyar Péter 3', 'Saját leírás')), channel, now);
  assert.deepEqual(items.map(i => i.origSummary), ['Saját leírás', '', '']);
});
