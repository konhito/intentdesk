import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import { getAuth, hasDatabase } from '../../lib/auth'
import { planFor, type PlanInfo } from '../../lib/billing'
import UpgradeClient from './upgrade-client'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'Upgrade to Pro | IntentDesk', robots: { index: false, follow: false } }

const safeNext = (next?: string) => typeof next === 'string' && /^\/(app|start|settings)(?:[/?#]|$)/.test(next) ? next : '/app?upgraded=1#inbox'

export default async function Upgrade({ searchParams }: { searchParams: Promise<{ next?: string, feature?: string }> }) {
  const params = await searchParams
  const next = safeNext(params.next)
  if (!hasDatabase()) redirect('/app')
  let session
  try { session = await getAuth().api.getSession({ headers: await headers() }) } catch { redirect('/account') }
  if (!session) redirect('/account?next=' + encodeURIComponent('/upgrade?next=' + encodeURIComponent(next)))
  let plan: PlanInfo = { plan: 'free', status: 'none', payments: false, manage: false }
  try { plan = await planFor(session.user.id) } catch {}
  const feature = typeof params.feature === 'string' ? params.feature.replace(/[^\w ]/g, '').slice(0, 30) : ''
  return <UpgradeClient plan={plan} next={next} feature={feature} email={session.user.email} />
}
