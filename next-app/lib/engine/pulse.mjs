const styles = `
.pulse{--ink:#171834;--muted:#656580;--violet:#6044ef;color:var(--ink);display:grid;gap:22px}
.pulse .ps-toolbar,.pulse .ps-heading,.pulse .ps-line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
.pulse input[type=search]{margin:0;width:min(100%,380px);border:1px solid #dcdcef;background:white;border-radius:12px;padding:12px 15px;font-size:14px}
.pulse .ps-tabs{background:#ececf6;border-radius:10px;padding:4px;display:flex;gap:3px}
.pulse .ps-tabs button{border:0;background:transparent;color:#626277;padding:8px 13px}
.pulse .ps-tabs button[aria-pressed=true]{background:white;color:#4c36c8;box-shadow:0 2px 5px #25146410}
.pulse .ps-layout{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px}
.pulse .ps-insight,.pulse .ps-themes{padding:clamp(20px,3vw,34px);border-radius:22px;overflow-wrap:anywhere}
.pulse .ps-insight{background:radial-gradient(ellipse at right top,#483293 0%,transparent 70%),#211747;color:white;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:18px}
.pulse .ps-kicker{font-size:11px;letter-spacing:.12em;text-transform:uppercase;font-weight:700;color:#c9bdff}
.pulse .ps-insight h2{color:white;font-size:clamp(24px,3vw,35px);line-height:1.15;letter-spacing:-.04em;margin:0}
.pulse .ps-insight blockquote{margin:0;color:#e6dfff;font-size:15px;line-height:1.7;border-left:2px solid #9e88ff;padding-left:16px}
.pulse .ps-insight a{color:white;font-size:13px;text-decoration:underline;text-underline-offset:4px}
.pulse .ps-insight button{background:#f3f0ff;color:#352271;border:none;border-radius:10px}
.pulse .ps-themes{border:1px solid #e4e4ef;background:#fff}
.pulse .ps-themes h2,.pulse .ps-heading h2{margin:0;letter-spacing:-.03em;font-size:20px}
.pulse .ps-theme{display:block;width:100%;padding:12px 10px;border:none;border-radius:9px;text-align:left;font-weight:600;background:transparent;color:var(--ink)}
.pulse .ps-theme:hover,.pulse .ps-theme[aria-pressed=true]{background:#f4f1ff;color:#4a32cb}
.pulse .ps-track{height:5px;background:#ebebf5;border-radius:5px;display:block;margin-top:8px}
.pulse .ps-fill{height:100%;border-radius:5px;display:block;background:var(--violet)}
.pulse .ps-caption{color:var(--muted);font-size:13px}
.pulse .ps-heading button{color:var(--violet);border:1px solid #e6deff}
.pulse .ps-empty{background:white;border:1px solid #e4e4ef;padding:32px;border-radius:18px}
@media(max-width:800px){.pulse .ps-layout{grid-template-columns:1fr}.pulse .ps-toolbar input[type=search]{width:100%}}
`
const groups = [
  ['Purchase intent',['Would pay','Seeking options']],
  ['Switching providers',['Switching','Churn']],
  ['Cost pressure',['Pricing']],
  ['Manual work',['Workaround']],
  ['Missing capabilities',['Feature gap']],
  ['Product friction',['Pain']],
  ['Discontinued products',['Discontinued']],
  ['Time pressure',['Urgent']]
]
function add(parent,tag,cls,text){
  const node=document.createElement(tag)
  if(cls) node.className=cls
  node.textContent=text||''
  parent.append(node)
  return node
}
function button(parent,label,fn){
  const b=add(parent,'button','',label)
  b.type='button'
  b.onclick=fn
  return b
}
export function pulse(view,all,go,card){
  const root=add(view,'div','pulse')
  add(root,'style','',styles)
  if(!all.length){
    const empty=add(root,'div','ps-empty')
    add(empty,'h2','','Start your first scan')
    add(empty,'p','','Add your website or search terms to see which problems buyers are discussing.')
    button(empty,'Set up a scan',()=>go('Setup')).className='primary'
    return
  }
  const toolbar=add(root,'div','ps-toolbar')
  const query=add(toolbar,'input')
  query.type='search'
  query.placeholder='Search conversations, people or topics'
  query.ariaLabel='Search conversations'
  const tabs=add(toolbar,'div','ps-tabs')
  const output=add(root,'div','pulse')
  let period=0
  let focus=''
  let limit=4
  for(const days of [7,30,0]){
    const b=button(tabs,days?days+' days':'All time',()=>{period=days;reset()})
    b.dataset.days=days
  }
  function reset(){
    focus=''
    limit=4
    draw()
  }
  function draw(){
    output.replaceChildren()
    for(const b of tabs.children) b.setAttribute('aria-pressed',Number(b.dataset.days)===period)
    const phrase=query.value.trim().toLowerCase()
    const now=Date.now()
    const results=all.filter(i=>{
      const age=now-Date.parse(i.date)
      if(period && !(age>=0 && age<period*86400000)) return false
      return [i.title,i.term,i.author,i.excerpt,i.source,...i.tags].join(' ').toLowerCase().includes(phrase)
    }).sort((a,b)=>b.score-a.score || (Date.parse(b.date)||0)-(Date.parse(a.date)||0))
    if(!results.length){
      const empty=add(output,'div','ps-empty')
      add(empty,'p','','No matches for this search and date range.')
      button(empty,'Clear filters',()=>{period=0;query.value='';reset()})
      return
    }
    const pool=results.filter(item=>item.tier!=='Low fit')
    if(!pool.length){
      const empty=add(output,'div','ps-empty')
      add(empty,'h2','','No qualifying conversations')
      add(empty,'p','',results.length+' low-fit matches were filtered out. Try a different topic or review the raw matches in Inbox.')
      button(empty,'Review inbox',()=>go('Inbox'))
      button(empty,'Change search terms',()=>go('Setup'))
      return
    }
    const themes=groups.map(([label,tags])=>({
      label,rows:pool.filter(i=>tags.some(t=>i.tags.includes(t)))
    })).filter(t=>t.rows.length).sort((a,b)=>b.rows.length-a.rows.length)
    const hot=pool.filter(i=>i.tier==='Hot')
    const current=themes.find(t=>t.label===focus)
    const lead=current?.rows[0]||hot[0]||pool[0]
    const layout=add(output,'div','ps-layout')
    const insight=add(layout,'div','ps-insight')
    add(insight,'div','ps-kicker',current?.label||'Highest ranked conversation')
    add(insight,'h2','',lead.title?.length>95?lead.title.slice(0,95)+'…':lead.title||lead.term)
    const quote=lead.proof||lead.excerpt||''
    add(insight,'blockquote','',quote.length>240?quote.slice(0,240)+'…':quote)
    add(insight,'div','ps-kicker',[lead.source||'HN',lead.tier,lead.score+'/100',lead.date?.slice(0,10)].filter(Boolean).join('  ·  '))
    const href=lead.link||'https://news.ycombinator.com/item?id='+encodeURIComponent(lead.id)
    if(/^https?:\/\//i.test(href)){
      const a=add(insight,'a','','Read original ↗')
      a.href=href
      a.target='_blank'
      a.rel='noopener noreferrer'
    }
    const panel=add(layout,'div','ps-themes')
    add(panel,'h2','','Recurring problems')
    add(panel,'p','ps-caption',pool.length+' conversations · '+hot.length+' high priority')
    if(!themes.length) add(panel,'p','ps-caption','No clear problem language in this selection.')
    for(const theme of themes){
      const b=button(panel,'',()=>{focus=focus===theme.label?'':theme.label;limit=4;draw()})
      b.className='ps-theme'
      b.setAttribute('aria-pressed',focus===theme.label)
      const line=add(b,'span','ps-line')
      add(line,'span','',theme.label)
      add(line,'span','',String(theme.rows.length))
      const bar=add(b,'span','ps-track')
      add(bar,'span','ps-fill').style.width=(100*theme.rows.length/pool.length)+'%'
    }
    const heading=add(output,'div','ps-heading')
    const matches=current?.rows||(hot.length?hot:pool)
    const label=current?.label||(hot.length?'High priority':'For review')
    add(heading,'h2','',label+' · '+matches.length)
    if(current)button(heading,'Clear theme',reset)
    else button(heading,'Open inbox →',()=>go('Inbox'))
    const list=add(output,'div')
    for(const item of matches.slice(0,limit))card(list,item)
    if(limit<matches.length)button(output,'Show more',()=>{limit+=8;draw()})
  }
  query.oninput=reset
  draw()
}


