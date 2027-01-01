import { isDraftTime } from '../lib/write-briefing.js';

// Scheduled functions stop after 30 seconds, so this only starts the writing
export default async function scheduleBriefing(request, context) {
  if (!isDraftTime(new Date())) return;
  const res = await fetch(new URL('/api/write-briefing', context.site.url), {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.BRIEFING_PASSWORD}` },
  });
  console.log(`Asked for today's briefing: ${res.status}`);
}

export const config = { schedule: '45 15,16 * * *' };
