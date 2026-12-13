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
  if (!plan.manage) return null
  return <section aria-labelledby="plan-title">
    <h2 id="plan-title">Existing subscription</h2>
    <p>All features are currently free. Manage or cancel any existing subscription in the billing portal.</p>
    <button className={styles.secondary} disabled={busy} onClick={portal}>{busy ? 'Opening...' : 'Manage billing'}</button>
    {error && <p className={styles.error} role="alert">{error}</p>}
  </section>
}
