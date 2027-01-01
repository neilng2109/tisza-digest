// Strong words only; milder ones such as "damn" are left alone
const STRONG = 'fuck(?:s|ed|ers?|ing)?|motherfuck(?:ers?|ing)|(?:bull)?shit(?:s|ty)?|cunts?|assholes?|arseholes?|dickheads?|cocksuckers?|bitch(?:es)?';
// These can also be names (Dick Schoof, Pussy Riot), so only lower case is masked
const LOWERCASE_ONLY = 'dicks?|cocks?|pricks?|pussy|pussies';

const wholeWord = (words, flags) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${words})(?![\\p{L}\\p{N}])`, flags);
const PATTERNS = [wholeWord(STRONG, 'giu'), wholeWord(LOWERCASE_ONLY, 'gu')];

const mask = word => word[0] + '*'.repeat(word.length - 2) + word.at(-1);

export const maskSwearing = text =>
  PATTERNS.reduce((result, pattern) => result.replace(pattern, mask), text);
