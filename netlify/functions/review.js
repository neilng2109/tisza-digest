import { openBriefings } from '../lib/briefings.js';
import { handleReview } from '../lib/review.js';

export default function review(request, context) {
  const password = process.env.BRIEFING_PASSWORD;
  return handleReview(request, {
    store: openBriefings(context, { consistency: 'strong' }),
    password,
    now: new Date(),
    async startDraft() {
      const res = await fetch(new URL('/api/write-briefing?replace', request.url), {
        method: 'POST',
        headers: { Authorization: `Bearer ${password}` },
      });
      if (!res.ok) throw new Error(`Could not start the draft: ${res.status}`);
    },
  });
}

export const config = {
  path: '/review',
  rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
