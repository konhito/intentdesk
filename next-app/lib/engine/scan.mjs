// Scan pipeline, moved from the old root server.mjs.
import {community,communities} from './communities.mjs'
import {competitorScanQueries,parseCompetitors} from './competitors.mjs'
import {rerank,github,web} from './providers.mjs'
import {sites,classify} from './signals.mjs'
import {reddit,twitter} from './social.mjs'
import {appReviews} from './appstore.mjs'

const rules = [
  [5, 'Seeking options', /recommend|looking for|alternatives? to|what (do you|are you)|any suggestions|is there (a|any)/i],
  [4, 'Switching', /switching (from|away)|moving (off|away)|replace (our|my)|cheaper than/i],
  [3, 'Pain point', /too expensive|frustrat|struggling|painful|wish there|tired of/i],
  [1, 'Question', /\?/]
]

async function hackerNews(term, matchTerm = term) {
  const url = new URL('https://hn.algolia.com/api/v1/search_by_date')
  url.searchParams.set('query',term)
  url.searchParams.set('hitsPerPage',80)
  url.searchParams.set('numericFilters','created_at_i>'+Math.floor(Date.now()/1000-30*86400))
  const response = await fetch(url,{signal:AbortSignal.timeout(20000)})
  if(!response.ok) throw Error('Search unavailable')
  const {hits} = await response.json()
  const results = []
  const needle = (matchTerm || term).toLowerCase()
  for(const hit of hits){
    if(/who is hiring|who wants to be hired|freelancer\? seeking/i.test(hit.story_title || hit.title || '')) continue
    const body = (hit.comment_text || hit.story_text || '').replace(/<[^>]*>/g,' ')
      .replaceAll('&#x27;',"'").replaceAll('&quot;','"').replaceAll('&amp;','&')
      .replaceAll('&#x2F;','/').replace(/\s+/g,' ').trim()
    const text = [hit.title,body].filter(Boolean).join(' ')
    const matchIndex = text.toLowerCase().indexOf(needle)
    if(matchIndex<0) continue
    const excerpt = text.slice(Math.max(0,matchIndex-250),matchIndex+400)
    results.push({id:hit.objectID,threadId:hit.story_id||hit.objectID,title:hit.story_title || hit.title || 'Discussion',
      author:hit.author,date:hit.created_at,term,excerpt,comments:hit.num_comments})
  }
  return results
}

// query is the URL-encoded form the client sends: q, source, sub, exclude, offer, audience, ai, rivals, mode.
export async function scan(query, free=false) {
  const params = new URLSearchParams(query)
  const rivals = (params.get('rivals')||'').trim()
  const competitorMode = params.get('mode') === 'competitors'
  const terms = [...new Set((params.get('q')||'').split(',').map(t=>t.trim().slice(0,300)).filter(Boolean))].slice(0,3)
  const competitorList = competitorMode ? parseCompetitors(rivals || params.get('q') || '', 5) : []
  const sub = (params.get('sub')||'').trim()
  const sources = params.getAll('source')
  const jobs = []
  const notes = []
  if(competitorMode){
    const activeSources = sources.length ? sources : ['HN']
    for(const source of activeSources){
      if(free && source==='X') continue
      const isWeb = Object.hasOwn(sites, source)
      for(const {query:q, competitor, match} of competitorScanQueries(competitorList, source, isWeb)){
        if(communities.includes(source)) jobs.push({source,term:competitor,competitor,run:()=>community(source,q)})
        else if(source==='GitHub') jobs.push({source,term:competitor,competitor,run:()=>github(q)})
        else if(isWeb) jobs.push({source,term:competitor,competitor,run:()=>web(q,source)})
        else if(source==='HN') jobs.push({source,term:competitor,competitor,run:()=>hackerNews(q,match||competitor)})
        else if(source==='Reddit') jobs.push({source,term:competitor,competitor,run:async()=>{
          const {posts,subs,guessed} = await reddit(q,sub)
          if(guessed) notes.push('Reddit ('+competitor+') searched r/'+subs.join(', r/')+' — set subreddits under Sources for better matches')
          return posts
        }})
        else if(source==='X') jobs.push({source,term:competitor,competitor,run:()=>twitter(q)})
        else if(source==='App Reviews') jobs.push({source,term:competitor,competitor,run:()=>appReviews(q)})
      }
    }
  } else {
    for(const term of terms){
      const postId = term.match(/^https?:\/\/(?:www\.)?(?:x|twitter)\.com\/(?:i\/web\/|\w+\/)status\/(\d+)/i)?.[1]
      if(free && postId) continue
      if(postId){
        jobs.push({source:'X',term:'Linked post',run:()=>twitter('',postId)})
        continue
      }
      for(const source of communities){
        if(sources.includes(source)) jobs.push({source,term,run:()=>community(source,term)})
      }
      if(sources.includes('GitHub')) jobs.push({source:'GitHub',term,run:()=>github(term)})
      for(const source of Object.keys(sites)){
        if(sources.includes(source)) jobs.push({source,term,run:()=>web(term,source)})
      }
      if(!sources.length || sources.includes('HN')) jobs.push({source:'HN',term,run:()=>hackerNews(term)})
      if(sources.includes('Reddit')) jobs.push({source:'Reddit',term,run:async()=>{
        const {posts,subs,guessed} = await reddit(term,sub)
        if(guessed) notes.push('Reddit ('+term+') searched r/'+subs.join(', r/')+' — set subreddits under Sources for better matches')
        return posts
      }})
      if(!free && sources.includes('X')) jobs.push({source:'X',term,run:()=>twitter(term)})
      if(sources.includes('App Reviews')) jobs.push({source:'App Reviews',term,run:()=>appReviews(term)})
    }
  }
  const unique = new Map()
  const failed = notes
  const scans = await Promise.allSettled(jobs.map(async job=>{
    const rows = await job.run()
    if(job.source==='HN') return job.competitor ? rows.map(r=>({...r,term:job.term,competitor:job.competitor})) : rows
    return rows.map(({text,...item})=>{
      const term = job.term
      const index = Math.max(0,text.toLowerCase().indexOf(term.toLowerCase()))
      const excerpt = text.slice(Math.max(0,index-200),index+450)
      const [rank,reason] = rules.find(rule=>rule[2].test(excerpt)) || [0,'Mention']
      const older = Date.parse(item.date)<Date.now()-30*86400000
      return {...item,term,...(job.competitor?{competitor:job.competitor}:{}),excerpt,rank:older?-1:rank,reason:older?'Archive · '+reason:reason}
    })
  }))
  scans.forEach((result,i)=>{
    const {source,term} = jobs[i]
    if(result.status==='rejected') failed.push(source+' ('+term+') — '+result.reason.message)
    else for(const item of result.value) unique.set(item.id,item)
  })
  const excludes = (params.get('exclude')||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean)
  const context = {terms:competitorMode?competitorList:terms,offer:params.get('offer')||'',audience:params.get('audience')||'',exclude:excludes,rules:(params.get('rules')||'').slice(0,1500),rivals,competitorMode}
  const handle = s => String(s||'').trim().toLowerCase().replace(/^(@|u\/|\/u\/)/,'')
  const own = new Set((params.get('own')||'').split(',').map(handle).filter(Boolean))
  let items = [...unique.values()]
    .filter(item=>!own.size||!own.has(handle(item.author)))
    .filter(item=>!excludes.some(x=>(item.title+' '+item.excerpt).toLowerCase().includes(x)))
    .map(item=>classify(item,context))
    .sort((a,b)=>b.score-a.score || b.date.localeCompare(a.date))
  if(!free && params.get('ai')==='1'){
    const ranked = await rerank(items,context)
    items = ranked.items
    if(ranked.error) failed.push(ranked.error)
  }
  return {items,failed:[...new Set(failed)],alerts:params.getAll('alert')}
}
