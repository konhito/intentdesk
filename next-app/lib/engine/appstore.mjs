// App Store reviews: Apple's public search and review feeds need no key.
// Customers of existing apps describe unmet needs in 1-3 star reviews and in wishes on happy ones.
const wish = /\b(?:i wish|wish (?:it|there|they)|please add|would (?:love|be nice|pay)|i['’]d pay|missing|needs? (?:a|an|more|to)|if only|doesn['’]t (?:have|let|support)|can['’]t (?:find|get)|too expensive|subscription|paywall)\b/i
const MAX_AGE = 90 * 86400000

async function getJson(url) {
  const response = await fetch(url, {headers:{'User-Agent':'IntentDesk/1.0'}, signal:AbortSignal.timeout(15000)})
  if (!response.ok) throw Error('HTTP '+response.status)
  return response.json()
}

export function reviewsFrom(app, feed, now=Date.now()) {
  const entries = [feed?.feed?.entry || []].flat()
  return entries.flatMap(e => {
    const rating = Number(e?.['im:rating']?.label)
    const title = e?.title?.label || ''
    const content = e?.content?.label || ''
    const date = new Date(e?.updated?.label || '')
    if (!Number.isFinite(rating) || !content || isNaN(date)) return []
    if (now - date.getTime() > MAX_AGE) return []
    if (rating > 3 && !wish.test(title+' '+content)) return []
    return [{
      id:'appreview-'+app.trackId+'-'+e.id.label, source:'App Reviews', topicMatch:true,
      author:app.trackName+' · '+rating+'★', title:title || app.trackName, date:date.toISOString(),
      text:title+'. '+content, link:app.trackViewUrl
    }]
  })
}

// Up to 4 popular apps matching the term, newest reviews of each.
export async function appReviews(term, country='us') {
  const search = new URL('https://itunes.apple.com/search')
  search.search = new URLSearchParams({term, entity:'software', limit:8, country})
  const {results} = await getJson(search)
  const apps = (results || []).filter(a => a.trackId && (a.userRatingCount||0) >= 20)
    .sort((a,b) => b.userRatingCount - a.userRatingCount).slice(0,4)
  if (!apps.length) throw Error('no rated apps match this term')
  const feeds = await Promise.allSettled(apps.map(app =>
    getJson('https://itunes.apple.com/'+country+'/rss/customerreviews/id='+app.trackId+'/sortby=mostrecent/json')))
  const rows = feeds.flatMap((f,i) => f.status==='fulfilled' ? reviewsFrom(apps[i], f.value) : [])
  if (feeds.every(f => f.status==='rejected')) throw Error('review feeds unavailable')
  return rows
}
