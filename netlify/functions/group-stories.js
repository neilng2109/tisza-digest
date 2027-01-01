import Anthropic from '@anthropic-ai/sdk';
import { passwordMatches } from '../lib/auth.js';
import { askForGroups, groupStories, readGroups, writeGroups } from '../lib/groups.js';
import { readDigest } from '../lib/store.js';

export default async function groupStoriesInBackground(request, context) {
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!passwordMatches(given, process.env.BRIEFING_PASSWORD)) return console.log('Refused: wrong or missing password');

  // Errors are logged, not thrown: Netlify would run the job again and pay twice
  try {
    const digest = await readDigest({ consistency: 'strong' });
    const result = await groupStories({
      digest,
      saved: await readGroups(context, { consistency: 'strong' }),
      ask: askForGroups(new Anthropic()), // Netlify AI Gateway supplies the key
      now: new Date(),
      force: new URL(request.url).searchParams.has('force'),
    });
    if (!result) return console.log('No new stories to group');
    await writeGroups(context, result);
    const titles = new Map(digest.items.map(i => [i.url, `${i.source}: ${i.title}`]));
    console.log(`Saved ${result.groups.length} groups`, JSON.stringify(result.groups.map(g => g.map(url => titles.get(url)))));
  } catch (e) {
    console.error(`Stories not grouped: ${e.message}`);
  }
}

export const config = { path: '/api/group-stories', method: 'POST', background: true };
