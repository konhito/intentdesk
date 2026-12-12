'use client'

import { useState } from 'react'
import type { PlanInfo } from '../../lib/billing'
import styles from '../account/account.module.css'

export default function BillingCard(plan: PlanInfo) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function portal() {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/billing/portal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
      const data = await r.json().catch(() => ({}))
      if (!r.ok || !data.url) throw Error(data.error || 'Try again in a minute.')
      location.href = data.url
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again in a minute.')
      setBusy(false)
    }
  }
  const pro = plan.plan === 'pro'
  const date = plan.renews ? new Date(plan.renews).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''
  const detail = plan.local ? 'Running without accounts, so every feature is on.'
    : plan.comp ? 'Complimentary Pro. Every feature is unlocked.'
    : pro ? '$5 a month' + (plan.status === 'cancelled' && date ? ' · cancelled, active until ' + date : date ? ' · renews ' + date : '') + (plan.status === 'past_due' ? ' · payment needs attention' : '')
    : 'Discover and Validate. Upgrade for the lead inbox, reply drafts, pipeline, scheduled scans and alerts.'
  return <section aria-labelledby="plan-title">
    <h2 id="plan-title">Plan{plan.test && ' � Test mode'}</h2>
    <p><span className={pro ? styles.tierPro : styles.tierFree}>{pro ? 'Pro' : 'Free'}</span> {detail}</p>
    {!plan.local && <div className={styles.options}>
      {!pro && <a className={styles.primary} href="/upgrade?next=%2Fsettings">Upgrade to Pro · $5/mo</a>}
      {plan.manage && <button className={pro ? styles.primary : styles.secondary} disabled={busy} onClick={portal}>{busy ? 'Opening…' : 'Manage billing'}</button>}
      {pro && !plan.manage && !plan.comp && <a className={styles.secondary} href="/upgrade">View plan</a>}
    </div>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </section>
}
