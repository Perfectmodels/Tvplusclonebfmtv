import test from 'node:test';
import assert from 'node:assert/strict';
import { reportDay,reportPeriod,reportCountries,reportCsvCell,reportSearchPattern,postgrestQuoted } from '../lib/admin-v2/control-report.ts';
import { editorialAuthorName } from '../lib/articles/author-names.ts';

test('Libreville: UTC day boundary is 23:00',()=>{
  assert.equal(reportDay('2026-11-29T22:59:59Z'),'2026-11-29');
  assert.equal(reportDay('2026-11-29T23:00:00Z'),'2026-11-30');
});
test('7, 30 and 90 day periods include today, even across year boundaries',()=>{
  const now=new Date('2027-01-02T12:00:00Z');
  for(const days of [7,30,90]){
    const period=reportPeriod(days,now);
    assert.equal(period.keys.length,days);
    assert.equal(new Set(period.keys).size,days);
    assert.equal(period.keys.at(-1),'2027-01-02');
    assert.equal(period.end,now.toISOString());
    assert.equal(reportDay(period.start),period.keys[0]);
  }
  assert.equal(reportPeriod(7,now).start,'2026-12-26T23:00:00.000Z');
  assert.throws(()=>reportPeriod(0,now),RangeError);
  assert.throws(()=>reportPeriod(8,now),RangeError);
});
test('Multi-country values are deduplicated and normalized; legacy primary fallback',()=>{
  assert.deepEqual(reportCountries(['ga','GA',' CM ',null,33],'GA'),['GA','CM']);
  assert.deepEqual(reportCountries(null,'GA'),['GA']);
  assert.deepEqual(reportCountries(['?'],'CM'),['CM']);
  assert.deepEqual(reportCountries([],null),[]);
});
test('CSV escapes separators, quotes, line breaks and spreadsheet formulas',()=>{
  assert.equal(reportCsvCell('Titre; "citation"'),'"Titre; ""citation"""');
  assert.equal(reportCsvCell('=1+1'),'"\'=1+1"');
  assert.equal(reportCsvCell('  @SUM(A1)'),'"\'  @SUM(A1)"');
  assert.equal(reportCsvCell('\ttexte'),'"\'\ttexte"');
  assert.equal(reportCsvCell('＋1'),'"\'＋1"');
  assert.equal(reportCsvCell(-2),'"-2"');
  assert.equal(reportCsvCell(null),'""');
});
test('Search input strips wildcard-only queries and quotes PostgREST syntax',()=>{
  assert.equal(reportSearchPattern(' %_* '),'');
  assert.equal(reportSearchPattern(' Libreville '),'%Libreville%');
  assert.equal(postgrestQuoted('a,b(c)"'),'"a,b(c)\\""');
  assert.equal(reportSearchPattern('a'.repeat(200)).length,102);
});
test('Known editorial aliases share the canonical name',()=>{
  for(const alias of ['Pamphil','EBO','Panfil Ebo','Pamphil EBO'])assert.equal(editorialAuthorName(alias),'Pamphil EBO');
  assert.equal(editorialAuthorName('Autre rédacteur'),'Autre rédacteur');
});
