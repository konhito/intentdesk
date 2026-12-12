import styles from './info.module.css'
export default function Info({children}:{children:React.ReactNode}) {
  return <div className={styles.paper}><main>
    <a href="/">← IntentDesk</a>
    {children}
    <nav><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a><a href="/contact">Contact</a></nav>
  </main></div>
}
