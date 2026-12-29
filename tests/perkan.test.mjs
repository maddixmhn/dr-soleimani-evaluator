import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parse,examples,runCase,agreement,newer,compare,mark} from '../run.mjs'
import {api,mcp} from '../room/connect.mjs'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')

test('import both demo files, execute without a provider and compare regressions',async()=>{
  for(const [format,data] of Object.entries(examples)){
    const set=parse(JSON.stringify(data))
    assert.equal(set.format,format)
    const run=agent=>Promise.all(set.cases.map(item=>runCase(item,agent,'',assert.fail)))
    const rows=await run('full')
    assert.ok(rows.every(r=>r.pass&&r.marks[0]))
    assert.deepEqual(compare(await run('basic'),{rows}),format==='inspect'?[2,3]:[2])
  }
})
test('Inspect JSONL and promptfoo multi-rule template preserve reasons',()=>{
  assert.equal(parse('{"input":"a","target":"b"}\n{"input":"c","target":"d"}').cases.length,2)
  const [item]=parse(JSON.stringify({prompts:['Say {{ x }}'],tests:[{vars:{x:'hello'},assert:[{type:'contains',value:'Hello'},{type:'icontains',value:'Hello'}]}]})).cases
  assert.equal(item.input,'Say hello')
  assert.deepEqual(mark('hello',item.rules),[false,true])
})
test('reject unsupported grading, malformed or oversized inputs',()=>{
  for(const v of [[],{vars:{x:'a'},assert:[{type:'javascript',value:'true'}]}, {input:'abc'},Array(101).fill({input:'a',target:'b'}),{...examples.promptfoo,defaultTest:{assert:[]}}])assert.throws(()=>parse(JSON.stringify(v)))
})
test('judge cannot change a rule and missing decisions do not count as human agreement',async()=>{
  const [item]=parse(JSON.stringify(examples.inspect)).cases
  const row=await runCase(item,'full','judge',async()=> 'FAIL')
  assert.equal(row.pass,true)
  assert.equal(row.judge,false)
  assert.equal(agreement([row]),null)
  const failed=await runCase(item,'full','judge',async()=>{throw Error()})
  assert.equal(failed.pass,true)
  const result=agreement([{...row,human:false},{...failed,human:true}])
  assert.equal(result.n,1)
  assert.ok(result.low<0.21&&result.high>0.99)
})
test('FaranLMS transports do not request the answer sheet and reject contaminated data',async()=>{
  assert.doesNotMatch(read('room/connect.mjs')+read('room/room.mjs'),/\.planted\s*\(/)
  const send=async()=>({ok:true,text:async()=>JSON.stringify({agents:[{planted:true}]})})
  await assert.rejects(api({url:'https://example.org'},send).view(),/answer sheet/)
  await assert.rejects(api({url:'https://example.org'},send).events(0),/answer sheet/)
  assert.doesNotMatch(mcp.toString(),/university_(weak|planted|answers)/)
})
test('release versions compare numerically and keep Android identity',()=>{
  assert.equal(newer('android-v1.10.0'),true)
  for(const tag of ['android-v1.6.0','android-v1.7.0','v1.5.9','v2.0.0-beta','other'])assert.equal(newer(tag),false)
  assert.match(read('android/app/build.gradle'),/applicationId "org\.faran\.sievert"[\s\S]*versionCode 8[\s\S]*versionName "1.7.0"/)
  for(const f of ['desk.mjs','run.mjs','desk.css','archive.html']){
    for(const config of ['Dockerfile','copy-web.mjs','.vercelignore','.dockerignore'])assert.ok(read(config).includes(f))
  }
})
test('entry pages carry X-RAY and the old home fragments still have destinations',()=>{
  for(const file of ['index.html','login.html','archive.html','dashboard.html','lab/index.html','lab/capacity.html','room/room.html','docs/article.html','docs/presentation.html','topology/index.html']){
    assert.match(read(file),/<title>[^<]*X-RAY/i)
  }
  for(const id of ['tools','downloads']){
    assert.ok(read('desk.mjs').includes('#'+id))
    assert.ok(read('archive.html').includes('id="'+id+'"'))
  }
})

test('legacy saved demo opens without changing imported sources or storage',async()=>{
  const {savedRuns}=await import('../run.mjs')
  const rows=[{pass:true,input:'1 + 1',output:'2'}]
  const storage={perkanRuns:JSON.stringify([{demo:true,source:'Perkan',rows},{demo:false,source:'Perkan',rows}])}
  const [demo,file]=savedRuns(storage)
  assert.deepEqual(demo,{demo:true,source:'X-RAY',rows})
  assert.equal(file.source,'Perkan')
  assert.match(storage.perkanRuns,/Perkan/)
})

test('public pages and app labels use the current brands',()=>{
  for(const file of ['index.html','archive.html','dashboard.html','login.html','lab/index.html','lab/capacity.html','room/room.html','docs/article.html','docs/presentation.html','docs/seminar.html','docs/semester-web.html','topology/index.html','topology/view.html','topology/term-review.html','topology/campus-sources.html']){
    const html=read(file)
    assert.match(html,/<title>[^<]*X-RAY/)
    assert.match(html,/rel="icon"/)
    assert.doesNotMatch(html.replace(/(?:href|value|src)="[^"]*"|https?:\/\/[^\s"']+/g,''),/perkan|sievert|پرکان|سیورت|\bFaran\b|فاران/,file)
  }
  for(const file of ['desk.mjs','room/room.mjs','README.md','README.fa.md','manifest.webmanifest','studio-menu.json','capacitor.config.json','android/app/src/main/res/values/strings.xml','package.json']){
    const copy=read(file).replace(/https?:\/\/[^\s"']+|github\.com\/maddixmhn\/sievert|faran-web|faran-event-schema|sievert-eval\.vercel\.app|org\.faran\.sievert|project=sievert|sievert\/v1|perkan-week-|perkanRuns|perkan(?=[/\\])|want === '(perkan|sievert)'|value = 'sievert'| perkan'/g,'')
    assert.doesNotMatch(copy,/perkan|sievert|پرکان|سیورت|\bFaran\b|فاران/,file)
  }
  assert.equal(JSON.parse(read('capacitor.config.json')).appName,'X-RAY')
  assert.equal(JSON.parse(read('manifest.webmanifest')).short_name,'X-RAY')
  assert.equal(read('icon.svg'),read('topology/favicon.svg'))
})
