import test from 'node:test';
import A from 'node:assert/strict';
import * as R from '../netlify/lib/rules.js';

const rel=(title,lang)=>R.isRelevant({title,description:''},lang);

for (const [t, l] of [
  ['Magyar Péter: 2027 a mi évünk','hu'],
  ['Magyar Pétert kérdezték','hu'],
  ["Hungary's PM Péter Magyar urges calm",'en'],
  ['A Tisza-kormány első éve','hu'],
  ['Kapitány István: csaknem a fele a minisztériumhoz köthető','hu'],
  ['What an Election Can Change: Hungarians Trust Their Government','en'],
  ['A magyar kormány döntött','hu'],
  ['The Hungarian parliament votes','en']])test('relevant: '+t,()=>A.equal(rel(t,l),true));

for (const [t, l] of [
  ['Kiderült, mennyit esett a Tisza vízállása','hu'],
  ['Séta a Tisza partján','hu'],
  ['Poland’s government survives vote','en'],
  ['Lavrov wants return to Budapest memorandum','en'],
  ['Hungarian goulash recipe','en'],
  ['A brit kormány lemondott','hu'],
  ['A Magyar Aranylabda-díjat Szoboszlai nyerte','hu']])test('not relevant: '+t,()=>A.equal(rel(t,l),false));
const ids=t=>R.getTopics(t).map(x=>x.id).join();

for (const [t, e] of [
  ['Reuters: Magyar Péter beszélt','politics'],
  ['Magyar Péter az EU-csúcson','world'],
  ['Mától nem jöhet orosz LNG az Európai Unióba','world'],
  ['Az európai kupában nyert','politics'],
  ['Mikor válthatja le az euró a forintot','economy'],
  ['Ten per cent of people agree','politics'],
  ['A courteous taxi driver','politics'],
  ['The court ruled on corruption','justice'],
  ['A bíróság elrendelte a letartóztatást','justice'],
  ['Kórházak és iskolák felújítása','services'],
  ['EU court fines on budget','economy,world,justice']])test('topics: '+t,()=>A.equal(ids(t),e));
test('limitItems keeps the newest',()=>A.deepEqual(R.limitItems([{published:'2026-01-01'},{published:'2026-01-03'},{published:'2026-01-02'}],2).map(i=>i.published),['2026-01-03','2026-01-02']));
