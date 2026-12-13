import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
require('tsx/cjs')
const { accountNext, checkoutNext } = require('../lib/destinations.ts')
const { NextRequest } = require('next/server')
const next = '/upgrade?feature=Monitoring&next=' + encodeURIComponent('/app?upgraded=1&scan=1#inbox')

test('free access hides pricing and only known pages can be return targets', () => {
  const home=readFileSync(new URL('../app/page.tsx', import.meta.url),'utf8')
  assert.doesNotMatch(home, /href="\/upgrade|id="pricing"/)
  assert.match(home, /Every feature is currently free/)
  assert.equal(accountNext(next),next)
  for (const path of ['/app#discover','/settings','/start','/app?upgraded=1&scan=1#inbox']) {
    assert.equal(accountNext(path),path)
    assert.equal(checkoutNext(path),path)
  }
  for (const path of ['//example.org','/app/../account','/upgrade-now','/app\n','https://example.org',undefined]) {
    assert.equal(accountNext(path),'/app')
  }
  assert.equal(checkoutNext(next),'/app?upgraded=1#inbox')
})

for (const provider of ['google','github']) test(provider+' preserves upgrade through OAuth and cancellation', async () => {
  const origin='https://www.intentdesk.tech'
  process.env.AUTH_ORIGIN=origin
  process.env.DATABASE_URL='postgresql://localhost/test'
  process.env[provider.toUpperCase()+'_CLIENT_ID']='example'
  process.env[provider.toUpperCase()+'_CLIENT_SECRET']='fake'
  const {start,callback}=require('../app/api/auth/'+provider+'/flow.ts')
  const base=origin+'/api/auth/'+provider
  const res=await start(new NextRequest(base+'?next='+encodeURIComponent(next)))
  const state=new URL(res.headers.get('location')).searchParams.get('state')
  const cookie=res.headers.get('set-cookie').split(';')[0]
  const result=await callback(new NextRequest(base+'/callback?error=access_denied&state='+state,{headers:{cookie}}))
  const url=new URL(result.headers.get('location'))
  assert.equal(url.pathname,'/account')
  assert.equal(url.searchParams.get('next'),next)
})
