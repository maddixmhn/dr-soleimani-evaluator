import {name,groups} from './items.mjs'
const $=s=>document.querySelector(s)
let fa=new URLSearchParams(location.search).has('fa')
try{fa||=localStorage.lang==='fa'}catch{}
const t=pair=>pair[fa?1:0]
const all=groups.flatMap(g=>g.items)
function el(tag,text,parent,action){
  const node=document.createElement(tag)
  node.textContent=text
  if(action)node.onclick=action
  parent.append(node)
  return node
}
function draw(){
  document.documentElement.lang=fa?'fa':'en'
  document.documentElement.dir=fa?'rtl':'ltr'
  const title=t(['Archive','بایگانی'])
  document.title=name+' · '+title
  $('#lang').textContent=fa?'English':'فارسی'
  $('#home').textContent=t(['Dashboard','داشبورد'])
  const main=$('main'),item=all.find(i=>'#'+i.url===location.hash)
  main.replaceChildren()
  if(item){
    const view=el('section','',main);view.id='viewer'
    const bar=el('div','',view)
    el('button',t(['Back','بازگشت']),bar,()=>{location.hash=''})
    el('strong',t(item.title),bar)
    const alone=el('a',t(['Open on its own page','باز کردن در صفحهٔ جدا']),bar)
    alone.href=item.url;alone.target='_blank';alone.rel='noopener'
    const frame=el('iframe','',view)
    frame.title=t(item.title);frame.src=item.url
    return
  }
  el('h1',title,main)
  el('p',t(['Everything made earlier for this project, sorted by kind.','همهٔ چیزهایی که پیش‌تر برای این پروژه ساخته شده، دسته‌بندی‌شده.']),main)
  for(const group of groups){
    el('h2',t(group.title),main)
    const cards=el('div','',main);cards.className='cards'
    for(const i of group.items){
      const pdf=i.url.endsWith('.pdf') // phones show no PDF inside a page
      const card=el(pdf?'a':'button','',cards,pdf?null:()=>{location.hash=i.url})
      if(pdf){card.href=i.url;card.target='_blank';card.rel='noopener'}
      el('b',t(i.title),card);el('span',t(i.about),card)
    }
  }
}
$('#lang').onclick=()=>{fa=!fa;try{localStorage.lang=fa?'fa':'en'}catch{}draw()}
addEventListener('hashchange',()=>{draw();scrollTo(0,0)})
draw()
