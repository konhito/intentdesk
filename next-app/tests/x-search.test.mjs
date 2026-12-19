import {test} from 'node:test'
import assert from 'node:assert/strict'
import {twitter, xSearchConfig} from '../lib/engine/social.mjs'

function useEnv(t, values) {
  const original = process.env
  process.env = values
  t.after(()=>{ process.env = original })
}

const tweet = {id:'42',text:'looking for a new CRM',createdAt:'2026-11-11T11:12:00Z',author:{userName:'demo'}}

test('keyword searches use the selected provider, even with both keys configured', async t => {
  useEnv(t,{X_SEARCH_PROVIDER:'blipbird',BLIPBIRD_API_KEY:'search',TWITTERAPI_IO_KEY:'old'})
  const fetch = t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url.origin,'https://api.blipbird.com')
    assert.equal(url.pathname,'/twitter/tweet/advanced_search')
    assert.equal(url.searchParams.get('query'),'CRM & sales')
    assert.equal(url.searchParams.get('queryType'),'Latest')
    assert.equal(options.headers['X-API-Key'],'search')
    assert.equal(options.redirect,'error')
    return Response.json({tweets:[tweet]})
  })
  const [post] = await twitter('CRM & sales')
  assert.equal(post.id,'x-42')
  assert.equal(post.author,'@demo')
  assert.equal(fetch.mock.callCount(),1)
})

test('a missing search key still allows pasted links without sending credentials', async t => {
  useEnv(t,{X_SEARCH_PROVIDER:'blipbird',TWITTERAPI_IO_KEY:'old'})
  assert.equal(xSearchConfig({BLIPBIRD_API_KEY:'new',TWITTERAPI_IO_KEY:'old'}).key,'old')
  const fetch = t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://api.fxtwitter.com/status/42')
    assert.deepEqual(options.headers,{})
    return Response.json({tweet})
  })
  await assert.rejects(twitter('CRM'),/paste an X post URL/)
  assert.equal(fetch.mock.callCount(),0)
  assert.equal((await twitter('', '42'))[0].id,'x-42')
})
