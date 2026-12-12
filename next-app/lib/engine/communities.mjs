const forums = {
  Shopify: 'https://community.shopify.com',
  n8n: 'https://community.n8n.io',
  Discourse: 'https://meta.discourse.org'
}
export const communities = ['Stack Overflow', ...Object.keys(forums), 'DEV Community']

async function read(endpoint, query) {
  const url = new URL(endpoint)
  url.search = new URLSearchParams(query)
  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: {'User-Agent': 'IntentDesk/1.0', Accept: 'application/json'}
  })
  if (!response.ok) throw Error('HTTP ' + response.status)
  return response.json()
}

function plain(value = '') {
  return value.replace(/<[^>]*>/g,' ').replace(/&quot;/g,'"').replace(/&#39;|&#x27;/g,"'")
    .replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim()
}

export async function community(source, term) {
  if (!communities.includes(source)) throw Error('Unknown community')
  if (source === 'Stack Overflow') {
    const {items} = await read('https://api.stackexchange.com/2.3/search/advanced', {
      site:'stackoverflow', sort:'creation', order:'desc', filter:'withbody', pagesize:20, q:term
    })
    return items.filter(q=>!q.closed_date).map(q=>({
      id:'so-'+q.question_id, source, author:plain(q.owner?.display_name || 'Community'),
      title:plain(q.title), text:plain(q.title+' '+q.body),
      date:new Date(q.creation_date*1000).toISOString(), comments:q.answer_count, link:q.link
    }))
  }
  if (source === 'DEV Community') {
    const tag = term.toLowerCase().replace(/[^a-z0-9]/g,'')
    if (!tag) throw Error('Use a DEV tag')
    const articles = await read('https://dev.to/api/articles/latest', {tag, per_page:20})
    return articles.filter(a=>a.tag_list.includes(tag)).map(a=>({
      id:'dev-'+a.id, source, author:a.user.username, title:a.title,
      text:a.title+' '+a.description, link:a.url, date:a.published_at, comments:a.comments_count
    }))
  }
  const host = forums[source]
  const data = await read(host+'/search.json', {q:term+' order:latest'})
  const topics = new Map(data.topics.map(topic=>[topic.id,topic]))
  return data.posts.slice(0,20).map(post=>{
    const topic = topics.get(post.topic_id)
    const title = plain(topic?.title || source+' discussion')
    const text = (post.post_number===1 ? title+' ' : '') + plain(post.blurb)
    return {
      id:source+'-'+post.id, source, author:post.username, title, text,
      date:post.created_at, comments:topic ? Math.max(0,topic.posts_count-1) : undefined,
      link:host+'/t/-/'+post.topic_id+'/'+post.post_number
    }
  })
}
