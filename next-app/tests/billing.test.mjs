import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
require('tsx/cjs')
Object.assign(process.env, {
  DATABASE_URL: 'postgresql://localhost/test', PRO_EMAILS: '',
  DODO_PAYMENTS_ENVIRONMENT: 'test_mode', DODO_TEST_USER_ID: 'owner',
  DODO_PAYMENTS_API_KEY: 'dodo_test_fake', DODO_PRO_PRODUCT_ID: 'pro',
  DODO_PAYMENTS_WEBHOOK_SECRET: 'test-only',
})
const billing = require('../lib/billing.ts')

test('test checkout and portal reject everyone except the configured user', async () => {
  assert.equal(billing.billingConfigured('owner'), true)
  assert.equal(billing.billingConfigured('other'), false)
  await assert.rejects(billing.checkoutUrl({id:'other'}, '/app'), /unavailable/)
  await assert.rejects(billing.portalUrl('other'), /unavailable/)
})

test('only matching test events can activate the owner in test storage', async () => {
  let row = null
  globalThis.signalDb = {
    $executeRaw: async (_, id) => { assert.match(id, /^test:/); return 1 },
    $queryRaw: async () => [{id:'owner'}],
    testSubscription: {
      findUnique: async () => row,
      upsert: async ({create}) => { row = create },
    },
  }
  const event = (user_id, product_id) => ({
    type:'subscription.active', data:{subscription_id:'sub',product_id,metadata:{user_id}},
  })
  assert.equal(await billing.applyEvent('a',event('other','pro')), 'unmatched')
  assert.equal(await billing.applyEvent('b',event('owner','wrong')), 'ignored')
  assert.equal(row, null)
  assert.equal(await billing.applyEvent('c',event('owner','pro')), 'active')
  assert.equal((await billing.planFor('owner')).plan, 'pro')
  assert.equal((await billing.planFor('other')).plan, 'free')
})

test('free access disables checkout even with billing configured', async () => {
  const { POST } = require('../app/api/billing/checkout/route.ts')
  const response = await POST()
  assert.equal(response.status, 403)
  assert.equal((await response.json()).url, undefined)
})
