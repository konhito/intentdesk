import {ideaTerms} from './idea.mjs'
import {sites} from './signals.mjs'

const compact = text => typeof text==='string' ? text
  .replace(/https?:\/\/\S+|\b\S+@\S+\b/gi,' ')
  .replace(/[^\p{L}\p{N} #+&'.-]+/gu,' ')
  .replace(/\b(?:OR|AND|NOT)\b/g,' ').replace(/\s+/g,' ').trim()
  .split(' ').slice(0,7).join(' ').slice(0,65).trim() : ''
function unique(entries){
  const seen=new Set()
  return entries.filter(entry=>{
    const key=entry.toLowerCase()
    if(!/[\p{L}\p{N}]/u.test(key)||seen.has(key))return false
    seen.add(key)
    return true
  })
}
const quote=term=>'"'+term+'"'
const alternatives=terms=>terms.length===1?quote(terms[0]):'('+terms.map(quote).join(' OR ')+')'
const buying=['looking for','any recommendations','willing to pay','need a','alternative to']
const switchers=['switching from','too expensive','replace our','moving away from']
const friction=['struggling with','manually','wasting hours','doesn’t work']
const reviewSites=new Set(['G2','Capterra','App Store','Google Play','Chrome Store'])
const pains=[
  [/\b(?:invoic\w*|late payments?)\b/i,['unpaid invoices','overdue invoices','late payments']],
  [/\b(?:customer relationship management|crm)\b/i,['CRM recommendations','CRM alternatives','switching CRM']],
  [/\b(?:postgres\w*|mysql|database)\b/i,['slow queries','database migration','connection timeout']],
  [/\b(?:lead generation|social listening|find customers)\b/i,['finding customers','lead generation tools','get my first customers']],
  [/\b(?:scheduling|appointments?)\b/i,['missed appointments','no shows','booking software']],
  [/\b(?:pull requests?|code review)\b/i,['review backlog','slow code reviews','review automation']]
]
// Build a plan only. Callers keep original terms for classification and opt in to additional requests.
export function prospectQueries({offer='',audience='',terms=[],sources=[],expand=false}={}){
  const raw=Array.isArray(terms)?terms:[]
  const explicit=unique(raw.map(compact)).slice(0,3)
  const seeds=explicit.length?explicit:unique(ideaTerms(offer).map(compact)).slice(0,3)
  const who=compact(audience)
  const sourceList=Array.isArray(sources)?unique(sources.filter(s=>typeof s==='string')):[]
  const limit=expand===true?3:1
  return Object.fromEntries(sourceList.map(source=>{
    if(!seeds.length)return [source,[]]
    const head=seeds[0]
    const topic=alternatives(seeds)
    const variants=pains.find(([pattern])=>pattern.test(head))?.[1]||[]
    let queries
    if(source==='X'||source==='Twitter'){
      const intent=[buying,switchers,friction]
      queries=intent.map((words,index)=>topic+' '+alternatives(words)+(index===2&&who?' '+quote(who):'')+' -filter:retweets')
    }else if(source==='Brave'||Object.hasOwn(sites,source)){
      const intent=reviewSites.has(source)?[friction,switchers,buying]:[buying,switchers,friction]
      queries=intent.map((words,index)=>topic+' '+alternatives(words.slice(0,3))+(index===2&&who?' '+quote(who):''))
    }else{
      // These adapters use literal titles or exact substring matching. Boolean syntax would drop results.
      if(source==='GitHub'||source==='GitHub Issues'){
        queries=[head,head+' support',head+' fails']
      }else if(source==='Reddit'){
        queries=[head,variants[0]||head+' recommendations',variants[1]||'alternative to '+head]
      }else if(source==='HN'||source==='Hacker News'){
        queries=[head,variants[0]||'alternative to '+head,variants[1]||'looking for '+head]
      }else queries=seeds
    }
    return [source,unique([...queries,...seeds]).slice(0,limit)]
  }))
}

