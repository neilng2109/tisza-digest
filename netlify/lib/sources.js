// "all: true" keeps every item; other sources are filtered by isRelevant()
export const SOURCES = [
  {
    name: 'Telex',
    url: 'https://telex.hu/rss/belfold',
    lang: 'hu', type: 'news'
  },
  {
    name: '444',
    url: 'https://444.hu/feed',
    lang: 'hu', type: 'news'
  },
  // ── International English press ───────────────────────────────────
  {
    name: 'Euronews',
    url: 'https://www.euronews.com/rss?level=vertical&name=news&type=article',
    lang: 'en', type: 'news'
  },
  {
    name: 'VSquare',
    url: 'https://vsquare.org/feed/',
    lang: 'en', type: 'news'
  },
  {
    name: 'Balkan Insight',
    url: 'https://balkaninsight.com/feed/',
    lang: 'en', type: 'news'
  },
  {
    name: 'Transitions Online',
    url: 'https://tol.org/feed/',
    lang: 'en', type: 'news'
  },
  // ── YouTube ──
  {
    name: 'Pottyondy Edina (YouTube)',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UC_fAjvoGnqySaNM6DRfFiCA',
    lang: 'hu', all: true, type: 'youtube'
  },
  {
    name: 'Magyar Péter (YouTube)',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCDHjSN4vbfmzb8Cdfsob9Gg',
    lang: 'hu', all: true, type: 'youtube'
  },
  {
    name: 'Partizán (YouTube)',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCEFpEvuosfPGlV1VyUF6QOA',
    lang: 'hu', type: 'youtube'
  },
  {
    name: 'ATV (YouTube)',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCXxUjsYxbL1llIe9Ra6wcyQ',
    lang: 'hu', type: 'youtube'
  },
  {
    name: 'RTL Hírek (YouTube)',
    url: 'https://www.youtube.com/feeds/videos.xml?channel_id=UCnvLehvGPkEo51cDfJ_Chzw',
    lang: 'hu', type: 'youtube'
  },
];
