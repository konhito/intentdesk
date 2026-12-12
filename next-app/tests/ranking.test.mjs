import test from 'node:test'
import assert from 'node:assert/strict'
import {workspaceRanker,alertCandidates,buyerSignal} from '../lib/engine/ranking.mjs'

const lead={id:'new',term:'CRM',tags:['Switching'],score:68,tier:'Warm',date:new Date().toISOString()}
const old={...lead,id:'old',term:' crm '}
test('feedback is scoped, reversible and bounded by hard scoring limits',()=>{
  assert.equal(workspaceRanker(null)(lead),lead)
  const saved=workspaceRanker({saved:{old}})
  assert.equal(saved(lead).tier,'Hot')
  assert.equal(saved({...lead,term:'email'}).score,68)
  assert.equal(saved({...lead,score:44,scoreCeiling:44}).score,44)
  assert.equal(workspaceRanker({hidden:{old}})(lead).score,62)
  assert.equal(workspaceRanker({history:{old},stage:{old:'Won'}})(lead).score,80)
  assert.equal(workspaceRanker({history:{old},fit:{old:'Confirmed buyer'}})(lead).score,76)
  assert.equal(lead.score,68)
})
test('fast alerts rank fresh buyers and exclude dismissed, rejected and weak signals',()=>{
  const prefs={saved:{old},hidden:{dismissed:{id:'dismissed'}},fit:{bad:'False positive'}}
  const rows=[lead,{...lead,id:'strong',score:90},{...lead,id:'dismissed'},{...lead,id:'bad'},
    {...lead,id:'pain',score:95,tags:['Pain']},{...lead,id:'no',score:95,tags:['Would pay','Objection']}]
  assert.deepEqual(alertCandidates(rows,prefs,true).map(row=>row.id),['strong','new'])
  assert.equal(alertCandidates([lead],null,true).length,0)
  const now=Date.parse(lead.date)
  for(const tag of ['Seeking options','Switching','Would pay']){
    const buyer={...lead,score:70,tags:[tag]}
    assert.equal(buyerSignal(buyer,now+3599999),tag)
    for(const offset of [-1,3600000]) assert.equal(buyerSignal(buyer,now+offset),'')
  }
})
