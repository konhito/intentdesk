// Check suggested buyer phrases and subreddits against real Reddit posts, like a person would:
// drop phrases nobody writes, and rank subreddits by where matching posts actually appear.
// PullPush's index stopped in Oct 2026, but it still shows how people phrase a problem and where.
const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
const wordsOf = phrase => phrase.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[]

export function rankEvidence(hits, suggestedSubs=[], phrases=Object.keys(hits)) {
  const checked = phrases.filter(p=>Array.isArray(hits[p]))
  if(!checked.length) return {keywords:phrases.map(phrase=>({phrase})), subreddits:[...suggestedSubs], dropped:[]}
  const order = new Map(suggestedSubs.map((s,i)=>[s.toLowerCase(),i]))
  const counts = new Map()
  const names = new Map()
  const phrasesIn = new Map()
  for(const phrase of checked) for(const {subreddit} of hits[phrase]){
    if(!subreddit || /^u_/i.test(subreddit)) continue
    const key = subreddit.toLowerCase()
    counts.set(key,(counts.get(key)||0)+1)
    if(!phrasesIn.has(key)) phrasesIn.set(key,new Set())
    phrasesIn.get(key).add(phrase)
    if(!names.has(key)) names.set(key,subreddit)
  }
  const rank = key => order.has(key) ? order.get(key) : order.size
  // A stray match is not evidence: an unsuggested subreddit needs two different phrases or three posts.
  const seen = [...counts.keys()].filter(k=>order.has(k) || phrasesIn.get(k).size>=2 || counts.get(k)>=3).sort((a,b)=>counts.get(b)-counts.get(a) || rank(a)-rank(b)).map(k=>names.get(k))
  const unseen = suggestedSubs.filter(s=>!counts.has(s.toLowerCase()))
  const keywords = checked.filter(p=>hits[p].length).map(phrase=>({phrase,posts:hits[phrase].length}))
    .sort((a,b)=>b.posts-a.posts)
  return {keywords, subreddits:[...seen,...unseen], dropped:checked.filter(p=>!hits[p].length)}
}

async function postsUsing(phrase) {
  const url = new URL('https://api.pullpush.io/reddit/search/submission/')
  url.search = new URLSearchParams({q:phrase,size:50})
  const response = await fetch(url,{signal:AbortSignal.timeout(30000)})
  if(!response.ok) throw Error('HTTP '+response.status)
  const {data} = await response.json()
  const words = wordsOf(phrase)
  return data.filter(p=>!p.over_18 && words.every(w=>(p.title+' '+(p.selftext||'')).toLowerCase().includes(w)))
}

// PullPush answers slowly (often 20s+), so check up to 8 phrases, 4 at a time.
// A phrase that cannot be checked is kept, not dropped.
export async function groundInReddit(phrases, suggestedSubs=[]) {
  const list = phrases.slice(0,8)
  const hits = {}
  for(let i=0;i<list.length;i+=4){
    await Promise.all(list.slice(i,i+4).map(async (phrase,j)=>{
      await wait(j*250)
      try { hits[phrase] = await postsUsing(phrase) } catch {}
    }))
  }
  const result = rankEvidence(hits, suggestedSubs, list)
  const unchecked = list.filter(p=>!hits[p]).map(phrase=>({phrase}))
  return {...result, keywords:[...result.keywords, ...(Object.keys(hits).length?unchecked:[])], checked:Object.keys(hits).length>0}
}
