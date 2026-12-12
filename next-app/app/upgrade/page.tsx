import { checkoutNext } from '../../lib/destinations'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getAuth, hasDatabase } from '../../lib/auth'
import { planFor, type PlanInfo } from '../../lib/billing'
import UpgradeClient from './upgrade-client'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Upgrade to Pro | IntentDesk', robots: { index: false, follow: false } }

export default async function Upgrade({ searchParams }: { searchParams: Promise<{ next?: string, feature?: string }> }) {
  const params = await searchParams
  let next = checkoutNext(params.next)
  if (!hasDatabase()) redirect('/app')
  let session
  const feature = typeof params.feature === 'string' ? params.feature.replace(/[^\w ]/g, '').slice(0, 30) : ''
  const query = new URLSearchParams({ next })
  if (feature) query.set('feature', feature)
  const login = '/account?next=' + encodeURIComponent('/upgrade?' + query)
  try { session = await getAuth().api.getSession({ headers: await headers() }) } catch { redirect(login) }
  if (!session) redirect(login)
  let plan: PlanInfo = { plan: 'free', status: 'none', payments: false, manage: false }
  try { plan = await planFor(session.user.id) } catch {}
  if (plan.plan === 'pro') {
    const destination = new URL(next, 'https://intentdesk.tech')
    destination.searchParams.delete('upgraded')
    next = destination.pathname + destination.search + destination.hash
  }
  return <UpgradeClient plan={plan} next={next} feature={feature} email={session.user.email} />
}
