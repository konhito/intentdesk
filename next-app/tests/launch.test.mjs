import test from 'node:test'
import assert from 'node:assert/strict'
import { bestMatches } from '../lib/engine/matches.mjs'
import { scan } from '../lib/engine/scan.mjs'

test('digest and preview filter stale, unrelated and duplicate conversations before limiting',()=>{
  const now=Date.UTC(2026,11,13)
  const post=(id,score,extra={})=>({id,score,date:new Date(now-60000).toISOString(),...extra})
  const items=[post(1,45),post(2,82,{threadId:1}),post(3,99,{offTopic:true}),
    post(4,99,{tags:['Objection']}),post(5,95,{date:new Date(now-86400000).toISOString()}),
    post(6,44),post(7,70),post(8,66),post(9,47),post(10,100,{date:'invalid'})]
  assert.deepEqual(bestMatches(items,1,5,now).map(x=>x.id),[2,7,8,9])
  assert.deepEqual(bestMatches(items,30,3,now).map(x=>x.id),[5,2,7])
})
test('free scans cannot fetch X via a linked post or run AI ranking',async()=>{
  const result=await scan('q=https://x.com/author/status/123&ai=1&source=X',true)
  assert.deepEqual(result,{items:[],failed:[],alerts:[]})
})
