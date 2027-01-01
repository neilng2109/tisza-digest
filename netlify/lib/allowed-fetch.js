// Only these sites may be fetched through the Netlify functions.
// When adding a source to SOURCES in index.html, add its host here too.
const ALLOWED_HOSTS = new Set([
  'telex.hu',
  '444.hu',
  'www.euronews.com',
  'vsquare.org',
  'balkaninsight.com',
  'tol.org',
  'www.youtube.com',
]);

const MAX_REDIRECTS = 5;

function isAllowed(url) {
  return ['http:', 'https:'].includes(url.protocol)
    && !url.port
    && !url.username
    && !url.password
    && ALLOWED_HOSTS.has(url.hostname);
}

// Redirects are followed by hand so each hop is checked against the list.
async function fetchAllowed(url, { headers, timeoutMs }) {
  const signal = AbortSignal.timeout(timeoutMs);
  let current = url;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!isAllowed(current)) {
      const err = new Error('Host not allowed');
      err.statusCode = 403;
      throw err;
    }
    const res = await fetch(current.href, { headers, redirect: 'manual', signal });
    const location = res.headers.get('location');
    if (res.status < 300 || res.status >= 400 || !location) return res;
    current = new URL(location, current);
  }
  throw new Error('Too many redirects');
}

async function proxy(event, options) {
  const raw = event.queryStringParameters?.url;
  if (!raw) return { statusCode: 400, body: 'Missing url parameter' };

  let url;
  try {
    url = new URL(raw);
  } catch {
    return { statusCode: 400, body: 'Invalid URL' };
  }

  try {
    const res = await fetchAllowed(url, options);
    if (!res.ok) return { statusCode: res.status, body: `Upstream error: ${res.status}` };
    return {
      statusCode: 200,
      headers: {
        // Plain text, so third-party HTML never runs as a page on our domain
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-store',
      },
      body: await res.text(),
    };
  } catch (e) {
    return { statusCode: e.statusCode || 500, body: `Fetch failed: ${e.message}` };
  }
}

module.exports = { proxy };
