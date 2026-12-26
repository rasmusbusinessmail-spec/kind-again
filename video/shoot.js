// Draws the walkthrough frame by frame from the real app, timed to the narration.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../web'), out = path.join(__dirname, 'out/frames'), len = require('./out/len.json'), FPS = 25;
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); const url = 'https://kind-again.example/'; // shown in the message, served from web/ below
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }); await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.origin + '/' !== url) return r.abort(); const f = path.join(root, u.pathname === '/' ? 'index.html' : u.pathname); return r.fulfill({ path: f, contentType: types[f.split('.').pop()] }); });
  let p = await ctx.newPage(), n = 0, used = 0; const list = []; p.on('dialog', d => d.accept());
  const frame = async sec => { const f = `${String(n++).padStart(5, '0')}.jpg`; await p.screenshot({ path: `${out}/${f}`, type: 'jpeg', quality: 93 }); list.push([f, sec]); used += sec; };
  const ease = t => t * t * (3 - 2 * t), ms = t => p.waitForTimeout(t);
  const go = async (sel, sec = .9, off = 90) => { const [a, z] = await p.evaluate(([s, o]) => { document.documentElement.style.scrollBehavior = 'auto'; return [scrollY, Math.min(document.documentElement.scrollHeight - innerHeight, document.querySelector(s).getBoundingClientRect().top + scrollY - o)]; }, [sel, off]); const k = Math.round(sec * FPS); for (let i = 1; i <= k; i++) { await p.evaluate(y => scrollTo(0, y), a + (z - a) * ease(i / k)); await frame(1 / FPS); } };
  const scene = async (name, f) => { used = 0; const total = len[name] + .55; await f(total); if (total - used > .04) await frame(total - used); };
  const card = html => p.evaluate(h => { document.querySelector('#card')?.remove(); if (h) { const d = document.createElement('div'); d.id = 'card'; d.innerHTML = h; document.body.append(d); Object.assign(d.style, { position: 'fixed', inset: 0, zIndex: 99, background: '#fff', padding: '70px 90px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }); d.querySelectorAll('[data-w]').forEach(x => { x.style.width = x.dataset.w + '%'; x.style.background = x.dataset.c; x.style.height = '46px'; x.style.borderRadius = '6px'; }); d.querySelectorAll('.r').forEach(x => Object.assign(x.style, { display: 'grid', gridTemplateColumns: '330px 1fr 90px', gap: '20px', alignItems: 'center', margin: '9px 0', fontSize: '23px' })); d.querySelectorAll('p').forEach(x => Object.assign(x.style, { marginTop: '24px', fontSize: '21px' })); d.querySelectorAll('h2').forEach(x => Object.assign(x.style, { fontSize: '42px', maxWidth: '24em' })); } }, html);
  const bars = rows => rows.map(([l, v, c, t]) => `<div class="r"><span>${l}</span><div><div data-w="${v}" data-c="${c}"></div></div><strong>${t}</strong></div>`).join('');
  await p.goto(url); await ms(400);
  await scene('start', async () => {});
  await scene('load', async () => { await frame(.5); await p.click('#sample'); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); }); await go('#people', 1.2); await frame(5); await go('#listnote', 1); });
  await scene('order', async () => { await frame(1); for (let i = 0; i <= 60; i++) { await p.evaluate(v => { const c = document.getElementById('count'); c.value = v; c.dispatchEvent(new Event('input')); }, Math.round(120 + 90 * Math.sin(i / 60 * Math.PI * 2))); await frame(.07); } await go('#stripnote', 1.2); });
  await card(`<h2>Share of all money brought in by the first half of the list</h2>${bars([['Kind Again', 85, '#ffb627', '85%'], ['Recency, frequency, amount', 82, '#7e9a90', '82%'], ['Largest gift first', 74, '#7e9a90', '74%'], ['Most recent first', 72, '#7e9a90', '72%'], ['Random order', 49, '#c4d2cc', '49%']])}<p>50,082 past donors of a US non-profit, tested on people the model had not seen.</p>`);
  await scene('proof', async () => {});
  await card(`<h2>Same numbers, other country: 748 blood donors in Taiwan</h2>${bars([['Our US model, unchanged', 75, '#ffb627', '0.75'], ['Model trained on them', 75, '#7e9a90', '0.75'], ['Most recent first', 70, '#7e9a90', '0.70']])}<p>Chance that someone who gave again is placed above someone who did not (AUC). A coin toss is 0.50.</p>`);
  await scene('travel', async () => {}); await card('');
  await scene('hold', async () => { await go('#count', .6, 130); await frame(.6); await p.check('#hold'); });
  await scene('lines', async () => { await go('#words fieldset', 1.3); });
  await scene('type', async () => { await p.click('#addline'); await go('#words fieldset', .3); const box = p.locator('.line').last().locator('[type=text]'); for (const c of 'He could not stand, but look at what he did when we said his name.') { await box.press(c === ' ' ? 'Space' : c); await frame(.055); } });
  await card(`<h2>Clicks compared with the writer’s average line</h2>${bars([['Line picked by Kind Again', 74, '#ffb627', '+11%'], ['Longest line', 13, '#7e9a90', '+2%'], ['Random line', 5, '#c4d2cc', '+1%']])}<p>2,231 randomised headline tests from the Upworthy Research Archive, kept aside for this check.</p>`);
  await scene('linesproof', async () => {}); await card('');
  await scene('match', async () => { await go('#matchbox', 1); });
  await scene('send', async t => { await go('#send', 1.2); await frame(t - 5.2); for (let i = 0; i < 3; i++) { const w = ctx.waitForEvent('page'); await p.click('#wa'); await (await w).close(); await ms(120); await frame(1.1); } });
  const main = p, href = await p.getAttribute('#see', 'href'); p = await ctx.newPage(); await p.goto(href); await p.evaluate(() => { document.querySelector('main').style.paddingTop = '16px'; Object.assign(document.getElementById('art').style, { height: '190px', objectFit: 'cover' }); }); await ms(300);
  await scene('give', async t => { await frame(4); await p.locator('.amounts label').first().click(); await go('#amounts', .8, 120); await frame(Math.max(.1, t - 7.3)); await p.click('#pay'); }); await p.close(); p = main;
  await scene('results', async () => { await go('#results', 1); await frame(.6); const i = p.locator('#gifts tr:has-text("Sent") input').first(); await i.fill('5'); await frame(.25); await i.fill('50'); });
  await p.evaluate(() => scrollTo(0, 0)); await scene('end', async () => {});
  await b.close(); fs.writeFileSync(path.join(__dirname, 'out/frames.txt'), list.map(([f, s]) => `file 'frames/${f}'\nduration ${s.toFixed(4)}`).join('\n') + `\nfile 'frames/${list.at(-1)[0]}'\n`); console.log(n, 'frames');
})().catch(e => { console.error(e); process.exit(1); });
