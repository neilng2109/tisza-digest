import { getStore } from '@netlify/blobs';
import { isDay } from './dates.js';

const INDEX = 'index'; // summary of every briefing, so lists need one read

export const storeName = deployContext => (deployContext === 'production' ? 'briefings' : 'briefings-test');

export function briefingStore(blobs) {
  const readIndex = async () => (await blobs.get(INDEX, { type: 'json' })) ?? [];
  const listPublished = async () => (await readIndex()).filter(b => b.status === 'published');

  return {
    listPublished,
    listRecent: async () => (await readIndex()).slice(0, 14),
    // The index has no items, so read the briefing itself
    async latestPublished() {
      const [latest] = await listPublished();
      const briefing = latest && await blobs.get(latest.date, { type: 'json' });
      return briefing?.status === 'published' ? briefing : null;
    },
    get: async date => (isDay(date) ? blobs.get(date, { type: 'json' }) : null),

    async save(briefing) {
      const { date, status, headline, intro } = briefing;
      if (!isDay(date)) throw new Error('Invalid briefing date');
      await blobs.setJSON(date, briefing);
      const others = (await readIndex()).filter(b => b.date !== date);
      const index = [{ date, status, headline, intro }, ...others].sort((a, b) => b.date.localeCompare(a.date));
      await blobs.setJSON(INDEX, index);
    },
  };
}

// options: { consistency: 'strong' } reads the newest version straight away
export const openBriefings = (context, options) =>
  briefingStore(getStore({ name: storeName(context?.deploy?.context), ...options }));
