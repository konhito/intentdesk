const day=86400000
// Cached per server process. Refreshed lazily when a request finds it stale.
const cache=new Map()
const failures=new Map()
let running

async function read(endpoint,params){
  const url=new URL(endpoint)
  url.search=new URLSearchParams(params)
  const r=await fetch(url,{headers:{'User-Agent':'IntentDesk/1.0',Accept:'application/json'},signal:AbortSignal.timeout(15000)})
  if(!r.ok) throw Error('HTTP '+r.status)
  return r.json()
}
function clean(s=''){
  return String(s||'').replace(/<!--[\s\S]*?-->|<pre\b[^>]*>[\s\S]*?<\/pre>|\x60{3}[\s\S]*?\x60{3}/gi,' ')
    .replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/&amp;/g,'&')
    .replace(/&#x2f;/gi,'/').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/[#*\s]+/g,' ').trim()
}
const feeds={
  async 'Hacker News'(){
    const data=await read('https://hn.algolia.com/api/v1/search_by_date',{tags:'ask_hn',hitsPerPage:100})
    return data.hits.map(x=>[x.title,x.story_text,'https://news.ycombinator.com/item?id='+x.objectID,x.created_at,x.author])
  },
  async 'GitHub Issues'(){
    const data=await read('https://api.github.com/search/issues',{q:'is:public is:issue is:open is:unlocked label:bug',sort:'created',order:'desc',per_page:100})
    return data.items.filter(x=>!x.pull_request && x.user?.type==='User').map(x=>[x.title,x.body,x.html_url,x.created_at,x.user.login])
  },
  async 'Stack Overflow'(){
    const data=await read('https://api.stackexchange.com/2.3/questions',{site:'stackoverflow',sort:'creation',order:'desc',pagesize:100,filter:'withbody'})
    return data.items.filter(x=>!x.closed_date && !x.is_answered).map(x=>[x.title,x.body,x.link,x.creation_date*1000,x.owner?.user_id])
  },
  async 'DEV Community'(){
    const data=await read('https://dev.to/api/articles',{tag:'help',per_page:100,top:7})
    return data.map(x=>[x.title,x.description,x.url,x.published_at,x.user?.username])
  }
}
// A topic is a research prompt, not a claim that all the authors need the same fix.
const themes=[
  ['Sign-in and permissions',/\b(?:oauth\w*|jwt|authentication|authorization|log ?in|sign ?in|access denied|permission denied|unauthorized|403|401|sso)\b/i,'Which account or permission step keeps users locked out?'],
  ['Deployments and builds',/\b(?:deploy\w*|docker\w*|ci\/cd|build failed|build error|builds?|github actions|pipelines?|kubernetes|vercel|gradle|compilation)\b/i,'Which step fails outside the local development environment?'],
  ['Data imports and exports',/\b(?:export\w*|importing|csv|excel|spreadsheet\w*|data migration|etl|pdf)\b/i,'Which format or field needs manual correction after transfer?'],
  ['Payments and billing',/\b(?:stripe|checkout|billing|invoic\w*|payment\w*|refund\w*|subscriptions?)\b/i,'Where do transactions need a manual check or correction?'],
  ['Slow or unstable apps',/\b(?:timeouts?|timed out|slow\w*|latency|freez\w*|hangs?|crash\w*|memory leak|out of memory|oom|unresponsive)\b/i,'What action triggers the slowdown, and how often does it interrupt work?'],
  ['Alerts and notifications',/\b(?:notifications?|push alert\w*|smtp|email delivery|webhooks?)\b/i,'How do people check whether a message actually arrived?'],
  ['Database operations',/\b(?:postgres\w*|mysql|sql\w*|database\w*|mongodb|redis|supabase|deadlocks?|firestore)\b/i,'Which data operation breaks, and how are people recovering?'],
  ['Package compatibility',/\b(?:npm|pnpm|pip install|dependencies|dependency|install\w*|incompatible|version conflict|compatibility)\b/i,'Which update breaks a previously working setup?'],
  ['AI coding workflows',/\b(?:copilot|codex|claude code|cursor ide|coding agents?|vibe cod\w*)\b/i,'Which generated changes keep needing a human fix?'],
  ['API connections',/\b(?:rest api|api calls?|api requests?|api keys?|cors|http errors?|rate limits?|graphql|websockets?)\b/i,'How does the integration fail, and who has to investigate?'],
  ['File handling',/\b(?:uploads?|downloads?|file paths?|file system|filesystem|file size|storage bucket)\b/i,'What file size, device or permission causes a transfer to fail?']
]
const pain=/\b(?:bug|errors?|issue|broken|stuck|missing|cannot|can['’]t|won['’]t|unable|need help|fails?|failure|failed|failing|incorrect\w*|unexpected\w*|not working|doesn['’]t|struggl\w*|frustrat\w*|workaround|crash\w*|problem\w*|trouble|how (?:do|can|to)|out of capacity|lack|losing|costly|does not|not found|blocked|crashes|too expensive|unable|misleading|overpaying)\b/i
function collect(source,rows){
  const posts=[]
  for(const [heading,body,link,stamp,author] of rows){
    const title=clean(heading).slice(0,180)
    const text=clean(body).slice(0,700)
    const time=new Date(stamp).getTime()
    if(!title||!/^https:\/\//.test(link)||!Number.isFinite(time)||time>Date.now()||time<Date.now()-7*day)continue
    if(!pain.test(title+' '+text)||/^(?:show hn|i built|we built|introducing|tutorial:)/i.test(title))continue
    const sentences=text.split(/(?<=[.!?])\s+/).filter(s=>s.length>10)
    const titled=themes.find(([,pattern])=>pattern.test(title))
    const problem=sentences.find(s=>pain.test(s) && themes.some(([,re])=>re.test(s.replace(/https?:\/\/\S+/g,''))))
    const match=titled || (problem && themes.find(([,re])=>re.test(problem.replace(/https?:\/\/\S+/g,''))))
    if(!match)continue
    const sentence=titled?(sentences.find(s=>pain.test(s))||text||title):problem
    posts.push({source,title,link,date:new Date(time).toISOString(),excerpt:sentence.slice(0,320),name:match[0],author})
  }
  return posts
}
function report(){
  const sources=[],groups=new Map(),links=new Set(),titles=new Set()
  for(const name of Object.keys(feeds)){
    const entry=cache.get(name)
    const rows=entry?.posts.filter(p=>Date.parse(p.date)>Date.now()-7*day)||[]
    sources.push({name,count:rows.length,updatedAt:entry?.updatedAt||null,error:failures.get(name)?.message||null})
    for(const p of rows){
      const key=p.title.toLowerCase().replace(/\s+/g,' ')
      if(links.has(p.link)||titles.has(key))continue
      titles.add(key);links.add(p.link)
      if(!groups.has(p.name))groups.set(p.name,[])
      groups.get(p.name).push(p)
    }
  }
  const topics=[]
  for(const [name,,question] of themes){
    const posts=(groups.get(name)||[]).sort((a,b)=>b.date.localeCompare(a.date))
    const unique=new Map()
    for(const p of posts){
      const key=p.author?p.source+':'+p.author:p.link
      if(!unique.has(key))unique.set(key,p)
    }
    if(unique.size<2)continue
    const bySource=new Map()
    for(const p of unique.values())if(!bySource.has(p.source))bySource.set(p.source,p)
    const examples=[...new Set([...bySource.values(),...unique.values()])].slice(0,5).map(({name,author,...rest})=>rest)
    topics.push({name,count:unique.size,sourceCount:bySource.size,latestAt:posts[0].date,question,examples})
  }
  topics.sort((a,b)=>b.sourceCount-a.sourceCount||b.count-a.count||b.latestAt.localeCompare(a.latestAt))
  return {updatedAt:sources.map(s=>s.updatedAt).filter(Boolean).sort().at(-1)||null,topics,sources}
}
let snapshot=report()
const retryAfter=3600000
const waiting=name=>failures.has(name)&&Date.now()-failures.get(name).at<retryAfter
const stale=()=>Object.keys(feeds).some(name=>!waiting(name)&&!(Date.now()-Date.parse(cache.get(name)?.updatedAt)<day))
export function dailyFeed(){
  if(!running&&stale())startDaily().catch(()=>{})
  return {...snapshot,loading:!!running}
}
export function startDaily(){
  if(running)return running
  running=Promise.all(Object.entries(feeds).map(async ([name,fetchRows])=>{
    if(Date.now()-Date.parse(cache.get(name)?.updatedAt)<day||waiting(name))return
    try{
      const posts=collect(name,await fetchRows())
      cache.set(name,{posts,updatedAt:new Date().toISOString()})
      failures.delete(name)
    }catch(e){failures.set(name,{message:/^HTTP \d+$/.test(e.message)?e.message:'Source unavailable',at:Date.now()})}
  })).then(()=>{snapshot=report()}).finally(()=>{running=null})
  return running
}
