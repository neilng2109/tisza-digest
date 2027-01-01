import { esc, replaceBlock } from './html.js';
import { maskSwearing } from './mask.js';
import { TOPICS, DEFAULT_TOPIC } from './rules.js';

const LABELS = Object.fromEntries([...TOPICS, DEFAULT_TOPIC].map(t => [t.id, t.label]));

const formatter = options => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Budapest', ...options });
  return iso => f.format(new Date(iso));
};
const dayOf = formatter({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDay = formatter({ day: 'numeric', month: 'long' });
const timeOf = formatter({ hour: '2-digit', minute: '2-digit' });

// "ATV (YouTube)" → "ATV (video)"
const shortSource = item => item.source.replace(/ \(YouTube\)$/, ' (video)');

const alsoCovered = others => `
      <p class="card-also">Also covered by: ${others.map(o => {
        const title = esc(maskSwearing(o.title ?? o.origTitle));
        return `<a href="${esc(o.url)}" target="_blank" rel="noopener" title="${title}" aria-label="${esc(shortSource(o))}: ${title}">${esc(shortSource(o))}</a>`;
      }).join(' · ')}</p>`;

// others: more stories about the same event
function renderCard({ item, others }) {
  const isVideo = item.type === 'youtube';
  const translated = Boolean(item.title);
  const fromHungarian = item.lang === 'hu';
  const title = translated ? maskSwearing(item.title) : item.origTitle;
  const summary = translated ? maskSwearing(item.summary) : item.origSummary;
  const lang = translated ? '' : ' lang="hu"';
  const topics = item.topics.filter(id => LABELS[id]);
  // The topic buttons find a group through any of its stories
  const all = [item, ...others];
  const allTopics = new Set(all.flatMap(i => i.topics).filter(id => LABELS[id]));
  const allTypes = new Set(all.map(i => i.type));

  return `
  <article class="card topic-${topics[0] ?? DEFAULT_TOPIC.id}" data-topics="${esc([...allTopics].join(' '))}" data-type="${esc([...allTypes].join(' '))}">
    ${item.videoId ? `<img class="card-thumb" src="https://i.ytimg.com/vi/${esc(item.videoId)}/mqdefault.jpg" alt="" width="320" height="180" loading="lazy">` : ''}
    <div class="card-body">
      <div class="card-meta">
        ${topics.map(id => `<span class="card-type topic-${id}">${esc(LABELS[id])}</span>`).join('')}
        <span class="card-source">${esc(item.source)}</span>
        <time class="card-time" datetime="${esc(item.published)}">${timeOf(item.published)}</time>
      </div>
      <h2 class="card-title"${lang}><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(title)}</a></h2>
      ${summary ? `<p class="card-summary"${lang}>${esc(summary)}</p>` : ''}${others.length ? alsoCovered(others) : ''}
      <div class="card-footer">
        <span class="card-link">${isVideo ? '▶ Watch on YouTube' : `Read the original${fromHungarian ? ' (in Hungarian)' : ''} →`}</span>
        ${fromHungarian && translated ? `<details class="card-original"><summary>Show Hungarian</summary><p lang="hu">${esc(item.origTitle)}</p></details>` : ''}
      </div>
    </div>
  </article>`;
}

// Turns stories into cards. An article leads its group; without one, the newest video does.
function toCards(items, groups) {
  const othersOf = new Map();
  const hidden = new Set();
  for (const urls of groups) {
    const group = items.filter(i => urls.includes(i.url));
    const lead = group.find(i => i.type !== 'youtube') ?? group[0];
    const others = group.filter(i => i !== lead);
    others.forEach(i => hidden.add(i));
    othersOf.set(lead, others);
  }
  return items.filter(i => !hidden.has(i)).map(item => ({ item, others: othersOf.get(item) ?? [] }));
}

function renderFeed(cards) {
  const days = new Map();
  for (const card of cards) {
    const day = dayOf(card.item.published);
    days.set(day, [...(days.get(day) ?? []), card]);
  }
  return [...days].map(([day, list]) => `
<section class="day">
  <div class="day-rule"><span>${day}</span></div>${list.map(renderCard).join('')}
</section>`).join('');
}

// groups: lists of addresses of stories about the same event
export function injectFeed(html, digest, groups = []) {
  if (!digest?.items?.length) return html;
  const status = `${digest.items.length} stories · Updated ${timeOf(digest.updated)}, ${shortDay(digest.updated)} (Budapest time)`;
  return replaceBlock(replaceBlock(html, 'FEED', renderFeed(toCards(digest.items, groups))), 'STATUS', status);
}
