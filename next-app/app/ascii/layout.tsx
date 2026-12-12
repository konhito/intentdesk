import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = { title: 'ASCII lab | IntentDesk', robots: { index: false, follow: false } }

export default function AsciiLayout({ children }: { children: ReactNode }) {
  return children
}
