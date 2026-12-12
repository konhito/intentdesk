// Guided onboarding: reads a website in visible steps and plans where to listen.
// Yields one event per step change so the client can show progress as it happens.
import {readPage,profileFromHtml} from './website.mjs'
import {services,suggestProfile,describeBusiness} from './providers.mjs'
import {groundInReddit} from './grounding.mjs'

const KEY_PAGES=/^\/(pricing|plans|features?|product|solutions?|use-cases?|how-it-works|about|customers|integrations)(?:\/|$)/i
const LABELS={pricing:'Pricing',plans:'Pricing',feature:'Features',features:'Features',product:'Product',solution:'Solutions',solutions:'Solutions',
  'use-case':'Use cases','use-cases':'Use cases','how-it-works':'How it works',about:'About',customers:'Customers',integrations:'Integrations'}
const textOf=html=>html.replace(/<(script|style|noscript|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ')
  .replace(/&amp;/g,'&').replace(/&#39;|&rsquo;/g,"'").replace(/&quot;/g,'"').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
const titleOf=html=>textOf(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'')
const host=h=>h.replace(/^www\./,'')

export function keyPages(html,base){
  const seen=new Map()
  for(const [,href] of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)){
    let url
    try{url=new URL(href,base)}catch{continue}
    if(url.protocol!=='https:'||host(url.hostname)!==host(base.hostname))continue
    const match=url.pathname.match(KEY_PAGES)
    if(!match)continue
    const label=LABELS[match[1].toLowerCase()]||match[1]
    if(!seen.has(label))seen.set(label,{label,path:url.pathname.replace(/\/$/,'')||'/',url:url.origin+url.pathname})
  }
  return [...seen.values()].slice(0,4)
}

export function siteName(title,hostname){
  const first=(title.split(/\s[|·\-–—:]\s/)[0]||'').trim()
  return first&&first.length<=40?first:host(hostname).split('.')[0].replace(/^./,c=>c.toUpperCase())
}

export async function* onboard(input){
  let base
  try{base=new URL(String(input).includes('://')?String(input):'https://'+String(input).trim())}
  catch{yield {step:'visit',status:'error',message:'Enter a website address like yourcompany.com.'};return}

  yield {step:'visit',status:'start'}
  let home
  try{home=await readPage(base)}
  catch(e){yield {step:'visit',status:'error',message:(e instanceof Error?e.message:'')||'Could not open the website.'};return}
  const meta=(home.match(/<meta\b[^>]*name=["']description["'][^>]*>/i)?.[0]||'').match(/content=["']([^"']+)["']/i)?.[1]||''
  const title=titleOf(home)
  yield {step:'visit',status:'done',data:{url:base.origin,host:host(base.hostname),title,description:textOf(meta)}}

  yield {step:'pages',status:'start'}
  const candidates=keyPages(home,base)
  const pages=await Promise.all(candidates.map(async page=>{
    try{return {...page,ok:true,html:await readPage(new URL(page.url))}}catch{return {...page,ok:false,html:''}}
  }))
  yield {step:'pages',status:'done',data:{pages:pages.map(({label,path,ok})=>({label,path,ok}))}}

  yield {step:'story',status:'start'}
  const read=[{label:'Homepage',html:home},...pages.filter(p=>p.ok)]
  const texts=read.map(p=>textOf(p.html))
  const words=texts.reduce((n,t)=>n+(t.match(/\S+/g)||[]).length,0)
  let profile
  try{profile=profileFromHtml(home)}
  catch{yield {step:'story',status:'error',message:'No readable copy on the homepage. Describe your product in the workspace instead.'};return}
  profile={...profile,url:base.origin,copy:texts.join('\n\n').slice(0,8000)}
  yield {step:'story',status:'done',data:{pages:read.length,words}}

  yield {step:'understand',status:'start',ai:services.AI}
  const guess=siteName(title,base.hostname)
  const [suggested,business]=await Promise.all([suggestProfile(profile),describeBusiness({...profile,name:guess})])
  if(!business.topics.length)business.topics=(suggested.keywords||[]).slice(0,6)
  profile=suggested
  const name=business.name||guess
  if(business.competitors.length)profile.rivals=business.competitors.join(', ')
  if(business.buyers.length&&!profile.audience)profile.audience=business.buyers[0]
  yield {step:'understand',status:'done',ai:business.ai||!!profile.aiSuggested,data:{name,category:business.category,summary:business.summary||profile.offer,
    buyers:business.buyers,competitors:business.competitors}}

  yield {step:'plan',status:'start',ai:services.AI}
  const phrases=(profile.keywords||[]).slice(0,10)
  yield {step:'plan',status:'done',ai:!!profile.aiSuggested,data:{phrases,subreddits:(profile.subreddits||[]).slice(0,10),exclude:profile.exclude||''}}

  yield {step:'communities',status:'start'}
  const grounded=await groundInReddit(phrases,profile.subreddits||[])
  const keywords=grounded.keywords.map(k=>k.phrase)
  const keywordPosts=Object.fromEntries(grounded.keywords.filter(k=>k.posts).map(k=>[k.phrase,k.posts]))
  yield {step:'communities',status:'done',data:{checked:grounded.checked,keywords:grounded.keywords,dropped:grounded.dropped,subreddits:grounded.subreddits.slice(0,10)}}

  const {copy,...rest}=profile
  yield {done:true,profile:{...rest,name,category:business.category,summary:business.summary||rest.offer,buyers:business.buyers,competitors:business.competitors,
    capabilities:business.capabilities,problems:business.problems,pricing:business.pricing,integrations:business.integrations,surface:business.surface,ignore:business.ignore,topics:business.topics,keywords:keywords.length?keywords:phrases,keywordPosts,droppedKeywords:grounded.dropped,
    subreddits:grounded.subreddits.slice(0,10),redditChecked:grounded.checked}}
}
