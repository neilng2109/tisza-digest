import Anthropic from '@anthropic-ai/sdk';
import { passwordMatches } from '../lib/auth.js';
import { openBriefings } from '../lib/briefings.js';
import { readDigest } from '../lib/store.js';
import { askClaude, writeBriefing } from '../lib/write-briefing.js';

export default async function writeBriefingInBackground(request, context) {
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!passwordMatches(given, process.env.BRIEFING_PASSWORD)) return console.log('Refused: wrong or missing password');

  // Errors are logged, not thrown: Netlify would run the job again and pay twice
  try {
    const briefing = await writeBriefing({
      digest: await readDigest({ consistency: 'strong' }),
      store: openBriefings(context, { consistency: 'strong' }),
      ask: askClaude(new Anthropic()), // Netlify AI Gateway supplies the key
      now: new Date(),
      replace: new URL(request.url).searchParams.has('replace'),
    });
    console.log(briefing ? `Draft saved for ${briefing.date} with ${briefing.items.length} items` : 'Nothing to write');
  } catch (e) {
    console.error(`No draft written: ${e.message}`);
  }
}

export const config = { path: '/api/write-briefing', method: 'POST', background: true };
