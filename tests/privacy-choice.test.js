import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { renderBriefing, renderBriefingList } from '../netlify/lib/briefing-page.js';
import { sampleBriefing } from './helpers.js';

const read = name => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');

test('the homepage and briefing pages share one consent script, and never load Google directly', () => {
  for (const html of [read('index.html'), renderBriefing(sampleBriefing()), renderBriefingList([])]) {
    assert.equal(html.match(/<script src="\/privacy-choice\.js" defer><\/script>/g)?.length, 1);
    assert.equal(html.match(/<link rel="stylesheet" href="\/privacy-choice\.css">/g)?.length, 1);
    assert.equal(html.match(/id="analyticsToggle"/g)?.length, 1);
    assert.ok(!/googletagmanager|gtag\(/.test(html));
  }
});

// Runs the script against a minimal stand-in for the browser
function visit(saved) {
  const loaded = [], cleared = [], elements = {};
  const element = () => ({ hidden: false, on: {}, addEventListener(type, fn) { this.on[type] = fn; }, click() { this.on.click(); } });
  for (const id of ['analyticsToggle', 'consentAccept', 'consentDecline']) elements[id] = element();
  const storage = { tisza_analytics_consent: saved };
  let banner;
  const document = {
    get cookie() { return '_ga=1; _ga_ABC=2; other=3'; },
    set cookie(v) { cleared.push(v.split('=')[0]); },
    head: { appendChild: s => loaded.push(s.src) },
    body: { appendChild: b => { banner = b; } },
    createElement: element,
    getElementById: id => elements[id],
  };
  const context = { document, location: { hostname: 'tiszadigest.com' }, localStorage: { getItem: k => storage[k] ?? null, setItem: (k, v) => { storage[k] = v; } } };
  context.window = context;
  vm.runInNewContext(read('privacy-choice.js'), context);
  return { loaded, cleared, elements, storage, banner };
}

test('nothing loads from Google until the visitor accepts', () => {
  const v = visit();
  assert.deepEqual(v.loaded, []);
  assert.equal(v.banner.hidden, false);
  assert.equal(v.elements.analyticsToggle.hidden, false);
  v.elements.consentAccept.click();
  assert.match(v.loaded[0], /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-/);
  assert.equal(v.storage.tisza_analytics_consent, 'yes');
  assert.equal(v.banner.hidden, true);
});

test('declining loads nothing and clears only Google Analytics cookies', () => {
  const v = visit();
  v.elements.consentDecline.click();
  assert.deepEqual(v.loaded, []);
  assert.deepEqual([...new Set(v.cleared)], ['_ga', '_ga_ABC']);
  assert.equal(v.banner.hidden, true);
});

test('a saved choice is respected, and the footer link changes it', () => {
  assert.equal(visit('no').banner.hidden, true);
  const v = visit('yes');
  assert.equal(v.loaded.length, 1);
  assert.equal(v.banner.hidden, true);
  assert.match(v.elements.analyticsToggle.textContent, /are on/);
  v.elements.analyticsToggle.click();
  assert.equal(v.storage.tisza_analytics_consent, 'no');
  assert.match(v.elements.analyticsToggle.textContent, /are off/);
  v.elements.analyticsToggle.click();
  assert.equal(v.loaded.length, 1);
});
