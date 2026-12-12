import type { Metadata } from 'next'
import styles from './account/account.module.css'

export const metadata: Metadata = { title: 'Page not found | IntentDesk', robots: { index: false } }

export default function NotFound() {
  return <main className={styles.page}>
    <section className={styles.content}>
      <a href="/" className={styles.brand}>IntentDesk</a>
      <h1>Nothing on this frequency.</h1>
      <p>The page you asked for does not exist or has moved. Your workspace and saved leads are unaffected.</p>
      <a className={styles.primary} href="/app">Open workspace</a>
      <a className={styles.link} href="/">Back to the home page</a>
    </section>
  </main>
}
