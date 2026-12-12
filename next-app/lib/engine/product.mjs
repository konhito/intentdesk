const themes = [
  ['Recurring friction',['Pain','Workaround'],'What happened the last time this failed? How long did your workaround take?'],
  ['Feature requests',['Feature gap'],'Can you show me the task you would complete if this existed?'],
  ['Pricing feedback',['Pricing','Would pay'],'What do you spend today, and what would justify changing that amount?'],
  ['Reasons to leave',['Churn','Switching','Discontinued'],'When did you start looking for a replacement? What made switching worth the effort?']
]
const decisions=['Investigate','Planned','Shipped','Skip']
function add(parent,tag,text='',className=''){
  const node=document.createElement(tag)
  node.textContent=text
  node.className=className
  parent.append(node)
  return node
}
function groupsFor(items){
  const groups=new Map()
  for(const item of items){
    const topic=String(item.term||'Other').trim()
    for(const [theme,tags,question] of themes){
      if(!tags.some(tag=>item.tags.includes(tag))) continue
      const key=JSON.stringify([topic.toLowerCase(),theme])
      if(!groups.has(key)) groups.set(key,{key,topic,theme,question,threads:new Map()})
      const group=groups.get(key)
      const url=item.link||'https://news.ycombinator.com/item?id='+encodeURIComponent(item.id)
      const thread=item.threadId||url.split(/[?#]/)[0]+(url.includes('news.ycombinator.com')?'?id='+item.id:'')
      const previous=group.threads.get(thread)
      if(!previous || item.score>previous.score) group.threads.set(thread,{...item,url})
    }
  }
  for(const group of groups.values()){
    group.rows=[...group.threads.values()].sort((a,b)=>b.score-a.score)
    group.platforms=new Set(group.rows.map(i=>i.source||'HN'))
    group.authors=new Set(group.rows.filter(i=>i.author&&!/^(r\/|unknown|\[deleted\])/i.test(i.author)).map(i=>(i.source||'HN')+':'+i.author.toLowerCase()))
    group.strong=group.rows.filter(i=>i.tags.some(t=>['Urgent','Churn','Would pay'].includes(t))&&!i.tags.includes('Objection')).length
    group.score=group.rows.length+2*group.strong+group.platforms.size-1
  }
  return [...groups.values()].sort((a,b)=>b.score-a.score)
}
export function product(view,all,state,save,go){
  const records=state.roadmap??={}
  const groups=groupsFor(all)
  const root=add(view,'div','','owner-roadmap')
  add(root,'style',`
.owner-roadmap{color:#252540;line-height:1.5}
.owner-roadmap .road-tools{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:18px 0}
.owner-roadmap button.chosen{background:#4842bd;color:white;border-color:#4842bd}
.owner-roadmap .road-card{padding:20px;background:white;border:1px solid #e1e0ed;border-radius:14px;margin:14px 0;overflow-wrap:anywhere}
.owner-roadmap .road-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.owner-roadmap .road-card h2{font-size:18px;letter-spacing:-.3px;margin:6px 0}
.owner-roadmap .road-label,.owner-roadmap summary,.owner-roadmap a{color:#4b44b6;font-weight:600}
.owner-roadmap .road-label{font-size:12px}
.owner-roadmap .road-question{border-left:3px solid #8179de;background:#f6f5ff;padding:12px 14px;margin:16px 0;font-size:14px}
.owner-roadmap .road-card p{margin:7px 0;font-size:14px}
.owner-roadmap details{margin:16px 0}
.owner-roadmap .road-source{border-top:1px solid #eeedf5;padding:12px 0}
.owner-roadmap textarea{width:100%;display:block;min-height:68px;margin-top:5px}
`)
  add(root,'p','Review product decisions by topic. Priority increases with distinct links, platform coverage and evidence of urgency, cancellation or budget.')
  const tools=add(root,'div','','road-tools')
  const results=add(root,'div')
  let selected='All'
  function decision(group){return records[group.key]?.decision||'Investigate'}
  function render(){
    tools.replaceChildren()
    results.replaceChildren()
    for(const name of ['All',...decisions]){
      const count=groups.filter(g=>name==='All'||decision(g)===name).length
      const filter=add(tools,'button',name+' · '+count,name===selected?'chosen':'')
      filter.type='button'
      filter.onclick=()=>{selected=name;render()}
    }
    const matches=groups.filter(g=>selected==='All'||decision(g)===selected)
    if(!matches.length){
      add(results,'p',groups.length?'No topics in this stage yet.':'Scan for products or problems to collect customer evidence.')
      if(!groups.length) add(results,'button','Open setup').onclick=()=>go('Setup')
      return
    }
    for(const group of matches){
      const card=add(results,'div','','road-card')
      const heading=add(card,'div','','road-head')
      const title=add(heading,'div')
      const priority=group.rows.length===1?'Single mention':group.score>=6?'High priority':'Recurring'
      add(title,'div',priority+' · '+group.theme,'road-label')
      add(title,'h2',group.topic)
      const stage=add(heading,'select')
      stage.ariaLabel='Decision for '+group.topic+' '+group.theme
      for(const name of decisions) stage.add(new Option(name,name))
      stage.value=decision(group)
      stage.onchange=()=>{
        records[group.key]={...records[group.key],decision:stage.value}
        save()
        render()
      }
      add(card,'small',group.rows.length+' distinct links · '+group.platforms.size+' platforms · '+group.authors.size+' identifiable accounts · '+group.strong+' urgency, cancellation or budget signals')
      const evidence=add(card,'details')
      add(evidence,'summary','Review evidence from '+[...group.platforms].join(', '))
      for(const item of group.rows){
        const block=add(evidence,'div','','road-source')
        const anchor=add(block,'a',item.title+' ↗')
        if(/^https?:\/\//i.test(item.url)) anchor.href=item.url
        anchor.target='_blank'
        anchor.rel='noopener noreferrer'
        add(block,'p',item.proof||item.excerpt)
        add(block,'small',[item.author,item.date?.slice(0,10),item.why].filter(Boolean).join(' · '))
      }
      add(card,'div',group.question,'road-question')
      const notes=add(add(card,'label','Interview notes & next step'),'textarea')
      notes.value=records[group.key]?.notes||''
      notes.oninput=()=>{
        records[group.key]={...records[group.key],notes:notes.value}
        save()
      }
    }
  }
  render()
}
