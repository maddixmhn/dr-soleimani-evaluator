const {parseHTML}=await import(process.env.LINKEDOM_PATH || 'linkedom')
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {window,document}=parseHTML(readFileSync('index.html','utf8'))
Object.assign(globalThis,{window,document,localStorage:{},location:{hash:''}})
window.HTMLElement.prototype.scrollIntoView=()=>{}
let strokes=0
const noop=()=>{}
Object.defineProperties(window.HTMLCanvasElement.prototype,{clientWidth:{get:()=>390},clientHeight:{get:()=>440}})
globalThis.innerWidth=390
const ctx=new Proxy({stroke:()=>strokes++,createRadialGradient:()=>({addColorStop:noop}),createLinearGradient:()=>({addColorStop:noop})},{get:(obj,key)=>obj[key]||noop})
Object.assign(globalThis,{devicePixelRatio:1,matchMedia:()=>({matches:true}),cancelAnimationFrame:noop,ResizeObserver:class{observe(){}}})
window.HTMLCanvasElement.prototype.getContext=()=>ctx
window.HTMLElement.prototype.showModal=function(){this.open=true}
window.HTMLElement.prototype.close=function(){this.open=false}
await import('../desk.mjs')
const $=id=>document.getElementById(id)
const select=(id,v)=>{for(const o of $(id).options)o.toggleAttribute('selected',o.value===v);$(id).onchange({target:$(id)})}
const start=()=>document.querySelector('form').onsubmit({preventDefault(){}})
for(const lang of ['en','fa']){
  assert.equal(document.documentElement.lang,lang)
  if(lang==='en')assert.equal(document.querySelectorAll('[data-seat]').length,0)
  $('launch').click()
  assert.ok($('drawer').open)
  const pause=$('pause').textContent
  $('pause').click()
  assert.notEqual($('pause').textContent,pause)
  $('pause').click()
  select('set','file')
  $('file').files=[{size:100,text:async()=>'[{"input":"6 * 5","target":"30"}]'}]
  $('source').value='fixture';$('license').value='MIT'
  select('agent','full')
  await start()
  $('table').click()
  assert.match($('report').textContent,/30/)
  select('agent','basic');await start()
  assert.equal(JSON.parse(localStorage.perkanRuns)[0].rows[0].pass,false)
  document.querySelector('.alarm').click()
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
  select('set','inspect')
  await start()
  document.querySelector('.alarm').click()
  assert.equal(document.querySelectorAll('tbody tr').length,1)
  $('next').click()
  assert.match($('report').textContent,/7 \* 9/)
  $('prev').click()
  assert.match($('report').textContent,/18 \+ 24/)
  $('table').click()
  assert.equal(document.querySelectorAll('tbody tr').length,4)
  assert.ok(strokes>0)
  $('lang').click()
}
console.log('DOM smoke passed')
