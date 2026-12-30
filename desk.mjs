import {hall,benches} from './hall.mjs'
import {formats,examples,parse,runCase,agreement,compare,newer,savedRuns} from './run.mjs'
const $=id=>document.getElementById(id)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
if(['#tools','#downloads'].includes(location.hash))location.replace('archive.html'+location.hash)
let fa=false,history=[],busy=false,active=null,prior=0,uploaded,selection='inspect',agent='full',modelName='',judge='',warning=''
try{
  fa=localStorage.lang==='fa'
  history=savedRuns(localStorage)
  active=history[0]
}catch{}
const t=(a,b)=>fa?b:a
const num=n=>n.toLocaleString(fa?'fa-IR':'en-US')
const date=d=>new Date(d).toLocaleString(fa?'fa-IR':'en-US')
const option=(v,label,current)=>`<option value="${esc(v)}" ${v===current?'selected':''}>${esc(label)}</option>`
const label=a=>a==='full'?t('Calculator','ماشین حساب'):a==='basic'?t('Add and subtract','جمع و تفریق'):a
const score=r=>num(r.rows.filter(c=>c.pass).length)+' / '+num(r.rows.length)
const verdict=b=>b===true?t('Pass','قبول'):b===false?t('Fail','رد'):t('Unavailable','در دسترس نیست')
const save=()=>{
  try{localStorage.perkanRuns=JSON.stringify(history)}
  catch{warning=t('Storage full. This report is temporary.','فضا کافی نیست. این گزارش موقت است.')}
}
const canvas=document.createElement('canvas'),scene=hall(canvas)
canvas.setAttribute('aria-hidden','true')
let single=false,index=0
function summary(){
  const list=benches(active,history)
  if(active)$('status').textContent=label(active.agent)+' · '+t('Passed','قبول')+' · '+score(active)+(active.demo?t(' · demo',' · نمونه'):'')
  $('stage').style.setProperty('--count',list.length||1)
  $('stage').style.setProperty('--rows',Math.ceil(list.length/2)||1)
  scene.show(list)
  $('seats').innerHTML=list.map((r,i)=>{
    const bad=r.rows.filter(c=>!c.pass).length
    return `<button data-seat="${i}" class="${bad?'alarm':''}"><span>${esc(label(r.agent))} · ${bad?num(bad)+t(' failed',' ردشده'):t('All passed','همه قبول شدند')}${r.demo?t(' · demo',' · نمونه'):''}</span></button>`
  }).join('')
  document.querySelectorAll('[data-seat]').forEach((el,i)=>el.onclick=()=>{
    active=list[i];prior=0;single=true;index=0
    $('past').options[history.indexOf(active)].selected=true
    report();$('results').showModal()
  })
}
function report(){
  const r=active
  if(!r)return
  const older=history.filter(h=>h.id===r.id&&h.time<r.time)
  const old=older[prior],a=agreement(r.rows)
  const demo=r.demo?t(' · demo',' · نمونه'):''
  const ruleName={equals:t('Equals','برابر با'),contains:t('Contains','شامل'),icontains:t('Contains, ignoring case','شامل، بدون توجه به بزرگی حروف')}
  const controls=single?`<div class="line"><button id="prev" ${index?'':'disabled'}>${t('Previous','قبلی')}</button><b>${num(index+1)} / ${num(r.rows.length)}${demo}</b><button id="next" ${index+1<r.rows.length?'':'disabled'}>${t('Next','بعدی')}</button></div>`:''
  $('report').innerHTML=`<h2>${busy?t('Running','در حال اجرا'):t('Report','گزارش')} · ${esc(label(r.agent))}${demo}</h2>
  <p>${date(r.time)} · <bdi>${esc(r.source)}</bdi> · ${esc(r.license)} · ${formats[r.format][0]}</p>
  <p>${t('Passed','قبول')} ${score(r)}${demo} · ${t('Cases completed','موارد انجام‌شده')} ${num(r.rows.length)} / ${num(r.total)}</p>
  ${older.length?`<label>${t('Compare with','مقایسه با')}<select id="prior">${older.map((h,i)=>option(i,date(h.time)+' · '+label(h.agent)+' · '+score(h)+demo,prior)).join('')}</select></label>`:''}
  ${old?`<p>${t('New failures by case','شمارهٔ موارد تازه ردشده')} · ${compare(r.rows,old).map(num).join('، ')||t('None','هیچ‌کدام')}</p>`:''}
  ${r.judge?`<p>${t('Judge','داور')} · ${esc(r.judge)} · ${t('Human agreement','توافق با انسان')} · ${a?num(a.hits)+' / '+num(a.n)+' · '+t('95% Wilson interval','بازهٔ ویلسون ۹۵٪')+' '+num(Math.round(a.low*100))+'% – '+num(Math.round(a.high*100))+'%'+demo:t('No paired marks','هنوز نمرهٔ مشترکی نیست')}</p>`:''}
  ${controls}<table><thead><tr><th>${t('Case and rules','مورد و قواعد')}</th>${old?`<th>${t('Earlier run','اجرای قبلی')}</th>`:''}</tr></thead><tbody>
  ${r.rows.map((c,i)=>single&&index!==i?'':`<tr><td><article><strong>${num(i+1)} · ${verdict(c.pass)}${demo}</strong>
  <p><bdi>${esc(c.input)}</bdi> → <bdi>${esc(c.output??t('Unsupported calculation','محاسبه پشتیبانی نمی‌شود'))}</bdi></p>
  ${c.rules.map((rule,j)=>`<div>${ruleName[rule.type]} «${esc(rule.value)}» · ${verdict(c.marks[j])}</div>`).join('')}
  ${r.judge?`<div class="line">${t('Judge','داور')} · ${verdict(c.judge)}<label>${t('Human','انسان')}<select data-row="${i}">${['','true','false'].map(v=>option(v,v?verdict(v==='true'):'—',String(c.human??''))).join('')}</select></label></div>`:''}</article></td>${old?`<td class="shadow">${verdict(old.rows[i].pass)}<p><bdi>${esc(old.rows[i].output??'—')}</bdi></p></td>`:''}</tr>`).join('')}</tbody></table>`
  if(single)for(const id of ['prev','next'])$(id).onclick=()=>{
    index+=id==='prev'?-1:1;report();($(id).disabled?$(id==='prev'?'next':'prev'):$(id)).focus()
  }
  if($('prior'))$('prior').onchange=e=>{prior=+e.target.value;report()}
  document.querySelectorAll('[data-row]').forEach(s=>s.onchange=()=>{
    r.rows[s.dataset.row].human=s.value===''?undefined:s.value==='true'
    save();report();$('notice').textContent=warning
    document.querySelector('[data-row="'+s.dataset.row+'"]').focus()
  })
}
function draw(){
  document.documentElement.lang=fa?'fa':'en'
  document.documentElement.dir=fa?'rtl':'ltr'
  document.title=t('X-RAY', '\u2066X-RAY\u2069')+' · '+t('Control room','اتاق کنترل')
  $('desk').innerHTML=`<header><img src="icon.svg" alt=""><strong>${t('X-RAY','\u2066X-RAY\u2069')}</strong>
  <nav><a href="docs/projects/">${t("Projects","پروژه‌ها")}</a><a href="room/room.html">${t('FaranLMS monitor','پایش FaranLMS')}</a><a href="archive.html">${t('Course archive','بایگانی درس')}</a><button id="setup">${t('Install','نصب')}</button></nav>
  <button id="lang">${t('فارسی','English')}</button></header>
  <div class="line facts"><h1>${t('Testing hall','سالن آزمون')}</h1>
  <span id="status" role="status">${t('No runs yet','هنوز اجرایی ثبت نشده')}</span></div>
  <div id="stage"><div id="seats"></div></div>
  <footer><button id="pause"></button><button id="launch">${t('New run','اجرای تازه')}</button>
  ${active?`<button id="table">${t('Full table','جدول کامل')}</button>`:''}</footer>
  <dialog id="drawer"><button class="close">${t('Close','بستن')}</button><h2>${t('New evaluation','ارزیابی تازه')}</h2>
  <form><div class="grid"><label>${t('Agent','عامل')}<select id="agent">${['full','basic','ollama'].map(v=>option(v,v==='ollama'?t('Local Ollama model','مدل محلی Ollama'):label(v),agent)).join('')}</select></label>
  <label>${t('Case set','مجموعهٔ آزمون')}<select id="set">${Object.keys(examples).map(k=>option(k,formats[k][0]+' · '+t('demo','نمونه'),selection)).join('')}${uploaded?option('reuse',uploaded.source,selection):''}${option('file',t('Import JSON or JSONL','ورود JSON یا JSONL'),selection)}</select></label></div>
  <label id="modelBox" hidden>${t('Installed model name','نام مدل نصب‌شده')}<input id="model" value="${esc(modelName)}"></label>
  <div id="upload" hidden><label>${t('File','پرونده')}<input type="file" id="file" accept=".json,.jsonl"></label>
  <div class="grid"><label>${t('Case source','منبع آزمون')}<input id="source" maxlength="200"></label><label>${t('Case licence','مجوز آزمون')}<input id="license" maxlength="100"></label></div></div>
  <details><summary>${t('Import formats and sources','قالب‌ها و منابع')}</summary>
  <p>${t('Inspect AI uses text input and target. For promptfoo, supply vars and equals, contains or icontains assertions. One plain prompt template is supported. Up to 100 cases and 250 KB.','در Inspect AI مقدار input و target باید متن باشد. در promptfoo از vars و قواعد equals، contains یا icontains و یک الگوی ساده استفاده کنید. حداکثر ۱۰۰ مورد و ۲۵۰ کیلوبایت.')}</p>
  ${Object.values(formats).map(([v,url])=>'<a href="'+url+'">'+v+'</a> · MIT').join(' / ')}
  <p>${t('Demo cases by X-RAY · MIT. Imported cases have their own licence.','آزمون‌های نمونه از \u2066X-RAY\u2069 با مجوز MIT هستند. آزمون‌های واردشده مجوز خود را دارند.')}</p></details>
  <details><summary>${t('Optional model judge','داوری اختیاری با مدل')}</summary>
  <label>${t('Ollama judge name','نام داور در Ollama')}<input id="judge" value="${esc(judge)}"></label>
  <p>${t('Rules decide the mark. The judge receives each question, answer and rule on this device. Leave blank to skip.','قاعده نمره را تعیین می‌کند. داور روی همین دستگاه پرسش، پاسخ و قاعده را می‌گیرد. برای رد کردن این مرحله کادر را خالی بگذارید.')}</p></details>
  <p>${t('The last 20 reports stay in this browser. Use public cases only.','۲۰ گزارش آخر در همین مرورگر می‌ماند. فقط از آزمون‌های عمومی استفاده کنید.')}</p>
  <button class="start">${t('Start run','شروع اجرا')}</button></form>
  <p role="status" id="notice"></p></dialog><dialog id="results"><button class="close">${t('Close','بستن')}</button>
  ${history.length?`<label>${t('Saved runs','اجراهای ذخیره‌شده')}<select id="past">${history.map((r,i)=>option(i,date(r.time)+' · '+label(r.agent)+' · '+score(r)+(r.demo?t(' demo',' نمونه'):''),history.indexOf(active))).join('')}</select></label>`:''}
  <div id="report"></div></dialog><dialog id="tools"><button class="close">${t('Close','بستن')}</button>
  <section id="install"><h2>${t('Install X-RAY','نصب \u2066X-RAY\u2069')}</h2>
  <p>${t('Choose a system. Copy each command into a terminal with Git and Docker Compose. Run from the same parent folder. Remove deletes the containers and local image.','سیستم را انتخاب کنید. هر دستور را در پایانه با گیت و داکر کامپوز از یک پوشه اجرا کنید. حذف، کانتینرها و تصویر محلی را پاک می‌کند.')}</p>
  <div class="line">${['macOS','Windows','Linux'].map(os=>'<button data-os>'+os+'</button>').join('')}</div><div id="commands"></div></section>
  <section>Android · 1.7.0 <button id="update">${t('Check for updates','بررسی به‌روزرسانی')}</button><p role="status" id="release"></p></section></dialog>`
  $('stage').prepend(canvas)
  summary()
  document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close())
  $('launch').onclick=()=>$('drawer').showModal()
  $('setup').onclick=()=>$('tools').showModal()
  $('results').onclose=()=>{
    if(!busy&&active){
      summary()
      $('past').options[history.indexOf(active)].selected=true
    }
  }
  if($('table'))$('table').onclick=()=>{single=false;report();$('results').showModal()}
  const motion=()=>$('pause').textContent=scene.paused?t('Resume','ادامه'):t('Pause','مکث')
  motion();$('pause').onclick=()=>{scene.toggle();motion()}
  $('lang').onclick=()=>{fa=!fa;try{localStorage.lang=fa?'fa':'en'}catch{}draw()}
  if($('past'))$('past').onchange=e=>{active=history[e.target.value];index=prior=0;report()}
  $('agent').onchange=()=>{agent=$('agent').value;$('modelBox').hidden=agent!=='ollama';$('model').required=agent==='ollama'}
  $('set').onchange=()=>{selection=$('set').value;$('upload').hidden=selection!=='file'
    for(const id of ['file','source','license'])$(id).required=selection==='file'}
  $('agent').onchange();$('set').onchange()
  $('model').oninput=e=>modelName=e.target.value
  $('judge').oninput=e=>judge=e.target.value
  document.querySelector('form').onsubmit=start
  document.querySelectorAll('[data-os]').forEach(b=>b.onclick=()=>install(b))
  $('update').onclick=update
}
async function start(e){
  e.preventDefault()
  if(busy)return
  busy=true;warning=''
  const previous=active
  const previousPrior=prior
  document.querySelectorAll('form button,form input,form select,#lang,#past,#review').forEach(b=>b.disabled=true)
  try{
    const demo=selection==='inspect'||selection==='promptfoo',file=$('file').files?.[0]
    if(selection==='file'&&file.size>250000)throw Error()
    const {format,cases}=selection==='reuse'?uploaded:parse(demo?JSON.stringify(examples[selection]):await file.text())
    const source=demo?'X-RAY':selection==='reuse'?uploaded.source:$('source').value.trim(),license=demo?'MIT':selection==='reuse'?uploaded.license:$('license').value.trim()
    const name=agent==='ollama'?modelName.trim():agent
    if(!source||!license||!name||agent==='ollama'&&['basic','full'].includes(name))throw Error()
    active={time:Date.now(),id:JSON.stringify([format,cases,demo]),agent:name,judge:judge.trim(),source,license,format,demo,total:cases.length,rows:[]}
    prior=0
    $('drawer').close()
    $('setup').disabled=true
    $('launch').disabled=true
    if($('table'))$('table').disabled=true
    $('seats').innerHTML=''
    $('stage').style.setProperty('--count',1)
    $('stage').style.setProperty('--rows',1)
    scene.show([active],true)
    for(const item of cases){
      $('status').textContent=label(name)+(demo?t(' · demo',' · نمونه'):'')+' · '+t('Running case ','اجرای مورد ')+num(active.rows.length+1)+' / '+num(cases.length)
      active.rows.push(await runCase(item,name,active.judge))
      scene.refresh()
      await new Promise(resolve=>setTimeout(resolve,scene.paused?0:680))
    }
    history=[active,...history].slice(0,20);save()
    if(!demo){uploaded={format,cases,source,license};selection='reuse'}
  }catch{
    warning=active===previous?t('Check the file, case format and required fields.','پرونده، قالب و کادرهای الزامی را بررسی کنید.'):t('Model unavailable. Check Ollama and browser access. Run discarded.','مدل در دسترس نیست. دسترسی مرورگر به Ollama را بررسی کنید. اجرا ذخیره نشد.')
    active=previous;prior=previousPrior
  }finally{
    busy=false
    if(active===previous){
      document.querySelectorAll('form button,form input,form select,#lang,#past,#launch,#table,#setup').forEach(el=>el.disabled=false)
      summary()
      $('notice').textContent=$('status').textContent=warning
      if(!$('drawer').open)$('drawer').showModal()
    }else{
      draw()
      if(warning)$('status').textContent=warning
    }
  }
}
function install(button){
  document.querySelectorAll('[data-os]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
  const prefix=button.textContent==='Windows'?'docker compose -f .\\perkan\\compose.yaml ':'docker compose -f ./perkan/compose.yaml '
  const commands=['git clone https://github.com/maddixmhn/sievert.git perkan',...['build','up -d --wait','stop','down --rmi local'].map(c=>prefix+c)]
  const labels=fa?['دریافت','ساخت تصویر','شروع','توقف','حذف']:['Clone','Build image','Start','Stop','Remove']
  $('commands').innerHTML=commands.map((cmd,i)=>`<pre dir="ltr">${cmd}</pre><button data-copy="${i}">${t('Copy','کپی')} · ${labels[i]}</button>`).join('')+'<p>http://127.0.0.1:18001</p>'
  document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{
    try{await navigator.clipboard.writeText(commands[b.dataset.copy]);b.textContent=labels[b.dataset.copy]+t(' · copied',' · کپی شد')}
    catch{b.textContent=t('Select the command above to copy','دستور بالا را برای کپی انتخاب کنید')}
  })
}
async function update(){
  const out=$('release')
  out.textContent=t('Checking…','در حال بررسی…')
  try{
    const res=await fetch('https://api.github.com/repos/maddixmhn/sievert/releases?per_page=100',{signal:AbortSignal.timeout(10000)})
    if(!res.ok)throw Error()
    const tags=(await res.json()).filter(r=>!r.draft&&!r.prerelease&&r.assets.some(a=>/\.apk$/i.test(a.name))&&/^(android-)?v?\d+\.\d+\.\d+$/.test(r.tag_name))
    if(!tags.length)throw Error()
    const release=tags.filter(r=>newer(r.tag_name)).sort((a,b)=>b.tag_name.replace(/^\D+/,'').localeCompare(a.tag_name.replace(/^\D+/,''),'en',{numeric:true}))[0]
    out.innerHTML=release?`<a href="https://github.com/maddixmhn/sievert/releases/tag/${release.tag_name}">${t('Open release','مشاهدهٔ نسخه')} ${release.tag_name}</a>`:t('No newer Android release found.','نسخهٔ جدیدتری برای اندروید پیدا نشد.')
  }catch{out.textContent=t('Could not verify Android releases.','بررسی نسخه‌های اندروید ممکن نشد.')}
}
draw()
if('serviceWorker' in navigator && !window.Capacitor)navigator.serviceWorker.register('/sw.js').catch(()=>{})
