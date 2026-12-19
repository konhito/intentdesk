async function get(url, headers = {}) {
  const response = await fetch(url, {headers, redirect:headers['X-API-Key'] ? 'error' : 'follow', signal:AbortSignal.timeout(35000)})
  if (!response.ok) throw Error('HTTP '+response.status)
  return response.json()
}

const wait = ms => new Promise(resolve=>setTimeout(resolve,ms))
const termWords = term => (term.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[])
const mentions = (text,words) => {const lower=text.toLowerCase();return words.every(w=>lower.includes(w))}
export const subredditsOf = value => [...new Set(String(value||'').split(/[\s,]+/)
  .map(s=>s.replace(/^\/?r\//i,'')).filter(s=>/^\w{2,21}$/.test(s)))].slice(0,5)

// PullPush's index stopped in Oct 2026, so it is only used to guess which
// communities discuss a term. Fresh posts come from Arctic Shift, which needs a subreddit.
async function guessSubreddits(term) {
  const url = new URL('https://api.pullpush.io/reddit/search/submission/')
  url.search = new URLSearchParams({q:term,size:100})
  const {data} = await get(url)
  const words = termWords(term)
  const counts = {}
  for(const p of data) if(!p.over_18 && mentions(p.title+' '+(p.selftext||''),words)) counts[p.subreddit]=(counts[p.subreddit]||0)+1
  return Object.entries(counts).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([name])=>name)
}

export async function reddit(term, subreddit) {
  let subs = subredditsOf(subreddit)
  const guessed = !subs.length
  if(guessed) subs = await guessSubreddits(term)
  if(!subs.length) throw Error('no subreddit found for this term; add subreddits under Sources')
  const words = termWords(term)
  const rows = []
  let errors = 0
  for(const [i,sub] of subs.entries()){
    if(i) await wait(500)
    // Full-text search often times out on Arctic Shift; title search is cheaper.
    const after = new Date(Date.now()-60*86400000).toISOString().slice(0,10)
    let found
    for(const field of ['query','title']){
      const url = new URL('https://arctic-shift.photon-reddit.com/api/posts/search')
      url.search = new URLSearchParams({subreddit:sub,[field]:term,limit:50,sort:'desc',after})
      try {
        const {data} = await get(url)
        if(Array.isArray(data)) { found = data; break }
      } catch {}
      await wait(1500)
    }
    if(found) rows.push(...found)
    else errors++
  }
  if(errors===subs.length) throw Error('Arctic Shift unavailable for r/'+subs.join(', r/'))
  const posts = rows.filter(p=>!p.over_18 && p.selftext!=='[removed]' && p.selftext!=='[deleted]' &&
    mentions(p.title+' '+(p.selftext||''),words)).map(p=>({
    id:'reddit-'+p.id, source:'Reddit', title:p.title, author:'r/'+p.subreddit,
    date:new Date(p.created_utc*1000).toISOString(), text:p.title+' '+(p.selftext||''),
    comments:p.num_comments, link:'https://www.reddit.com/comments/'+encodeURIComponent(p.id)
  }))
  return {posts, subs, guessed}
}

export function xSearchConfig(env = process.env) {
  switch(env.X_SEARCH_PROVIDER || 'twitterapi'){
    case 'twitterapi': return {origin:'https://api.twitterapi.io', key:env.TWITTERAPI_IO_KEY?.trim()}
    case 'blipbird': return {origin:'https://api.blipbird.com', key:env.BLIPBIRD_API_KEY?.trim()}
    default: return {}
  }
}

export async function twitter(term, postId) {
  let tweets
  if(postId){
    const {tweet}=await get('https://api.fxtwitter.com/status/'+postId)
    tweets=[tweet]
  } else {
    const {origin,key}=xSearchConfig()
    if(!key) throw Error('configure an X search key or paste an X post URL')
    const url=new URL('/twitter/tweet/advanced_search',origin)
    url.search=new URLSearchParams({query:term,queryType:'Latest'})
    const data=await get(url,{'X-API-Key':key})
    if(!Array.isArray(data.tweets)) throw Error('search unavailable')
    tweets=data.tweets
  }
  return tweets.filter(t=>t?.text && /^\d+$/.test(t.id)).map(t=>({
    id:'x-'+t.id, source:'X', title:t.text.slice(0,100),
    date:new Date(t.createdAt || t.created_at).toISOString(),
    author:'@'+(t.author?.userName || t.author?.screen_name || 'unknown'),
    text:t.text,link:'https://x.com/i/status/'+t.id
  }))
}


