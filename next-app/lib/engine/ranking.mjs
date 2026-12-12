const termOf = item => typeof item?.term==='string' ? item.term.trim().toLowerCase() : ''
const signals = ['Would pay','Switching','Seeking options','Pain','Urgent']

export function workspaceRanker(state){
  const weights=new Map()
  const examples={...state?.history,...state?.saved,...state?.hidden}
  for(const [id,item] of Object.entries(examples)){
    const term=termOf(item)
    if(!term) continue
    const weight=state.hidden?.[id]||state.fit?.[id]==='False positive' ? -3 :
      state.stage?.[id]==='Won' ? 6 : state.fit?.[id]==='Confirmed buyer' ? 4 :
      state.stage?.[id]==='In conversation' ? 3 : state.saved?.[id] ? 2 : 0
    if(!weight) continue
    for(const tag of ['',...signals.filter(t=>Array.isArray(item.tags)&&item.tags.includes(t))]){
      const key=JSON.stringify([term,tag])
      weights.set(key,(weights.get(key)||0)+weight)
    }
  }
  return item=>{
    if(state?.fit?.[item.id]==='False positive') return {...item,tier:'Low fit',score:0,why:'Marked false positive'}
    const term=termOf(item)
    if(!term||!weights.size||!Number.isFinite(item.score)) return item
    const get=tag=>weights.get(JSON.stringify([term,tag]))||0
    const tags=signals.filter(t=>item.tags?.includes(t))
    const match=tags.reduce((sum,t)=>sum+get(t),0)/Math.max(1,tags.length)
    const delta=Math.max(-12,Math.min(12,Math.round(get('')+match)))
    const score=Math.max(0,Math.min(item.scoreCeiling??100,100,item.score+delta))
    if(score===item.score) return item
    const tier=score>=70?'Hot':score>=45?'Warm':score>=20?'Watch':'Low fit'
    return {...item,score,tier,adjustment:score-item.score}
  }
}

export function buyerSignal(item,now=Date.now()){
  const age=now-Date.parse(item.date)
  if(!(age>=0&&age<3600000&&item.score>=70)||item.offTopic||item.tags?.includes('Objection')) return ''
  return signals.slice(0,3).find(tag=>item.tags?.includes(tag))||''
}

export function alertCandidates(items,state,fresh){
  const rank=workspaceRanker(state)
  return items.filter(item=>!state?.hidden?.[item.id]&&state?.fit?.[item.id]!=='False positive')
    .map(rank).filter(item=>!fresh||buyerSignal(item)).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date))
}
