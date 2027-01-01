import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const MIN_PASSWORD = 16;
const COOKIE = '__Host-briefing';
const SESSION_DAYS = 30;

const sign = (expires, password) => createHmac('sha256', password).update(`briefing:${expires}`).digest('hex');

// Hashing first gives equal lengths, which timingSafeEqual needs
const hash = value => createHash('sha256').update(String(value)).digest();
const same = (a, b) => timingSafeEqual(hash(a), hash(b));

export const isUsable = password => (password ?? '').length >= MIN_PASSWORD;
export const passwordMatches = (given, password) => isUsable(password) && same(given ?? '', password);

export function createSession(password, now) {
  const expires = now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000;
  return `${expires}.${sign(expires, password)}`;
}

export const sessionCookie = (password, now) =>
  `${COOKIE}=${createSession(password, now)}; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}; HttpOnly; Secure; SameSite=Strict`;

export function isSignedIn(request, password, now) {
  if (!isUsable(password)) return false;
  const cookies = (request.headers.get('cookie') ?? '').split(/;\s*/);
  const value = cookies.find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? '';
  const [expires, signature] = value.split('.');
  return Number(expires) > now.getTime() && same(signature, sign(expires, password));
}
