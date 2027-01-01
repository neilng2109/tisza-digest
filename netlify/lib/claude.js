// Sends JSON to Claude and returns its JSON answer
export async function askForJson(client, { model, effort, system, schema, input }) {
  const message = await client.messages.stream({
    model,
    max_tokens: 16000,
    system,
    messages: [{ role: 'user', content: JSON.stringify(input) }],
    output_config: { effort, format: { type: 'json_schema', schema } },
  }).finalMessage();
  if (message.stop_reason !== 'end_turn') throw new Error(`Claude stopped early: ${message.stop_reason}`);
  return JSON.parse(message.content.filter(b => b.type === 'text').map(b => b.text).join(''));
}

// What Claude gets to read about each story
export const describeStories = stories => stories.map((s, i) => ({
  number: i + 1,
  source: s.source,
  published: s.published,
  title: s.title,
  summary: s.summary,
  ...(s.lang === 'hu' && { hungarianTitle: s.origTitle, hungarianSummary: s.origSummary }),
}));
