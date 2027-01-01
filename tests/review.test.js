import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession, isSignedIn, passwordMatches } from '../netlify/lib/auth.js';
import { handleReview } from '../netlify/lib/review.js';
import { briefingStore } from '../netlify/lib/briefings.js';
import { memoryBlobs, sampleBriefing } from './helpers.js';

const password = 'correct horse battery';
const now = new Date('2027-01-02T17:00:00Z');
const URL_ = 'https://tiszadigest.com/review';
const cookie = (p = password, t = now) => `__Host-briefing=${createSession(p, t)}`;

async function setup(briefing = sampleBriefing({ status: 'draft' })) {
  const store = briefingStore(memoryBlobs());
  if (briefing) await store.save(briefing);
  const started = [], grouped = [];
  return { store, started, grouped, options: { store, password, now, startDraft: async () => { started.push(1); }, startGrouping: async () => { grouped.push(1); } } };
}
const get = (o, { signedIn = true, query = '' } = {}) =>
  handleReview(new Request(URL_ + query, { headers: signedIn ? { cookie: cookie() } : {} }), o);
const post = (o, fields, headers = {}) =>
  handleReview(new Request(URL_, { method: 'POST', body: new URLSearchParams(fields), headers: { cookie: cookie(), origin: 'https://tiszadigest.com', ...headers } }), o);
const form = over => ({ date: '2027-01-02', createdAt: '2027-01-02T16:45:30.000Z', headline: 'New headline', intro: 'New intro', title0: 'T0', text0: 'X0', title1: 'T1', text1: 'X1', ...over });

test('sessions expire and cannot be altered', () => {
  const req = c => new Request(URL_, { headers: { cookie: c } });
  assert.ok(isSignedIn(req(cookie()), password, now));
  assert.ok(!isSignedIn(req(cookie()), password, new Date(now.getTime() + 31 * 864e5)));
  assert.ok(!isSignedIn(req(cookie('another password here')), password, now));
  const [expires, sig] = createSession(password, now).split('.');
  assert.ok(!isSignedIn(req(`__Host-briefing=${Number(expires) + 1e9}.${sig}`), password, now));
  for (const c of ['', '__Host-briefing=', '__Host-briefing=x.y', '__Host-briefing=.']) assert.ok(!isSignedIn(req(c), password, now));
  assert.ok(passwordMatches(password, password));
  assert.ok(!passwordMatches('wrong', password));
  assert.ok(!passwordMatches('', ''));
});

test('signed-out visitors see only the sign-in form', async () => {
  const { options, store } = await setup();
  const html = await (await get(options, { signedIn: false })).text();
  assert.ok(html.includes('type="password"') && !html.includes('Government sets out'));
  for (const action of ['publish', 'save', 'discard', 'withdraw', 'write', 'group']) {
    const res = await post(options, form({ action }), { cookie: '' });
    assert.equal(res.status, 401);
  }
  assert.equal((await store.get('2027-01-02')).status, 'draft');
});

test('signing in sets a protected cookie', async () => {
  const { options } = await setup();
  const ok = await post(options, { action: 'sign-in', password }, { cookie: '' });
  assert.equal(ok.status, 303);
  assert.match(ok.headers.get('set-cookie'), /^__Host-briefing=\S+; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
  const bad = await post(options, { action: 'sign-in', password: 'wrong' }, { cookie: '' });
  assert.equal(bad.status, 401);
  assert.equal(bad.headers.get('set-cookie'), null);
});

test('stays closed without a long enough password', async () => {
  const { options } = await setup();
  for (const p of [undefined, '', 'short']) {
    const res = await post({ ...options, password: p }, { action: 'sign-in', password: p ?? '' }, { cookie: '' });
    assert.equal(res.status, 503);
  }
});

test('refuses requests sent from other websites', async () => {
  const { options, store } = await setup();
  for (const origin of ['https://evil.example', 'null', ''])
    assert.equal((await post(options, form({ action: 'publish' }), { origin })).status, 403);
  assert.equal((await store.get('2027-01-02')).status, 'draft');
});

test('publishing saves the edits and goes live', async () => {
  const { options, store } = await setup();
  const res = await post(options, form({ action: 'publish' }));
  assert.equal(res.status, 303);
  const b = await store.get('2027-01-02');
  assert.equal(b.status, 'published');
  assert.equal(b.headline, 'New headline');
  assert.equal(b.publishedAt, now.toISOString());
  assert.deepEqual(b.items[1], { title: 'T1', text: 'X1', sources: [{ name: '444', url: 'https://444.hu/2' }] });
});

test('saving keeps a draft private, and keeps a published briefing public', async () => {
  const { options, store } = await setup();
  await post(options, form({ action: 'save' }));
  assert.equal((await store.get('2027-01-02')).status, 'draft');
  await post(options, form({ action: 'publish' }));
  await post(options, form({ action: 'save', headline: 'Corrected' }));
  const b = await store.get('2027-01-02');
  assert.deepEqual([b.status, b.headline], ['published', 'Corrected']);
});

test('discard and withdraw', async () => {
  const { options, store } = await setup();
  await post(options, form({ action: 'discard' }));
  assert.equal((await store.get('2027-01-02')).status, 'discarded');
  await post(options, form({ action: 'publish' }));
  await post(options, form({ action: 'withdraw' }));
  assert.equal((await store.get('2027-01-02')).status, 'draft');
  assert.deepEqual(await store.listPublished(), []);
});

test('blank items are dropped, and an empty briefing cannot be published', async () => {
  const { options, store } = await setup();
  assert.equal((await post(options, form({ action: 'publish', title0: ' ', text0: '', title1: '', text1: '' }))).status, 400);
  assert.equal((await post(options, form({ action: 'publish', headline: ' ' }))).status, 400);
  assert.equal((await post(options, form({ action: 'publish', text0: '' }))).status, 400);
  assert.equal((await store.get('2027-01-02')).status, 'draft');
  await post(options, form({ action: 'publish', title0: '', text0: '' }));
  assert.deepEqual((await store.get('2027-01-02')).items.map(i => i.title), ['T1']);
});

test('an edit of an older draft is refused', async () => {
  const { options, store } = await setup();
  assert.equal((await post(options, form({ action: 'publish', createdAt: 'older' }))).status, 409);
  assert.equal((await store.get('2027-01-02')).status, 'draft');
});

test('can ask for a new draft, but not once today is published', async () => {
  const a = await setup(null);
  const res = await post(a.options, { action: 'write' });
  assert.equal(res.status, 303);
  assert.equal(a.started.length, 1);
  assert.match(await (await get(a.options, { query: res.headers.get('location').split('/review')[1] })).text(), /being written/);
  const b = await setup(sampleBriefing());
  assert.equal((await post(b.options, { action: 'write' })).status, 409);
  assert.equal(b.started.length, 0);
});

test('escapes saved text and keeps the page private', async () => {
  const x = `"><script>alert(1)</script></textarea>`;
  const { options } = await setup(sampleBriefing({ status: 'draft', headline: x, intro: x, items: [{ title: x, text: x, sources: [{ name: x, url: 'https://telex.hu/"><b>' }] }] }));
  const res = await get(options);
  const html = await res.text();
  assert.ok(!html.includes('<script>') && !html.includes('"><b>'));
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.match(res.headers.get('cache-control'), /no-store/);
  assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('a signed-in editor can group the stories again', async () => {
  const { options, grouped } = await setup();
  assert.equal((await post(options, { action: 'group' }, { cookie: '' })).status, 401);
  assert.equal((await post(options, { action: 'group' }, { origin: 'https://example.com' })).status, 403);
  assert.equal(grouped.length, 0);
  assert.equal((await post(options, { action: 'group' })).headers.get('location'), '/review?grouping');
  assert.equal(grouped.length, 1);
});
