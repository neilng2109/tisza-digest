import test from 'node:test';
import assert from 'node:assert/strict';
import { googleTranslator } from '../netlify/lib/translate.js';

const reply = body => new Response(JSON.stringify(body));

test('sends the key in a header, never in the address', async () => {
  let call;
  const t = googleTranslator('SECRET', async (url, o) => { call = { url: String(url), ...o }; return reply({ data: { translations: [{ translatedText: 'Hi' }] } }); });
  assert.deepEqual(await t(['Szia']), ['Hi']);
  assert.ok(!call.url.includes('SECRET'));
  assert.equal(call.headers['X-goog-api-key'], 'SECRET');
  assert.deepEqual(JSON.parse(call.body), { q: ['Szia'], source: 'hu', target: 'en', format: 'text' });
});

test('splits large jobs into batches, in order', async () => {
  const sizes = [];
  const t = googleTranslator('k', async (u, o) => { const { q } = JSON.parse(o.body); sizes.push(q.length); return reply({ data: { translations: q.map(x => ({ translatedText: x + '!' })) } }); });
  const input = Array.from({ length: 250 }, (_, i) => 't' + i);
  assert.deepEqual(await t(input), input.map(x => x + '!'));
  assert.deepEqual(sizes, [100, 100, 50]);
});

test('errors are reported without the key', async () => {
  const t = googleTranslator('SECRET', async () => new Response('denied SECRET', { status: 403 }));
  await assert.rejects(t(['a']), e => /403/.test(e.message) && !e.message.includes('SECRET'));
});

test('a missing key is an error', () => assert.rejects(googleTranslator('')(['a']), /GOOGLE_TRANSLATE_API_KEY/));
