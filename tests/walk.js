// Clicks through the whole app in a real browser: node tests/walk.js [folder for screenshots]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.join(__dirname, '../web'), out = process.argv[2], types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
const srv = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); r.end(b); }); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errors = [];
  for (const [name, width, height] of [['wide', 1280, 860], ['phone', 390, 844]]) {
    const ctx = await b.newContext({ viewport: { width, height }, permissions: ['clipboard-read', 'clipboard-write'] }), p = await ctx.newPage(); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const shot = async (n, full) => out && p.screenshot({ path: `${out}/${name}-${n}.png`, fullPage: !!full });
    p.on('pageerror', e => errors.push(e.message)); p.on('console', m => m.type() === 'error' && errors.push(m.text())); p.on('dialog', d => d.accept());
    await p.goto(url); await shot('1-start'); await p.click('#sample'); assert.match(await p.textContent('#listnote'), /240 people/); assert.equal(await p.textContent('#countout'), '120 people');
    await p.check('#hold'); assert.equal(await p.locator('#strip rect.held').count(), 12); await p.waitForTimeout(500); await shot('2-people');
    assert.match(await p.locator('.line.best input[type=text]').inputValue(), /stranger/); await p.locator('#words').scrollIntoViewIfNeeded(); await shot('all', true);
    const msg = await p.textContent('#msg'); assert.match(msg, /A stranger carried Bruno/); assert.match(msg, /reply STOP/);
    const [wa] = await Promise.all([ctx.waitForEvent('page'), p.click('#wa')]); await wa.close(); await p.waitForTimeout(100); assert.match(await p.textContent('#progress'), /^1 of 108/);
    await p.click('#copy'); await p.waitForTimeout(120); assert.match(await p.textContent('#progress'), /^2 of 108/); await p.click('#never'); assert.match(await p.textContent('#progress'), /^2 of 107/); assert.equal(await p.locator('#strip rect.held').count(), 12);
    await p.locator('#gifts tr:has-text("Sent") input').first().fill('50'); assert.match(await p.textContent('#totals'), /RM50/); assert.match(await p.textContent('#verdict'), /too few/);
    await p.reload(); assert.match(await p.textContent('#progress'), /^2 of 107/); assert.match(await p.textContent('#totals'), /RM50/); await p.locator('#send').scrollIntoViewIfNeeded(); await shot('3-send');
    const href = await p.getAttribute('#see', 'href'), g = await ctx.newPage(); g.on('pageerror', e => errors.push(e.message)); await g.goto(href); if (out) await g.screenshot({ path: `${out}/${name}-4-give.png`, fullPage: true });
    await g.fill('#other', '1000'); assert.match(await g.textContent('#match'), /adds RM900, so Bruno gets RM1,900/); await g.fill('#other', '2'); assert.ok(await g.isDisabled('#pay')); await g.fill('#other', '40'); await g.click('#pay'); assert.match(await g.textContent('#thanks'), /RM40/);
    await g.goto(url + 'give.html#rubbish'); await g.reload(); assert.ok(await g.isVisible('#broken')); await g.close();
    for (const s of ['document.documentElement.scrollWidth<=innerWidth']) assert.ok(await p.evaluate(s), 'page scrolls sideways');
    await p.click('#sample'); assert.match(await p.textContent('#listnote'), /You removed 1 person, and they stay removed/); assert.equal(await p.getAttribute('#count', 'max'), '239');
    await p.click('#wipe'); await p.waitForLoadState(); assert.ok(await p.isHidden('#ranked'));
    await p.click('summary:has-text("Paste rows")'); await p.fill('#paste', 'hello'); await p.click('#usepaste'); assert.match(await p.textContent('#listerror'), /heading row/);
    await p.fill('#paste', 'Name\tPhone\tDate\tAmount\n<img src=x onerror=alert(1)>\t0123456789\t1/2/2026\tRM50\nMei\t\t99/2/2026\t5'); await p.click('#usepaste'); assert.match(await p.textContent('#toplist'), /<img/); assert.match(await p.textContent('#problems summary'), /1 row /); await ctx.close();
  }
  await b.close(); srv.close(); assert.deepEqual(errors, []); console.log('walk ok');
})().catch(e => { console.error(e); process.exit(1); });
