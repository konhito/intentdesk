import { site } from '../lib/site'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { fontVars } from './fonts'

export const metadata: Metadata = {
  metadataBase: site,
  title: { default: 'IntentDesk', template: '%s' },
  description: 'Find people asking for what you make on Reddit, X, Hacker News and more.',
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={fontVars}><body style={{ margin: 0 }}>{children}</body></html>
}
