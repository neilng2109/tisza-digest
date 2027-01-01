import { handleBriefing } from '../lib/briefing-page.js';
import { openBriefings } from '../lib/briefings.js';

export default (request, context) =>
  handleBriefing(context.params.date, openBriefings(context, { consistency: 'strong' }));

export const config = { path: ['/briefing', '/briefing/:date'], method: 'GET' };
