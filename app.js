(function () {
  'use strict';
  const K = window.Kind, $ = id => document.getElementById(id), KEY = 'kind-again-1', form = $('appeal');
  const blank = () => ({ people: [], problems: 0, count: 0, hold: false, status: {}, never: [], held: null, appeal: { lang: 'en', kind: 'dog' }, lines: ['', ''], chosen: '', at: 0 });
  let S = blank(), show = 8, ranked = [], list = [], badRows = [];
  const el = (tag, props, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  const rm = n => 'RM' + Math.round(n).toLocaleString('en-MY'), people = n => n === 1 ? '1 person' : n.toLocaleString('en-MY') + ' people';
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { $('said').textContent = 'This browser cannot save your progress. Keep this tab open until you are done.'; } }
  const key = p => p.phone || p.name.toLowerCase(), st = p => S.status[key(p)] || {};
  function setSt(p, v) { S.status[key(p)] = { ...st(p), ...v }; }

  // ---------- 1 people ----------
  function load(text) {
    const r = K.readList(text, Date.now()); $('listerror').textContent = r.error;
    if (r.error) { return; }
    S.people = r.people; S.status = {}; S.held = null; S.at = 0; S.now = Date.now(); badRows = r.problems; S.problems = r.problems.length; show = 8;
    S.count = Math.max(1, Math.ceil(r.people.filter(p => !p.stop && !K.removed(p, S.never)).length / 2)); replan(); save();
  }
  function replan() { // the held-back people are drawn once per plan and never after sending has started
    ranked = K.rank(S.people, S.now);
    const eligible = ranked.filter(p => !K.removed(p, S.never)); S.count = Math.min(S.count, eligible.length);
    if (!S.held || S.held.count !== S.count || S.held.on !== S.hold) S.held = { count: S.count, on: S.hold, keys: K.plan(eligible, S.count, S.hold, Math.random).filter(p => p.held).map(key) };
    const h = new Set(S.held.keys); list = eligible.slice(0, S.count).map(p => ({ ...p, held: h.has(key(p)) }));
    S.at = Math.min(S.at, Math.max(0, toSend().length - 1)); drawPeople(); drawSend(); drawResults();
  }
  const toSend = () => list.filter(p => !p.held), started = () => Object.values(S.status).some(s => s.sent);
  function why(p) {
    const ago = p.months < 1 ? 'less than a month ago' : p.months < 24 ? `${p.months} month${p.months === 1 ? '' : 's'} ago` : `${Math.floor(p.months / 12)} years ago`;
    return p.gifts === 1 ? `Gave once, ${ago}` : `Gave ${p.gifts} times, last ${ago}`;
  }
  function drawPeople() {
    const on = S.people.length > 0; $('ranked').hidden = !on; if (!on) return;
    const stops = S.people.filter(p => p.stop).length, n = ranked.length, gone = ranked.filter(p => K.removed(p, S.never)).length;
    $('listnote').textContent = `${people(S.people.length)} on your list.` + (stops ? ` ${people(stops)} asked not to be contacted and are left out.` : '') + (gone ? ` You removed ${people(gone)}, and they stay removed.` : '');
    $('problems').hidden = !badRows.length; $('problems').firstChild.textContent = `${badRows.length} row${badRows.length === 1 ? '' : 's'} could not be used`;
    $('problems').lastChild.replaceChildren(...badRows.slice(0, 50).map(b => el('li', { textContent: `Row ${b.row}: ${b.why}` })));
    const c = $('count'), lock = started(); c.max = ranked.filter(p => !K.removed(p, S.never)).length; c.value = S.count; c.disabled = $('hold').disabled = lock; $('hold').checked = S.hold;
    $('countout').textContent = `${people(S.count)}`; c.setAttribute('aria-valuetext', people(S.count));
    const top = ranked[0] ? Math.sqrt(ranked[0].score) : 1, held = new Set(S.held.keys), chosen = new Set(list.map(key)), NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    const step = Math.max(1, Math.ceil(n / 400)), bars = Math.ceil(n / step); svg.setAttribute('viewBox', `0 0 ${bars} 100`); svg.setAttribute('preserveAspectRatio', 'none');
    for (let i = 0; i < bars; i++) { const p = ranked[i * step], b = document.createElementNS(NS, 'rect'), h = 3 + 97 * Math.sqrt(p.score) / top; b.setAttribute('x', i + .1); b.setAttribute('width', .8); b.setAttribute('y', 100 - h); b.setAttribute('height', h); b.setAttribute('class', held.has(key(p)) ? 'held' : chosen.has(key(p)) ? 'on' : ''); svg.append(b); }
    $('strip').replaceChildren(svg); $('strip').setAttribute('aria-label', `Everyone on your list in order. The first ${S.count} are chosen.`);
    $('stripnote').textContent = `Each bar is ${step > 1 ? step + ' people' : 'one person'}. Yellow means you write to them${S.held.keys.length ? `, dark means kept back (${S.held.keys.length})` : ''}. Taller bars mean a gift is more likely or larger.` + (lock ? ' You have started sending, so this choice is locked.' : '');
    $('toplist').replaceChildren(...list.slice(0, show).map((p, i) => el('tr', {}, el('td', { textContent: i + 1 }), el('td', { textContent: p.name || '+' + p.phone }), el('td', { textContent: why(p) + (p.held ? '. Kept back' : '') }), el('td', { className: 'n', textContent: rm(p.largest) }))));
    $('more').hidden = list.length <= show;
  }
  const readFile = f => { if (!f) return; if (f.size > 2e7) { $('listerror').textContent = 'This file is over 20 MB. Save only the gift list as CSV.'; return; } f.text().then(t => /\u0000|^PK/.test(t.slice(0, 200)) ? $('listerror').textContent = 'This looks like an Excel file. In Excel, choose Save as, then CSV.' : replace(t)); };
  function replace(t) { if (!started() || confirm('Start over with a new list? Your sent messages and results on this device will be cleared. People you removed stay removed.')) load(t); }
  $('file').onchange = e => { readFile(e.target.files[0]); e.target.value = ''; };
  $('drop').ondragover = e => { e.preventDefault(); $('drop').classList.add('over'); }; $('drop').ondragleave = () => $('drop').classList.remove('over');
  $('drop').ondrop = e => { e.preventDefault(); $('drop').classList.remove('over'); readFile(e.dataTransfer.files[0]); };
  $('usepaste').onclick = () => replace($('paste').value);
  $('count').oninput = e => { S.count = +e.target.value; replan(); }; $('count').onchange = save;
  $('hold').onchange = e => { S.hold = e.target.checked; replan(); save(); };
  $('more').onclick = () => { show += 25; drawPeople(); };
  $('sample').onclick = () => {
    if (started() && !confirm('Start over with the example? Your sent messages and results on this device will be cleared.')) return;
    const x = window.KIND_SAMPLE(Date.now()); S.appeal = x.appeal; S.lines = x.lines; S.chosen = ''; fillForm(); load(x.csv); $('people').scrollIntoView();
  };

  // ---------- 2 words ----------
  function fillForm() { for (const e of form.elements) if (e.name && e.name !== 'pick') e.value = S.appeal[e.name] ?? (e.tagName === 'SELECT' ? e.options[0].value : ''); $('matchbox').open = !!S.appeal.sponsor; drawLines(); }
  function drawLines() {
    $('lines').replaceChildren(...S.lines.map((t, i) => {
      const radio = el('input', { type: 'radio', name: 'pick' }), box = el('input', { type: 'text', value: t, maxLength: 200 }), del = el('button', { type: 'button', className: 'quiet', textContent: 'Remove' });
      radio.setAttribute('aria-label', `Use line ${i + 1}`); box.setAttribute('aria-label', `Opening line ${i + 1}`); del.setAttribute('aria-label', `Remove line ${i + 1}`);
      const meter = el('div', { className: 'meter' }, el('i', {})), row = el('div', { className: 'line' }, radio, box, del, meter, el('div', { className: 'why' }));
      box.oninput = () => { if (S.chosen && S.chosen === S.lines[i].trim()) S.chosen = box.value.trim(); S.lines[i] = box.value; judge(); save(); };
      radio.onchange = () => { S.chosen = S.lines[i].trim(); judge(); save(); };
      del.onclick = () => { S.lines.splice(i, 1); if (!S.lines.map(x => x.trim()).includes(S.chosen)) S.chosen = ''; drawLines(); save(); };
      return row;
    })); judge();
  }
  function line() { const have = S.lines.map(l => l.trim().replace(/\s+/g, ' ')).filter(Boolean); return S.chosen && have.includes(S.chosen) ? S.chosen : (K.rankLines(S.lines).list[0] || {}).text || ''; }
  function judge() {
    const r = K.rankLines(S.lines), pick = line(), animal = (S.appeal.animal || '').toLowerCase(), best = r.ok ? r.list[0].text : '';
    const lo = Math.min(...r.list.map(l => l.total)), hi = Math.max(...r.list.map(l => l.total));
    [...$('lines').children].forEach((row, i) => {
      const t = S.lines[i].trim().replace(/\s+/g, ' '), m = r.list.find(l => l.text.toLowerCase() === t.toLowerCase()), note = row.querySelector('.why'), meter = row.querySelector('.meter');
      row.querySelector('[type=radio]').checked = !!t && t === pick; row.querySelector('[type=radio]').disabled = !t; row.querySelector('button').hidden = S.lines.length < 3;
      row.classList.toggle('best', r.ok && !!t && t === best); meter.hidden = !r.ok || !m; note.replaceChildren();
      if (!r.ok || !m) return;
      meter.firstChild.style.width = (20 + 80 * (hi > lo ? (m.total - lo) / (hi - lo) : 1)) + '%';
      const words = m.parts.filter(p => !p[0].split(' ').includes(animal) && !/[^\p{L}' ]/u.test(p[0])), down = words.filter(p => p[1] < -.03).slice(0, 3).map(p => `“${p[0]}”`), up = words.filter(p => p[1] > .03).reverse().slice(0, 3).map(p => `“${p[0]}”`);
      if (t === best) note.append(el('b', { textContent: 'Try this one first. ' }));
      note.append([up.length ? 'Words that did well: ' + up.join(', ') : '', down.length ? 'Words that did badly: ' + down.join(', ') : ''].filter(Boolean).join('. '));
    });
    $('linenote').textContent = r.ok ? '' : r.list.length < 2 ? 'Add another line to compare them.' : 'We can only compare lines in everyday English of three words or more. Pick the one you like best.';
    drawSend();
  }
  form.oninput = e => { const n = e.target.name; if (n && n !== 'pick') { S.appeal[n] = e.target.type === 'number' ? +e.target.value : e.target.value; if (n === 'animal') judge(); drawSend(); save(); } };
  form.onsubmit = e => e.preventDefault();
  $('addline').onclick = () => { if (S.lines.length < 6) { S.lines.push(''); drawLines(); $('lines').lastChild.querySelector('[type=text]').focus(); } $('addline').hidden = S.lines.length >= 6; };

  // ---------- 3 send ----------
  function campaign() { const a = S.appeal; return { ...a, line: line(), sponsor: a.pot > 0 ? a.sponsor : '', pot: a.sponsor ? a.pot : 0 }; }
  const ready = c => c.shelter && c.animal && c.story && c.goal > 0 && c.line && list.length;
  function link(c, p) { const u = new URL('give.html', location.href); u.hash = K.encode({ shelter: c.shelter, animal: c.animal, kind: c.kind, line: c.line, goal: c.goal, sponsor: c.sponsor || '', pot: c.pot || 0, lang: c.lang, ask: p.largest }); return u.href; }
  function drawSend() {
    const c = campaign(), all = toSend(), p = all[S.at], ok = ready(c) && p; $('sender').hidden = !ok; $('sendwait').hidden = !!ok; if (!ok) return;
    const done = all.filter(q => st(q).sent).length; $('progress').textContent = `${done} of ${all.length} sent`; $('bar').max = all.length; $('bar').value = done;
    const m = K.message(c, p, link(c, p)); $('to').textContent = `To ${p.name || '+' + p.phone}` + (p.phone && p.name ? `, +${p.phone}` : p.phone ? '' : ' (no number on your list, so WhatsApp asks who to send to)') + (st(p).sent ? '. Sent' : '');
    $('msg').textContent = m; $('wa').href = `https://wa.me/${p.phone}?text=${encodeURIComponent(m)}`; $('see').href = link(c, p); $('prev').disabled = S.at === 0; $('skipone').disabled = S.at >= all.length - 1; $('said').textContent = done === all.length ? 'All messages are sent. Thank you for writing to them.' : '';
  }
  function sent() { const all = toSend(); setSt(all[S.at], { sent: Date.now() }); const next = all.findIndex((p, i) => i > S.at && !st(p).sent); if (next > 0) S.at = next; save(); setTimeout(() => { drawPeople(); drawSend(); drawResults(); }, 50); }
  $('wa').onclick = sent;
  $('copy').onclick = async () => { const t = $('msg').textContent; try { await navigator.clipboard.writeText(t); sent(); setTimeout(() => { $('said').textContent = 'Copied and marked as sent. Here is the next one.'; }, 60); } catch { getSelection().selectAllChildren($('msg')); $('said').textContent = 'Your browser blocked copying. The message is selected, so copy it yourself.'; } };
  $('prev').onclick = () => { S.at = Math.max(0, S.at - 1); drawSend(); }; $('skipone').onclick = () => { S.at = Math.min(toSend().length - 1, S.at + 1); drawSend(); };
  $('never').onclick = () => { const p = toSend()[S.at]; if (p) { S.never.push({ name: p.name, phone: p.phone }); const keep = S.held.keys; S.count = Math.max(1, S.count - 1); S.held = { count: S.count, on: S.hold, keys: keep }; replan(); save(); $('said').textContent = `${p.name || 'This person'} will not be written to.`; } };

  // ---------- 4 results ----------
  function drawResults() {
    const on = started(); $('res').hidden = !on; $('reswait').hidden = on; if (!on) return; totals();
    const q = $('find').value.trim().toLowerCase(), rows = list.filter(p => (st(p).sent || p.held) && (!q || (p.name + p.phone).toLowerCase().includes(q))).slice(0, 30);
    $('gifts').replaceChildren(...rows.map(p => { const i = el('input', { type: 'number', min: 0, max: 1e6, inputMode: 'decimal', value: st(p).gave || '' }); i.setAttribute('aria-label', `Amount from ${p.name || p.phone}`); i.oninput = () => { setSt(p, { gave: Math.max(0, +i.value || 0) }); totals(); save(); }; return el('tr', {}, el('td', { textContent: p.name || '+' + p.phone }), el('td', { textContent: p.held ? 'Kept back' : 'Sent' }), el('td', {}, i)); }));
  }
  function totals() {
    const r = K.results(list.map(p => ({ held: p.held, sent: st(p).sent, gave: st(p).gave })));
    $('totals').replaceChildren(...[['Messages sent', r.sent], ['People who gave', r.gave], ['Raised', rm(r.raised)]].map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
    $('verdict').textContent = r.verdict === 'none' ? 'You kept nobody back, so this counts gifts after your messages. It cannot tell you which would have come anyway.' : r.verdict === 'worked' ? `The messages made a difference: ${Math.round(100 * r.low)} to ${Math.round(100 * r.high)} more gifts per 100 people than among those kept back.` : `${r.gave} of ${r.sent} gave after a message and ${r.heldGave} of ${r.held} without one. That is too few people to tell if the messages made the difference.`;
  }
  $('find').oninput = drawResults;
  $('save').onclick = () => { const csv = '\uFEFF' + K.toCsv([['Name', 'Phone', 'Kept back', 'Sent', 'Gave (RM)'], ...list.map(p => [p.name, p.phone, p.held ? 'yes' : '', st(p).sent ? new Date(st(p).sent).toISOString().slice(0, 10) : '', st(p).gave || ''])]), a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv' })), download: 'kind-again-results.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('wipe').onclick = () => { if (confirm('Delete the list, messages, results and the people you removed from this device?')) { localStorage.removeItem(KEY); location.reload(); } };

  try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && Array.isArray(old.people)) S = { ...blank(), ...old }; } catch { /* a damaged save starts empty */ }
  fillForm(); if (S.people.length) replan();
})();
