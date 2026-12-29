import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCSV, normalize, distance, search, filterAndSort } from '../dist/search.mjs';

const csv = readFileSync(new URL('../dist/companies.csv', import.meta.url), 'utf8');
const records = parseCSV(csv);
const find = (input) => search(records, input);
const ids = (matches) => matches.map((m) => m.company.cin);
const quillon = 'U91543WB1991PTC100411';

test('CSV has 600 identities, 424 names and 90 former names', () => {
  assert.equal(new Set(records.map((r) => r.cin)).size, 600);
  assert.equal(new Set(records.map((r) => r.name)).size, 424);
  assert.equal(records.filter((r) => r.old).length, 90);
  assert.equal(new Set(records.map((r) => r.status)).size, 4);
  assert.equal(new Set(records.map((r) => r.state)).size, 10);
});
test('schema changes and duplicate numbers are rejected', () => {
  assert.throws(() => parseCSV('company,name\nabc,xyz'));
  assert.throws(() => parseCSV(csv.trim() + '\n' + csv.split('\n')[1]));
});
test('all 600 company numbers resolve first, including one changed digit', () => {
  for (const { cin } of records) {
    assert.equal(find(cin.toLowerCase())[0].company.cin, cin);
    const typo = cin.slice(0, -1) + (cin.endsWith('0') ? '1' : '0');
    const top = find(typo)[0];
    assert.equal(top.company.cin, cin);
    assert.equal(top.close, true);
  }
});
test('number spacing, partial number and adjacent swaps', () => {
  for (const q of [
    'u91543 wb-1991 ptc100411',
    '100411',
    'U91543WB1991PTCX00411',
    'U19543WB1991PTC100411',
    'U91543WB1991PC100411',
  ])
    assert.equal(find(q)[0].company.cin, quillon);
});
test('a single U should not return every company number', () => {
  assert.ok(find('u').length > 0 && find('u').length < 600);
  assert.equal(find('u')[0].company.name.startsWith('U'), true);
});
test('all current and former names retrieve their record in the top exact group', () => {
  const cache = new Map();
  for (const c of records) {
    for (const name of [c.name, c.old].filter(Boolean)) {
      if (!cache.has(name)) cache.set(name, ids(find(name).filter((r) => r.score === 100)));
      assert.ok(cache.get(name).includes(c.cin), name);
    }
  }
});
test('abbreviations, punctuation and transpositions', () => {
  assert.equal(normalize('  (India) PVT.  LTD.'), 'india private limited');
  assert.equal(distance('foods', 'foodos', 1), 1);
  assert.equal(distance('textiles', 'textlies', 1), 1);
  assert.equal(find('Aarohan Agro Ldt')[0].company.name, 'Aarohan Agro Limited');
  assert.ok(find('Manthan Logistics Ptv Ltd').length >= 5);
});
test('exact current matches outrank looser variants and preserve all twins', () => {
  const hits = find('Manthan Logistics Pvt Ltd');
  assert.equal(hits.filter((h) => h.score === 100).length, 5);
  assert.ok(hits.slice(0, 5).every((h) => h.company.name === 'Manthan Logistics Private Limited'));
});
test('misspelt former name shows the new identity and a close-match hint', () => {
  for (const q of ['Everlien Foods Pvt Ltd', 'Everline Fooods Private Limited']) {
    const first = find(q)[0];
    assert.equal(first.by, 'old');
    assert.equal(first.close, true);
    assert.equal(first.company.cin, quillon);
  }
});
test('state, status and saved filters combine after fuzzy retrieval', () => {
  const hits = find('Manthan logstics');
  const filters = { state: 'Telangana', status: 'Active' };
  const pair = filterAndSort(hits, filters);
  assert.deepEqual(ids(pair), ['U16488TG1997PTC100685', 'U98736TG2000PTC157129']);
  assert.equal(
    filterAndSort(hits, { ...filters, saved: new Set(ids(pair).slice(0, 1)) }).length,
    1,
  );
  assert.equal(filterAndSort(hits, { ...filters, status: 'Strike Off' }).length, 0);
});
test('empty input, nonsense, unsupported punctuation, long paste and HTML', () => {
  assert.equal(find('   ').length, 600);
  for (const value of ['zzzzzz', '???', 'फाइल', '<img onerror=alert(1)>', 'x'.repeat(100000)])
    assert.equal(find(value).length, 0);
});
test('chronological sorting leaves the original ordering intact', () => {
  const all = find('');
  assert.equal(filterAndSort(all, { order: 'newest' })[0].company.date, '2024-12-17');
  assert.equal(all[0].company.cin, records[0].cin);
});
