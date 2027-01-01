import test from 'node:test';
import assert from 'node:assert/strict';
import { askClaude, isDraftTime, writeBriefing } from '../netlify/lib/write-briefing.js';
import { briefingStore } from '../netlify/lib/briefings.js';
import { memoryBlobs, sampleBriefing } from './helpers.js';

const now = new Date('2027-01-02T16:45:30Z');
const story = (n, over) => ({ url: `https://telex.hu/${n}`, source: 'Telex', lang: 'hu', published: '2027-01-02T10:00:00.000Z', title: `Title ${n}`, summary: `Summary ${n}`, origTitle: `Cím ${n}`, origSummary: `Leírás ${n}`, ...over });
const digest = { items: [story(1), story(2), story(3, { published: '2027-01-01T16:00:00.000Z' })] };
const answer = over => ({ headline: 'H', intro: 'I', items: [{ title: 'A', text: 'B', stories: [2, 1] }], ...over });
const setup = () => ({ digest, store: briefingStore(memoryBlobs()), now, ask: async () => answer() });

test('saves a draft with real links from the last 24 hours', async () => {
  const o = setup();
  let sent;
  const b = await writeBriefing({ ...o, ask: async s => { sent = s; return answer(); } });
  assert.deepEqual(sent.map(s => s.title), ['Title 1', 'Title 2']);
  assert.equal(b.status, 'draft');
  assert.equal(b.date, '2027-01-02');
  assert.deepEqual(b.items[0].sources, [{ name: 'Telex', url: 'https://telex.hu/2' }, { name: 'Telex', url: 'https://telex.hu/1' }]);
  assert.deepEqual(await o.store.get('2027-01-02'), b);
  assert.deepEqual(await o.store.listPublished(), []);
});

test('drops items without a real source and keeps at most five', async () => {
  const good = { title: 'A', text: 'B', stories: [1, 1, 99] };
  const b = await writeBriefing({ ...setup(), ask: async () => answer({ items: [{ title: 'X', text: 'Y', stories: [99] }, { title: 'X', text: 'Y', stories: [] }, ...Array(6).fill(good)] }) });
  assert.equal(b.items.length, 5);
  assert.deepEqual(b.items[0].sources, [{ name: 'Telex', url: 'https://telex.hu/1' }]);
});

test('saves nothing if the answer is unusable or Claude fails', async () => {
  const o = setup();
  for (const bad of [answer({ items: [] }), answer({ headline: ' ' }), answer({ items: [{ title: 'X', text: 'Y', stories: [99] }] }), {}])
    await assert.rejects(writeBriefing({ ...o, ask: async () => bad }));
  await assert.rejects(writeBriefing({ ...o, ask: async () => { throw new Error('down'); } }));
  assert.equal(await o.store.get('2027-01-02'), null);
});

test('a quiet day without stories writes nothing and costs nothing', async () => {
  let asked = 0;
  assert.equal(await writeBriefing({ ...setup(), digest: { items: [] }, ask: async () => { asked++; } }), null);
  assert.equal(asked, 0);
});

test('never overwrites a published briefing', async () => {
  const o = setup();
  await o.store.save(sampleBriefing());
  assert.equal(await writeBriefing({ ...o, replace: true }), null);
  assert.equal((await o.store.get('2027-01-02')).headline, 'Government sets out its plans');
});

test('never overwrites a briefing published while Claude was writing', async () => {
  const o = setup();
  const ask = async () => { await o.store.save(sampleBriefing()); return answer(); };
  assert.equal(await writeBriefing({ ...o, replace: true, ask }), null);
  assert.equal((await o.store.get('2027-01-02')).status, 'published');
});

test('the daily run keeps an existing draft; asking for a new one replaces it', async () => {
  const o = setup();
  await o.store.save(sampleBriefing({ status: 'draft' }));
  assert.equal(await writeBriefing(o), null);
  assert.equal((await writeBriefing({ ...o, replace: true })).headline, 'H');
});

test('runs once a day at 17:45 in summer and winter', () => {
  const runs = day => ['15:45', '16:45'].filter(t => isDraftTime(new Date(`${day}T${t}:20Z`)));
  assert.deepEqual(runs('2027-01-02'), ['16:45']);
  assert.deepEqual(runs('2027-07-02'), ['15:45']);
  assert.deepEqual(runs('2027-03-28'), ['15:45']);
  assert.deepEqual(runs('2027-10-31'), ['16:45']);
});

const client = message => {
  const calls = [];
  return { calls, messages: { stream: params => { calls.push(params); return { finalMessage: async () => message }; } } };
};

test('asks Claude for structured output', async () => {
  const c = client({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify(answer()) }] });
  assert.deepEqual(await askClaude(c)([{ number: 1, title: 'T' }]), answer());
  assert.equal(c.calls[0].model, 'claude-opus-5-6');
  assert.equal(c.calls[0].output_config.format.type, 'json_schema');
});

test('a refusal or a cut-off answer is an error', async () => {
  for (const stop_reason of ['refusal', 'max_tokens', 'schema_enforcement_failed'])
    await assert.rejects(askClaude(client({ stop_reason, content: [{ type: 'text', text: '{}' }] }))([]), new RegExp(stop_reason));
});
