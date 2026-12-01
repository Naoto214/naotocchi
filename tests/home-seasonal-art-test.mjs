import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDayparts, DAYPARTS, seasonalArtPath} from '../home-dayparts.mjs';

test('every approved combination resolves to an allowlisted WebP', () => {
  const files = new Set(JSON.parse(readFileSync(new URL('../tools/pages/allowlist.json',import.meta.url))).files);
  const selected = new Set();
  for (const [region,hours] of Object.entries(DAYPARTS)) {
    for (const season of ['spring','summer','autumn','winter']) {
      for (const hour of Object.keys(hours)) {
        const src = seasonalArtPath(region,season,hour);
        assert.ok(files.has(src),src);
        assert.equal(readFileSync(new URL('../'+src,import.meta.url)).toString('ascii',8,12),'WEBP');
        selected.add(src);
      }
    }
  }
  assert.equal(selected.size,208);
  assert.equal(seasonalArtPath('unknown','summer','day'),null);
});

test('a stale load cannot replace the selected season; a failed new painting falls back to its daypart', () => {
  const requests=[];
  class Picture {constructor(){requests.push(this);}}
  const dayparts=createDayparts({Image:Picture});
  dayparts.select('forest','morning','spring');
  dayparts.select('forest','morning','winter');
  assert.equal(requests.length,2);
  requests[0].onload();
  assert.equal(dayparts.frame(0).image,null);
  requests[1].onload();
  assert.equal(dayparts.frame(0).image,requests[1]);
  dayparts.select('forest','day','winter');
  requests[2].onerror();
  assert.equal(requests[2].src,DAYPARTS.forest.day);
  requests[2].onload();
  assert.equal(dayparts.frame(5).image,requests[2]);
  dayparts.destroy();
});
