(function () {
  'use strict';
  const $ = id => document.getElementById(id), c = window.Kind.decode(location.hash.slice(1)); if (!c) { $('broken').hidden = false; return; }
  const rm = n => 'RM' + n.toLocaleString('en-MY'), ms = c.lang === 'ms';
  const T = ms ? { goal: `${c.shelter} perlukan ${rm(c.goal)} untuk ${c.animal}.`, group: 'Pilih jumlah', other: 'Jumlah lain (RM)', pay: n => `Derma ${rm(n)}`, match: n => `${c.sponsor} menambah ${rm(n)}, jadi ${c.animal} menerima ${rm(n * 2)}, selagi had ${rm(c.pot)} belum dicapai.`, err: 'Masukkan jumlah antara RM5 dan RM50,000.', thanks: 'Terima kasih.', after: n => `Anda memilih untuk memberi ${rm(n)} kepada ${c.animal}.`, sim: 'Ini demo. Tiada wang sebenar diambil. Dalam penggunaan sebenar, halaman FPX atau DuitNow milik tempat perlindungan dibuka di sini.' }
    : { goal: `${c.shelter} needs ${rm(c.goal)} for ${c.animal}.`, group: 'Choose an amount', other: 'Another amount (RM)', pay: n => `Give ${rm(n)}`, match: n => `${c.sponsor} adds ${rm(n)}, so ${c.animal} gets ${rm(n * 2)}, until the ${rm(c.pot)} limit is used.`, err: 'Enter an amount from RM5 to RM50,000.', thanks: 'Thank you.', after: n => `You chose to give ${rm(n)} to ${c.animal}.`, sim: 'This is a demo. No real money is taken. In real use, the shelter’s own FPX or DuitNow page opens here.' };
  document.documentElement.lang = c.lang; document.title = `${c.animal}, ${c.shelter}`; $('line').textContent = c.line; $('goal').textContent = T.goal; $('sim').textContent = T.sim; $('otherlabel').firstChild.textContent = T.other;
  $('art').src = c.kind + '.svg';
  const box = $('amounts'), list = window.Kind.asks(c.ask); box.setAttribute('aria-label', T.group);
  list.forEach((n, i) => { const l = document.createElement('label'), r = Object.assign(document.createElement('input'), { type: 'radio', name: 'a', value: n, checked: i === Math.min(1, list.length - 1) }), s = document.createElement('span'); s.textContent = rm(n); l.append(r, s); box.append(l); });
  const amount = () => { const o = $('other').value; if (o) return +o; const r = box.querySelector(':checked'); return r ? +r.value : NaN; }, valid = n => Number.isFinite(n) && n >= 5 && n <= 50000;
  function draw() { const n = amount(), ok = valid(n); $('pay').textContent = T.pay(ok ? n : 0); $('pay').disabled = !ok; $('err').textContent = ok ? '' : T.err; $('match').textContent = ok && c.sponsor && c.pot ? T.match(Math.min(n, c.pot)).replace(rm(Math.min(n, c.pot) * 2), rm(n + Math.min(n, c.pot))) : ''; }
  box.onchange = () => { $('other').value = ''; draw(); }; $('other').oninput = () => { if ($('other').value) box.querySelectorAll('input').forEach(r => { r.checked = false; }); draw(); };
  $('f').onsubmit = e => { e.preventDefault(); const n = amount(); if (!valid(n)) return; $('f').hidden = $('line').hidden = $('goal').hidden = true; const t = $('thanks'); t.hidden = false; t.firstChild.textContent = T.thanks; t.lastChild.textContent = T.after(n); t.focus(); };
  $('ok').hidden = false; draw();
})();
