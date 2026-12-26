const test = require('node:test'), assert = require('node:assert/strict'), K = require('../web/core.js'), parity = require('./parity.json');
const now = Date.UTC(2027, 0, 15);
test('same scores as the notebook', () => {
  for (const [g, m, y, p] of parity.donors) assert.ok(Math.abs(K.chance(g, m, y) - p) < 1e-6);
  for (const [h, s] of parity.lines) assert.ok(Math.abs(K.lineScore(h).total - s) < 0.01, `${h}: ${K.lineScore(h).total} vs ${s}`);
});
test('one row per gift, messy Malaysian export', () => {
  const r = K.readList('\uFEFFNama;No. Telefon;Tarikh;Jumlah\n"Lim, Mei";012-345 6789;03/02/2026;RM 1,200.50\nLim Mei;+60 12 345 6789;5 Mac 2024;50\nAli;;31/02/2026;20\nSiti;;1-12-25;abc\nRaj;;2030-01-01;10\n;;1/1/2026;10\nSara;;12 Ogos 2025;30', now);
  assert.equal(r.people.length, 2); assert.equal(r.problems.length, 4);
  const l = r.people[0]; assert.deepEqual([l.phone, l.gifts, l.largest, l.last], ['60123456789', 2, 1200.5, Date.UTC(2026, 1, 3)]); assert.equal(r.people[1].last, Date.UTC(2025, 7, 12));
});
test('one row per person, opt-outs never ranked', () => {
  const r = K.readList('Name,Phone,Gifts,First gift date,Last gift date,Largest gift,Opt out\nA,123456789,6,2020-01-01,2026-12-01,50,\nB,,1,2020-01-01,2020-01-01,50,\nC,,9,2020-01-01,2026-12-20,500,yes', now);
  assert.equal(r.error, ''); assert.deepEqual(K.rank(r.people, now).map(p => p.name), ['A', 'B']); assert.equal(r.people[0].phone, '60123456789');
});
test('lists we cannot use say why', () => { for (const t of ['', 'Name,Colour\nA,red', 'x,y\n1,2']) assert.ok(K.readList(t, now).error); });
test('a removed person stays removed in later lists', () => {
  const gone = [{ name: 'Cara Lim', phone: '60123456789' }, { name: 'Dev  Raj', phone: '' }];
  for (const [p, yes] of [[{ name: 'C. Lim', phone: '60123456789' }, true], [{ name: 'cara lim', phone: '' }, true], [{ name: 'Dev Raj', phone: '60199999999' }, true], [{ name: 'Cara Lim', phone: '60111111111' }, false], [{ name: '', phone: '60100000000' }, false]]) assert.equal(K.removed(p, gone), yes);
});
test('amounts and dates', () => {
  assert.equal(K.money('RM1,000'), 1000); assert.equal(K.money('12,50'), 12.5); assert.ok(isNaN(K.money('-5'))); assert.ok(isNaN(K.money('1e9')));
  assert.equal(K.day('5 May 2026'), Date.UTC(2026, 4, 5)); assert.equal(K.day('5/6/26'), Date.UTC(2026, 5, 5)); assert.ok(isNaN(K.day('13/13/2026')));
});
test('one in ten held back, at random', () => { const p = K.plan(Array.from({ length: 50 }, (_, i) => ({ i })), 40, true, Math.random); assert.equal(p.length, 40); assert.equal(p.filter(x => x.held).length, 4); });
test('no ranking for Malay, one line or gibberish', () => {
  assert.equal(K.rankLines(['Bruno perlukan pembedahan minggu ini', 'Tolong selamatkan anjing kami']).ok, false);
  assert.equal(K.rankLines(['She waited by the gate for eleven days']).ok, false);
  const r = K.rankLines(['Help us save Bruno', 'He waited by the gate for eleven days and nobody came']); assert.equal(r.ok, true); assert.match(r.list[0].text, /waited/);
  assert.equal(K.rankLines(['constructor __proto__ toString here', 'the dog is here now']).list.every(l => Number.isFinite(l.total)), true);
});
test('gift page link survives the trip and rejects junk', () => {
  const c = { shelter: 'Rumah Kasih 🐾', animal: 'Bruno', kind: 'dog', line: '<b>hi</b>', goal: 900, sponsor: '', pot: 0, lang: 'ms', ask: 50 };
  assert.deepEqual(K.decode(K.encode(c)), c); for (const j of ['', '%%%', K.encode({}), K.encode({ ...c, goal: 'x' })]) assert.equal(K.decode(j), null);
});
test('suggested amounts', () => { assert.deepEqual(K.asks(50), [25, 50, 75]); assert.deepEqual(K.asks(3), [5, 10, 15]); assert.ok(K.asks(1e9).every(a => a <= 7500)); });
test('results stay careful with few people', () => {
  const few = [{ sent: true, gave: 50 }, { sent: true }, { held: true }]; assert.equal(K.results(few).verdict, 'unclear'); assert.equal(K.results(few).raised, 50);
  const many = [...Array(200)].map((_, i) => ({ sent: true, gave: i < 60 ? 20 : 0 })).concat([...Array(40)].map(() => ({ held: true }))); assert.equal(K.results(many).verdict, 'worked');
});
test('spreadsheet formulas are defused', () => assert.equal(K.toCsv([['=1+1', 'a"b', 5]]), `'=1+1,"a""b",5`));
