// Real clicks and keys: login, dashboard, archive. BASE=http://localhost:4821 PW=... CHROME=... node tests/library-browser.cjs [width] [out]
const {chromium}=require(process.env.PW||'playwright-core'),assert=require('node:assert')
const base=process.env.BASE,width=+(process.argv[2]||1300),out=process.argv[3]
;(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME})
  const page=await browser.newPage({viewport:{width,height:800}}),bad=[]
  page.on('pageerror',e=>bad.push(e.message))
  const shot=n=>out&&page.screenshot({path:`${out}-${n}.png`})
  const wide=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+page.url())
  await page.goto(base+(process.env.HOME_PAGE||'/desk/index.html'))
  await page.waitForURL(/login\.html/)
  await page.keyboard.type('admin');await page.keyboard.press('Tab');await page.keyboard.type('wrong');await page.keyboard.press('Enter')
  assert.match(await page.textContent('#feedback'),/Wrong/)
  await wide();await shot('1login')
  await page.fill('[name=password]','');await page.click('[name=password]');await page.keyboard.type('admin');await page.keyboard.press('Enter')
  await page.waitForURL(u=>!u.pathname.includes('login'))
  await page.click('a[href$="library/index.html"]')
  await page.waitForSelector('.cards button');await wide();await shot('2archive')
  const count=await page.locator('.cards button').count()
  for(let i=0;i<count;i++){
    const missing=[],watch=r=>{if(r.request().isNavigationRequest()&&r.status()>=400)missing.push(r.url())}
    page.on('response',watch)
    await page.locator('.cards button').nth(i).click()
    const src=await page.getAttribute('iframe','src')
    await page.waitForFunction(()=>{try{const f=document.querySelector('iframe');return (f.contentDocument.readyState==='complete'&&f.contentWindow.location.href!=='about:blank')}catch{return true}},null,{timeout:60000}).catch(()=>missing.push(src+' did not load'))
    const inside=page.frames().find(f=>f!==page.mainFrame()&&f.url().startsWith(base))
    assert(!inside||!inside.url().includes('login.html'),src+' asks for the login again')
    page.off('response',watch);assert.deepEqual(missing,[],src+' '+missing)
    if(i===1)await shot('3open')
    await page.locator('#viewer button').click();await page.waitForSelector('.cards button')
  }
  for(const url of await page.locator('.cards a').evaluateAll(all=>all.map(a=>a.href)))assert.equal((await page.request.get(url)).status(),200,url)
  await page.click('#lang');assert.equal(await page.getAttribute('html','dir'),'rtl');await wide();await shot('4fa')
  await page.goto(base+'/login.html#//example.com');await page.fill('[name=username]','admin');await page.fill('[name=password]','admin');await page.click('.start')
  await page.waitForURL(u=>!u.pathname.includes('login'));assert(page.url().startsWith(base),'login must not lead to another site')
  assert.deepEqual(bad,[])
  console.log('ok',base,width,count,'entries');await browser.close()
})().catch(e=>{console.error(e.message);process.exit(1)})
