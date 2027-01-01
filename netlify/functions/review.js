import { openBriefings } from '../lib/briefings.js';
import { handleReview } from '../lib/review.js';

export default function review(request, context) {
  const password = process.env.BRIEFING_PASSWORD;
  async function start(path) {
    const res = await fetch(new URL(path, request.url), { method: 'POST', headers: { Authorization: `Bearer ${password}` } });
    if (!res.ok) throw new Error(`Could not start ${path}: ${res.status}`);
  }
  return handleReview(request, {
    store: openBriefings(context, { consistency: 'strong' }),
    password,
    now: new Date(),
    startDraft: () => start('/api/write-briefing?replace'),
    startGrouping: () => start('/api/group-stories?force'),
  });
}

export const config = {
  path: '/review',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
