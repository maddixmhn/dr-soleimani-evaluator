const {parseHTML}=await import(process.env.LINKEDOM_PATH || 'linkedom')
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {window,document}=parseHTML(readFileSync('index.html','utf8'))
Object.assign(globalThis,{window,document,localStorage:{},location:{hash:''}})
window.HTMLElement.prototype.scrollIntoView=()=>{}
await import('../desk.mjs')
const $=id=>document.getElementById(id)
const select=(id,v)=>{for(const o of $(id).options)o.toggleAttribute('selected',o.value===v);$(id).onchange({target:$(id)})}
const start=()=>document.querySelector('form').onsubmit({preventDefault(){}})
for(const lang of ['en','fa']){
  assert.equal(document.documentElement.lang,lang)
  select('set','file')
  $('file').files=[{size:100,text:async()=>'[{"input":"6 * 5","target":"30"}]'}]
  $('source').value='fixture';$('license').value='MIT'
  select('agent','full')
  await start()
  assert.match($('report').textContent,/30/)
  select('agent','basic');await start()
  assert.equal(JSON.parse(localStorage.perkanRuns)[0].rows[0].pass,false)
  assert.ok($('prior'))
  for(const b of document.querySelectorAll('[data-os]')){b.click();assert.equal(document.querySelectorAll('[data-copy]').length,5)}
  const copied=[]
  Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>copied.push(text)}})
  for(const b of document.querySelectorAll('[data-copy]'))await b.onclick()
  assert.match(copied[0],/git clone/)
  assert.match(copied[4],/down --rmi local/)
  globalThis.fetch=async()=>({ok:true,json:async()=>[{tag_name:'android-v1.7.0',assets:[{name:'release.apk'}]}]})
  await $('update').onclick()
  assert.match($('release').innerHTML,/releases\/tag\/android-v1.7.0/)
  globalThis.fetch=async()=>({ok:false})
  await $('update').onclick()
  assert.equal($('release').querySelector('a'),null)
  $('lang').click()
}
console.log('DOM smoke passed')
