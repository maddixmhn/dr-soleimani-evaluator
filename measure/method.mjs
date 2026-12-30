export function summarize([warm,...runs],limit){
 if(runs.length!==9 || !runs.every(x=>Number.isFinite(x)&&x>0)) throw Error('Invalid trials')
 const sorted=runs.toSorted((a,b)=>a-b)
 const mean=runs.reduce((a,b)=>a+b)/9
 const cv=Math.sqrt(runs.reduce((s,x)=>s+(x-mean)**2,0)/8)/mean
 return {warm,runs,cv,noisy:cv>limit,value:sorted[4],interval:[sorted[1],sorted[7]]}
}
export function grade(row,[a,b]){
 if(!row||row.noisy)return null
 return row.value<=a?'A':row.value<=b?'B':'C'
}
export function compare(a,b){
 if(!a?.grade||!b?.grade||a.method!==b.method)return 'unknown'
 return b.interval[1]<a.interval[0]?'better':b.interval[0]>a.interval[1]?'worse':'overlap'
}
// Pinned packages of the common lock files, as [ecosystem, name, version].
export function packages(files){
 const out=new Map(),add=(e,n,v)=>n&&v&&out.set(e+n+'@'+v,[e,n,v])
 for(const [file,text] of Object.entries(files)){
  if(file==='package-lock.json'){
   const lock=JSON.parse(text)
   for(const [path,p] of Object.entries(lock.packages||{}))if(path.includes('node_modules/')&&!p.link)add('npm',p.name||path.split('node_modules/').pop(),p.version)
  }
  if(file==='requirements.txt')for(const m of text.matchAll(/^([\w.-]+)(?:\[[^\]]*\])?==([\w.!+-]+)/gm))add('PyPI',m[1],m[2])
  if(file==='Cargo.lock')for(const m of text.matchAll(/name = "([^"]+)"\nversion = "([^"]+)"\nsource = /g))add('crates.io',m[1],m[2])
  if(file==='go.mod')for(const m of text.matchAll(/^\s*(?:require )?([\w.-]+\.[\w./-]+) v([\w.+-]+)/gm))add('Go',m[1],m[2])
 }
 return [...out.values()]
}
// Asks GitHub's open advisory database which of them have a published vulnerability. Only package names and versions leave the machine.
export async function advisories(list,send=fetch,url='https://api.github.com/advisories'){
 const kinds={npm:'npm',PyPI:'pip','crates.io':'rust',Go:'go'},found=[]
 for(const [ecosystem,kind] of Object.entries(kinds)){
  // An answer names packages, not versions, so two versions of one package never share a question.
  const rounds=[]
  for(const p of list.filter(x=>x[0]===ecosystem)){
   const free=rounds.find(r=>r.size<60&&!r.has(p[1].toLowerCase()))
   if(free)free.set(p[1].toLowerCase(),p);else rounds.push(new Map([[p[1].toLowerCase(),p]]))
  }
  for(const round of rounds){
   const hits=new Map(),affects=[...round.values()].map(p=>p[1]+'@'+p[2]).join(',')
   for(let page=url+'?'+new URLSearchParams({ecosystem:kind,type:'reviewed',per_page:'100',affects});page;){
    const r=await send(page,{redirect:'error',signal:AbortSignal.timeout(30000),headers:{accept:'application/vnd.github+json'}})
    if(!r.ok)throw Error('Advisories '+r.status)
    const answer=await r.json()
    if(!Array.isArray(answer))throw Error('Advisories answer incomplete')
    for(const a of answer)for(const v of a.vulnerabilities||[]){
     const key=v.package?.name?.toLowerCase()
     if(v.package?.ecosystem===kind&&round.has(key))hits.set(key,(hits.get(key)||new Map()).set(a.ghsa_id,a.severity))
    }
    page=r.headers?.get('link')?.match(/<([^>]+)>; rel="next"/)?.[1]
    if(page&&!page.startsWith(url))throw Error('Advisories answer incomplete')
   }
   for(const [key,ids] of hits)found.push({package:round.get(key)[1],version:round.get(key)[2],ids:[...ids.keys()],severity:['critical','high','medium','low'].find(x=>[...ids.values()].includes(x))||'unknown'})
  }
 }
 return found
}
