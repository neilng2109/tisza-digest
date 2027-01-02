import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { askForGroups, groupStories } from '../netlify/lib/groups.js';
import { injectFeed } from '../netlify/lib/render.js';
import homepage from '../netlify/edge-functions/homepage.js';

const now = new Date('2027-01-02T12:00:00Z');
const story = (id, hoursAgo, over) => ({
  url: `https://telex.hu/${id}`, source: 'Telex', type: 'news', lang: 'hu', topics: ['politics'],
  published: new Date(now - hoursAgo * 36e5).toISOString(), origTitle: `HU ${id}`, origSummary: '', title: `Story ${id}`, summary: '', ...over,
});
const urls = (...ids) => ids.map(id => `https://telex.hu/${id}`);
const run = async (items, answer, saved = null, options) => {
  const asked = [];
  const result = await groupStories({ digest: { items }, saved, now, ask: async s => { asked.push(s); return { groups: answer }; }, ...options });
  return { result, asked };
};

test('turns the answer into groups of addresses', async () => {
  const { result, asked } = await run([story('a', 1), story('b', 2), story('c', 3)], [[1, 3]]);
  assert.deepEqual(result.groups, [urls('a', 'c')]);
  assert.deepEqual(asked[0][0], { number: 1, source: 'Telex', published: '2027-01-02T11:00:00.000Z', title: 'Story a', summary: '', hungarianTitle: 'HU a', hungarianSummary: '' });
});

test('ignores made-up numbers, repeats, single stories and suspiciously big groups', async () => {
  const items = Array.from({ length: 12 }, (_, i) => story(`s${i + 1}`, 1 + i / 10));
  assert.deepEqual((await run(items, [[1, 1, 99, 0], [2, 3], [3, 4], [5, null]])).result.groups, [urls('s2', 's3')]);
  assert.deepEqual((await run(items, [[1, 2, 3, 4, 5, 6, 7, 8, 9]])).result.groups, []);
});

test('asks only when there is a story it has not seen, unless told to', async () => {
  const items = [story('a', 1), story('b', 2)];
  const first = (await run(items, [[1, 2]])).result;
  const again = await run(items, [], first);
  assert.equal(again.result, null);
  assert.equal(again.asked.length, 0);
  assert.equal((await run(items, [], first, { force: true })).asked.length, 1);
  assert.equal((await run([story('c', 0), ...items], [[2, 3]], first)).asked.length, 1);
});

test('keeps older groups as they are and does not send them again', async () => {
  const items = [story('new', 1), story('b', 40), story('a', 50)];
  const saved = { seen: urls('a', 'b'), groups: [urls('b', 'a')] };
  const { result, asked } = await run([story('new2', 1), ...items], [[1, 2]], saved);
  assert.deepEqual(asked[0].map(s => s.title), ['Story new2', 'Story new']);
  assert.deepEqual(result.groups, [urls('new2', 'new'), urls('b', 'a')]);
});

test('forgets stories that have left the site', async () => {
  const saved = { seen: [], groups: [urls('gone', 'a'), urls('x', 'b', 'c')] };
  const { result } = await run([story('n1', 1), story('n2', 1), story('a', 60), story('b', 60), story('c', 60)], [], saved);
  assert.deepEqual(result.groups, [urls('b', 'c')]);
});

test('uses Claude Haiku with structured output', async () => {
  const calls = [];
  const client = { messages: { stream: r => { calls.push(r); return { finalMessage: async () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: '{"groups":[[1,2]]}' }] }) }; } } };
  assert.deepEqual(await askForGroups(client)([{ number: 1 }]), { groups: [[1, 2]] });
  assert.equal(calls[0].model, 'claude-haiku-5-5');
  assert.equal(calls[0].output_config.format.type, 'json_schema');
});

// ── On the page ──
const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const items = [
  story('video', 1, { source: 'ATV (YouTube)', type: 'youtube', topics: ['justice'], title: 'What a "video"' }),
  story('lead', 2),
  story('other', 3, { source: '444', topics: ['economy', 'politics'] }),
  story('alone', 4),
];
const digest = { updated: now.toISOString(), items };

test('a group is one card led by an article, with links to the others', () => {
  const html = injectFeed(page, digest, [urls('video', 'lead', 'other')]);
  assert.equal(html.match(/<article/g).length, 2);
  const card = html.match(/<article[\s\S]*?<\/article>/)[0];
  assert.match(card, /card-title"><a href="https:\/\/telex\.hu\/lead"/);
  assert.match(card, /<a href="https:\/\/telex\.hu\/video"[^>]*title="What a &quot;video&quot;"[^>]*>ATV \(video\)<\/a>/);
  assert.match(card, /<a href="https:\/\/telex\.hu\/other"[^>]*>444<\/a>/);
  assert.match(card, /data-topics="politics justice economy"/);
  assert.match(card, /data-type="news youtube"/);
  assert.equal(card.match(/class="card-type/g).length, 1);
  assert.match(html, /4 stories · Updated/);
});

test('a group of videos is led by the newest, and a lone leftover is a normal card', () => {
  const videos = { ...digest, items: [items[0], story('v2', 2, { type: 'youtube', source: 'ATV (YouTube)' })] };
  assert.match(injectFeed(page, videos, [urls('v2', 'video')]), /card-title"><a href="https:\/\/telex\.hu\/video"/);
  const html = injectFeed(page, digest, [urls('lead', 'missing')]);
  assert.equal(html.match(/<article/g).length, 4);
  assert.ok(!html.includes('Also covered by'));
});

test('the homepage shows every story if the groups cannot be read', async () => {
  const open = readGroups => homepage(new Request('https://tiszadigest.com/'), { next: async () => new Response(page) }, async () => digest, async () => null, readGroups).then(r => r.text());
  assert.equal((await open(async () => { throw new Error('down'); })).match(/<article/g).length, 4);
  assert.equal((await open(async () => null)).match(/<article/g).length, 4);
  assert.equal((await open(async () => ({ groups: [urls('lead', 'other')] }))).match(/<article/g).length, 3);
});
