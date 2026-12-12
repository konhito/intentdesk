'use client'

import { useState } from 'react'
import type { PlanInfo } from '../../lib/billing'
import styles from './upgrade.module.css'

const FREE = ['Discover: daily pain points from real posts', 'Validate: test an idea against what people say', 'Competitor and roadmap research', 'Public API for the daily feed']
const PRO = ['Everything in Free', 'Guided setup from your website', 'Lead inbox with scores', 'AI reply drafts in your voice', 'Pipeline from first reply to won', 'Brand mentions, Pulse and Weekly reports', 'Scheduled scans with Slack and Telegram alerts', 'Leads API for your own agents']

export default function UpgradeClient({ plan, next, feature, email }: { plan: PlanInfo, next: string, feature: string, email: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pro = plan.plan === 'pro'
  async function checkout() {
    setBusy(true); setError('')
    try {
      const r = await fetch('/api/billing/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ next }) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok || !data.url) throw Error(data.error || 'Checkout is unavailable right now. Try again in a minute.')
      location.href = data.url
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Checkout is unavailable right now.')
      setBusy(false)
    }
  }
  return <main className={styles.page}>
    <header className={styles.top}>
      <a href="/" className={styles.brand} translate="no"><i />IntentDesk</a>
      <span>{email}</span>
    </header>
    <section className={styles.head}>
      <h1>{pro ? 'You’re on Pro.' : feature ? feature + ' is part of Pro.' : 'Find your customers with Pro.'}</h1>
      <p>{pro ? 'Every feature is unlocked on your account.' : 'Discover and Validate stay free forever. Pro adds everything for finding and winning customers.'}</p>
    </section>
    <div className={styles.plans}>
      <article className={`${styles.plan} ${!pro ? styles.current : ''}`}>
        <h2>Free {!pro && <em>Your plan</em>}</h2>
        <p className={styles.amount}><b>$0</b><span>forever</span></p>
        <ul>{FREE.map(x => <li key={x}>{x}</li>)}</ul>
        <a className={styles.secondary} href="/app#discover">{pro ? 'Open Discover' : 'Keep exploring for free'}</a>
      </article>
      <article className={`${styles.plan} ${styles.pro} ${pro ? styles.current : ''}`}>
        <h2>Pro {pro ? <em>Your plan</em> : <em>Launch price</em>}</h2>
        <p className={styles.amount}><s aria-label="Regular price 20 dollars">$20</s><b>$5</b><span>per month</span></p>
        <ul>{PRO.map(x => <li key={x}>{x}</li>)}</ul>
        {pro ? <a className={styles.primary} href={next}>Continue</a>
          : plan.payments ? <button className={styles.primary} onClick={checkout} disabled={busy}>{busy ? 'Opening secure checkout…' : plan.test ? 'Test checkout · No real charge' : 'Upgrade for $5 a month'}</button>
          : <p className={styles.soon} role="status">Payments open soon. Your account is saved and will stay on Free until then.</p>}
        <small>{pro && plan.comp ? 'Complimentary Pro on this account.' : 'Cancel any time from Settings. Secure checkout by Dodo Payments.'}</small>
        <small><a href="/terms">Terms</a> · <a href="/refunds">Refund policy</a> · <a href="/contact">Support</a></small>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </article>
    </div>
  </main>
}
