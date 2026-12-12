import type { Metadata } from 'next'
import StartClient from './start-client'

export const metadata: Metadata = { title: 'Set up IntentDesk', robots: { index: false, follow: false } }

export default async function Start({ searchParams }: { searchParams: Promise<{ url?: string }> }) {
  const { url } = await searchParams
  return <StartClient initialUrl={typeof url === 'string' ? url.slice(0, 300) : ''} />
}
