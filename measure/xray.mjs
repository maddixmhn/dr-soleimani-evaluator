import fs from 'node:fs'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {join,resolve} from 'node:path'
import {grade,summarize,packages,advisories} from './method.mjs'
import {probe} from './load.mjs'
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8')
const limits=JSON.parse(read('limits.json'))
const target=process.argv[2]
if(!target)throw Error('Expected folder or URL')
if(['report.json','report.html'].some(f=>fs.existsSync(f)))throw Error('Choose an empty output directory')
const date=new Date().toISOString()
const report={schema:'xray/1',date,limits,rows:{},raw:{node:process.version}}
const {rows,raw}=report
function point(value,method){return {value,method,interval:[value,value]}}
const git='/usr/bin/git'
const digest=data=>createHash('sha256').update(data).digest('hex')
const pin=process.env.XRAY_GIT_SHA||'b34c480a805c0d672b21edcf4bd7fca53005f60ac3431c7a5ff747ae6e75c38d'
let checkout
const remote=/^https:\/\//.test(target)
let root=resolve(target)
const env={PATH:'/usr/bin:/bin',HOME:'/dev/null',GIT_CONFIG_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_ALLOW_PROTOCOL:'https'}
function run(args,cwd=root){
 const r=spawnSync(git,['-c','core.hooksPath=/dev/null','-c','core.fsmonitor=false','-c','http.followRedirects=false',...args],{cwd,env,timeout:60000,maxBuffer:32<<20})
 if(r.status!==0)throw Error('Git unavailable')
 return r.stdout
}
function history(){
 if(!fs.existsSync(join(root,'.git')))return
 const log=run(['log','--no-show-signature','--format=%ct','-10000','HEAD']).toString().trim().split('\n').map(Number)
 if(!log.every(Number.isSafeInteger))return
 raw.timestamps=log
 raw.revision=run(['rev-parse','HEAD']).toString().trim()
 const days=log.map(t=>(Date.parse(date)/1000-t)/86400)
 raw.commits30=days.filter(x=>x>=0&&x<30).length
 if(days[0]>=0)rows.upkeep=point(Math.floor(days[0]),'git log --format=%ct -10000 HEAD')
}
function trials(){
 const image=process.env.XRAY_IMAGE
 if(process.platform!=='linux'||process.env.GITHUB_ACTIONS!=='true'||!/^node@sha256:[a-f0-9]{64}$/.test(image))return
 const input=run(['archive','--format=tar','HEAD'])
 const args=['run','--rm','-i','--network=none','--cap-drop=ALL','--security-opt=no-new-privileges','--memory=512m','--cpus=1','--pids-limit=64','--read-only','--tmpfs','/tmp:size=128m,mode=1777','--user','1000:1000','-e','HOME=/tmp','-w','/tmp',image,'sh','-c','mkdir src && cd src && tar xf - || exit 125; timeout -k 2 20 npm test']
 raw.command=['docker',...args]
 raw.exit=[]
 const times=[]
 for(let i=0;i<10;i++){
  const start=performance.now()
  const r=spawnSync('docker',args,{input,stdio:['pipe','ignore','ignore'],timeout:35000})
  if(r.error||![0,1].includes(r.status))return
  raw.exit.push(r.status)
  times.push(performance.now()-start)
 }
 rows.faults=point(raw.exit.slice(1).reduce((a,b)=>a+b),'npm test failures / 9')
 rows.speed={method:'docker npm test ms',...summarize(times,limits.cv)}
}
if(/^https?:/.test(target)&&!target.endsWith('.git')){
 raw.command='HEAD'
 try{Object.assign(raw,await probe(new URL(target),limits.cv));rows.load=raw.load;delete raw.load}
 catch{raw.failed=true}
}else{
 try{
  if(digest(fs.readFileSync(git))!==pin)throw Error()
  raw.gitSHA=pin
  raw.git=run(['--version'],process.cwd()).toString().trim()
  if(remote){
   if(!/^https:\/\/[a-zA-Z0-9.-]+\/[\w./-]+\.git$/.test(target))throw Error()
   root=checkout=fs.mkdtempSync('./xray-')
   root=resolve(root)
   run(['clone','--quiet','--',target,root],process.cwd())
  }
  history()
  if(fs.existsSync(join(root,'package.json')))trials()
 }catch{raw.gitUnavailable=true}
 if(!remote&&!fs.statSync(root).isDirectory())throw Error('Expected directory')
 const files={}
 for(const name of ['package-lock.json','requirements.txt','Cargo.lock','go.mod'])try{
  const file=join(root,name),stat=fs.lstatSync(file)
  if(stat.isFile()&&stat.size<32<<20)files[name]=fs.readFileSync(file,'utf8')
 }catch{}
 // XRAY_OFFLINE keeps even the package names on this machine; XRAY_ADVISORIES may point to a copy of the database on loopback.
 if(Object.keys(files).length&&!process.env.XRAY_OFFLINE)try{
  const list=packages(files),local=process.env.XRAY_ADVISORIES
  if(local&&!/^http:\/\/127\.0\.0\.1:\d+\//.test(local))throw Error()
  raw.packages=list.length
  raw.lockFiles=Object.keys(files)
  if(list.length){raw.advisories=await advisories(list,fetch,local||undefined);rows.security=point(raw.advisories.length,'vulnerable packages / GitHub advisories')}
 }catch{raw.advisoriesUnavailable=true}
}
if(checkout)fs.rmSync(checkout,{recursive:true,force:true})
for(const [key,row] of Object.entries(rows))if(row)row.grade=grade(row,limits[key])
const data=JSON.stringify(report,null,2)
const html=read('../docs/projects/index.html').replace('<script src="examples.js"></script>','').replace('/*reports*/',()=>data.replaceAll('<','\\u003c'))
for(const [file,body] of [['report.json',data],['report.html',html]])fs.writeFileSync(file,body,{flag:'wx'})
