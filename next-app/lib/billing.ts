import { createHmac, timingSafeEqual } from 'node:crypto'
import { authOrigin, db, hasDatabase } from './auth'

// Plans. Free: Discover and Validate. Pro: everything for finding customers.
export const PLANS = {
  free: { name: 'Free', price: 0 },
  pro: { name: 'Pro', price: 5, regular: 20 },
} as const
export type Plan = keyof typeof PLANS

const ACTIVE = new Set(['active', 'renewed', 'past_due', 'on_hold_grace'])

const testMode = process.env.DODO_PAYMENTS_ENVIRONMENT === 'test_mode'
const testUser = (id: string) => testMode && !!id && id === process.env.DODO_TEST_USER_ID
const subscriptions = () => testMode ? db().testSubscription as Pick<ReturnType<typeof db>['subscription'], 'findUnique' | 'upsert'> : db().subscription

export function billingConfigured(userId: string) {
  const key = process.env.DODO_PAYMENTS_API_KEY || ''
  const allowed = testMode ? testUser(userId) && key.startsWith('dodo_test_')
    : process.env.DODO_PAYMENTS_ENVIRONMENT === 'live_mode' && key.startsWith('dodo_live_')
  return allowed && !!process.env.DODO_PRO_PRODUCT_ID && !!process.env.DODO_PAYMENTS_WEBHOOK_SECRET
}
function apiBase() {
  return testMode ? 'https://test.dodopayments.com' : 'https://live.dodopayments.com'
}
async function dodo(path: string, init: RequestInit = {}) {
  const response = await fetch(apiBase() + path, {
    ...init,
    headers: { Authorization: 'Bearer ' + process.env.DODO_PAYMENTS_API_KEY, 'Content-Type': 'application/json', ...init.headers },
    signal: AbortSignal.timeout(20000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw Error('Payments provider error ' + response.status)
  return data
}

async function subscription(userId: string) {
  if (testMode && !testUser(userId)) return null
  return subscriptions().findUnique({where:{userId}})
}

export type PlanInfo = { plan: Plan, status: string, payments: boolean, test?: boolean, renews?: string, manage: boolean, comp?: boolean, local?: boolean }

// Local mode (no database, single user on this machine): nothing is locked.
// Accounts: Free until a Dodo subscription is active. Emails in PRO_EMAILS get Pro without paying (owner, friends, testers).
export async function planFor(userId: string): Promise<PlanInfo> {
  const payments = billingConfigured(userId)
  const test = payments && testMode
  if (!hasDatabase() || !userId) return { plan: 'pro', status: 'local', payments: false, manage: false, local: true }
  const row = await subscription(userId)
  const manage = !!row?.customerId && payments
  const active = !!row && ACTIVE.has(row.status) && (!row.currentPeriodEnd || row.currentPeriodEnd.getTime() > Date.now() - 3 * 86400000)
  if (active) return { plan: 'pro', status: row.status, payments, test, renews: row.currentPeriodEnd?.toISOString(), manage }
  const comp = (process.env.PRO_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean)
  if (comp.length) {
    const email = (await db().$queryRaw<{ email: string }[]>`SELECT "email" FROM "user" WHERE "id"=${userId}`)[0]?.email?.toLowerCase()
    if (email && comp.includes(email)) return { plan: 'pro', status: 'comp', payments, manage, comp: true }
  }
  return { plan: 'free', status: row?.status || 'none', payments, test, renews: row?.currentPeriodEnd?.toISOString(), manage }
}

export async function checkoutUrl(user: { id: string, email: string, name: string }, returnPath: string) {
  if (!billingConfigured(user.id)) throw Error('Checkout unavailable')
  const row = await subscription(user.id)
  const data = await dodo('/checkouts', {
    method: 'POST',
    body: JSON.stringify({
      product_cart: [{ product_id: process.env.DODO_PRO_PRODUCT_ID, quantity: 1 }],
      customer: row?.customerId ? { customer_id: row.customerId } : { email: user.email, name: user.name || null },
      return_url: authOrigin() + returnPath,
      metadata: { user_id: user.id },
    }),
  })
  if (typeof data.checkout_url !== 'string') throw Error('Checkout unavailable')
  return data.checkout_url as string
}

export async function portalUrl(userId: string) {
  if (!billingConfigured(userId)) throw Error('Billing unavailable')
  const row = await subscription(userId)
  if (!row?.customerId) throw Error('No billing account yet')
  const query = new URLSearchParams({ return_url: authOrigin() + '/settings' })
  const data = await dodo('/customers/' + encodeURIComponent(row.customerId) + '/customer-portal/session?' + query, { method: 'POST' })
  if (typeof data.link !== 'string') throw Error('Portal unavailable')
  return data.link as string
}

// Standard Webhooks: HMAC-SHA256 over "id.timestamp.body", key = base64 secret after "whsec_".
export function verifyWebhook(headers: Headers, body: string) {
  const secret = process.env.DODO_PAYMENTS_WEBHOOK_SECRET || ''
  const id = headers.get('webhook-id') || ''
  const timestamp = headers.get('webhook-timestamp') || ''
  const signatures = headers.get('webhook-signature') || ''
  if (!secret || !id || !/^\d+$/.test(timestamp) || !signatures) return false
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false
  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64')
  const expected = createHmac('sha256', key).update(id + '.' + timestamp + '.' + body).digest()
  return signatures.split(' ').some(entry => {
    const [version, value] = entry.split(',')
    if (version !== 'v1' || !value) return false
    const given = Buffer.from(value, 'base64')
    return given.length === expected.length && timingSafeEqual(given, expected)
  })
}

const STATUS: Record<string, string> = {
  'subscription.active': 'active', 'subscription.renewed': 'active', 'subscription.updated': '', 'subscription.plan_changed': '',
  'subscription.unpaused': 'active', 'subscription.past_due': 'past_due', 'subscription.on_hold': 'on_hold',
  'subscription.paused': 'paused', 'subscription.cancelled': 'cancelled', 'subscription.failed': 'failed', 'subscription.expired': 'expired',
}

type Event = { type?: string, data?: Record<string, unknown> }
export async function applyEvent(eventId: string, event: Event) {
  if (!eventId) throw Error('Missing event id')
  if (testMode) eventId = 'test:' + eventId
  const inserted = await db().$executeRaw`INSERT INTO "billing_event"("id") VALUES (${eventId}) ON CONFLICT DO NOTHING`
  if (!inserted) return 'duplicate'
  try { return await applyNew(event) }
  catch (error) { await db().$executeRaw`DELETE FROM "billing_event" WHERE "id"=${eventId}`; throw error }
}
async function applyNew(event: Event) {
  const type = event.type || ''
  if (!Object.hasOwn(STATUS,type)) return 'ignored'
  const data = event.data || {}
  const customer = (data.customer || {}) as Record<string, unknown>
  const customerId = String(customer.customer_id || data.customer_id || '') || null
  const subscriptionId = String(data.subscription_id || '') || null
  const metadata = (data.metadata || {}) as Record<string, unknown>
  let userId = typeof metadata.user_id === 'string' ? metadata.user_id : ''
  if (!subscriptionId || data.product_id !== process.env.DODO_PRO_PRODUCT_ID) return 'ignored'
  const store = subscriptions()
  const known = await store.findUnique({where:{subscriptionId}})
  if (known && userId && known.userId !== userId) return 'unmatched'
  userId ||= known?.userId || ''
  if (!userId || !billingConfigured(userId)) return 'unmatched'
  const exists = (await db().$queryRaw<{ id: string }[]>`SELECT "id" FROM "user" WHERE "id"=${userId}`).length
  if (!exists) return 'unmatched'
  const status = STATUS[type] || (typeof data.status === 'string' ? data.status : '')
  if (!status) return 'ignored'
  const end = typeof data.next_billing_date === 'string' && !Number.isNaN(Date.parse(data.next_billing_date)) ? new Date(data.next_billing_date) : null
  await store.upsert({
    where:{userId},
    create:{userId,customerId,subscriptionId,status,currentPeriodEnd:end},
    update:{customerId:customerId ?? undefined,subscriptionId,status,currentPeriodEnd:end ?? undefined},
  })
  return status
}
