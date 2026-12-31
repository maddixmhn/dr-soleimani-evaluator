import test from 'node:test'
import assert from 'node:assert/strict'
import {summarize,grade,compare,packages,advisories} from '../measure/method.mjs'
import {probe,analyze} from '../measure/load.mjs'
import fs from 'node:fs'
import {execFile,execFileSync} from 'node:child_process'
import {promisify} from 'node:util'
import http from 'node:http'
import {resolve} from 'node:path'

test('discard warm-up, reject noise and overlapping intervals',()=>{
 function sample(values){
  const row=summarize([99999,...values],.25)
  return {...row,method:'test',grade:grade(row,[500,1500])}
 }
 const slow=sample(Array(9).fill(2000)),fast=sample(Array(9).fill(200))
 assert.equal(slow.grade,'C')
 assert.equal(compare(slow,fast),'better')
 assert.equal(compare(fast,slow),'worse')
 assert.equal(compare(fast,fast),'overlap')
 assert.equal(sample([1,1,1,1,1,1,1,1,500]).grade,null)
 assert.deepEqual(sample([101,102,103,104,105,106,107,108,109]).interval,[102,108])
})
test('remote gets a single HEAD without redirects',async()=>{
 let count=0
 const send=async(u,o)=>{count++;assert.equal(o.redirect,'error');assert.equal(o.method,'HEAD');return {ok:true}}
 await probe(new URL('https://example.org'),.25,send)
 await assert.rejects(probe(new URL('http://127.0.0.1.example.org'),.25,send))
 assert.equal(count,1)
 assert.equal(analyze(1,Array(9).fill(500),9,100,10,.25).inconsistent,true)
})
test('pinned packages of four ecosystems are read and asked in rounds',async()=>{
 const list=packages({'package-lock.json':JSON.stringify({packages:{'':{},'node_modules/a':{version:'1.0.0'},'node_modules/a/node_modules/@b/c':{version:'2.0.0'}}}),'requirements.txt':'django==4.0\nflask>=2\n','Cargo.lock':'name = "own"\nversion = "0.1.0"\n\nname = "time"\nversion = "0.1.0"\nsource = "registry"\n','go.mod':'require (\n\tgolang.org/x/net v0.1.0\n)'})
 assert.deepEqual(list.map(x=>x.join(' ')),['npm a 1.0.0','npm @b/c 2.0.0','PyPI django 4.0','crates.io time 0.1.0','Go golang.org/x/net 0.1.0'])
 const asked=[],send=async u=>{const q=new URL(u).searchParams;asked.push(q.get('affects'));return {ok:true,json:async()=>q.get('ecosystem')==='pip'?[{ghsa_id:'X-1',severity:'high',vulnerabilities:[{package:{ecosystem:'pip',name:'Django'}},{package:{ecosystem:'pip',name:'other'}}]}]:[]}}
 assert.deepEqual(await advisories([...list,['npm','a','3.0.0']],send),[{package:'django',version:'4.0',ids:['X-1'],severity:'high'}])
 assert.ok(!asked.some(x=>x.includes('a@1.0.0')&&x.includes('a@3.0.0')),'two versions of one package are asked apart')
 await assert.rejects(advisories(list,async()=>({ok:true,json:async()=>({})})),/incomplete/)
 await assert.rejects(advisories(list,async()=>({ok:false,status:403})),/403/)
})
test('broken and repaired npm projects',async t=>{
 // a small copy of the database on loopback, so the test needs no network
 const base=http.createServer((q,r)=>{r.end(JSON.stringify(q.url.includes('4.17.20')?[{ghsa_id:'GHSA-35jh-r3h4-6jhm',severity:'high',vulnerabilities:[{package:{ecosystem:'npm',name:'lodash'}}]}]:[]))}).listen(0,'127.0.0.1')
 await new Promise(r=>base.once('listening',r));t.after(()=>base.close())
 const reports=[]
 for(const bad of [true,false]){
  const cwd=fs.mkdtempSync(resolve('fixture-'))
  try{
   fs.writeFileSync(cwd+'/package.json',JSON.stringify({scripts:{test:bad?'sleep 3 && exit 1':'true'}}))
   fs.writeFileSync(cwd+'/package-lock.json',JSON.stringify({packages:{'':{},'node_modules/lodash':{version:bad?'4.17.20':'4.17.21'}}}))
   if(process.env.XRAY_IMAGE){
    for(const args of [['init','-q'],['add','.'],['commit','-qm','fixture']])execFileSync('git',args,{cwd,stdio:'ignore'})
   }
   await promisify(execFile)(process.execPath,[resolve('measure/xray.mjs'),'.'],{cwd,env:{...process.env,XRAY_ADVISORIES:`http://127.0.0.1:${base.address().port}/`}})
   const r=JSON.parse(fs.readFileSync(cwd+'/report.json'))
   reports.push(r.rows)
   assert.equal(r.rows.security.value,Number(bad))
   assert.ok(!fs.readFileSync(cwd+'/report.html','utf8').includes('src="examples.js"'))
   if(!process.env.XRAY_IMAGE)assert.equal(r.rows.speed,undefined)
  }finally{fs.rmSync(cwd,{recursive:true,force:true})}
 }
 for(const k of process.env.XRAY_IMAGE?['security','speed','faults']:['security'])assert.equal(compare(reports[0][k],reports[1][k]),'better')
})

import vm from 'node:vm'
test('dashboard renders both real examples and compares in both languages',()=>{
 const html=fs.readFileSync('docs/projects/index.html','utf8')
 const elements={},nodes=[]
 class Element{
  constructor(){nodes.push(this)}
  append(){}
  add(){}
  replaceChildren(){}
  querySelectorAll(){return []}
 }
 const document={documentElement:{},createElement:()=>new Element(),querySelector:s=>elements[s]??=new Element()}
 const context=vm.createContext({document,Option:Element})
 vm.runInContext(fs.readFileSync('docs/projects/examples.js','utf8'),context)
 vm.runInContext(html.split('<script>')[1].split('</script>')[0],context)
 assert.equal(vm.runInContext('reports.length',context),2)
 vm.runInContext('second=1;render()',context)
 assert.ok(nodes.some(x=>x.textContent==='No provable difference'))
 vm.runInContext('fa=true;render()',context)   // the sidebar sets the language
 assert.equal(document.documentElement.dir,'rtl')
 assert.ok(nodes.some(x=>x.textContent==='تفاوت اثبات نشد'))
})
