import {summarize} from './method.mjs'
export function analyze(rate,times,elapsed,samples,occupied,limit){
 const throughput=times.length/elapsed
 const mean=times.reduce((a,b)=>a+b)/times.length/1000
 const utilization=occupied/samples
 const little=throughput*mean
 return {rate,elapsed,samples,occupied,throughput,clientUtilization:utilization,little,
  inconsistent:Math.abs(little-utilization)>.1,...summarize([times.warm,...times],limit)}
}
export async function probe(url,limit,send=fetch){
 const local=['127.0.0.1','[::1]'].includes(url.hostname)
 if(url.username||url.password||url.search||url.hash||!(url.protocol==='https:'||local&&url.protocol==='http:'))throw Error('Invalid target')
 let busy=false
 async function head(){
  const start=performance.now()
  busy=true
  try{
   const r=await send(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(3000)})
   if(!r.ok)throw Error('HTTP failure')
   return performance.now()-start
  }finally{busy=false}
 }
 if(!local)return {singleMs:await head()}
 const steps=[]
 for(const rate of [1,2,4]){
  const times=[]
  times.warm=await head()
  let samples=0,occupied=0
  const tick=setInterval(()=>{samples++;if(busy)occupied++},7)
  const start=performance.now()
  try{
   for(let i=0;i<9;i++){
    const before=performance.now()
    times.push(await head())
    await new Promise(done=>setTimeout(done,Math.max(0,1000/rate-performance.now()+before)))
   }
  }finally{clearInterval(tick)}
  steps.push(analyze(rate,times,(performance.now()-start)/1000,samples,occupied,limit))
 }
 const knee=steps.find((s,i)=>i&&!s.noisy&&!steps[i-1].noisy&&s.throughput<1.2*steps[i-1].throughput&&s.value>1.5*steps[i-1].value)
 const last=steps.at(-1)
 return {steps,knee:knee?.rate??null,load:{...last,noisy:last.noisy||last.inconsistent,method:'HEAD 4/s'}}
}
