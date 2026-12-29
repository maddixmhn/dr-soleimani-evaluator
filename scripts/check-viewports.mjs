// With an existing Playwright installation, pass a local Perkan URL as the first argument.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const url=new URL(process.argv[2])
assert.ok(['localhost','127.0.0.1'].includes(url.hostname))
const browser=await chromium.launch()
try{
  for(const width of [1300,390]) for(const lang of ['en','fa']){
    const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.name))
    await page.goto(url.href)
    if(lang==='fa')await page.click('#lang')
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='fa'?'rtl':'ltr')
    await page.selectOption('#set','file')
    await page.setInputFiles('#file',{name:'cases.json',mimeType:'application/json',buffer:Buffer.from('[{"input":"18 / 3","target":"6"}]')})
    await page.fill('#source','Perkan demo')
    await page.fill('#license','MIT')
    await page.click('.start')
    await page.waitForSelector('#past')
    await page.selectOption('#agent','basic')
    await page.click('.start')
    await page.waitForSelector('#prior')
    await page.waitForSelector('.start:enabled')
    await page.click('#review')
    for(const os of ['Windows','Linux','macOS']){
      await page.getByRole('button',{name:os,exact:true}).click()
      assert.equal(await page.locator('[data-copy]').count(),5)
    }
    await page.evaluate(()=>window.scrollTo(0,0))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.screenshot({path:`perkan-${lang}-${width}.png`,fullPage:true})
    assert.deepEqual(errors,[])
    await page.close()
  }
}finally{await browser.close()}
