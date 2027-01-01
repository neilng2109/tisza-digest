import test from 'node:test';
import assert from 'node:assert/strict';
import { updateDigest, MONTHLY_CHAR_LIMIT } from '../netlify/lib/digest.js';

const now = new Date('2027-01-10T12:00:00Z');
const sources = [
  { name: 'Telex', url: 'https://telex.hu/f', lang: 'hu', type: 'news' },
  { name: 'Euronews', url: 'https://euronews.com/f', lang: 'en', type: 'news' },
];
const rss = (...items) => `<rss><channel>${items.map(([t, u, d]) => `<item><title>${t}</title><description>Leírás</description><link>${u}</link><pubDate>${d || '2027-01-10T10:00:00Z'}</pubDate></item>`).join('')}</channel></rss>`;
const EMPTY = '<rss><channel><title>x</title></channel></rss>';
const setup = (feeds) => {
  const sent = [];
  return {
    sent, now, sources, log: () => {},
    fetchText: async url => { const f = feeds[url]; if (f instanceof Error) throw f; return f ?? EMPTY; },
    translate: async texts => { sent.push(...texts); return texts.map(t => 'EN ' + t); },
  };
};

test('translates Hungarian items and leaves English ones alone', async () => {
  const o = setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']), 'https://euronews.com/f': rss(['Hungary government', 'https://euronews.com/1']) });
  const d = await updateDigest({ ...o, previous: null });
  assert.equal(d.items.find(i => i.lang === 'hu').title, 'EN Magyar Péter');
  assert.equal(d.items.find(i => i.lang === 'en').title, 'Hungary government');
  assert.deepEqual(o.sent, ['Magyar Péter', 'Leírás']);
  assert.equal(d.updated, now.toISOString());
});

test('does not translate the same item twice', async () => {
  const o = setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) });
  const first = await updateDigest({ ...o, previous: null });
  o.sent.length = 0;
  const second = await updateDigest({ ...o, previous: first });
  assert.deepEqual(o.sent, []);
  assert.equal(second.items[0].title, 'EN Magyar Péter');
});

test('translates again when the publisher edits the headline', async () => {
  const first = await updateDigest({ ...setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) }), previous: null });
  const d = await updateDigest({ ...setup({ 'https://telex.hu/f': rss(['Magyar Péter új', 'https://telex.hu/1']) }), previous: first });
  assert.deepEqual(d.items.map(i => i.title), ['EN Magyar Péter új']);
});

test('keeps earlier stories for a week after they leave the feed', async () => {
  const first = await updateDigest({ ...setup({ 'https://telex.hu/f': rss(['Magyar Péter A', 'https://telex.hu/1', '2027-01-09T10:00:00Z'], ['Magyar Péter B', 'https://telex.hu/2', '2027-01-04T10:00:00Z']) }), previous: null });
  const later = { ...setup({}), now: new Date('2027-01-12T12:00:00Z') };
  const d = await updateDigest({ ...later, previous: first });
  assert.deepEqual(d.items.map(i => i.origTitle), ['Magyar Péter A']);
});

test('a failing source keeps its stories and does not stop the others', async () => {
  const first = await updateDigest({ ...setup({ 'https://euronews.com/f': rss(['Hungary government', 'https://euronews.com/1', '2026-12-01T10:00:00Z']) }), previous: null });
  const d = await updateDigest({ ...setup({ 'https://euronews.com/f': new Error('406'), 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) }), previous: first });
  assert.deepEqual(d.items.map(i => i.source).sort(), ['Euronews', 'Telex']);
  assert.deepEqual(d.failedSources, ['Euronews']);
});

test('if every source fails the last version is kept', async () => {
  const first = await updateDigest({ ...setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) }), previous: null });
  const bad = new Error('down');
  await assert.rejects(updateDigest({ ...setup({ 'https://telex.hu/f': bad, 'https://euronews.com/f': bad }), previous: first }));
});

test('a failed translation is retried next time', async () => {
  const o = setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) });
  const first = await updateDigest({ ...o, previous: null, translate: async () => { throw new Error('quota'); } });
  assert.equal(first.items[0].title, null);
  const second = await updateDigest({ ...o, previous: first });
  assert.equal(second.items[0].title, 'EN Magyar Péter');
});

test('stops at the monthly character limit and resets the next month', async () => {
  const o = setup({ 'https://telex.hu/f': rss(['Magyar Péter', 'https://telex.hu/1']) });
  const previous = { items: [], usage: { month: '2027-01', chars: MONTHLY_CHAR_LIMIT - 5 } };
  const d = await updateDigest({ ...o, previous });
  assert.deepEqual(o.sent, []);
  const feb = await updateDigest({ ...o, previous: d, now: new Date('2027-02-01T00:10:00Z') });
  assert.equal(feb.usage.chars, 'Magyar PéterLeírás'.length);
  assert.equal(feb.usage.month, '2027-02');
});

test('removes duplicate headlines and sorts newest first', async () => {
  const o = setup({ 'https://telex.hu/f': rss(['Magyar Péter A', 'https://telex.hu/1', '2027-01-09T10:00:00Z'], ['Magyar Péter A', 'https://telex.hu/2', '2027-01-09T09:00:00Z'], ['Magyar Péter C', 'https://telex.hu/3']) });
  const d = await updateDigest({ ...o, previous: null });
  assert.deepEqual(d.items.map(i => i.origTitle), ['Magyar Péter C', 'Magyar Péter A']);
});
