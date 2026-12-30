const fs=require('node:fs')
fs.mkdirSync('.proof',{recursive:true})
const examples=require('node:vm').runInNewContext(fs.readFileSync('docs/projects/examples.js','utf8')+';examples')
fs.writeFileSync('.proof/import.json',JSON.stringify(examples[0]))
const {chromium}=require(process.env.PW)
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
try{
const page=await browser.newPage()
page.setDefaultTimeout(3000)
await page.goto('file://'+process.cwd()+'/docs/projects/index.html')
for(const width of [1300,390]){
await page.setViewportSize({width,height:900})
await page.locator('select').last().selectOption('1')
for(const lang of ['en','fa']){
if(await page.locator('html').getAttribute('lang')!==lang)await page.click('button')
await page.locator('summary').first().click()
await page.locator('summary').first().click()
if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('overflow')
await page.screenshot({path:'.proof/'+width+lang+'.png'})
}}
await page.setInputFiles('input','.proof/import.json')
await page.waitForFunction(()=>document.querySelectorAll('option').length===7)
}finally{await browser.close()}
})()
