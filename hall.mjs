export function benches(r,history){
  if(!r)return []
  const seen=new Set()
  return [r,...history].filter(h=>{
    if(h.id!==r.id||h.time>r.time||seen.has(h.agent))return false
    seen.add(h.agent)
    return true
  })
}

export function position(pass,t){
  if(t<.6)return [-235+285*t,12]
  if(t<1)return [-64+300*(t-.6),12]
  const u=Math.min(1,(t-1)*2)
  return pass?[56+130*u,12-96*u-46*Math.sin(Math.PI*u)]:[56+48*u,12+9*u]
}

export function hall(canvas){
  const c=canvas.getContext('2d'), shell=document.createElement('canvas')
  let paused=matchMedia('(prefers-reduced-motion: reduce)').matches
  let runs=[],frame,last,elapsed=0,live=false,w,h,slots=[]
  function path(g,points,color,fill,width=1){
    g.beginPath()
    for(const p of points)g.lineTo(...p)
    if(fill){g.closePath();g.fillStyle=fill;g.fill()}
    g.strokeStyle=color;g.lineWidth=width;g.stroke()
  }
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight
    if(!w||!h)return
    const d=Math.min(devicePixelRatio,2)
    shell.width=canvas.width=w*d;shell.height=canvas.height=h*d
    const g=shell.getContext('2d')
    g.scale(d,d)
    const x=w/2,y=h*.42
    g.fillStyle='black';g.fillRect(0,0,w,h)
    const glow=g.createRadialGradient(x,y,0,x,y,Math.max(w,h)*.6)
    glow.addColorStop(0,runs.length?'#242424':'#141414');glow.addColorStop(1,'#000')
    g.fillStyle=glow;g.fillRect(0,0,w,h)
    // Project the roof trusses, columns and tiled floor toward one vanishing point.
    for(let i=-16;i<=16;i++){
      for(const edge of [0,h]){
        const end=x+i*w/8
        path(g,[[x+(end-x)*.24,y+(edge-y)*.24],[end,edge]],'#222')
      }
    }
    for(let z=.24;z<1.2;z*=1.24){
      const a=x*(1-z),b=w-a,top=y*(1-z),bottom=y+(h-y)*z
      path(g,[[a,bottom],[a,top],[b,top],[b,bottom],[a,bottom]],'#303030')
      for(const X of [a,b]){
        g.fillStyle='#111';g.fillRect(X-3*z,top,6*z,bottom-top)
        path(g,[[X,top+h*z*.19],[X+Math.sign(x-X)*w*z*.1,top]],'#383838',null,2)
      }
      for(let j=0;j<20;j++){
        const X=a+j*w*z/20
        path(g,[[X,top],[X+w*z/40,top+12*z],[X+w*z/20,top]],'#292929')
      }
    }
    const cols=innerWidth<650?1:Math.min(2,runs.length||1), rows=Math.ceil((runs.length||1)/cols)
    slots=Array.from({length:runs.length||1},(_,i)=>[w/cols*(i%cols+.5),h/rows*(Math.floor(i/cols)+.52),Math.min(w/cols/540,h/rows/330,1.75)])
    paint()
  }
  function station(r){
    const line=(p,f,s='#777',b)=>path(c,p,s,f,b)
    const box=(x,y,w,h,f='#111',s='#777')=>line([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],f,s)
    const disc=(x,y,a,f,s)=>{c.beginPath();c.arc(x,y,a,0,Math.PI*2);c.fillStyle=f;c.fill();c.strokeStyle=s;c.stroke()}
    if(!r)c.globalAlpha=.32
    // Shelf and recessed work surface
    for(const x of [154,224])box(x,-111,4,162,'#080808','#555')
    for(const y of [-86,-52,-18])box(145,y,92,5)
    for(const x of [-213,-93,119])box(x,28,8,47)
    line([[-143,-6],[114,-6],[143,34],[-169,34]],'#191919')
    box(-169,34,312,8)
    line([[-245,0],[-52,0],[-65,25],[-258,25]],'#101010')
    box(-258,25,193,10)
    for(let i=0;i<17;i++){
      const x=-251+i*11
      disc(x,30,3,'#222','#666')
      line([[x,24],[x+11,1]],null,'#444')
    }
    if(!r)return
    const fails=r.rows.some(a=>!a.pass)
    const light=fails?'#fff':'#999'
    const beam=c.createLinearGradient(0,-123,0,34)
    beam.addColorStop(0,fails?'#ffffff30':'#ffffff15');beam.addColorStop(1,'#ffffff00')
    line([[-56,-122],[55,-122],[138,37],[-138,37]],beam,'transparent')
    for(const x of [-43,43])line([[x,-166],[x,-125]],null,'#666')
    box(-56,-127,112,5,light,light)
    // Seated evaluator, articulated arms and scanner
    box(-36,-55,62,49,'#090909')
    line([[-32,1],[-28,-39],[-13,-46],[9,-46],[24,-38],[31,1]],'#303030','#aaa')
    disc(-3,-65,20,'#191919','#bbb')
    box(-21,-71,36,13,'#050505')
    for(const x of [-10,2])box(x,-66,5,2,'#aaa')
    for(const side of [-1,1]){
      const arm=[[side*24,-32],[side*39,-6],[side*16,6]]
      line(arm,null,'#999',12);line(arm,null,'#222',9)
      disc(side*39,-6,5,'#111','#aaa')
    }
    box(43,-36,37,37,'#080808')
    box(37,-32,37,57,'#161616')
    box(43,-22,25,47,'#030303')
    box(43,-29,25,2,light)
    let good=0,bad=0
    r.rows.forEach((row,i)=>{
      const t=live&&!paused?Math.max(0,i===r.rows.length-1?elapsed/400:2):2
      if(!t&&i)return
      let [x,y]=position(row.pass,t)
      if(t>=1.5){
        const n=row.pass?good++:bad++
        x=row.pass?153+n%10*8:84+n%10*5
        y=row.pass?-88+34*(Math.floor(n/10)%3)-Math.floor(n/30)*6:25-Math.floor(n/10)*4
      }
      const alarm=!row.pass&&t>=1
      if(alarm){c.shadowColor='#fff';c.shadowBlur=10}
      box(x-5,y-10,10,12,alarm?'white':'#444',alarm?'white':'#999')
      c.shadowBlur=0
      if(alarm)line([[x-3,y-7],[x+3,y-1],[x,y-4],[x+3,y-7],[x-3,y-1]],null,'black')
      else if(t>=1)line([[x-3,y-4],[x-1,y-2],[x+3,y-7]],null,'#ddd')
    })
  }
  function paint(){
    if(!w||!h)return
    c.drawImage(shell,0,0)
    slots.forEach(([x,y,s],i)=>{
      c.save();c.scale(canvas.width/w,canvas.height/h);c.translate(x,y);c.scale(s,s)
      station(runs[i]);c.restore()
    })
  }
  function tick(now){
    if(last)elapsed+=Math.min(50,now-last)
    last=now;paint()
    if(elapsed<600)frame=requestAnimationFrame(tick)
  }
  function schedule(){
    cancelAnimationFrame(frame);last=null
    if(live&&!paused&&!document.hidden)frame=requestAnimationFrame(tick)
  }
  document.addEventListener('visibilitychange',schedule)
  new ResizeObserver(resize).observe(canvas)
  return {
    get paused(){return paused},
    toggle(){paused=!paused;schedule()},
    show(list,running=false){
      runs=list;live=running;elapsed=0
      resize();schedule()
    },
    refresh(){elapsed=0;if(paused)paint();else schedule()}
  }
}
