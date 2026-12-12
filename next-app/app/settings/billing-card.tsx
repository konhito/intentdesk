'use client'

import { useState } from 'react'
import styles from '../account/account.module.css'

export default function BillingCard({ plan, status, renews, manage, billing }: { plan: string, status: string, renews?: string, manage: boolean, billing: boolean }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function open(path: string, body?: object) {
    setBusy(true); setError('')
    try {
      const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok || !data.url) throw Error(data.error || 'Try again in a minute.')
      location.href = data.url
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Try again in a minute.')
      setBusy(false)
    }
  }
  const pro = plan === 'pro'
  const date = renews ? new Date(renews).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : ''
  return <section aria-labelledby="plan-title">
    <h2 id="plan-title">Plan</h2>
    {!billing ? <p>All features are on. Billing is not set up on this server.</p>
      : pro ? <p><b>Pro</b> · $5 a month{status === 'cancelled' && date ? ' · cancelled, active until ' + date : date ? ' · renews ' + date : ''}{status === 'past_due' || status === 'on_hold' ? ' · payment needs attention' : ''}</p>
      : <p><b>Free</b> · Discover and Validate. Pro adds the lead inbox, reply drafts, pipeline, scheduled scans and alerts for <s>$20</s> $5 a month.</p>}
    {billing && <div className={styles.options}>
      {!pro && <button className={styles.primary} disabled={busy} onClick={() => open('/api/billing/checkout', { next: '/app?upgraded=1#inbox' })}>{busy ? 'Opening checkout…' : 'Upgrade to Pro'}</button>}
      {manage && <button className={pro ? styles.primary : styles.secondary} disabled={busy} onClick={() => open('/api/billing/portal')}>{busy ? 'Opening…' : 'Manage billing'}</button>}
    </div>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </section>
}
