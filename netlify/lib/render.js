import { maskSwearing } from './mask.js';
import { TOPICS, DEFAULT_TOPIC } from './rules.js';

const LABELS = Object.fromEntries([...TOPICS, DEFAULT_TOPIC].map(t => [t.id, t.label]));

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);

const formatter = options => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Budapest', ...options });
  return iso => f.format(new Date(iso));
};
const dayOf = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDay = formatter({ day: 'numeric', month: 'long' });
const timeOf = formatter({ hour: '2-digit', minute: '2-digit' });

function renderCard(item) {
  const isVideo = item.type === 'youtube';
  const translated = Boolean(item.title);
  const fromHungarian = item.lang === 'hu';
  const title = translated ? maskSwearing(item.title) : item.origTitle;
  const summary = translated ? maskSwearing(item.summary) : item.origSummary;
  const lang = translated ? '' : ' lang="hu"';
  const topics = item.topics.filter(id => LABELS[id]);

  return `
  <article class="card topic-${topics[0] ?? DEFAULT_TOPIC.id}" data-topics="${esc(topics.join(' '))}" data-type="${esc(item.type)}">
    ${item.videoId ? `<img class="card-thumb" src="https://i.ytimg.com/vi/${esc(item.videoId)}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy">` : ''}
    <div class="card-body">
      <div class="card-meta">
        ${topics.map(id => `<span class="card-type topic-${id}">${esc(LABELS[id])}</span>`).join('')}
        <span class="card-source">${esc(item.source)}</span>
        <time class="card-time" datetime="${esc(item.published)}">${timeOf(item.published)}</time>
      </div>
      <h2 class="card-title"${lang}><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(title)}</a></h2>
      ${summary ? `<p class="card-summary"${lang}>${esc(summary)}</p>` : ''}
      <div class="card-footer">
        <span class="card-link">${isVideo ? '▶ Watch on YouTube' : `Read the original${fromHungarian ? ' (in Hungarian)' : ''} →`}</span>
        ${fromHungarian && translated ? `<details class="card-original"><summary>Show Hungarian</summary><p lang="hu">${esc(item.origTitle)}</p></details>` : ''}
      </div>
    </div>
  </article>`;
}

function renderFeed(items) {
  const days = new Map();
  for (const item of items) {
    const day = dayOf(item.published);
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return [...days].map(([day, list]) => `
<section class="day">
  <div class="day-rule"><span>${day}</span></div>${list.map(renderCard).join('')}
</section>`).join('');
}

function replaceBlock(html, name, content) {
  const pattern = new RegExp(`<!-- ${name}:START -->[\\s\\S]*?<!-- ${name}:END -->`);
  return html.replace(pattern, () => content);
}

export function injectFeed(html, digest) {
  if (!digest?.items?.length) return html;
  const status = `${digest.items.length} stories · Updated ${timeOf(digest.updated)}, ${shortDay(digest.updated)} (Budapest time)`;
  return replaceBlock(replaceBlock(html, 'FEED', renderFeed(digest.items)), 'STATUS', status);
}
