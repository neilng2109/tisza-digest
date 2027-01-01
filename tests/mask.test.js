import test from 'node:test';
import assert from 'node:assert/strict';
import { maskSwearing } from '../netlify/lib/mask.js';
import { injectFeed } from '../netlify/lib/render.js';

test('masks strong words but keeps them recognisable', () => {
  assert.equal(maskSwearing('so many dark dicks?'), 'so many dark d***s?');
  assert.equal(maskSwearing('Fucking BULLSHIT, he said'), 'F*****g B******T, he said');
  assert.equal(maskSwearing('“Shit!” and assholes'), '“S**t!” and a******s');
});

test('leaves names, ordinary words and mild words alone', () => {
  for (const text of ['Dick Schoof met Péter Magyar', 'Pussy Riot in Budapest', 'Mr Cock', 'Scunthorpe, cocktail, peacock, Dickens, shiitake', 'damn, hell, crap', ''])
    assert.equal(maskSwearing(text), text);
});

const page = '<!-- FEED:START --><!-- FEED:END -->';
const render = over => injectFeed(page, { updated: '2027-01-01T10:00:00Z', items: [{ url: 'https://telex.hu/1', source: 'Telex', type: 'news', lang: 'hu', published: '2027-01-01T10:00:00Z', topics: [], origTitle: 'sötét fasszal', origSummary: '', title: 'dark dicks', summary: 'what shit', ...over }] });

test('the page masks English text and keeps the Hungarian original', () => {
  const html = render();
  assert.match(html, />dark d\*\*\*s</);
  assert.match(html, />what s\*\*t</);
  assert.match(html, /<p lang="hu">sötét fasszal</);
});

test('text still in Hungarian is not masked', () => {
  assert.match(render({ title: null, origTitle: 'dick shit' }), />dick shit</);
});
