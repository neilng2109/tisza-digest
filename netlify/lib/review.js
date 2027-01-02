import { isSignedIn, isUsable, MIN_PASSWORD, passwordMatches, sessionCookie } from './auth.js';
import { budapestDate, budapestTime, longDate } from './dates.js';
import { esc, PAGE_HEADERS } from './html.js';

const WRITING_LIMIT = 4 * 60 * 1000; // stop waiting for a draft after this

const STATUS = { draft: 'Draft, not public', published: 'Published', discarded: 'Discarded, not public' };

const HEADERS = {
  ...PAGE_HEADERS,
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  // The browser must send Origin with the forms, which 'no-referrer' would hide
  'Referrer-Policy': 'same-origin',
};

const STYLE = `
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 720px; margin: 0 auto; padding: 1.5rem 1rem 4rem; color: #1a1814; background: #f5f0e8; }
  h1 { font-size: 1.4rem; } label { display: block; margin-top: 1rem; font-weight: 600; }
  input, textarea { width: 100%; box-sizing: border-box; font: inherit; padding: .6rem; border: 1px solid #8a8378; background: #fff; color: inherit; }
  textarea { min-height: 7rem; } fieldset { margin: 1.5rem 0 0; border: 1px solid #c9c2b4; padding: 0 1rem 1rem; }
  button { font: inherit; padding: .7rem 1.2rem; margin: 1rem .5rem 0 0; border: 1px solid #1a1814; background: none; color: inherit; cursor: pointer; }
  button.main { background: #1a1814; color: #fff; } .note { padding: .75rem 1rem; background: #fff; border-left: 4px solid #0277a8; }`;

function page(body, { status = 200, refresh = '', headers = {} } = {}) {
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${refresh}<title>Briefing review</title><style>${STYLE}</style></head>
<body><h1>Briefing review</h1>${body}</body></html>`;
  return new Response(html, { status, headers: { ...HEADERS, ...headers } });
}

const note = text => `<p class="note" role="status">${esc(text)}</p>`;
const problem = (text, status) => page(`${note(text)}<p><a href="/review">Back to the review page</a></p>`, { status });
const redirect = (location, headers) => new Response(null, { status: 303, headers: { ...HEADERS, Location: location, ...headers } });

const signInPage = (message, status) => page(`${message ? note(message) : ''}
<form method="post" action="/review">
  <label for="password">Password</label>
  <input id="password" name="password" type="password" autocomplete="current-password" required>
  <button class="main" name="action" value="sign-in">Sign in</button>
</form>`, { status });

function editor(b) {
  const isPublished = b.status === 'published';
  const items = b.items.map((item, i) => `
  <fieldset><legend>Item ${i + 1}</legend>
    <label for="title${i}">Title</label><input id="title${i}" name="title${i}" value="${esc(item.title)}">
    <label for="text${i}">Text</label><textarea id="text${i}" name="text${i}">${esc(item.text)}</textarea>
    <p>Check against: ${item.sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(', ')}</p>
  </fieldset>`).join('');
  return `
<h2>${longDate(b.date)}</h2>
<p><strong>${STATUS[b.status]}</strong> · Written at ${budapestTime(new Date(b.createdAt))}${isPublished ? ` · <a href="/briefing/${b.date}">View it on the site</a>` : ''}</p>
<form method="post" action="/review">
  <input type="hidden" name="date" value="${b.date}"><input type="hidden" name="createdAt" value="${esc(b.createdAt)}">
  <label for="headline">Headline</label><input id="headline" name="headline" value="${esc(b.headline)}">
  <label for="intro">Introduction</label><textarea id="intro" name="intro">${esc(b.intro)}</textarea>${items}
  <p>To remove an item, clear both its title and text.</p>
  ${isPublished
    ? '<button class="main" name="action" value="save">Save changes to the live briefing</button><button name="action" value="withdraw">Take it off the site</button>'
    : '<button class="main" name="action" value="publish">Publish</button><button name="action" value="save">Save draft</button><button name="action" value="discard">Discard</button>'}
</form>`;
}

async function showReview(request, { store, now }) {
  const query = new URL(request.url).searchParams;
  const today = budapestDate(now);
  const briefing = await store.get(query.get('date') ?? today);
  const recent = await store.listRecent();

  const since = Number(query.get('since'));
  const isWaiting = since > 0 && !(briefing && Date.parse(briefing.createdAt) >= since);
  const isLate = isWaiting && now.getTime() - since > WRITING_LIMIT;
  const messages = [
    isWaiting && (isLate
      ? "The draft hasn't arrived. There may have been no stories in the last 24 hours, or Claude couldn't be reached. You can try again below."
      : 'A new draft is being written. This usually takes about a minute, and the page refreshes by itself.'),
    query.has('saved') && !isWaiting && 'Saved.',
    query.has('grouping') && 'Repeated stories are being grouped. Look at the homepage in about a minute.',
  ].filter(Boolean).map(note).join('');
  const refresh = isWaiting && !isLate ? '<meta http-equiv="refresh" content="10">' : '';

  const todayStatus = recent.find(b => b.date === today)?.status;
  return page(`${messages}
${isWaiting && !isLate ? '' : briefing ? editor(briefing) : '<p>There is no briefing for this day yet. Drafts are written at 17:45 Budapest time.</p>'}
${todayStatus === 'published' || (isWaiting && !isLate) ? '' : `<form method="post" action="/review">
  <button name="action" value="write">${todayStatus ? "Write today's draft again (replaces it)" : "Write today's draft now"}</button></form>`}
${recent.length ? `<h2>Recent briefings</h2><ul>${recent.map(b => `<li><a href="/review?date=${b.date}">${longDate(b.date)}</a>: ${esc(b.headline)} (${STATUS[b.status]})</li>`).join('')}</ul>` : ''}
<h2>Homepage</h2><p>Repeated stories are grouped by themselves after each news update.</p>
<form method="post" action="/review"><button name="action" value="group">Group repeated stories again</button></form>`, { refresh });
}

const clean = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

async function applyEdit(form, action, { store, now }) {
  const current = await store.get(form.get('date'));
  if (!current) return problem('That briefing no longer exists.', 404);
  // A new draft may have replaced the one on screen
  if (current.createdAt !== form.get('createdAt')) return problem('A newer draft has replaced this one. Nothing was changed.', 409);

  if (action === 'discard') {
    if (current.status === 'published') return problem('This briefing is already published.', 409);
    await store.save({ ...current, status: 'discarded' });
    return redirect(`/review?date=${current.date}&saved`);
  }
  if (action === 'withdraw') {
    await store.save({ ...current, status: 'draft' });
    return redirect(`/review?date=${current.date}&saved`);
  }

  const edited = {
    ...current,
    headline: clean(form.get('headline'), 200),
    intro: clean(form.get('intro'), 1000),
    items: current.items
      .map((item, i) => ({ ...item, title: clean(form.get(`title${i}`), 200), text: clean(form.get(`text${i}`), 2000) }))
      .filter(item => item.title || item.text),
  };
  const isComplete = edited.headline && edited.intro && edited.items.length && edited.items.every(i => i.title && i.text);
  if (!isComplete) return problem('Nothing was saved. A briefing needs a headline, an introduction and at least one item, and every item needs both a title and text.', 400);

  if (action === 'publish') Object.assign(edited, { status: 'published', publishedAt: current.publishedAt ?? now.toISOString() });
  else if (edited.status === 'discarded') edited.status = 'draft';
  await store.save(edited);
  return redirect(`/review?date=${edited.date}&saved`);
}

export async function handleReview(request, options) {
  const { store, password, now, startDraft, startGrouping } = options;
  if (!isUsable(password)) return page(note(`Review is switched off. Set BRIEFING_PASSWORD in Netlify to at least ${MIN_PASSWORD} characters, then release the site again.`), { status: 503 });

  const signedIn = isSignedIn(request, password, now);
  if (request.method === 'GET') return signedIn ? showReview(request, options) : signInPage();
  if (request.method !== 'POST') return problem('Not allowed.', 405);

  // Only accept forms sent from this site's own pages
  if (request.headers.get('origin') !== new URL(request.url).origin) return problem('This request came from another website, so it was refused.', 403);

  const form = await request.formData();
  const action = form.get('action');
  if (action === 'sign-in') {
    return passwordMatches(form.get('password'), password)
      ? redirect('/review', { 'Set-Cookie': sessionCookie(password, now) })
      : signInPage('That password is not right.', 401);
  }
  if (!signedIn) return signInPage('Please sign in again.', 401);

  if (action === 'write') {
    if ((await store.get(budapestDate(now)))?.status === 'published') return problem("Today's briefing is already published.", 409);
    await startDraft();
    return redirect(`/review?since=${now.getTime()}`);
  }
  if (action === 'group') {
    await startGrouping();
    return redirect('/review?grouping');
  }
  return ['publish', 'save', 'discard', 'withdraw'].includes(action) ? applyEdit(form, action, { store, now }) : problem('Unknown action.', 400);
}
