'use client'
import { useEffect } from 'react'

let started = false
// Runs the existing vanilla workspace (lib/engine/app.mjs) against the markup in page.tsx.
export default function DeskClient() {
  useEffect(() => {
    if (started) return
    started = true
    import('../../lib/engine/app.mjs').catch((error) => {
      console.error('Workspace failed to load', error)
      const status = document.querySelector('#status')
      if (status) status.textContent = 'Workspace failed to load. Refresh to retry.'
      document.querySelector('main > section .loading')?.remove()
    })
    const menu = document.querySelector<HTMLButtonElement>('#menu')
    const pages = document.querySelector<HTMLElement>('#pages')
    if (!menu || !pages) return
    const toggle = (open: boolean) => { menu.setAttribute('aria-expanded', String(open)); menu.textContent = open ? 'Close' : 'Menu' }
    menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true')
    pages.onclick = () => toggle(false)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { toggle(false); menu.focus() } }
    document.addEventListener('keydown', onKey)
  }, [])
  return null
}
