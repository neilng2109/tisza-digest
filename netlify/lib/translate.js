const ENDPOINT = 'https://translation.googleapis.com/language/translate/v2';
const BATCH_SIZE = 100; // Google accepts up to 128 texts per request

// Returns a function that translates a list of Hungarian texts, in order
export function googleTranslator(apiKey, fetchImpl = fetch) {
  return async function translate(texts) {
    if (!apiKey) throw new Error('GOOGLE_TRANSLATE_API_KEY is not set');
    const results = [];
    for (let i = 0; i < texts.length; i += BATCH_SIZE) {
      const batch = texts.slice(i, i + BATCH_SIZE);
      const res = await fetchImpl(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-goog-api-key': apiKey },
        body: JSON.stringify({ q: batch, source: 'hu', target: 'en', format: 'text' }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`Google Translate returned ${res.status}`);
      const { data } = await res.json();
      if (data?.translations?.length !== batch.length) throw new Error('Google Translate returned an incomplete answer');
      results.push(...data.translations.map(t => t.translatedText));
    }
    return results;
  };
}
