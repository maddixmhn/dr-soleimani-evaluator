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
test('Faran transports do not request the answer sheet and reject contaminated data',async()=>{
  assert.doesNotMatch(read('room/connect.mjs')+read('room/room.mjs'),/\.planted\s*\(/)
  const send=async()=>({ok:true,text:async()=>JSON.stringify({agents:[{planted:true}]})})
  await assert.rejects(api({url:'https://example.org'},send).view(),/answer sheet/)
  await assert.rejects(api({url:'https://example.org'},send).events(0),/answer sheet/)
  assert.doesNotMatch(mcp.toString(),/university_(weak|planted|answers)/)
})
test('release versions compare numerically and keep Android identity',()=>{
  assert.equal(newer('android-v1.10.0'),true)
  for(const tag of ['android-v1.6.0','v1.5.9','v2.0.0-beta','other'])assert.equal(newer(tag),false)
  assert.match(read('android/app/build.gradle'),/applicationId "org\.faran\.sievert"[\s\S]*versionCode 7[\s\S]*versionName "1.6.0"/)
  for(const f of ['desk.mjs','run.mjs','desk.css','archive.html']){
    for(const config of ['Dockerfile','copy-web.mjs','.vercelignore','.dockerignore'])assert.ok(read(config).includes(f))
  }
})
test('entry pages carry Perkan and the old home fragments still have destinations',()=>{
  for(const file of ['index.html','login.html','archive.html','dashboard.html','lab/index.html','lab/capacity.html','room/room.html','docs/article.html','docs/presentation.html','topology/index.html']){
    assert.match(read(file),/<title>[^<]*Perkan/i)
  }
  for(const id of ['tools','downloads']){
    assert.ok(read('desk.mjs').includes('#'+id))
    assert.ok(read('archive.html').includes('id="'+id+'"'))
  }
})
