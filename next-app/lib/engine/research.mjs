import {classify} from './signals.mjs'
import {parseCompetitors,analyzeCompetitorSwitch} from './competitors.mjs'

function add(parent,tag,text='',style=''){
  const node=document.createElement(tag)
  node.className=style
  node.textContent=text
  parent.append(node)
  return node
}
function button(parent,label,run,primary=false){
  const node=add(parent,'button',label,primary?'primary':'')
  node.type='button'
  node.onclick=run
  return node
}
function input(parent,label,value,placeholder){
  const field=add(add(parent,'label',label),'input')
  field.value=value||''
  field.placeholder=placeholder
  return field
}
function choices(parent,label,values){
  const field=add(add(parent,'label',label+' '),'select')
  for(const [value,name] of values) field.add(new Option(name,value))
  return field
}
const has=(item,...tags)=>tags.some(t=>item.tags.includes(t))
const body=i=>[i.title,i.excerpt].join(' ')
const words=s=>String(s||'').trim().toLowerCase()
const topic=i=>i.term||'Other'
const split=s=>[...new Set(String(s||'').split(',').map(v=>v.trim()).filter(Boolean))]
const paying=i=>Boolean(i.paymentProof)&&has(i,'Would pay')
const pains=i=>has(i,'Pain','Workaround','Feature gap','Discontinued','Churn')
const switching=i=>has(i,'Switching','Churn')
const proof=i=>i.paymentProof||i.proof||i.excerpt||i.title
function evidence(box,title,items,pay=false){
  if(!items.length){add(box,'p',title+' · 0');return}
  const group=add(box,'details')
  add(group,'summary',title+' · '+items.length)
  for(const i of items){
    const card=add(group,'article')
    const url=i.link||'https://news.ycombinator.com/item?id='+encodeURIComponent(i.id)
    if(/^https?:\/\//i.test(url)){
      const link=add(card,'a',(i.title||'Open discussion')+' ↗')
      link.href=url
      link.target='_blank'
      link.rel='noopener noreferrer'
    }
    add(card,'small',[i.source||'HN',i.author,i.date?.slice(0,10)].filter(Boolean).join(' · '))
    if(paying(i))add(card,'strong',i.budget?'Budget · '+i.budget:'Payment language')
    add(card,'blockquote',pay?proof(i):(i.excerpt||i.title))
  }
}
const themes=[
  ['Pain','Recurring friction','How often does this break, and what does each incident cost?'],
  ['Feature gap','Missing capability','Which missing feature would change your decision to buy?'],
  ['Workaround','Manual work','Could you show me the last time you did this by hand?'],
  ['Switching','Switching tools','What data would you need to move to switch tools?'],
  ['Discontinued','Retired product','Which workflow stops working when this product closes?'],
  ['Seeking options','Recommendation requests','What did you try before asking for recommendations?'],
  ['Would pay','Paid demand','Who could approve a small paid trial this month?']
]
const nonBuyerWhy=/(?:hiring|job post|research or survey|testimonial|self-promotion|educational content|repost, giveaway or resolved)/i
let compFilter='',reasonFilter='',onlySwitchers=true
export function research(page,view,items,state,save,go,api,renderCard){
  const profile=state.profile
  // Re-check historical payment tags with the current classifier, retaining any AI ranking.
  const rows=items.filter(i=>state.fit?.[i.id]!=='False positive').map(i=>{
    if(i.paymentProof!==undefined)return i
    const {paymentProof,budget,tags}=classify(i,{rivals:profile.rivals})
    return {...i,paymentProof,budget,tags:[...(i.tags||[]).filter(t=>t!=='Would pay'),...tags.filter(t=>t==='Would pay')]}
  })
  const setup=(term,offer)=>{
    if(term)document.querySelector('#terms').value=term
    if(offer)document.querySelector('#offer').value=offer
    document.querySelector('#scan').requestSubmit()
  }
  const panel=add(view,'section','','panel')
  const refresh=()=>go(page)
  if(page==='Competitors'){
    add(panel,'h2','Competitor switching opportunities')
    add(panel,'p','Find people frustrated with competing tools and actively looking for alternatives.')
    const fields=add(panel,'div','','row')
    const rivals=input(fields,'Competitors, comma separated',profile.rivals||state.terms,'HubSpot, Pipedrive')
    const update=()=>{profile.rivals=rivals.value;save();refresh()}
    const scanSwitchers=()=>{
      const list=parseCompetitors(rivals.value,5)
      if(!list.length){rivals.focus();return}
      profile.rivals=rivals.value
      save()
      setup(list.join(', '))
    }
    button(fields,'Find switching opportunities',scanSwitchers,true)
    button(fields,'Compare existing scans',update)
    rivals.onkeydown=e=>{if(e.key==='Enter')scanSwitchers()}
    const names=parseCompetitors(rivals.value,10)
    if(!names.length)return add(panel,'p','Enter one or more competitor names above to find frustrated users and track pricing changes.')
    add(panel,'small','Counts cover your scanned posts. A mention can refer to several products; read the context before replying.')
    const enriched=rows.map(i=>{
      const info=analyzeCompetitorSwitch(i,names)
      const isSwitcher=Boolean(i.switchingOpportunity)||(info.isSwitchingOpportunity&&!has(i,'Objection')&&!nonBuyerWhy.test(i.why||''))
      return {...i,competitors:info.matchedCompetitors,switchReasons:info.reasons,switchingOpportunity:isSwitcher}
    })
    const matchedPool=enriched.filter(i=>i.competitors.length>0)
    const switchPool=matchedPool.filter(i=>i.switchingOpportunity)
    const hotSwitchers=switchPool.filter(i=>i.score>=70)
    const reasonCounts=new Map()
    for(const item of switchPool){
      for(const r of item.switchReasons)if(r!=='Seeking alternatives')reasonCounts.set(r,(reasonCounts.get(r)||0)+1)
    }
    const topReasons=[...reasonCounts.entries()].sort((a,b)=>b[1]-a[1])
    const stats=add(panel,'div','','grid')
    for(const [label,value] of [
      ['Switching opportunities',String(switchPool.length)],
      ['Hot switchers (70+)',String(hotSwitchers.length)],
      ['Competitor mentions',String(matchedPool.length)],
      ['Top frustration',topReasons[0]?topReasons[0][0]+' · '+topReasons[0][1]:'None yet']
    ]){
      const metric=add(stats,'div','','lane')
      add(metric,'small',label)
      add(metric,'h2',value)
    }
    if(compFilter&&!names.some(n=>n.toLowerCase()===compFilter.toLowerCase()))compFilter=''
    const filterBar=add(view,'div','','tools')
    const byComp=choices(filterBar,'Competitor',[['','All competitors'],...names.map(n=>[n,n])])
    byComp.value=compFilter
    const allReasons=[...new Set(matchedPool.flatMap(i=>i.switchReasons))]
    if(reasonFilter&&!allReasons.includes(reasonFilter))reasonFilter=''
    const byReason=choices(filterBar,'Frustration / intent',[['','All reasons'],...allReasons.map(r=>[r,r])])
    byReason.value=reasonFilter
    const scopeBtn=button(filterBar,onlySwitchers?'Switching only · '+switchPool.length:'All mentions · '+matchedPool.length,()=>{onlySwitchers=!onlySwitchers;drawFeed()},onlySwitchers)
    const feed=add(view,'div')
    let feedLimit=10
    function drawFeed(){
      feed.replaceChildren()
      scopeBtn.textContent=onlySwitchers?'Switching only · '+switchPool.length:'All mentions · '+matchedPool.length
      scopeBtn.className=onlySwitchers?'active':''
      const source=onlySwitchers?switchPool:matchedPool
      const filtered=source.filter(i=>{
        if(compFilter&&!i.competitors.some(c=>c.toLowerCase()===compFilter.toLowerCase()))return false
        if(reasonFilter&&!i.switchReasons.includes(reasonFilter))return false
        return true
      }).sort((a,b)=>(b.score||0)-(a.score||0)||String(b.date||'').localeCompare(String(a.date||'')))
      if(!filtered.length){
        const empty=add(feed,'div','','panel')
        add(empty,'p',matchedPool.length?'No switching opportunities match these filters. Try switching to All mentions or clearing a filter.':'No scanned posts mention these competitors yet. Click "Find switching opportunities" above to scan your selected sources.')
      }else{
        for(const item of filtered.slice(0,feedLimit)){
          if(renderCard)renderCard(feed,item)
          else evidence(feed,item.title, [item])
        }
        if(feedLimit<filtered.length)button(feed,'Show more ('+(filtered.length-feedLimit)+' remaining)',()=>{feedLimit+=10;drawFeed()})
      }
    }
    byComp.onchange=()=>{compFilter=byComp.value;feedLimit=10;drawFeed()}
    byReason.onchange=()=>{reasonFilter=byReason.value;feedLimit=10;drawFeed()}
    drawFeed()
    const breakdownHeading=add(view,'h2','Breakdown & pricing snapshots')
    breakdownHeading.style.marginTop='28px'
    for(const name of names){
      const match=enriched.filter(i=>i.competitors.some(c=>c.toLowerCase()===name.toLowerCase()))
      const switchers=match.filter(i=>i.switchingOpportunity)
      const friction=match.filter(pains)
      const pricingComplaints=match.filter(i=>i.switchReasons.includes('Pricing / cost')||has(i,'Pricing'))
      const missingFeatures=match.filter(i=>i.switchReasons.includes('Missing features')||has(i,'Feature gap'))
      const reliabilitySupport=match.filter(i=>i.switchReasons.includes('Reliability / bugs')||i.switchReasons.includes('Support / shutdown'))
      const box=add(view,'article')
      add(box,'h2',name+' · '+switchers.length+' switching')
      add(box,'small',match.length+' mentions · '+friction.length+' pain points · '+pricingComplaints.length+' pricing · '+missingFeatures.length+' feature gaps')
      const tools=add(box,'div','','tools')
      button(tools,'Scan '+name+' switchers',()=>setup(name),true)
      button(tools,'Find alternatives',()=>setup('alternative to '+name))
      if(match.length){
        const gap=switchers[0]||friction.find(switching)||friction[0]
        if(gap)add(box,'blockquote',gap.proof||gap.excerpt||gap.title)
        for(const [label,matches,pay] of [
          ['Switching opportunities',switchers,false],
          ['Pricing complaints',pricingComplaints,false],
          ['Missing features',missingFeatures,false],
          ['Reliability & support',reliabilitySupport,false],
          ['Payment evidence',match.filter(paying),true],
          ['All mentions',match,false]
        ]){
          if(matches.length)evidence(box,label,matches,pay)
        }
      }
      const history=Object.hasOwn(state.snapshots,name)?state.snapshots[name]:[]
      const row=add(box,'div','','row')
      const url=input(row,'Pricing or feature page',history.at(-1)?.url,'https://example.com/pricing')
      const status=add(box,'small')
      const capture=button(row,'Record snapshot',async()=>{
        capture.disabled=true
        status.textContent='Reading page…'
        try{
          const {copy,error}=await api('website',{url:url.value})
          if(!copy||error)throw Error(error||'No readable text found.')
          if(copy===history.at(-1)?.copy)return status.textContent='Page text is unchanged.'
          const next=[...history,{date:new Date().toLocaleString(),url:url.value,copy}].slice(-6)
          state.snapshots={...state.snapshots,[name]:next}
          save()
          if(box.isConnected)refresh()
        }catch(e){status.textContent=e.message}finally{capture.disabled=false}
      })
      if(history.length>1){
        const prices=s=>new Set(s.copy.match(/[$₹€£]\s*\d[\d,.]*/g)||[])
        const before=prices(history.at(-2)),after=prices(history.at(-1))
        const delta=(a,b)=>[...a].filter(v=>!b.has(v)).join(', ')||'none'
        add(box,'p','New amounts · '+delta(after,before)+'\nRemoved amounts · '+delta(before,after))
      }
      for(const h of history.slice(-6).reverse()){
        const snapshot=add(box,'details')
        add(snapshot,'summary',h.date+' · '+h.url)
        add(snapshot,'p',h.copy)
      }
    }
    return
  }
  const validating=page==='Validate'
  add(panel,'h2',validating?'Will anyone pay for this?':'Which problems keep coming up?')
  add(panel,'p',validating?'Enter your idea and scan related terms above. Select a keyword to limit the evidence to that market.':'Scan a workflow or market above. Group repeated problems by keyword, then pick one to test.')
  const tools=add(panel,'div','','tools')
  const topics=[...new Set(rows.map(topic))]
  const recent=split(state.terms)
  const filter=choices(tools,'Keyword',[...(recent.length?[[':latest','Latest scan']]:[]),['','All keywords'],...topics.map(t=>[t,t])])
  const initial=state.researchTopic
  delete state.researchTopic
  if(topics.includes(initial))filter.value=initial
  const ids=new Set(state.items.map(i=>i.id))
  const range=choices(tools,'Period',[['','All scans'],['7','7 days'],['30','30 days'],['90','90 days']])
  const theme=validating?null:choices(tools,'Problem',[['','All themes'],['rising','Rising this week'],...themes.map(([tag,label])=>[tag,label])])
  const content=add(view,'div')
  function draw(){
    content.replaceChildren()
    const inScope=rows.filter(i=>filter.value===':latest'?ids.has(i.id):!filter.value||topic(i)===filter.value)
    const age=i=>(Date.now()-Date.parse(i.date))/86400000
    const pool=inScope.filter(i=>!range.value||(age(i)>=0&&age(i)<Number(range.value)))
    if(!pool.length)return add(content,'p',rows.length?'No matches here. Try all keywords, broaden the period or scan again.':'No evidence yet. Try a phrase such as “manual invoicing” or “looking for a CRM”.','panel')
    const summary=add(content,'section','','panel')
    const money=pool.filter(paying)
    const demand=pool.filter(i=>has(i,'Seeking options','Switching'))
    const blockers=pool.filter(i=>has(i,'Objection'))
    const stats=add(summary,'div','','grid')
    for(const [label,list] of [['Conversations',pool],['Pain points',pool.filter(pains)],['Payment signals',money],['Objections',blockers]]){
      const metric=add(stats,'div','','lane')
      add(metric,'small',label)
      add(metric,'h2',String(list.length))
    }
    if(validating){
      add(summary,'h2',state.offer||profile.offer||'Market evidence')
      if(profile.audience)add(summary,'small','Target audience · '+profile.audience)
      const decision=money.length?'Test a paid pilot':demand.length?'Interview potential buyers':pool.some(pains)?'Confirm how often the problem happens':'Collect stronger evidence'
      add(summary,'h2',decision)
      add(summary,'p',money.length?'Ask the people below what they could commit to this month. A budget mention alone does not establish a sale.':'No explicit payment language detected. Ask what people already spend and who approves a purchase.')
      add(summary,'small','Counts are posts, not unique buyers. Review keyword matches against your idea and audience.')
      const box=add(content,'article')
      add(box,'h2','Willingness to pay')
      const amounts=money.filter(i=>i.budget)
      if(amounts.length)add(box,'p','Quoted budgets · '+amounts.map(i=>i.budget).join(' · '))
      if(money.length)add(box,'blockquote',proof(money[0]))
      evidence(box,'Payment statements',money,true)
      evidence(box,'Price mentions without payment intent',pool.filter(i=>!paying(i)&&(has(i,'Amount','Pricing')||i.mentionedAmount)))
      const review=add(content,'article')
      add(review,'h2','Evidence for and against')
      evidence(review,'Looking for a solution',demand)
      evidence(review,'Manual workarounds',pool.filter(i=>has(i,'Workaround')))
      evidence(review,'Pain points',pool.filter(pains))
      evidence(review,'Reasons to say no',blockers)
      evidence(review,'Current alternatives',pool.filter(i=>has(i,'Launch','Pricing')||/free alternative|open.source|chatgpt|claude|copilot/i.test(body(i))))
      evidence(review,'Switching costs and failed attempts',pool.filter(i=>/failed|gave up|too hard to switch|lock.in|migration cost|no demand/i.test(body(i))))
      evidence(review,'Unanswered questions',pool.filter(i=>has(i,'Unanswered')))
      const plan=add(content,'section','','panel')
      add(plan,'h2','Record a paid pilot test')
      const key=JSON.stringify([state.offer||'',filter.value===':latest'?recent:filter.value])
      const tests=state.pilotTests??={}
      const previous=tests[key]||{}
      const fields=add(plan,'div','','row')
      const price=input(fields,'Trial price',previous.price,'$29 for 30 days')
      const result=input(fields,'What did the buyer commit to?',previous.result,'A deposit, a trial date, or a reason to decline')
      const status=add(plan,'small')
      button(fields,'Save test',()=>{tests[key]={price:price.value,result:result.value};save();status.textContent='Saved for this idea and keyword on this device.'})
      return
    }
    const groups=[]
    for(const name of new Set(pool.map(topic))){
      const sample=pool.filter(i=>topic(i)===name)
      for(const [tag,label,question] of themes){
        if(theme.value&&theme.value!=='rising'&&theme.value!==tag)continue
        const matches=sample.filter(i=>tag==='Would pay'?paying(i):has(i,tag))
        if(!matches.length)continue
        const weeks=[0,0,0,0]
        for(const i of matches)if(age(i)>=0&&age(i)<28)weeks[3-Math.floor(age(i)/7)]++
        const rising=weeks[3]>=2&&weeks[3]>weeks[2]
        if(theme.value==='rising'&&!rising)continue
        const paid=matches.filter(paying).length
        const urgent=matches.filter(i=>has(i,'Urgent')).length
        const leaving=matches.filter(switching).length
        const score=Math.min(40,matches.length*10)+Math.min(30,paid*15)+Math.min(20,urgent*10)+Math.min(10,leaving*5)
        groups.push({name,label,question,matches,weeks,rising,paid,urgent,leaving,score})
      }
    }
    add(summary,'p',groups.length+' opportunities · A post can match multiple themes. Weekly counts run oldest to newest.')
    add(summary,'small','Score adds 10 per post (max 40), 15 per payment signal (max 30), 10 per urgent post (max 20) and 5 per switching post (max 10).')
    if(!groups.length)add(summary,'p','Try a broader filter or search for a specific frustration.')
    for(const g of groups.sort((a,b)=>b.score-a.score||b.matches.length-a.matches.length)){
      const card=add(content,'article')
      add(card,'strong',g.score+'/100')
      if(g.rising)add(card,'strong','Rising this week')
      add(card,'h2',g.name+' · '+g.label)
      add(card,'small',g.matches.length+' posts · '+g.paid+' payment signals · '+g.urgent+' urgent · '+g.leaving+' switching · Weekly '+g.weeks.join(' → '))
      add(card,'blockquote',proof(g.matches[0]))
      add(card,'p','Ask next · '+g.question)
      evidence(card,'Read the threads',g.matches)
      button(card,'Validate '+g.name,()=>{state.researchTopic=g.name;document.querySelector('#terms').value=g.name;go('Validate')},true)
    }
  }
  filter.onchange=draw
  range.onchange=draw
  if(theme)theme.onchange=draw
  draw()
}

