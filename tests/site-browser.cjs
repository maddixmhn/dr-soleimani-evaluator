// The whole site as a visitor sees it: login, every page of the sidebar, both languages.
// BASE=http://localhost:4881 PW=... CHROME=... node tests/site-browser.cjs [width]
const { chromium } = require(process.env.PW || 'playwright-core'), assert = require('node:assert/strict')
const base = process.env.BASE, width = +(process.argv[2] || 1300)
;(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME })
  const ctx = await browser.newContext({ viewport: { width, height: 820 }, reducedMotion: 'reduce' }), page = await ctx.newPage()
  await page.goto(base + '/start/'); await page.waitForURL(/login/)
  await page.fill('[name=username]', 'admin'); await page.fill('[name=password]', 'wrong'); await page.keyboard.press('Enter')
  assert.match(await page.textContent('#feedback'), /Wrong/)
  await page.fill('[name=password]', 'admin'); await page.keyboard.press('Enter'); await page.waitForURL(/\/start\//)
  const phone = width < 861
  if (phone) { assert.equal(await page.locator('#side').isVisible(), false); await page.click('#uiMenu'); await page.waitForFunction(() => document.querySelector('#side').getBoundingClientRect().left === 0) }
  await page.click('#side a[href^="/docs/article"]'); await page.waitForURL(/article/)
  for (const lang of ['en', 'fa']) {
    if (await page.getAttribute('html', 'data-ui') !== lang) { if (phone) await page.click('#uiMenu'); await page.click('#uiLang'); await page.waitForFunction(l => document.documentElement.dataset.ui === l, lang) }
    const urls = await page.locator('#side nav a').evaluateAll(a => a.map(x => x.getAttribute('href')))
    assert.ok(urls.length > 10)
    await Promise.all(urls.map(async url => {
      const p = await ctx.newPage(), bad = []
      p.on('pageerror', e => bad.push(e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base) && !r.url().includes('/api/')) bad.push(r.status() + ' ' + r.url()) })
      await p.goto(base + url, { waitUntil: 'load' }); await p.waitForSelector('#side nav a', { state: 'attached' }); await p.waitForTimeout(700)
      const seen = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, here: document.querySelectorAll('#side [aria-current]').length, heads: document.querySelectorAll('body > header, main > header').length, h1: document.querySelectorAll('h1').length, lang: document.documentElement.lang, text: document.body.innerText.length }))
      assert.deepEqual(bad, [], url); assert.ok(seen.over <= 1, url + ' scrolls sideways by ' + seen.over); assert.equal(seen.here, 1, url + ' is not marked in the sidebar'); assert.equal(seen.heads, 0, url + ' has a header of its own'); assert.equal(seen.lang, lang, url)
      const links = await p.locator('body a[href^="/"]').evaluateAll(a => [...new Set(a.map(x => x.getAttribute('href').split('#')[0]))])
      for (const l of links) { const r = await ctx.request.get(base + l); assert.ok(r.ok(), url + ' links to ' + l + ' (' + r.status() + ')') }
      await p.close()
    }))
    console.log('ok', width, lang, urls.length, 'pages')
  }
  if (phone) await page.click('#uiMenu'); await page.click('#uiOut'); await page.waitForURL(/login/); await page.goto(base + '/lab/'); await page.waitForURL(/login/)
  await browser.close(); console.log('ok', width, 'login and logout')
})().catch(e => { console.error(e.message.slice(0, 600)); process.exit(1) })
