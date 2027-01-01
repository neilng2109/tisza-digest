import test from 'node:test';
import assert from 'node:assert/strict';
import { budapestDate, budapestTime, longDate } from '../netlify/lib/dates.js';
import { briefingStore, storeName } from '../netlify/lib/briefings.js';
import { memoryBlobs, sampleBriefing } from './helpers.js';

test('uses Budapest days and times', () => {
  assert.equal(budapestDate(new Date('2027-01-01T23:30:00Z')), '2027-01-02');
  assert.equal(budapestDate(new Date('2027-07-01T22:30:00Z')), '2027-07-02');
  assert.equal(budapestTime(new Date('2027-01-01T23:05:00Z')), '00:05');
  assert.equal(longDate('2027-01-02').replace(',', ''), 'Saturday 2 January 2027');
});

test('lists only published briefings, newest first', async () => {
  const store = briefingStore(memoryBlobs());
  await store.save(sampleBriefing({ date: '2027-01-02' }));
  await store.save(sampleBriefing({ date: '2027-01-04' }));
  await store.save(sampleBriefing({ date: '2027-01-03' }));
  await store.save(sampleBriefing({ date: '2027-01-05', status: 'draft' }));
  await store.save(sampleBriefing({ date: '2027-01-06', status: 'discarded' }));
  assert.deepEqual((await store.listPublished()).map(b => b.date), ['2027-01-04', '2027-01-03', '2027-01-02']);
  assert.equal((await store.latestPublished()).date, '2027-01-04');
  assert.equal((await store.listRecent()).length, 5);
});

test('withdrawing a briefing removes it from the public list', async () => {
  const store = briefingStore(memoryBlobs());
  await store.save(sampleBriefing());
  await store.save(sampleBriefing({ status: 'draft' }));
  assert.deepEqual(await store.listPublished(), []);
  assert.equal(await store.latestPublished(), null);
});

test('an invalid date finds nothing', async () => {
  const store = briefingStore(memoryBlobs());
  await store.save(sampleBriefing());
  for (const date of ['index', '../x', '2027-1-2', '', undefined]) assert.equal(await store.get(date), null);
  await assert.rejects(store.save(sampleBriefing({ date: 'index' })));
});

test('test versions of the site never touch the live briefings', () => {
  assert.equal(storeName('production'), 'briefings');
  for (const c of ['deploy-preview', 'branch-deploy', 'dev', undefined]) assert.equal(storeName(c), 'briefings-test');
});
