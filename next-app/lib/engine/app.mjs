import {workspaceRanker,buyerSignal} from './ranking.mjs'
import {ideaTerms} from './idea.mjs'
import {research} from './research.mjs'

import {reports} from './reports.mjs'
import {brand} from './brand.mjs'
import {classify,patterns,sites} from './signals.mjs'
const $=s=>document.querySelector(s)
// Signed in (cloud mode): the workspace lives in Postgres via /api/workspace.
// Local mode: browser storage, as before.
const cloud=await fetch('/api/workspace',{cache:'no-store'}).then(r=>r.json()).catch(()=>({mode:'local'}))
if(cloud.mode==='cloud'&&!cloud.user){location.href='/account?next='+encodeURIComponent('/app'+location.search+location.hash);await new Promise(()=>{})}
// Browser copy. In cloud mode it is tagged with its owner, so another account on this browser never imports it.
const local=()=>{try{const d=JSON.parse(localStorage.desk||'{}');if(d.deskOwner&&d.deskOwner!==cloud.user?.id)return {};delete d.deskOwner;return d}catch{return {}}}
// First visit with no search set up and no page asked for: start the guided setup.
const firstVisit=s=>!s?.terms&&!s?.profile?.onboarded&&!s?.items?.length
if(!location.hash&&firstVisit(cloud.mode==='cloud'?cloud.workspace:(()=>{try{return JSON.parse(localStorage.desk||'null')}catch{return null}})())){location.replace('/start');await new Promise(()=>{})}
const state=Object.assign({items:[],saved:{},hidden:{},drafts:{},stage:{},history:{},notes:{},ai:{},snapshots:{},profile:{}},cloud.mode==='cloud'?cloud.workspace||local():local())
let syncTimer
function sync(){
  fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspace:state})})
    .then(r=>{if(!r.ok)throw Error()}).catch(()=>{const s=document.querySelector('#status');if(s)s.textContent='Could not save to your account. Changes are kept in this browser.'})
}
const save=()=>{
  try{localStorage.desk=JSON.stringify(cloud.mode==='cloud'?{...state,deskOwner:cloud.user?.id}:state)}catch{}
  if(cloud.mode==='cloud'){clearTimeout(syncTimer);syncTimer=setTimeout(sync,800)}
}
let servicesError=''
const {communities,...services}=await fetch('/api/desk/services',{cache:'no-store'})
  .then(async r=>{const v=await r.json().catch(()=>({}));if(r.ok&&Array.isArray(v.communities))return v;throw Error(v.error||'Server error '+r.status)})
  .catch(e=>{servicesError=e.message;return {communities:[],AI:false,Web:false,X:false,Slack:false,Telegram:false,cloud:false}})
const stages=['New','Contacted','In conversation','Won']
const pages=['Pulse','Setup','Inbox','Pipeline','Roadmap','Discover','Validate','Competitors','Brand','Weekly','Monitor','Saved','Dismissed']
const icons={"Discover": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-compass\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <circle cx=\"12\" cy=\"12\" r=\"10\" />\n  <path d=\"m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z\" />\n</svg>\n", "Validate": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-flask-conical\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2\" />\n  <path d=\"M6.453 15h11.094\" />\n  <path d=\"M8.5 2h7\" />\n</svg>\n", "Competitors": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-swords\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"m13 19 6-6\" />\n  <path d=\"M14.5 17.5 3.586 6.586A2 2 0 0 1 3 5.172V3h2.172a2 2 0 0 1 1.414.586L17.5 14.5\" />\n  <path d=\"m14.828 6.172 2.586-2.586A2 2 0 0 1 18.828 3H21v2.172a2 2 0 0 1-.586 1.414l-2.586 2.586\" />\n  <path d=\"m16 16 4 4\" />\n  <path d=\"m19 21 2-2\" />\n  <path d=\"m5 14 4 4\" />\n  <path d=\"m5 21-2-2\" />\n  <path d=\"M7.5 16.5 4 20\" />\n</svg>\n", "Roadmap": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-map\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z\" />\n  <path d=\"M15 5.764v15\" />\n  <path d=\"M9 3.236v15\" />\n</svg>\n", "Setup": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-sliders-horizontal\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10 5H3\" />\n  <path d=\"M12 19H3\" />\n  <path d=\"M14 3v4\" />\n  <path d=\"M16 17v4\" />\n  <path d=\"M21 12h-9\" />\n  <path d=\"M21 19h-5\" />\n  <path d=\"M21 5h-7\" />\n  <path d=\"M8 10v4\" />\n  <path d=\"M8 12H3\" />\n</svg>\n", "Inbox": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-inbox\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <polyline points=\"22 12 16 12 14 15 10 15 8 12 2 12\" />\n  <path d=\"M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11\" />\n</svg>\n", "Pipeline": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-columns-3\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\" />\n  <path d=\"M9 3v18\" />\n  <path d=\"M15 3v18\" />\n</svg>\n", "Saved": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-bookmark\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z\" />\n</svg>\n", "Dismissed": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-archive\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <rect width=\"20\" height=\"5\" x=\"2\" y=\"3\" rx=\"1\" />\n  <path d=\"M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8\" />\n  <path d=\"M10 12h4\" />\n</svg>\n", "Brand": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-feather\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M14.086 18.412A2 2 0 0 1 12.67 19H5v-7.672a2 2 0 0 1 .586-1.414L11.75 3.75a6 6 0 1 1 8.49 8.49z\" />\n  <path d=\"M16 8 2 22\" />\n  <path d=\"M17.488 15H9\" />\n</svg>\n", "Pulse": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-activity\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2\" />\n</svg>\n", "Weekly": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-calendar-days\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M8 2v3\" />\n  <path d=\"M16 2v3\" />\n  <rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\" />\n  <path d=\"M3 9h18\" />\n  <path d=\"M8 13h.01\" />\n  <path d=\"M12 13h.01\" />\n  <path d=\"M16 13h.01\" />\n  <path d=\"M8 17h.01\" />\n  <path d=\"M12 17h.01\" />\n  <path d=\"M16 17h.01\" />\n</svg>\n", "Monitor": "<svg aria-hidden=\"true\"\n  class=\"lucide lucide-bell\"\n  xmlns=\"http://www.w3.org/2000/svg\"\n  width=\"24\"\n  height=\"24\"\n  viewBox=\"0 0 24 24\"\n  fill=\"none\"\n  stroke=\"currentColor\"\n  stroke-width=\"2\"\n  stroke-linecap=\"round\"\n  stroke-linejoin=\"round\"\n>\n  <path d=\"M10.268 21a2 2 0 0 0 3.464 0\" />\n  <path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\" />\n</svg>\n"}
const modes=[
  ['Discover',"I don't know what to build.",'Discover'],
  ['Validate','I have an idea. Will anyone pay for it?','Validate'],
  ['Acquire','I have a product. Where are my customers?','Inbox']
]
const route=()=>location.hash==='#acquire'?'Inbox':pages.find(x=>location.hash==='#'+x.toLowerCase())||'Discover'
const unknownPage=location.hash&&location.hash!=='#acquire'&&!pages.some(x=>location.hash==='#'+x.toLowerCase())
let page=route()
window.addEventListener('hashchange',()=>{if(page!==route()) go(route())})
let filter=''
let showOffTopic=false
state.followups??={};state.value??={};state.fit??={};let tier='',freshDays=0
const view=$('section')
const split=text=>(text||'').split(',').map(t=>t.trim()).filter(Boolean)
function el(parent,tag,text,cls){
  const node=document.createElement(tag)
  if(text!=null) node.textContent=text
  if(cls) node.className=cls
  parent.append(node)
  return node
}
function button(parent,text,click,active=false){
  const b=el(parent,'button',text,active?'active':'')
  b.type='button'
  b.onclick=click
  return b
}
function edit(parent,label,value,onchange,tag='input'){
  const field=el(el(parent,'label',label),tag)
  field.value=value||''
  field.oninput=()=>{onchange(field.value);save()}
  return field
}
function link(parent,item){
  const a=el(parent,'a',item.title+' ↗')
  a.href=item.link||'https://news.ycombinator.com/item?id='+item.id
  a.target='_blank'
  a.rel='noopener noreferrer'
}
function go(name){
  page=name
  const hash='#'+name.toLowerCase()
  if(location.hash!==hash) history.pushState(null,'',hash)
  filter='';tier=''
  $('#status').textContent=''
  render()
  window.scrollTo(0,0)
}
async function api(path,data){
  const r=await fetch('/api/desk/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
  const value=await r.json().catch(()=>({error:r.status>=500?'The server took too long or failed ('+r.status+'). Try again in a minute.':'Unexpected response from the server ('+r.status+').'}))
  if(r.status===402||value.upgrade){
    const e=Error((value.error||'This needs Pro.')+' Upgrade for $5 a month.');e.upgrade=true
    const s=document.querySelector('#status');if(s){s.replaceChildren(e.message+' ');const a=document.createElement('a');a.href=upgradeUrl('');a.textContent='See Pro →';s.append(a)}
    throw e
  }
  if(value.error) throw Error(value.error)
  if(!r.ok) throw Error('Request failed ('+r.status+'). Try again in a minute.')
  return value
}
// Placeholder cards shaped like the content that is on its way. Remove it when the content arrives.
function skeleton(parent,label,rows=3){
  const box=el(parent,'div',null,'loading')
  box.setAttribute('role','status')
  box.setAttribute('aria-busy','true')
  el(box,'p',label,'loading-label')
  for(let i=0;i<rows;i++){
    const card=el(box,'div',null,'bone-card')
    card.setAttribute('aria-hidden','true')
    for(const width of ['38%','92%','71%']) el(card,'span',null,'bone').style.width=width
  }
  return box
}
function action(parent,label,fn){
  const b=button(parent,label,async()=>{
    b.disabled=true
    b.setAttribute('aria-busy','true')
    b.textContent='Working…'
    try{await fn()}catch(e){el(parent,'p',e.message)}
    finally{b.disabled=false;b.removeAttribute('aria-busy');b.textContent=label}
  })
  return b
}
const profile=state.profile
const sources=['HN','GitHub','Reddit','X','App Reviews',...communities,...Object.keys(sites)]
for(const name of [...sources,'Slack','Telegram']){
  const alert=!sources.includes(name)
  const label=el($(alert?'#alerts':'#sources'),'label')
  const box=el(label,'input')
  box.type='checkbox'
  box.value=name
  const needsKey=!alert&&(name==='X'?!services.X:name in sites&&!services.Web)
  box.disabled=alert?!services[name]:needsKey
  box.checked=!box.disabled&&!alert&&(state.sources||['HN','GitHub','Reddit']).includes(name)
  label.append(' '+(name==='GitHub'?'GitHub Issues':name==='App Reviews'?'App Store reviews · no key':name)+(needsKey?name==='X'&&services.plan==='free'?' · Pro':' · needs API key':alert&&box.disabled?(services.cloud?' · not connected':' · needs an account'):''))
}
if(!services.Slack||!services.Telegram){
  const how=el($('#alerts'),'a',services.cloud?'Connect alerts in Settings →':'Alerts need an account →')
  how.href=services.cloud?'/settings':'/account'
}
function summarizeSources(){
  const selected=Array.from(document.querySelectorAll('#sources :checked'),b=>b.value==='HN'?'Hacker News':b.value==='GitHub'?'GitHub Issues':b.value)
  const alerts=Array.from(document.querySelectorAll('#alerts :checked'),b=>b.value)
  $('#summary').textContent='Sources and alerts · '+(selected.slice(0,3).join(', ')||'Select sources')+(selected.length>3?' +'+(selected.length-3):'')+(alerts.length?' · '+alerts.join(', '):'')
}
$('#scan').addEventListener('change',summarizeSources)
summarizeSources()
$('#terms').value=state.terms||''
$('#offer').value=state.offer||profile.offer||''
$('#sub').value=state.sub||''
// Free plan: Discover and Validate. Everything for finding customers needs Pro.
const PRO_PAGES=['Setup','Inbox','Pipeline','Saved','Dismissed','Brand','Pulse','Weekly','Monitor']
function locked(name){return services.plan==='free'&&PRO_PAGES.includes(name)}
const upgradeUrl=(feature,next=location.pathname+location.hash)=>'/upgrade?'+new URLSearchParams({feature,next:'/app?upgraded=1'+(next.includes('#')?next.slice(next.indexOf('#')):'')})
function upgrade(feature){location.href=upgradeUrl(feature,'/app#'+feature.toLowerCase())}
function planBadge(){
  const link=$('#plan');if(!link) return
  link.hidden=!services.cloud
  const pro=services.plan==='pro'
  link.textContent=pro?'Pro':'Free · Upgrade'
  link.className='plan-link'+(pro?' is-pro':'')
  link.href=pro?'/settings':upgradeUrl('')
}
function paywall(parent,name){
  const box=el(parent,'div',null,'panel paywall')
  el(box,'img',null,'spot').src='/plane.webp'
  el(box,'h2',name+' is part of Pro')
  el(box,'p','Free covers Discover and Validate. Pro finds the people asking for what you sell, drafts replies, tracks them in a pipeline and alerts you in Slack or Telegram.')
  const price=el(box,'p',null,'price')
  el(price,'s','$20')
  el(price,'b','$5')
  el(price,'span','per month · launch price · cancel any time')
  const list=el(box,'ul')
  for(const line of ['Conversation inbox with lead scores','AI reply drafts in your voice','Pipeline from first reply to won','Scheduled scans with Slack and Telegram alerts','Guided setup from your website']) el(list,'li',line)
  const row=el(box,'div',null,'tools')
  const buy=button(row,'Upgrade to Pro',()=>upgrade(name))
  buy.className='primary'
  button(row,'Keep exploring for free',()=>go('Discover'))
}

function setup(){
  const box=el(view,'div',null,'panel')
  el(box,'img',null,'spot').src='/fox.webp'
  el(box,'h2','Start with your website')
  const guided=el(box,'p')
  const guide=el(guided,'a',profile.onboarded?'Run guided setup again →':'Prefer a guided setup? Let IntentDesk read your site step by step →')
  guide.href='/start'+(profile.url?'?url='+encodeURIComponent(profile.url):'')
  const row=el(box,'div',null,'row')
  const website=edit(row,'Website',profile.url,x=>profile.url=x)
  website.placeholder='yourcompany.com'
  action(row,'Suggest keywords',async()=>{
    // No website: suggest from the product description instead.
    const result=await api('website',{url:website.value,offer:$('#offer').value,analyze:true})
    delete result.copy;Object.assign(profile,result)
    $('#offer').value=result.offer
    $('#terms').value=result.keywords.slice(0,3).join(', ')
    if(result.subreddits?.length) $('#sub').value=result.subreddits.slice(0,5).join(', ')
    save()
    render()
  }).className='primary'
  el(box,'p','No website? Describe your product in "Product or idea" below, then press Suggest keywords. Choose up to three search terms.')
  const fields=el(box,'div',null,'row')
  edit(fields,'Target audience',profile.audience,v=>profile.audience=v)
  edit(fields,'Competitors, comma separated',profile.rivals,v=>profile.rivals=v)
  edit(fields,'Exclude phrases',profile.exclude,v=>profile.exclude=v)
  const chips=el(box,'div',null,'tools')
  for(const word of profile.keywords||[]){
    const selected=split($('#terms').value)
    button(chips,word,()=>{
      const values=split($('#terms').value)
      if(values.includes(word)) values.splice(values.indexOf(word),1)
      else {if(values.length>=3) values.pop();values.push(word)}
      $('#terms').value=values.join(', ')
      render()
    },selected.includes(word)).title=profile.keywordPosts?.[word]?profile.keywordPosts[word]+' matching Reddit posts':''
  }
  if(profile.subreddits?.length){
    el(box,'p','Subreddits · up to 5, ranked by where these phrases actually appear')
    const subChips=el(box,'div',null,'tools')
    for(const name of profile.subreddits){
      const chosen=split($('#sub').value)
      button(subChips,'r/'+name,()=>{
        const values=split($('#sub').value)
        if(values.includes(name)) values.splice(values.indexOf(name),1)
        else {if(values.length>=5) values.pop();values.push(name)}
        $('#sub').value=values.join(', ')
        render()
      },chosen.includes(name))
    }
  }
  if(profile.droppedKeywords?.length) el(box,'small','Dropped, no Reddit posts use them: '+profile.droppedKeywords.join(', '))
  el(box,'small',(profile.redditChecked?'Phrases checked against past Reddit posts. ':'')+'Competitors are suggested only when comparisons appear on the page.')
  view.append($('#scan'))
  el(view,'small',Object.entries(services).map(([k,v])=>k+' '+(v?'configured':'needs key')).join('  ·  '))
}
// Pipeline drag and drop (desktop). The stage menu on each card covers keyboard and touch.
const DRAG_TYPE='application/x-intentdesk-lead'
let dragging=null
function draggableCard(box,id){
  if(!box) return
  box.draggable=true
  box.classList.add('draggable')
  box.addEventListener('dragstart',e=>{
    // Let people select text, use the menu or fields inside a card without starting a drag.
    if(e.target!==box&&e.target.closest?.('select,input,textarea,button,summary,details[open]')){e.preventDefault();return}
    dragging=id
    e.dataTransfer.effectAllowed='move'
    e.dataTransfer.setData(DRAG_TYPE,id)
    e.dataTransfer.setData('text/plain',id)
    requestAnimationFrame(()=>box.classList.add('is-dragging'))
  })
  box.addEventListener('dragend',()=>{
    dragging=null
    box.classList.remove('is-dragging')
    document.querySelectorAll('.lane.is-over').forEach(l=>l.classList.remove('is-over'))
  })
}
function dropLane(lane){
  const accepts=e=>dragging!==null&&[...e.dataTransfer.types].includes(DRAG_TYPE)
  lane.addEventListener('dragenter',e=>{if(accepts(e)){e.preventDefault();lane.classList.add('is-over')}})
  lane.addEventListener('dragover',e=>{if(accepts(e)){e.preventDefault();e.dataTransfer.dropEffect='move';lane.classList.add('is-over')}})
  lane.addEventListener('dragleave',e=>{if(!lane.contains(e.relatedTarget)) lane.classList.remove('is-over')})
  lane.addEventListener('drop',e=>{
    if(!accepts(e)) return
    e.preventDefault()
    lane.classList.remove('is-over')
    const id=e.dataTransfer.getData(DRAG_TYPE)||dragging
    dragging=null
    const to=lane.dataset.stage
    if(!id||!stages.includes(to)||(state.stage[id]||'New')===to) return
    state.stage[id]=to
    save()
    render()
    const s=$('#status');if(s) s.textContent='Moved to '+to+'.'
  })
}
function card(parent,item,compact=false){
  const id=item.id
  const box=el(parent,'article')
  el(box,'small',[item.source||'HN',item.author,item.date?.slice(0,10)||'Undated'].join(' · '))
  link(box,item)
  if(item.repository) el(box,'small',[item.repository+' #'+item.issueNumber,...(item.labels||[]).slice(0,3)].join(' · '))
  el(box,'strong',item.tier+' · '+item.score+'/100', 'score '+item.tier.split(' ')[0])
  if(buyerSignal(item)) el(box,'strong','Buying intent · Last hour')
  if(item.adjustment) el(box,'small','Workspace feedback '+(item.adjustment>0?'+':'')+item.adjustment+' · Similar leads for '+item.term)
  for(const tag of item.tags||[]) el(box,'strong',tag)
  if(item.budget) el(box,'strong',item.budget)
  const area=compact?el(box,'details'):box
  if(compact) el(area,'summary','View lead')
  el(area,'small',item.aiRanked?'AI assessment':'Local scoring')
  el(area,'blockquote',item.proof||item.excerpt)
  if(item.paymentProof && item.paymentProof!==item.proof) el(area,'blockquote',item.paymentProof,'payment')
  el(area,'small',[item.term && 'Matched “'+item.term+'”',item.why].filter(Boolean).join(' · '))
  if(item.proof && item.proof!==item.excerpt){
    const more=el(area,'details')
    el(more,'summary','Read full excerpt')
    el(more,'p',item.excerpt)
  }
  if(item.date && Date.parse(item.date)<Date.now()-30*86400000) el(area,'strong','Archive · over 30 days old')
  const stage=el(box,'select')
  stage.ariaLabel='Lead stage'
  for(const name of stages) stage.add(new Option(name,name))
  stage.value=state.stage[id]||'New'
  stage.onchange=()=>{state.stage[id]=stage.value;save();render()}
  const details=el(area,'details')
  el(details,'summary','Review reply & notes')
  const template=!state.drafts[id]&&!state.ai[id]&&!item.aiRanked
  const draft=edit(details,template?'Reply template · edit before posting':'Reply · manual posting only',state.drafts[id]??item.reply,v=>state.drafts[id]=v,'textarea')
  if(template&&!services.AI) el(details,'small','Add an OpenRouter or OpenAI key to get a draft written for this post.')
  const tools=el(details,'div',null,'tools')
  action(tools,'Copy reply',async()=>{await navigator.clipboard.writeText(draft.value);el(tools,'small','Copied')})
  button(tools,'Approve as style example',()=>{profile.samples=[...(profile.samples||[]),draft.value].slice(-5);save();render()})
  if(services.AI) action(tools,'Assess fit & draft',async()=>{
    state.ai[id]=await api('assist',{offer:state.offer,audience:profile.audience,samples:profile.samples,excerpt:item.excerpt})
    save();render()
  })
  const ai=state.ai[id]
  if(ai){
    el(details,'p',ai.score+'/100 · '+ai.why+'\n'+ai.reply)
    button(details,'Use suggestion',()=>{draft.value=ai.reply;state.drafts[id]=ai.reply;save()})
  }
  edit(details,'Notes and outcomes',state.notes[id],v=>state.notes[id]=v,'textarea')
  const followup=edit(details,'Follow up on',state.followups[id],v=>state.followups[id]=v)
  followup.type='date'
  followup.value=state.followups[id]||''
  const amount=edit(details,'Deal value (USD)',state.value[id],v=>state.value[id]=v)
  amount.type='number'
  amount.min='0'
  amount.step='0.01'
  const fit=el(details,'select')
  fit.ariaLabel='Buyer fit'
  for(const label of ['Unreviewed','Confirmed buyer','False positive']) fit.add(new Option(label,label))
  fit.value=state.fit[id]||'Unreviewed'
  fit.onchange=()=>{state.fit[id]=fit.value;save();render()}
  if(state.fit[id]) el(area,'small',state.fit[id])
  const actions=el(area,'div',null,'tools')
  for(const [key,label] of [['saved','Save'],['hidden','Dismiss']]){
    button(actions,state[key][id]?'Restore':label,()=>{
      const restore=state[key][id]
      delete state.saved[id];delete state.hidden[id]
      if(!restore) state[key][id]=state.history[id]||state.items.find(row=>row.id===id)||item
      save();render()
    })
  }
}
async function weekly(items){
  const slot=el(view,'div')
  const wait=skeleton(slot,'Loading weekly report…',2)
  try{
    const current=await api('monitor',{}).finally(()=>wait.remove())
    reports(slot,items,profile,state.offer,'Weekly',current.history||[])
  }catch(error){
    el(slot,'p','Scheduled history unavailable. Showing browser history only. '+error.message)
    reports(slot,items,profile,state.offer,'Weekly',[])
  }
}
async function monitoring(){
  const wait=skeleton(view,'Loading scheduled scans…',1)
  const current=await api('monitor',{}).finally(()=>wait.remove())
  const panel=el(view,'div',null,'panel')
  el(panel,'img',null,'spot').src=current.minutes?'/radio.webp':'/sleep.webp'
  el(panel,'h2',current.minutes?'Scanning every '+current.minutes+' minutes':'Monitoring paused')
  el(panel,'p',current.query?new URLSearchParams(current.query).get('q'):'Choose keywords and alert channels in Setup first.')
  el(panel,'p','Next configuration · '+searchParams().get('q')+' / '+searchParams().getAll('source').join(', ')+' / Alerts: '+(searchParams().getAll('alert').join(', ')||'off'))
  el(panel,'small','Runs while this server is online. Saving uses the current search and selected alerts.')
  const minutes=el(panel,'select')
  for(const m of [0,5,15,60,360,1440]) minutes.add(new Option(m?m+' min':'Off',m))
  minutes.value=current.minutes
  minutes.ariaLabel='Scan interval'
  const freshLabel=el(panel,'label',null,'digest')
  const fresh=el(freshLabel,'input')
  fresh.type='checkbox'
  fresh.checked=!!current.freshBuyers
  freshLabel.append(' Fast buyer alerts · Check every 5 minutes')
  el(panel,'small','Only alert on posts under an hour old scoring 70+ that mention a budget, switching or a request for options. Select Slack or Telegram in Setup. Frequent scans increase source and AI usage.')
  let previousInterval=current.freshBuyers?'15':minutes.value
  fresh.onchange=()=>{
    if(fresh.checked&&!minutes.disabled) previousInterval=minutes.value
    minutes.disabled=fresh.checked
    minutes.value=fresh.checked?'5':previousInterval
    minutes.onchange()
  }
  const label=el(panel,'label',null,'digest')
  const digest=el(label,'input')
  digest.type='checkbox'
  digest.checked=!!current.weeklyTelegram
  label.append(' Send a weekly Telegram digest of scheduled scans')
  const dailyLabel=el(panel,'label',null,'digest')
  const daily=el(dailyLabel,'input')
  daily.type='checkbox'
  daily.checked=!!current.dailyEmail
  dailyLabel.append(' Email me up to five new matches daily at my verified address')
  if(current.emailNext) el(panel,'small','Next email check · '+new Date(current.emailNext).toLocaleString())
  const note=el(panel,'small')
  minutes.onchange=()=>{
    daily.disabled=!Number(minutes.value)
    digest.disabled=!services.Telegram||!Number(minutes.value)
    note.textContent=!services.Telegram?(services.cloud?'Connect Telegram in Settings to enable the digest.':'Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID on the server to connect Telegram.'):!Number(minutes.value)?'Select a scan interval to enable weekly delivery.':'First digest after seven days, on the next scheduled scan.'
  }
  minutes.disabled=fresh.checked
  minutes.onchange()
  if(current.digestNext) el(panel,'p','Next digest · '+new Date(current.digestNext).toLocaleString())
  if(current.digestLast) el(panel,'p','Last digest · '+new Date(current.digestLast).toLocaleString())
  if(current.digestError) el(panel,'p',current.digestError)
  const urls=edit(panel,'Competitor pricing URLs · one per line',current.pricingUrls.join('\n'),()=>{},'textarea')
  action(panel,'Save monitoring',async()=>{
    const params=searchParams()
    if(Number(minutes.value) && (!params.has('source') || split(params.get('q')).length>3)) throw Error('Select sources and up to three terms in Setup')
    const query=params.toString()
    await api('monitor',{settings:{freshBuyers:fresh.checked,dailyEmail:!daily.disabled&&daily.checked,weeklyTelegram:!digest.disabled&&digest.checked,minutes:Number(minutes.value),query,pricingUrls:urls.value.split('\n').map(x=>x.trim()).filter(Boolean)}})
    render()
  })
  if(current.lastRun) el(panel,'p','Last scan · '+new Date(current.lastRun).toLocaleString()+' '+current.error)
  if(current.latest?.alerts?.length) el(panel,'small',current.latest.alerts.join(' · '))
  if(current.latest) button(panel,'Open latest results',()=>{
    for(const item of [...state.items,...current.latest.items]) state.history[item.id]=item
    state.items=current.latest.items
    save();go('Inbox')
  })
  for(const [url,entries] of Object.entries(current.snapshots)){
    const details=el(panel,'details')
    el(details,'summary',url+' · '+entries.length+' versions')
    for(const entry of [...entries].reverse()) el(details,'p',entry.date+'\n'+entry.copy)
  }
}
function searchParams(){
  const params=new URLSearchParams({q:$('#terms').value,sub:$('#sub').value,exclude:profile.exclude||''})
  params.set('offer',page==='Discover'?'':$('#offer').value.slice(0,500))
  params.set('audience',profile.audience||'')
  const rules=[...(profile.surface||[]).map(r=>'Surface: '+r),...(profile.ignore||[]).map(r=>'Ignore: '+r)].join('\n').slice(0,1500)
  if(rules) params.set('rules',rules)
  if(profile.ownAccounts) params.set('own',profile.ownAccounts)
  if(services.AI&&services.plan!=='free') params.set('ai','1')
  for(const box of document.querySelectorAll('#sources :checked')) params.append('source',box.value)
  for(const box of document.querySelectorAll('#alerts :checked')) params.append('alert',box.value)
  return params
}
let keywordDiscovery=false
let dailyTopic=null
let customTerms=false
const exploreModes=el($('main'),'div',null,'tools discovery-switch')
const feedButton=button(exploreModes,'Daily discoveries',()=>switchDiscovery(false))
const searchButton=button(exploreModes,'Search by keyword',()=>switchDiscovery(true))
function switchDiscovery(keyword){
  keywordDiscovery=keyword
  render()
  if(keyword)$('#terms').focus()
  else feedButton.focus()
}
function suggestTerms(){
  $('#terms').value=ideaTerms($('#offer').value).join(', ')
  customTerms=false
}
$('#offer').addEventListener('input',()=>{
  if(page==='Validate'&&!customTerms)suggestTerms()
})
$('#terms').addEventListener('input',()=>{customTerms=!!$('#terms').value.trim()})
const suggest=button($('#scan'),'Suggest keywords from idea',()=>{suggestTerms();$('#terms').focus()})
$('#scan').insertBefore(suggest,$('#scan details'))
suggest.className='suggest-terms'
function openDaily(topic){
  dailyTopic=topic
  $('#offer').value=topic.name
  suggestTerms()
  state.researchTopic=topic.name
  go('Validate')
}
function example(parent,post){
  const row=el(parent,'div',null,'daily-example')
  el(row,'small',post.source+' · '+new Date(post.date).toLocaleDateString())
  link(row,post)
  const excerpt=post.excerpt.replace(/!?\[([^\]]*)\]\(https?:\/\/[^)]*\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/\s+/g,' ').trim()
  if(excerpt&&excerpt!==post.title)el(row,'p',excerpt+(post.excerpt.length===320?'…':''))
}
async function daily(slot,attempt=0){
  try{
    const response=await fetch('/api/desk/daily',{cache:'no-store'})
    if(!response.ok)throw Error()
    const data=await response.json()
    if(!slot.isConnected)return
    slot.replaceChildren()
    const stats=el(slot,'details',null,'daily-sources')
    const updated=data.updatedAt?'Updated '+new Date(data.updatedAt).toLocaleString():'No completed refresh'
    const failed=data.sources.filter(s=>s.error).length
    el(stats,'summary',updated+' · '+data.sources.length+' sources'+(failed?' · '+failed+' unavailable':''))
    for(const source of data.sources){
      el(stats,'p',source.name+' · '+source.count+' matches'+(source.error?' · '+source.error:'')+(source.updatedAt?' · '+new Date(source.updatedAt).toLocaleString():''))
    }
    if(data.loading){
      skeleton(slot,'Checking public discussions for repeated problems…',2)
      if(attempt<12)setTimeout(()=>{if(slot.isConnected)daily(slot,attempt+1)},1800)
      else button(slot,'Check again',()=>daily(slot))
    }else if(!data.topics.length)el(slot,'p','No repeated problems found in the past week. Try a keyword search or check back tomorrow.')
    for(const topic of data.topics){
      const article=el(slot,'article',null,'daily-topic')
      const header=el(article,'div',null,'daily-heading')
      const copy=el(header,'div')
      el(copy,'h2',topic.name)
      el(copy,'small',topic.count+' discussions across '+topic.sourceCount+(topic.sourceCount===1?' source':' sources'))
      button(header,'Validate topic',()=>openDaily(topic)).className='primary'
      el(article,'p',topic.question,'daily-question')
      example(article,topic.examples[0])
      if(topic.examples.length>1){
        const more=el(article,'details')
        el(more,'summary','Read '+(topic.examples.length-1)+' more '+(topic.examples.length===2?'example':'examples'))
        for(const post of topic.examples.slice(1))example(more,post)
      }
    }
  }catch{
    slot.replaceChildren()
    el(slot,'p','Daily discoveries are unavailable. You can still search by keyword.')
    button(slot,'Try again',()=>daily(slot))
  }
}
function render(){
  const feed=page==='Discover'&&!keywordDiscovery
  exploreModes.hidden=page!=='Discover'
  suggest.hidden=page!=='Validate'
  for(const [b,pressed] of [[feedButton,!keywordDiscovery],[searchButton,keywordDiscovery]]){
    b.classList.toggle('active',pressed)
    b.setAttribute('aria-pressed',String(pressed))
  }
  $('main').insertBefore(exploreModes,$('#status'))

  $('main').insertBefore($('#scan'),$('#status'))
  const exploring=['Discover','Validate','Competitors'].includes(page)
  $('#scan').hidden=feed||locked(page)||!exploring&&!['Setup','Inbox'].includes(page)
  const mode=page==='Discover'||page==='Roadmap'?'Discover':page==='Validate'||page==='Competitors'?'Validate':'Acquire'
  const bar=$('#modes')
  bar.replaceChildren()
  for(const [name,description,target] of modes){
    const b=button(bar,name,()=>go(target),mode===name)
    b.setAttribute('aria-pressed',String(mode===name))
    el(b,'span',description)
  }
  $('#intent').textContent=({
    Discover:feed?'Repeated problems from the past seven days, ranked by number of sources, then discussions.':'Search a market or a task. Look for repeated complaints and manual work.',
    Validate:'Describe your idea. Review the suggested keywords, then test them against public posts.',
    Competitors:'Search a competitor name to find pricing complaints, missing features and switching plans.',
    Inbox:'Find people asking for a solution. Review their words before you reply.'
  })[page]||''
  $('#terms').placeholder=({Discover:'invoice reconciliation, manual invoicing',Validate:'invoice automation, billing software',Competitors:'HubSpot, Pipedrive'})[page]||'postgres, uptime or an X post URL'
  $('#offer').parentElement.hidden=page==='Discover'
  $('#scan button').textContent=({Discover:'Find pain points',Validate:'Test my idea',Competitors:'Research competitors'})[page]||'Scan conversations'
  $('h1').textContent=page==='Setup'?'Find your buyers':page==='Inbox'?'Conversation inbox':page
  $('nav').replaceChildren()
  for(const [group,names] of Object.entries({
    Research:['Discover','Validate','Competitors','Roadmap'],
    Acquire:['Setup','Inbox','Pipeline','Saved','Dismissed','Brand'],
    Reports:['Pulse','Weekly','Monitor']
  })){
    el($('nav'),'small',group)
    for(const name of names){
      const entry=button($('nav'),name,()=>go(name),page===name)
      entry.insertAdjacentHTML('afterbegin',icons[name])
      if(locked(name)) el(entry,'em','Pro','pro-tag')
      if(page===name) entry.setAttribute('aria-current','page')
    }
  }
  view.replaceChildren()
  planBadge()
  if(locked(page)) return paywall(view,page)
  if(feed){
    const slot=el(view,'div')
    skeleton(slot,'Loading daily discoveries…')
    return daily(slot)
  }
  if(page==='Validate'&&dailyTopic){
    const examples=dailyTopic.examples.map(post=>classify({...post,term:dailyTopic.name,id:'daily-'+post.link}))
    const note=el(view,'details',null,'panel')
    el(note,'summary',dailyTopic.name+' · '+examples.length+' examples from daily discoveries')
    for(const post of examples)example(note,post)
    const context={...state,offer:dailyTopic.name,terms:'',items:examples,researchTopic:dailyTopic.name,pilotTests:state.pilotTests??={}}
    delete state.researchTopic
    return research(page,view,examples,context,save,go,api)
  }
  if(page==='Monitor') return monitoring().catch(e=>{
    const p=el(view,'div',null,'panel')
    el(p,'h2','Scheduled scans are unavailable')
    el(p,'p',/database|sign in/i.test(e.message)?'Scheduled scans and alerts run on the server, so they need an account. Your manual scans still work.':e.message)
    const a=el(p,'a',services.cloud?'Open settings →':'Go to account →');a.href=services.cloud?'/settings':'/account'
  })
  if(page==='Setup') return setup()
  const personalize=workspaceRanker(state)
  const ranked=item=>personalize(item.tier?item:classify(item,{offer:state.offer,terms:item.term,audience:profile.audience}))
  const all=Object.values({...state.history,...state.saved,...Object.fromEntries(state.items.map(i=>[i.id,i]))})
    .filter(i=>!state.hidden[i.id]).map(ranked).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date))
  if(page==='Pulse'){
    const wait=skeleton(view,'Loading Pulse…')
    import('./pulse.mjs').then(({pulse})=>{wait.remove();if(page==='Pulse') pulse(view,all,go,card)}).catch(()=>{wait.remove();el(view,'p','Could not load Pulse. Refresh the page to try again.','panel')})
    return
  }
  if(page==='Roadmap'){
    const wait=skeleton(view,'Loading Roadmap…')
    import('./product.mjs').then(({product})=>{wait.remove();if(page==='Roadmap') product(view,all,state,save,go)}).catch(()=>{wait.remove();el(view,'p','Could not load Roadmap. Refresh the page to try again.','panel')})
    return
  }
  if(page==='Pipeline'&&!all.length){
    const p=el(view,'div',null,'starter')
    const copy=el(p,'div')
    el(copy,'h2','Your pipeline fills from the inbox')
    el(copy,'p','Scan conversations, then set a lead to Contacted, In conversation or Won. Follow-ups and recorded revenue show up here.')
    button(copy,'Go to Inbox',()=>go('Inbox'),true)
    const img=el(p,'img',null,'research-art');img.src='/plane.webp';img.alt=''
    return
  }
  if(page==='Pipeline'){
    const now=new Date()
    const today=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
    const due=all.filter(i=>state.followups[i.id] && state.followups[i.id]<=today && state.stage[i.id]!=='Won')
    const summary=el(view,'div',null,'panel')
    const won=all.filter(i=>state.stage[i.id]==='Won')
    const total=won.reduce((sum,i)=>sum+Math.max(0,Number(state.value[i.id])||0),0)
    el(summary,'h2',won.length+' won · '+total.toLocaleString('en-US',{style:'currency',currency:'USD'})+' recorded')
    for(const [source,rows] of Object.entries(Object.groupBy(all,i=>i.source||'HN'))){
      const confirmed=rows.filter(i=>state.fit[i.id]==='Confirmed buyer').length
      const deals=rows.filter(i=>state.stage[i.id]==='Won').length
      el(summary,'div',source+' · '+rows.length+' scanned · '+confirmed+' confirmed · '+deals+' won')
    }
    const actions=el(summary,'details')
    el(actions,'summary',due.length+' follow-ups due')
    for(const item of due) card(actions,item,true)
    el(view,'small','Drag a card to another column, or change its stage from the menu on the card.','board-hint')
    const grid=el(view,'div',null,'grid board')
    for(const stage of stages){
      const lane=el(grid,'section',null,'lane')
      lane.dataset.stage=stage
      lane.setAttribute('aria-label',stage)
      const items=all.filter(i=>(state.stage[i.id]||'New')===stage)
      el(lane,'h2',stage+' · '+items.length)
      if(!items.length) el(lane,'p','Drop a card here','lane-empty')
      for(const item of items){
        card(lane,item,true)
        draggableCard(lane.lastElementChild,item.id)
      }
      dropLane(lane)
    }
    return
  }
  if(!all.length && !state.terms && ['Discover','Validate','Inbox'].includes(page)){
    const sample=el(view,'div',null,'starter')
    const copy=el(sample,'div')
    const [heading,hint,examples,art]={
      Discover:['What do people still do by hand?','Choose a task to start your search. You can change the wording before you scan.',['manual invoicing','spreadsheet tracking','exporting reports'],'fox'],
      Validate:['What would a buyer ask for?','Try a phrase someone might use when they have a budget or want to switch.',['willing to pay for hosting','alternative to HubSpot','budget for analytics'],'notebook'],
      Inbox:['Which conversations are worth a reply?','Search for a specific request. Open the original post before sending your reply.',['looking for a CRM','need a booking tool','recommend a web host'],'radio']
    }[page]
    el(copy,'h2',heading)
    el(copy,'p',hint)
    const choices=el(copy,'div',null,'examples')
    for(const example of examples) button(choices,example,()=>{
      $('#terms').value=example
      customTerms=true
      $('#terms').focus()
    })
    if(page==='Inbox') button(copy,'Suggest keywords from my website',()=>go('Setup'))
    const img=el(sample,'img',null,'research-art')
    img.src='/'+art+'.webp';img.alt=''
    return
  }
  if(page==='Weekly') return weekly(all)
  if(page==='Brand') return brand(view,all,state,save,api,services)
  if(exploring) return research(page,view,all,state,save,go,api)
  const items=page==='Saved'?Object.values(state.saved):page==='Dismissed'?Object.values(state.hidden):state.items.filter(i=>!state.hidden[i.id])
  if(!items.length&&(page==='Saved'||page==='Dismissed')){
    const p=el(view,'div',null,'panel')
    el(p,'h2',page==='Saved'?'Nothing saved yet':'Nothing dismissed')
    el(p,'p',page==='Saved'?'Use Save on any lead in the inbox to keep it here, even after new scans.':'Leads you dismiss move here so they stop showing in the inbox. You can bring them back any time.')
    button(p,'Go to Inbox',()=>go('Inbox'),true)
    return
  }
  const tools=el(view,'div',null,'tools')
  button(tools,'Website & keywords',()=>go('Setup'))
  const chosen=el(tools,'select')
  chosen.ariaLabel='Filter signals'
  chosen.add(new Option('All signals',''))
  for(const tag of [...Object.keys(patterns),'Unanswered','Amount']) chosen.add(new Option(tag,tag))
  chosen.value=filter
  chosen.onchange=()=>{filter=chosen.value;render()}
  if(page==='Inbox'){
    const age=el(tools,'select')
    age.ariaLabel='Post age'
    for(const days of [0,1,7,30]) age.add(new Option(days===1?'Past 24 hours':days?'Past '+days+' days':'Any date',days))
    age.value=String(freshDays)
    age.onchange=()=>{freshDays=Number(age.value);render()}
  }
  const rankedItems=items.filter(i=>page!=='Inbox'||!freshDays||Date.parse(i.date)>=Date.now()-freshDays*86400000)
    .map(ranked).filter(i=>!filter||i.tags.includes(filter)).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date))
  const levels=el(view,'div',null,'tools')
  for(const name of ['','Hot','Warm','Watch','Low fit']){
    const count=rankedItems.filter(i=>!name||i.tier===name).length
    button(levels,(name||'All')+' · '+count,()=>{tier=name;render()},tier===name)
  }
  if(page==='Inbox' && rankedItems.length && !rankedItems.some(i=>i.score>=45)){
    el(view,'p','No strong buyer matches. Search the problem in buyers\' words ("toddler bedtime routine"), not your product name, and name subreddits where they post.','panel')
  }
  const offTopic=page==='Inbox'?rankedItems.filter(i=>i.offTopic).length:0
  const list=rankedItems.filter(i=>(!tier||i.tier===tier)&&(showOffTopic||page!=='Inbox'||!i.offTopic))
  if(offTopic) button(view,(showOffTopic?'Hide ':'Show ')+offTopic+' off-topic',()=>{showOffTopic=!showOffTopic;render()})
  el(tools,'small',rankedItems.some(i=>i.aiRanked)?'AI + local scoring':'Local scoring')
  if(!list.length) el(view,'p','No matching conversations. Adjust the search or filters.')
  for(const item of list) card(view,item)
}
$('#scan').onsubmit=async event=>{
  event.preventDefault()
  const submit=$('#scan button')
  if(submit.disabled) return
  const terms=$('#terms').value
  const sub=$('#sub').value
  const selected=[...document.querySelectorAll('#sources :checked')].map(box=>box.value)
  if(!selected.length || !split(terms).length || split(terms).length>3){
    $('#status').textContent='Choose sources and one to three keywords.'
    return
  }
  const origin=page
  const params=searchParams()
  submit.disabled=true
  submit.setAttribute('aria-busy','true')
  $('#status').textContent=''
  // Scans take 10-60 seconds: show where results will land and how long it has been.
  const wait=skeleton(document.createElement('div'),'Scanning '+selected.join(', ')+'…')
  view.prepend(wait)
  const started=Date.now()
  const label=wait.querySelector('.loading-label')
  const tick=setInterval(()=>{label.textContent='Scanning '+selected.join(', ')+'… '+Math.round((Date.now()-started)/1000)+'s'},1000)
  try{
    const data=await api('scan',{query:params.toString()})
    if(origin==='Validate') dailyTopic=null
    for(const item of [...state.items,...data.items]) state.history[item.id]=item
    state.history=Object.fromEntries(Object.entries(state.history).filter(([id])=>state.stage[id]||state.saved[id]||state.followups[id]||state.fit[id]||state.notes[id]).concat(Object.entries(state.history).slice(-400)))
    Object.assign(state,{items:data.items,terms,offer:$('#offer').value,sub,sources:selected})
    save()
    if(page===origin) go(['Discover','Validate','Competitors'].includes(origin)?origin:'Inbox')
    $('#status').textContent=[...data.failed,...data.alerts].join(' · ')||(data.items.length+' conversations found')
  }catch(e){$('#status').textContent='Scan failed · '+e.message}
  finally{clearInterval(tick);wait.remove();submit.disabled=false;submit.removeAttribute('aria-busy')}
}
$('#status').textContent=''
render()
if(new URLSearchParams(location.search).get('upgraded')==='1'){
  const rest=new URLSearchParams(location.search);rest.delete('upgraded')
  history.replaceState(null,'',location.pathname+(rest.size?'?'+rest:'')+location.hash)
  $('#status').textContent='Activating Pro…'
  for(let i=0;i<15&&services.plan==='free';i++){
    await new Promise(r=>setTimeout(r,2000))
    const next=await fetch('/api/desk/services',{cache:'no-store'}).then(r=>r.json()).catch(()=>null)
    if(next) Object.assign(services,next)
  }
  $('#status').textContent=services.plan==='free'?'Pro is not active yet. Check your payment status in Settings before trying again.':'Pro is active. Welcome aboard.'
  render()
}
if(new URLSearchParams(location.search).get('scan')==='1'){
  history.replaceState(null,'',location.pathname+location.hash)
  if($('#terms').value.trim()) $('#scan').requestSubmit()
}
if(servicesError) $('#status').textContent='Some features are offline: '+servicesError+'. Manual scans of open sources still work.'
else if(unknownPage) $('#status').textContent='That page does not exist, so Discover is shown instead.'






