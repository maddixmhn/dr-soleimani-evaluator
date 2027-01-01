function saveReport(blob, name) {
  if (window.saveOnAndroid?.(blob, name)) return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

import { analyze as analyzeCore, normalizeEvents } from './core.mjs';
const $=s=>document.querySelector(s);let events=[];let sourceEvents=[];let sourceQuality={input:0,accepted:0,repeats:0,conflicts:0,inversions:0};let report=null;const labels={coord:'هماهنگ‌کنندهٔ دانشگاه',designer:'طراح آموزشی',lab:'متخصص آزمایشگاه',it:'هماهنگ‌کنندهٔ IT',evaluator:'ارزیاب کیفیت','lab-agent':'متخصص آزمایشگاه','learning-designer':'طراح آموزشی','it-coordinator':'هماهنگ‌کنندهٔ IT','university-coordinator':'هماهنگ‌کنندهٔ دانشگاه'};const knownStatuses=new Set(['completed','failed','blocked','cancelled']);
function demoData(){const out=[];const agents=['coord','designer','lab','it','evaluator'];for(let day=0;day<8;day++)for(let ai=0;ai<agents.length;ai++){const agent=agents[ai],bad=(day===5&&agent==='lab')||(day===2&&agent==='designer');out.push({event_id:`demo-${agent}-${day}`,schema_version:'1.0',occurred_at:new Date(Date.UTC(2026,10,1+day,10,ai)).toISOString(),agent_id:agent,task_id:`task-${agent}-${day===3&&agent==='lab'?'2':day}`,status:bad?'failed':'completed',cost:{currency:'USD',amount:0},duration_ms:3400+ai*240+(day%3)*100,policy_version:'mock-policy-v1',evidence_refs:[`fixture:demo-v1/${agent}/${day}`],synthetic:true,real_scan:false})}return out}
function validInput(x){const list=Array.isArray(x)?x:x?.events;if(!Array.isArray(list))throw new Error('فایل باید آرایهٔ رویدادها یا شیء دارای events باشد.');if(list.length>50000)throw new Error('حداکثر ۵۰٬۰۰۰ رویداد در هر فایل پذیرفته می‌شود.');return list}
function setSource(data){const list=validInput(data), normalized=normalizeEvents(list);sourceEvents=normalized.rows;sourceQuality={input:list.length,accepted:normalized.rows.length,repeats:normalized.repeats,conflicts:normalized.conflicts.length,inversions:normalized.inversions};}
function costText(agent){return agent.costs?.length?agent.costs.map(([currency,amount])=>amount.toFixed(2)+' '+currency).join(' / '):'—';}
function analyze(list){const result=analyzeCore(list);return {...result,source_quality:sourceQuality,agents:result.agents.map(agent=>({...agent,label:labels[agent.id]||agent.id}))}}
function pct(x){return x==null?'—':`${Math.round(x*100)}٪`}function confidence(r){if(!r.synthetic)return'منبع تأییدنشده';if(r.evidence_count<5)return'نمونهٔ کم';return r.evidence_count>=20?'حجم Mock کافی':'نمونهٔ محدود'}function render(r){report=r;$('#empty').classList.add('hidden');$('#analysis').classList.remove('hidden');$('#eventCount').textContent=Number(r.evidence_count).toLocaleString('fa-IR');$('#successRate').textContent=pct(r.success_rate);$('#duplicateRate').textContent=pct(r.duplicate_rate);$('#confidence').textContent=confidence(r);$('#agentCount').textContent=`${r.agents.length} ایجنت`;$('#forecastBadge').textContent=r.forecast.status==='heuristic'?'برآورد اکتشافی':'شواهد ناکافی';$('#forecastText').textContent=r.forecast.text;$('#chart').innerHTML=r.series.map(x=>H`<i title="${x.date}: ${pct(x.value)}" style="height:${Math.max(8,Math.round(x.value*100))}%"></i>`).join('');const find=[];if(sourceQuality.repeats||sourceQuality.conflicts)find.push(['کیفیت منبع',`تکرار یکسان ${sourceQuality.repeats} و شناسهٔ متناقض ${sourceQuality.conflicts} از کل فایل کنار گذاشته شدند.`]);if(sourceQuality.inversions)find.push(['ترتیب زمانی',`${sourceQuality.inversions} بازگشت زمانی در ورودی؛ تحلیل پس از مرتب‌سازی انجام شد.`]);if(r.open_status_count)find.push(['وضعیت باز',`${r.open_status_count} رویداد باز؛ سهم تکمیل در مجموع مشاهدات بسته و باز: ${pct(r.observed_completion_rate)}. تعداد کل درخواست‌های واقعی معلوم نیست.`]);if(r.unknown_status)find.push(['دادهٔ ناشناخته',`${r.unknown_status} رویداد وضعیت نامعتبر/ناشناخته دارد؛ آن‌ها در موفقیت شمرده نشدند.`]);if(r.missing_policy)find.push(['نسخهٔ سیاست ثبت نشده',`${r.missing_policy} رویداد برای بازتولیدپذیری نسخهٔ سیاست ندارد.`]);if(r.duplicate_event_ids)find.push(['شناسهٔ رویداد تکراری',`${r.duplicate_event_ids} شناسه تکراری پیدا شد؛ منبع را بررسی کنید.`]);if(r.duplicate_executions)find.push(['تکرار تسک',`${r.duplicate_executions} اجرای اضافه روی task_id تکراری دیده شد.`]);for(const a of r.agents.filter(x=>x.success<.8))find.push(['نرخ تکمیل پایین‌تر',`${a.label}: ${pct(a.success)} تکمیل از ${a.events} رویداد؛ ورودی و وابستگی‌های مأموریت بررسی شود.`]);if(!find.length)find.push(['نشانهٔ فوری پیدا نشد','با مجموعهٔ فعلی، انحراف آشکار از قواعد پایه پیدا نشد؛ این نتیجه سلامت کلی را اثبات نمی‌کند.']);$('#findings').innerHTML=find.map(([h,t])=>H`<div class="finding"><i class="${h.includes('پیدا نشد')?'good':''}"></i><div><b>${h}</b><small>${t}</small></div></div>`).join('');$('#agentRows').innerHTML=r.agents.map(a=>H`<div class="agent-row"><span class="agent-badge">${a.label[0]}</span><div class="agent-main"><b>${a.label}</b><small>${a.events} رویداد · میانگین ${(a.averageDurationMs==null?'—':Math.round(a.averageDurationMs).toLocaleString('fa-IR'))} ms · هزینه ${costText(a)}</small></div><span class="score ${a.success>=.8?'good':a.success>=.5?'warn':'bad'}">${pct(a.success)}</span></div>`).join('');const rec=[];for(const a of r.agents){if(a.success<.8)rec.push([`بازبینی مأموریت ${a.label}`,`ابتدا دو اجرای ناموفق را با evidence_refs بررسی کنید؛ تعریف ورودی/خروجی و معیار تحویل را روشن‌تر کنید. هیچ نقش یا دسترسی خودکار تغییر نکند.`]);if(a.duplicates)rec.push([`بررسی idempotency برای ${a.label}`,`${a.duplicates} اجرای اضافه با شناسهٔ تسک تکراری دیده شده؛ کلید idempotency و بازیابی task را با fixture آزمایش کنید.`])}if(r.missing_policy)rec.push(['ثبت policy_version','نسخهٔ سیاست را هنگام ایجاد وظیفه به رویداد پیوند دهید.']);if(!rec.length)rec.push(['ادامهٔ مشاهده','برای مقایسهٔ روند، رویدادهای هم‌تعریف و نسخه‌دار بیشتری جمع‌آوری کنید؛ تغییر مسیر با تأیید انسانی انجام شود.']);$('#recommendations').innerHTML=rec.map(([h,t],i)=>H`<div class="recommendation"><i>${i+1}</i><div><b>${h}</b><small>${t}</small></div></div>`).join('');$('#evidenceText').textContent=`${r.evidence_count} رویداد؛ ${r.valid_status_count} وضعیت شناخته‌شده؛ ${r.synthetic?'تمام داده‌ها برچسب ساختگی دارند':'ورودی شامل رویداد بدون برچسب ساختگی است و باید پاک‌سازی/تأیید شود'}. نرخ تکمیل فقط رویدادهای بسته را می‌سنجد؛ پنجرهٔ ورودی دلیل کامل بودن کل اجرا نیست. روش: شمارش قطعی status، نرخ تکرار بر اساس task_id و برازش خطی روی پنج نقطهٔ روزانه. پیش‌بینی فقط در صورت وجود حداقل پنج روز و همراه دامنهٔ نوسان ارائه می‌شود.`;$('#raw').textContent=JSON.stringify({contract:r.contract,generated_at:r.generated_at,summary:{evidence_count:r.evidence_count,success_rate:r.success_rate,open_status_count:r.open_status_count,observed_completion_rate:r.observed_completion_rate,duplicate_rate:r.duplicate_rate,source_quality:r.source_quality,confidence:confidence(r)},agents:r.agents,findings:find,recommendations:rec,forecast:r.forecast,method:r.method},null,2);$('#agentDetails').innerHTML=r.agents.map(a=>H`<article class="agent-card"><header><span class="agent-badge">${a.label[0]}</span><div class="agent-main"><b>${a.label}</b><small>${a.id}</small></div><strong class="score ${a.success>=.8?'good':a.success>=.5?'warn':'bad'}">${pct(a.success)}</strong></header><p>${a.events} رویداد معتبر، ${a.failed} شکست، ${a.duplicates} تسک تکراری، میانگین ${(a.averageDurationMs==null?'—':Math.round(a.averageDurationMs))} ms، هزینه ${costText(a)}. تفسیر به حجم شواهد وابسته است.</p></article>`).join('')}
// Text of an uploaded file is text: H`...` escapes every value that stands in the markup.
const H=(parts,...values)=>parts.reduce((all,part,i)=>all+String(values[i-1]).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])+part)
function fail(message){const x=$('#toast');x.textContent=message;x.classList.add('show');setTimeout(()=>x.classList.remove('show'),4500)}function loadDemo(){setSource(demoData());refreshAgentOptions();applyFilters();$('#evidenceText').textContent+=' نمونهٔ نمایشی: دادهٔ ساختگی تولیدشده در مرورگر؛ به دانشگاه یا LMS متصل نیست.'}$('#demo').onclick=loadDemo;$('#fileInput').addEventListener('change',async e=>{const f=e.target.files?.[0];if(!f)return;try{setSource(JSON.parse(await f.text()));refreshAgentOptions();applyFilters();fail('تحلیل فایل انجام شد؛ گزارش فقط در همین مرورگر نگه داشته می‌شود.')}catch(err){fail(`فایل تحلیل نشد: ${err.message}`)}e.target.value=''});$('#export').onclick=()=>{if(!report)return fail('ابتدا رویداد معتبر بارگذاری یا نمونه را اجرا کنید.');const b=new Blob([JSON.stringify({...report,events:undefined},null,2)],{type:'application/json'});saveReport(b,'dr-soleimani-evaluation.json')};$('#toggleData').onclick=()=>$('#raw').classList.toggle('hidden');if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js'));


// Report filters apply to the selected dataset only; source files remain untouched.
function refreshAgentOptions(){const select=$('#agentFilter'),previous=select.value,ids=[...new Set(sourceEvents.map(x=>String(x.agent_id)))].sort();select.replaceChildren(new Option('همهٔ ایجنت‌ها',''));for(const id of ids){const option=new Option(labels[id]||id,id);select.add(option)}if(ids.includes(previous))select.value=previous}
function applyFilters(){if(!sourceEvents.length){report=null;$("#analysis").classList.add("hidden");$("#empty").classList.remove("hidden");$("#empty").innerHTML="<span>◷</span><b>در منبع متصل هنوز اجرای واقعی ثبت نشده است</b><small>فایل خالی از اتصال Paperclip را بارگذاری کرده‌اید. برای ارزیابی عملکرد، اجرای واقعی لازم است؛ نمونهٔ نمایشی را شاهد واقعی تلقی نکنید.</small>";$("#filterSummary").textContent=sourceQuality.input?'هیچ رویداد یکتای سازگار پذیرفته نشد؛ ورودی '+sourceQuality.input.toLocaleString('fa-IR'):'۰ رویداد · منتظر اجرای واقعی';return;}const from=$('#dateFrom').value,to=$('#dateTo').value,agent=$('#agentFilter').value,status=$('#statusFilter').value,q=$('#eventSearch').value.trim().toLocaleLowerCase();events=sourceEvents.filter(x=>{const day=new Date(x.date).toISOString().slice(0,10);return(!from||day>=from)&&(!to||day<=to)&&(!agent||x.agent_id===agent)&&(!status||x.status===status)&&(!q||String(x.event_id+' '+x.task_id+' '+x.agent_id).toLocaleLowerCase().includes(q))});render(analyze(events));$('#filterSummary').textContent='نمایش '+events.length.toLocaleString('fa-IR')+' از '+sourceEvents.length.toLocaleString('fa-IR')+' رویداد معتبر؛ ورودی '+sourceQuality.input.toLocaleString('fa-IR');if(!events.length){$('#empty').classList.remove('hidden');$('#analysis').classList.add('hidden');$('#empty').innerHTML='<span>⌕</span><b>با این فیلتر رویدادی پیدا نشد</b><small>فیلترها را تغییر دهید یا پاک کنید.</small>'}}
for(const id of ['dateFrom','dateTo','agentFilter','statusFilter','eventSearch'])$('#'+id).addEventListener('input',applyFilters);
$('#resetFilters').onclick=()=>{for(const id of ['dateFrom','dateTo','agentFilter','statusFilter','eventSearch'])$('#'+id).value='';applyFilters()};
$('#exportCsv').onclick=()=>{if(!report?.agents?.length)return fail('ابتدا دادهٔ قابل گزارش بارگذاری کنید.');const rows=[['agent_id','agent_name','events','completed','failed','duplicate_tasks','success_rate','average_duration_ms','cost','currency','costs_by_currency'],...report.agents.map(a=>[a.id,a.label,a.events,a.completed,a.failed,a.duplicates,a.successRate??a.success??'',a.avgDuration||'',a.cost,a.currency||'',JSON.stringify(a.costs||[])])];const csv='\uFEFF'+rows.map(row=>row.map(cell=>'"'+String(cell??'').replaceAll('"','""')+'"').join(',')).join('\r\n');saveReport(new Blob([csv],{type:'text/csv;charset=utf-8'}),'dr-soleimani-agent-summary.csv')};
$('#printReport').onclick=()=>{if(!report)return fail('ابتدا داده‌ای برای گزارش بارگذاری کنید.');window.print()};
{
  const local = !window.Capacitor?.isNativePlatform?.() && ['localhost', '127.0.0.1'].includes(location.hostname);
  if (local) document.getElementById('paperclipFeed')?.classList.remove('hidden');
  const refresh = document.createElement('button');
  refresh.className = 'button';
  refresh.hidden = !local;
  refresh.textContent = 'بررسی اجراهای اخیر دانشگاه';
  const status = document.createElement('output');
  status.setAttribute('aria-live', 'polite');
  document.getElementById('paperclipFeed')?.after(refresh, status);
  const semester = document.createElement('button');
  semester.className = 'button';
  semester.textContent = 'تحلیل مأموریت‌های نیمسال';
  refresh.after(semester);
  semester.onclick = async () => {
    try {
      const response = await fetch('/semester/events.json', {cache:'no-store'});
      if (!response.ok) throw Error();
      setSource(await response.json());
      refreshAgentOptions();
      applyFilters();
      status.textContent = 'گزارش نیمسال آزمایشی بارگذاری شد.';
    } catch { status.textContent = 'گزارش نیمسال در دسترس نیست.'; }
  };
  refresh.onclick = async () => {
    refresh.disabled = true;
    status.textContent = 'در حال خواندن تاریخچه…';
    try {
      const response = await fetch('/api/runtime-summary', {cache: 'no-store'});
      if (!response.ok) throw new Error('Unavailable');
      const data = await response.json();
      setSource(data);
      refreshAgentOptions();
      applyFilters();
      if (!sourceEvents.length) {
        events = [];
        $('#eventCount').textContent = '۰';
        for (const field of ['successRate','duplicateRate','confidence']) $('#'+field).textContent = '—';
        $('#agentDetails').replaceChildren();
        $('#empty').textContent = 'برای گزارش عملکرد، یک اجرای پایان‌یافته با شناسهٔ مأموریت لازم است.';
      }
      status.textContent = data.recentRuns === 0
        ? 'اتصال برقرار است. هنوز اجرایی در Paperclip ثبت نشده است.'
        : sourceEvents.length.toLocaleString('fa-IR') + ' اجرای قابل تحلیل از ' + data.recentRuns.toLocaleString('fa-IR') + ' اجرای اخیر';
    } catch {
      status.textContent = 'تاریخچه در دسترس نیست. اتصال سرویس محلی را بررسی کنید.';
    } finally {
      refresh.disabled = false;
    }
  };
}
