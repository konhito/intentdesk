const week = 7 * 86400000
const tags = (item, names) => names.some(name => item.tags.includes(name))
const topicOf = item => item.term || 'Uncategorized'
const linkOf = item => item.link || 'https://news.ycombinator.com/item?id=' + encodeURIComponent(item.id)

function element(parent, tag, text, style) {
  const node = document.createElement(tag)
  if (style) node.className = style
  if (text) node.textContent = text
  parent.append(node)
  return node
}

function evidence(parent, label, rows) {
  const group = element(parent, 'details')
  element(group, 'summary', label + ' · ' + rows.length)
  for (const item of rows) {
    const card = element(group, 'article')
    const url = linkOf(item)
    if (/^https?:\/\//i.test(url)) {
      const anchor = element(card, 'a', item.title + ' ↗')
      anchor.href = url
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
    }
    element(card, 'small', [item.source || 'HN', item.author, item.date?.slice(0,10) || 'Undated', item.budget].filter(Boolean).join(' · '))
    element(card, 'p', item.excerpt)
  }
}

const themes = [
  ['Discontinued', 'The graveyard', 'Test a replacement with users of discontinued products. Ask what data they need to carry over.'],
  ['Workaround', 'Manual work', 'Prototype the most repeated manual step and time it against the current workaround.'],
  ['Feature gap', 'Missing features', 'Test a small add-on for the missing capability before building a full product.'],
  ['Switching', 'Switching', 'Offer a guided migration and identify the main blocker to switching.'],
  ['Pain', 'Recurring friction', 'Reproduce the failure and ask users what fixing it would save.'],
  ['Would pay', 'Budget signals', 'Offer a fixed-price pilot and check who controls the budget.'],
  ['Seeking options', 'Recommendation requests', 'Compare the existing options against the requirements in these threads.']
]

function opportunities(pool, items, now) {
  const results = []
  for (const [topic, rows] of Object.entries(Object.groupBy(pool, topicOf))) {
    for (const [tag, label, experiment] of themes) {
      const matches = rows.filter(item => item.tags.includes(tag) && (tag!=='Would pay' || !item.tags.includes('Objection')))
      if (!matches.length) continue
      const timeline = [0,0,0,0]
      for (const item of items) {
        if (topicOf(item) !== topic || !item.tags.includes(tag)) continue
        const age = now - Date.parse(item.date)
        if (age >= 0 && age < 4 * week) timeline[3 - Math.floor(age / week)]++
      }
      const count = names => matches.filter(item => tags(item,names)).length
      const money = matches.filter(i=>tags(i,['Would pay']) && !tags(i,['Objection'])).length
      const urgent = count(['Urgent'])
      const switching = count(['Switching','Churn'])
      const score = Math.min(matches.length * 10,40) + Math.min(money * 15,30)
        + Math.min(urgent * 10,20) + Math.min(switching * 5,10)
      results.push({topic, tag, label, experiment, matches, score, timeline, money, urgent, switching})
    }
  }
  return results.sort((a,b) => b.score - a.score || b.matches.length - a.matches.length)
}

function validation(panel, pool, profile, offer) {
  element(panel,'h2',offer || 'Review the evidence')
  if (profile.audience) element(panel,'p','Intended audience · '+profile.audience)
  element(panel,'small','Check the selected topic against your offer. Each section shows possible evidence from matched phrases.')
  const groups = [
    ['Explicit demand',['Seeking options','Switching']],
    ['Willingness to pay',['Would pay']],
    ['Existing workarounds',['Workaround']],
    ['Barriers to adoption',['Objection']],
    ['Potential alternatives',['Launch','Pricing']],
    ['Unanswered questions',['Unanswered']]
  ]
  for (const [name,keys] of groups) evidence(panel,name,pool.filter(item => tags(item,keys)))
  evidence(panel,'Free or AI substitutes',pool.filter(item => /free alternative|open.source|chatgpt|claude|copilot/i.test(item.excerpt)))
  evidence(panel,'Failed attempts and switching costs',pool.filter(item => /failed|gave up|too hard to switch|lock.in|migration cost|no demand/i.test(item.excerpt)))
  element(panel,'p',pool.some(item=>item.tags.includes('Would pay'))
    ? 'Next test · Check whether a buyer would pay for a pilot at a specific price.'
    : 'Evidence gap · No explicit payment signal matched. Ask what the current solution costs.')
}

function unique(items) {
  const rows = new Map()
  for (const item of items) {
    if (item?.id == null || !Array.isArray(item.tags)) continue
    const key = (item.source || 'HN') + ':' + item.id
    rows.set(key,item)
  }
  return [...rows.values()].sort((a,b)=>(b.score || 0)-(a.score || 0))
}

function weekRows(items, now, offset=0) {
  return items.filter(item=>{
    const age = now - Date.parse(item.date) - offset*week
    return age>=0 && age<week
  })
}

const countOf = (n,label) => n+' '+label+(n===1?'':'s')

function highlights(items, now) {
  const pool=weekRows(items,now)
  const previous=weekRows(items,now,1)
  const hot=pool.filter(i=>i.score>=70 && !tags(i,['Objection']))
  const budget=pool.filter(i=>tags(i,['Would pay']) && !tags(i,['Objection']))
  const sources=new Set(pool.map(i=>i.source||'HN'))
  const summary=countOf(pool.length,'post')+' across '+countOf(sources.size,'source')+' this week · '+countOf(previous.length,'post')+' in the prior week'
  return {pool,hot,summary,counts:countOf(hot.length,'hot lead')+' · '+countOf(budget.length,'payment signal')}
}

export function weeklyDigest(history,now=Date.now()) {
  const items=unique(history)
  const {pool,hot,summary,counts}=highlights(items,now)
  const lines=['IntentDesk · Weekly opportunities',new Date(now).toISOString().slice(0,10)+' UTC',summary,counts]
  const top=opportunities(pool,items,now).slice(0,3)
  for (const row of top) {
    const sample=row.matches[0]
    lines.push('',row.label+' · '+row.topic.slice(0,90),
      countOf(row.matches.length,'post')+' · '+countOf(row.money,'payment signal'),
      row.experiment,linkOf(sample).slice(0,400))
  }
  if (hot.length) {
    lines.push('','Best lead to review',hot[0].title.slice(0,140),linkOf(hot[0]).slice(0,400))
  }
  if (!top.length && !hot.length) lines.push('No promising themes detected. Check coverage and try different keywords.')
  lines.push('','Based on dated posts in your scheduled scans. Check each source before replying.')
  return lines.join('\n')
}

export function reports(view,items,profile,offer,page,history=[]) {
  if (page==='Weekly') items=unique([...(history||[]),...items])
  const now = Date.now()
  const controls = element(view,'div',null,'tools')
  const selector = element(controls,'select')
  selector.ariaLabel = 'Research keyword'
  selector.add(new Option('All scanned keywords',''))
  for (const topic of new Set(items.map(topicOf))) selector.add(new Option(topic,topic))
  const theme = element(controls,'select')
  theme.ariaLabel = 'Opportunity type'
  theme.hidden = page === 'Validate'
  theme.add(new Option('All opportunities',''))
  theme.add(new Option('Emerging this week','rising'))
  for (const [tag,label] of themes) theme.add(new Option(label,tag))
  const content = element(view,'div')
  function draw() {
    content.replaceChildren()
    const selected = items.filter(item=>!selector.value || topicOf(item)===selector.value)
    const stats = highlights(selected,now)
    const pool = page==='Weekly' ? stats.pool : selected
    if (!pool.length) {
      element(content,'p',page==='Weekly'?'No dated results from the last seven days. Scan recent discussions in Inbox.':'Run a conversation scan in Inbox to collect evidence.','panel')
      return
    }
    if (page==='Validate') return validation(element(content,'div',null,'panel'),pool,profile,offer)
    const rows = opportunities(pool,selected,now).filter(row=>{
      if (theme.value==='rising') return row.timeline[3]>=2 && row.timeline[3]>row.timeline[2]
      return !theme.value || row.tag===theme.value
    })
    const intro = element(content,'div',null,'panel')
    element(intro,'h2',countOf(pool.length,'conversation')+' · '+rows.length+(rows.length===1?' opportunity':' opportunities'))
    element(intro,'small','A conversation can support multiple themes. Counts reflect your scans. The last four seven-day windows run oldest to newest, excluding undated items.')
    if (page==='Weekly') {
      element(intro,'p',stats.summary)
      element(intro,'strong',stats.counts)
      element(intro,'small','Totals cover the selected keyword, including scheduled scans. Theme filters apply to the opportunities below.')
      if (stats.hot.length) evidence(intro,'Hot leads',stats.hot)
    }
    const help = element(intro,'details')
    element(help,'summary','How scores work')
    element(help,'p','Each match adds 10 points (max 40), budget language 15 (max 30), urgency 10 (max 20), and switching or cancellation 5 (max 10). Check the sources before treating any match as buyer demand.')
    if (!rows.length) {
      element(intro,'p','No matching themes. Try another filter or expand your keywords.')
      if(page!=='Weekly') return
    }
    const lines = ['IntentDesk · '+page+' · '+new Date(now).toISOString().slice(0,10)+' UTC',
      selector.selectedOptions[0].text+' / '+theme.selectedOptions[0].text,
      stats.summary,stats.counts,'','Hot leads',...stats.hot.map(i=>i.title+' '+linkOf(i))]
    for (const row of rows) {
      const box = element(content,'article')
      const title=row.topic+' · '+row.label
      const counts=row.matches.length+' of '+pool.length+' conversations · '+Math.round(100*row.matches.length/pool.length)+'% of sample'
      element(box,'strong',row.score+'/100')
      if (row.timeline[3]>=2 && row.timeline[3]>row.timeline[2]) element(box,'strong','Emerging this week')
      element(box,'h2',title)
      element(box,'small',counts+' · Weekly '+row.timeline.join(' → '))
      element(box,'p',row.experiment)
      element(box,'small',row.money+' budget · '+row.urgent+' urgent · '+row.switching+' switching or cancelled')
      evidence(box,'Read evidence',row.matches)
      lines.push('',title+' · '+row.score+'/100',counts,'Weekly '+row.timeline.join(' → '),
        row.experiment,...row.matches.map(i=>[i.title,i.proof||i.excerpt,linkOf(i)].join('\n')))
    }
    if (page==='Weekly') {
      const download = element(intro,'a','Download weekly report ↓')
      download.style.display='block'
      download.href='data:text/plain;charset=utf-8,'+encodeURIComponent(lines.join('\n'))
      download.download='IntentDesk-'+new Date(now).toISOString().slice(0,10)+'.txt'
    }
  }
  selector.onchange=theme.onchange=draw
  draw()
}
