// A stand-in for Netlify Blobs that keeps everything in memory
export function memoryBlobs() {
  const data = new Map();
  return {
    data,
    get: async key => (data.has(key) ? JSON.parse(data.get(key)) : null),
    setJSON: async (key, value) => { data.set(key, JSON.stringify(value)); },
  };
}

export const sampleBriefing = over => ({
  date: '2027-01-02',
  status: 'published',
  headline: 'Government sets out its plans',
  intro: 'The prime minister spoke. Parliament returns soon.',
  items: [
    { title: 'Growth forecast', text: 'The minister expects growth.', sources: [{ name: 'Telex', url: 'https://telex.hu/1' }] },
    { title: 'Balloons', text: 'Jets were sent up.', sources: [{ name: '444', url: 'https://444.hu/2' }] },
  ],
  createdAt: '2027-01-02T16:45:30.000Z',
  ...over,
});
