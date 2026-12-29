import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {benches,position} from '../hall.mjs'
test('empty hall and one bench per agent for this set at this time',()=>{
 const r={id:'a',time:4,agent:'full'}, b={...r,agent:'basic',time:3}
 assert.deepEqual(benches(null,[]),[])
 assert.deepEqual(benches(r,[r,{...b,time:5},b,{...b,time:1},{...b,id:'b',agent:'other'}]),[r,b])
})
test('same belt and scanner, separate shelf and table',()=>{
 for(const t of [0,.5,1])assert.deepEqual(position(true,t),position(false,t))
 assert.deepEqual(position(true,2),[186,-84])
 assert.deepEqual(position(false,2),[104,21])
})
test('hall assets reach every distribution',()=>{
 const read=p=>readFileSync(p,'utf8')
 for(const file of ['hall.mjs','desk.mjs','run.mjs','desk.css','icon.svg','index.html','manifest.webmanifest','sw.js']){
   for(const config of ['Dockerfile','.vercelignore','.dockerignore','copy-web.mjs'])assert.ok(read(config).includes(file),config+' '+file)
   if(!['index.html','sw.js'].includes(file))assert.ok(read('sw.js').includes("'/"+file+"'"),file)
 }
 assert.ok(read('sw.js').includes('/topology/brand/Vazirmatn.woff2'))
 for(const config of ['Dockerfile','.vercelignore','.dockerignore','copy-web.mjs'])assert.ok(read(config).includes('topology/'))
})
