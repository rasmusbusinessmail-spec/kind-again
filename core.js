// All rules and sums of Kind Again. No page code here, so Node can test it.
(function (root) {
  'use strict';
  const MODEL = root.KIND_MODEL || (typeof require === 'function' ? require('./model.js') : null);
  const DAY = 864e5, MONTH = 30.44 * DAY;

  // ---------- reading a gift list ----------
  function table(text) {
    text = String(text).replace(/^\uFEFF/, '');
    const first = text.slice(0, (text + '\n').indexOf('\n'));
    const sep = ['\t', ';', ','].reduce((a, b) => first.split(b).length > first.split(a).length ? b : a);
    const rows = [[]]; let cell = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"' && !cell.trim()) { quoted = true; cell = ''; }
      else if (c === sep) { rows[rows.length - 1].push(cell.trim()); cell = ''; }
      else if (c === '\n') { rows[rows.length - 1].push(cell.trim()); cell = ''; rows.push([]); }
      else if (c !== '\r') cell += c;
    }
    rows[rows.length - 1].push(cell.trim());
    return rows.filter(r => r.some(Boolean));
  }
  const HEAD = {
    name: /^(full ?name|donor( name)?|name|nama( penderma)?|penderma)$/, phone: /phone|mobile|whats ?app|telefon|^tel|no\.? ?hp|^contact/,
    stop: /opt.?out|do not|unsub|^stop$|jangan/, first: /first.*(gift|date|donat)|pertama/, last: /last.*(gift|date|donat)|latest|terakhir/,
    count: /^(gifts|times|count)$|number of|(gift|donation)s? count|bilangan|berapa kali/, largest: /largest|highest|biggest|^max|terbesar|tertinggi/,
    date: /^date|date$|tarikh/, amount: /amount|^rm$|jumlah|^gift$|^donation$|nilai/
  };
  function columns(head) {
    const at = {};
    head.forEach((h, i) => { h = h.toLowerCase().replace(/[_\s]+/g, ' ').trim(); for (const k in HEAD) if (HEAD[k].test(h)) { if (at[k] === undefined) at[k] = i; break; } });
    return at;
  }
  function money(s) {
    s = String(s || '').replace(/rm|myr|\s/gi, '');
    if (/,\d{1,2}$/.test(s) && !/\.\d/.test(s)) s = s.replace(',', '.');
    s = s.replace(/,/g, '');
    return /^\d+(\.\d+)?$/.test(s) ? +s : NaN;
  }
  const NAMES = ['jan', 'feb', 'ma', 'ap', 'me', 'jun', 'jul', 'og', 'sep', 'okt', 'nov', 'dis'];
  function monthNo(w) { // English and Malay month names
    w = w.toLowerCase();
    if (/^(may|mei)/.test(w)) return 5; if (/^(aug|ogo)/.test(w)) return 8; if (/^oct/.test(w)) return 10; if (/^dec/.test(w)) return 12; if (/^mac|^mar/.test(w)) return 3;
    return NAMES.findIndex(n => w.startsWith(n)) + 1;
  }
  function day(s) { // Malaysian order: day, month, year. Year first also works.
    s = String(s || '').trim(); let y, m, d, a;
    if ((a = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) [, y, m, d] = a;
    else if ((a = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/))) [, d, m, y] = a;
    else if ((a = s.match(/^(\d{1,2})[-/. ]([a-z]{3,})[-/., ]+(\d{2,4})/i))) { [, d, m, y] = a; m = monthNo(m); }
    else return NaN;
    y = +y < 100 ? 2000 + +y : +y; const t = Date.UTC(y, m - 1, +d), back = new Date(t);
    return back.getUTCMonth() === m - 1 && back.getUTCDate() === +d ? t : NaN;
  }
  function phone(s) {
    const plus = /^\s*(\+|00)/.test(s || ''); let n = String(s || '').replace(/\D/g, '').replace(/^00/, '');
    if (!plus && n.startsWith('0')) n = '60' + n.slice(1);
    else if (!plus && /^1\d{8,9}$/.test(n)) n = '60' + n; // a spreadsheet dropped the leading 0
    return n.length >= 9 && n.length <= 15 ? n : '';
  }

  // One row per gift, or one row per person. Returns people, plus every row that could not be used and why.
  function readList(text, now) {
    const rows = table(text), problems = [];
    if (rows.length < 2) return { people: [], problems: [], error: 'The list needs a heading row and at least one person.' };
    const at = columns(rows[0]), has = k => at[k] !== undefined, perPerson = has('last') && has('count') && (has('largest') || has('amount'));
    if (!has('name') && !has('phone')) return { people: [], problems, error: 'We could not find a Name or Phone column in the first row.' };
    if (!perPerson && !(has('date') && has('amount'))) return { people: [], problems, error: 'We need a Date and an Amount for each gift. Or, for one row per person: Gifts, Last gift date and Largest gift.' };
    const map = new Map();
    rows.slice(1).forEach((r, i) => {
      const get = k => has(k) ? r[at[k]] || '' : '', bad = why => problems.push({ row: i + 2, why });
      const name = get('name'), tel = phone(get('phone'));
      if (!name && !tel) return bad('no name or phone');
      const last = day(get(perPerson ? 'last' : 'date')), amount = money(get(perPerson && has('largest') ? 'largest' : 'amount'));
      if (isNaN(last)) return bad('date not understood');
      if (last > now + DAY) return bad('date is in the future');
      if (!(amount > 0)) return bad('amount not understood');
      const stop = /^(y|yes|ya|true|1|x|stop)$/i.test(get('stop'));
      const key = tel || name.toLowerCase().replace(/\s+/g, ' ');
      if (perPerson) {
        const gifts = Math.round(money(get('count')));
        if (!(gifts >= 1)) return bad('number of gifts not understood');
        if (map.has(key)) return bad('same person twice');
        const f = day(get('first'));
        map.set(key, { name, phone: tel, gifts, last, first: f <= last ? f : last, largest: amount, stop });
      } else {
        const p = map.get(key) || { name, phone: tel, gifts: 0, last, first: last, largest: 0, stop: false };
        p.gifts++; p.last = Math.max(p.last, last); p.first = Math.min(p.first, last); p.largest = Math.max(p.largest, amount); p.stop = p.stop || stop; p.name = p.name || name;
        map.set(key, p);
      }
    });
    return { people: [...map.values()], problems, error: map.size ? '' : 'No row could be used.' };
  }

  // ---------- who ----------
  function chance(gifts, months, years) {
    const d = MODEL.donor;
    return 1 / (1 + Math.exp(-(d.bias + d.gifts * Math.log1p(gifts) + d.months * Math.log1p(months) + d.years * Math.log1p(years))));
  }
  function rank(people, now) {
    return people.filter(p => !p.stop).map(p => {
      const months = Math.max(0, Math.floor((now - p.last) / MONTH)), years = Math.max(0, Math.floor((now - p.first) / MONTH / 12));
      return { ...p, months, years, score: chance(p.gifts, months, years) * Math.pow(Math.max(p.largest, 1), MODEL.size.power) };
    }).sort((a, b) => b.score - a.score);
  }
  const plain = n => (n || '').trim().toLowerCase().replace(/\s+/g, ' ');
  // Phone decides when both have one. Otherwise the name does: better to skip a namesake than to write to someone who said no.
  function removed(p, gone) { return gone.some(g => p.phone && g.phone ? p.phone === g.phone : !!plain(p.name) && plain(p.name) === plain(g.name)); }
  function plan(ranked, count, holdBack, random) { // holdBack: 1 in 10 of the chosen people get no message, at random
    const chosen = ranked.slice(0, count);
    if (!holdBack) return chosen.map(p => ({ ...p, held: false }));
    const order = chosen.map((_, i) => [random(), i]).sort((a, b) => a[0] - b[0]).slice(0, Math.round(chosen.length / 10)).map(x => x[1]);
    return chosen.map((p, i) => ({ ...p, held: order.includes(i) }));
  }

  // ---------- opening line ----------
  const TOKEN = /[\p{L}\p{N}_][\p{L}\p{N}_']*|[?!.:"…]/gu;
  function tokens(s) { return s.toLowerCase().match(TOKEN) || []; }
  function lineScore(s) {
    const v = MODEL.line.vocab, t = tokens(s), seen = new Set(), parts = [];
    for (let i = 0; i < t.length; i++) for (const w of i + 1 < t.length ? [t[i], t[i] + ' ' + t[i + 1]] : [t[i]])
      if (!seen.has(w)) { seen.add(w); if (Object.hasOwn(v, w)) parts.push([w, v[w]]); }
    const total = parts.reduce((a, p) => a + p[1], 0) + MODEL.line.length * [...s].length / 20 + MODEL.line.words * s.split(/\s+/).filter(Boolean).length / 4 + MODEL.line.capitals * (s.match(/[A-Z]/g) || []).length / 5;
    const words = t.filter(w => /[\p{L}\p{N}]/u.test(w));
    return { total, parts: parts.filter(p => /[\p{L}]/u.test(p[0])).sort((a, b) => a[1] - b[1]), known: words.length ? words.filter(w => Object.hasOwn(v, w)).length / words.length : 0 };
  }
  function rankLines(lines) {
    const seen = new Set(), list = lines.map(s => s.trim().replace(/\s+/g, ' ')).filter(s => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())).map(text => ({ text, ...lineScore(text) }));
    // Below this share of known words the text is not everyday English, and a ranking would be noise.
    const ok = list.length > 1 && list.every(l => l.known >= .5 && l.text.split(' ').length >= 3);
    const mean = list.reduce((a, l) => a + Math.exp(l.total), 0) / (list.length || 1);
    list.forEach(l => { l.vsAverage = Math.exp(l.total) / mean - 1; });
    return { ok, list: ok ? list.sort((a, b) => b.total - a.total) : list };
  }

  // ---------- message, link and gift page ----------
  const TEXT = {
    en: { hi: n => n ? `Hi ${n},` : 'Hi,', from: s => `This is ${s}. You have helped our animals before, so we are writing to you first.`, match: (s, p) => `${s} doubles every gift, up to RM${p} in total.`, see: 'See more and give here:', stop: 'If you would rather not get these messages, reply STOP.' },
    ms: { hi: n => n ? `Hai ${n},` : 'Hai,', from: s => `Kami dari ${s}. Anda pernah membantu haiwan kami, jadi kami menulis kepada anda dahulu.`, match: (s, p) => `${s} menggandakan setiap derma, sehingga RM${p} secara keseluruhan.`, see: 'Lihat lagi dan derma di sini:', stop: 'Jika anda tidak mahu menerima mesej ini, balas STOP.' }
  };
  const first = n => (n || '').trim().split(/\s+/)[0] || '';
  function message(c, person, link) {
    const t = TEXT[c.lang] || TEXT.en;
    return [t.hi(first(person.name)), '', c.line, '', c.story, '', t.from(c.shelter), ...(c.sponsor && c.pot > 0 ? [t.match(c.sponsor, c.pot)] : []), '', t.see, link, '', t.stop].join('\n').replace(/\n{3,}/g, '\n\n');
  }
  function asks(largest) { // the middle button is the person's own largest gift
    const mid = Math.min(5000, Math.max(10, Math.round((largest || 50) / 5) * 5));
    return [...new Set([Math.max(5, Math.round(mid / 10) * 5), mid, Math.round(mid * 1.5 / 5) * 5])];
  }
  const FIELDS = ['shelter', 'animal', 'kind', 'line', 'goal', 'sponsor', 'pot', 'lang', 'ask']; // a plain list keeps the link short
  function encode(o) { return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(FIELDS.map(k => o[k]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function decode(s) {
    try {
      const a = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))), o = Object.fromEntries(FIELDS.map((k, i) => [k, a[i]]));
      const str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '', num = v => Number.isFinite(v) && v > 0 ? Math.min(v, 1e6) : 0;
      const c = { shelter: str(o.shelter, 80), animal: str(o.animal, 60), kind: ['dog', 'cat'].includes(o.kind) ? o.kind : 'dog', line: str(o.line, 200), goal: num(o.goal), sponsor: str(o.sponsor, 60), pot: num(o.pot), lang: o.lang === 'ms' ? 'ms' : 'en', ask: num(o.ask) };
      return c.shelter && c.line && c.goal ? c : null;
    } catch { return null; }
  }

  // ---------- results ----------
  function results(people) {
    const sent = people.filter(p => p.sent && !p.held), held = people.filter(p => p.held), sum = l => l.reduce((a, p) => a + (p.gave || 0), 0), n = l => l.filter(p => p.gave > 0).length;
    const r = { sent: sent.length, gave: n(sent), raised: sum(sent), held: held.length, heldGave: n(held), verdict: 'none' };
    if (r.sent && r.held) {
      const a = (r.gave + 1) / (r.sent + 2), b = (r.heldGave + 1) / (r.held + 2), se = Math.sqrt(a * (1 - a) / (r.sent + 2) + b * (1 - b) / (r.held + 2)); // Agresti-Caffo interval, sound for small groups
      r.low = a - b - 1.96 * se; r.high = a - b + 1.96 * se; r.verdict = r.low > 0 ? 'worked' : 'unclear';
    }
    return r;
  }
  function toCsv(rows) { // a leading ' stops spreadsheets from running a cell as a formula
    return rows.map(r => r.map(v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n');
  }

  const api = { table, readList, money, day, phone, chance, rank, removed, plan, lineScore, rankLines, message, asks, encode, decode, results, toCsv, first };
  if (typeof module === 'object') module.exports = api; else root.Kind = api;
})(typeof window === 'object' ? window : globalThis);
