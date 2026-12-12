'use client'

import styles from './account/account.module.css'

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className={styles.page}>
    <section className={styles.content}>
      <a href="/" className={styles.brand}>IntentDesk</a>
      <h1>Something went wrong.</h1>
      <p>This page could not load. Your saved leads are safe. Try again, or open the workspace.</p>
      <button type="button" className={styles.primary} onClick={reset}>Try again</button>
      <a className={styles.link} href="/app">Open workspace</a>
    </section>
  </main>
}
