// ── RELEVANCE ────────────────────────────────────────────
// Terms match from the start of a word, so Hungarian endings still count
// ("Magyar Pétert"). A trailing "$" means the whole word must match.
function termsRegex(terms) {
  const parts = terms.map(t => t.endsWith('$') ? t.slice(0, -1) + '(?![\\p{L}\\p{N}])' : t);
  return new RegExp('(?<![\\p{L}\\p{N}])(?:' + parts.join('|') + ')', 'iu');
}

// Always relevant. Ministers are listed by full name — update after a reshuffle.
const CORE_TERMS = termsRegex([
  'magyar péter', 'magyar peter', 'péter magyar', 'peter magyar',
  'tisza[- ](?:párt|party|kormány|government|frakció|képviselő|miniszter|politikus)',
  'tisztelet és szabadság', 'tisztelet es szabadsag',
  'magyar kormány', 'magyar miniszterelnök', 'kormányszóvivő', 'miniszterelnökség',
  'kapitány istván', 'kármán andrás', 'orbán anita', 'ruszin-szendi',
  'hegedűs zsolt', 'gajdos lászló', 'bóna szabolcs', 'tarr zoltán',
]);

// English outlets cover many countries: needs Hungary plus a political word
const HUNGARY_TERMS  = termsRegex(['hungary', 'hungarian']);
const POLITICS_TERMS = termsRegex([
  'government', 'prime minister', 'pm$', 'minister', 'parliament', 'election', 'opposition', 'orbán', 'orban$', 'fidesz',
]);

export function isRelevant(item, lang) {
  const text = (item.title || '') + ' ' + (item.description || '');
  return CORE_TERMS.test(text)
    || (lang === 'en' && HUNGARY_TERMS.test(text) && POLITICS_TERMS.test(text));
}

export function limitItems(items, max) {
  return [...items].sort((a, b) => new Date(b.published) - new Date(a.published)).slice(0, max);
}

// ── TOPICS ───────────────────────────────────────────────
export const TOPICS = [
  { id: 'economy', label: 'Economy', match: termsRegex([
    'gazdaság', 'infláció', 'költségvetés', 'pénzügy', 'forint', 'euró$', 'eurót$', 'euróra$', 'adó$', 'adót$', 'adók', 'beruház', 'befektet', 'vám$', 'vámot$', 'vámok', 'munkahely',
    'econom', 'inflation', 'budget$', 'budgets$', 'finance', 'financing', 'gdp$', 'tax$', 'taxes$', 'tariff', 'investment', 'wage', 'cost of living',
  ]) },
  { id: 'world', label: 'EU & World', match: termsRegex([
    'eu$', 'európai unió', 'európai bizottság', 'európai parlament', 'uniós', 'brüsszel', 'nato$', 'külpolitik', 'külügy', 'ukraj', 'ukrán', 'orosz', 'határ$', 'menekült', 'bevándorl',
    'european union', 'european commission', 'european parliament', 'brussels', 'foreign minister', 'foreign policy', 'ukrain', 'russia', 'kremlin', 'migrant', 'migration', 'immigra', 'refugee', 'border$', 'borders$',
  ]) },
  { id: 'justice', label: 'Justice', match: termsRegex([
    'bíróság', 'ügyész', 'ítélet', 'börtön', 'letartóztat', 'nyomoz', 'rendőr', 'vádat$', 'vádemel', 'korrup', 'csalás', 'feljelent', 'gyilkos', 'gyermekgyilkos', 'gyerekgyilkos',
    'court$', 'courts$', 'prosecut', 'trial$', 'lawsuit', 'prison', 'arrest', 'charged$', 'corrupt', 'fraud', 'bribe', 'police', 'murder', 'killing$',
  ]) },
  { id: 'services', label: 'Public services', match: termsRegex([
    'kórház', 'egészségügy', 'iskol', 'oktatás', 'tanár', 'pedagógus', 'nyugdíj', 'lakhatás', 'vasút', 'családi pótlék',
    'hospital', 'healthcare', 'health care', 'school', 'education', 'teacher', 'pension', 'housing', 'railway',
  ]) },
];
export const DEFAULT_TOPIC = { id: 'politics', label: 'Politics' };

export function getTopics(text) {
  const found = TOPICS.filter(t => t.match.test(text));
  return found.length ? found : [DEFAULT_TOPIC];
}
