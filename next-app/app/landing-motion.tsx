'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

export type FeedPost = { source: string; icon: string; age?: string; score: number; text: string }

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Example posts arrive one at a time, newest on top, like the inbox filling up.
export function LiveFeed({ posts, sources }: { posts: FeedPost[]; sources: number }) {
  const [start, setStart] = useState(0)
  const list = useRef<HTMLOListElement>(null)
  const tops = useRef(new Map<string, number>())
  const paused = useRef(false)
  const visible = [0, 1, 2].map(i => posts[(start + i) % posts.length])

  useEffect(() => {
    if (reduced()) return
    const timer = setInterval(() => {
      if (!paused.current && !document.hidden) setStart(s => (s - 1 + posts.length) % posts.length)
    }, 4200)
    return () => clearInterval(timer)
  }, [posts.length])

  // Slide cards that moved down from where they were (FLIP), so nothing jumps.
  useLayoutEffect(() => {
    const items = [...(list.current?.querySelectorAll<HTMLLIElement>('li[data-key]') || [])]
    for (const item of items) {
      const before = tops.current.get(item.dataset.key!)
      const now = item.offsetTop
      if (before !== undefined && before !== now) {
        item.style.transition = 'none'
        item.style.transform = `translateY(${before - now}px)`
        requestAnimationFrame(() => {
          item.style.transition = ''
          item.style.transform = ''
        })
      }
    }
    tops.current = new Map(items.map(item => [item.dataset.key!, item.offsetTop]))
  }, [start])

  return (
    <ol className="feed" ref={list} aria-label="Example ranked posts"
      onMouseEnter={() => { paused.current = true }} onMouseLeave={() => { paused.current = false }}>
      <li className="live" aria-hidden="true"><span className="dot" />Listening · {sources} sources</li>
      {visible.map((post, i) => (
        <li key={post.source + post.text} data-key={post.source + post.text} style={{ marginLeft: i * 28, opacity: i === 2 ? .92 : 1 }}>
          <header><img src={post.icon} width="16" height="16" alt="" />{post.source}<span className="age">{['just now', '4m ago', '11m ago'][i]}</span></header>
          <p>{post.text}</p>
          <meter min={0} max={100} value={post.score} aria-label={`Intent ${post.score} of 100`} />
          <span className="score" aria-hidden="true">Intent {post.score}</span>
        </li>
      ))}
    </ol>
  )
}

// Fades sections in as they scroll into view. Without JavaScript everything stays visible.
export function Reveal() {
  useEffect(() => {
    const root = document.querySelector('.landing')
    if (!root || reduced() || !('IntersectionObserver' in window)) return
    const targets = [...root.querySelectorAll<HTMLElement>('[data-reveal]')]
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add('in')
        observer.unobserve(entry.target)
      }
    }, { rootMargin: '0px 0px -12% 0px' })
    // Anything already on screen shows at once; only content below the fold waits.
    for (const target of targets) {
      if (target.getBoundingClientRect().top < window.innerHeight * .88) target.classList.add('in')
      else observer.observe(target)
    }
    root.classList.add('js-reveal')
    return () => observer.disconnect()
  }, [])
  return null
}

// A short intro on the first visit of a session: the logo's rings send out a signal
// while fonts and the hero image load. Leaves as soon as they are ready (at least 1.1s,
// at most 1.8s), and CSS removes it on its own if this script never runs.
export function PageLoader() {
  const [gone, setGone] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const started = performance.now()
    let done = false
    const leave = () => {
      if (done) return
      done = true
      try { sessionStorage.setItem('sd-intro', '1') } catch {}
      box.current?.classList.add('leaving')
      document.getElementById('sd-hold')?.remove()
      setTimeout(() => setGone(true), 520)
    }
    if (getComputedStyle(box.current!).display === 'none') { setGone(true); return }
    const hero = document.querySelector<HTMLImageElement>('.hero-art > img')
    const ready = Promise.all([document.fonts?.ready, hero?.decode().catch(() => {})])
    ready.then(() => setTimeout(leave, Math.max(0, 1100 - (performance.now() - started))))
    const cap = setTimeout(leave, 1800)
    return () => clearTimeout(cap)
  }, [])
  if (gone) return null
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: "try{var s=document.createElement('style');if(sessionStorage.getItem('sd-intro')||matchMedia('(prefers-reduced-motion: reduce)').matches)s.textContent='.landing .loader{display:none}';else{s.id='sd-hold';s.textContent='.landing .hero-copy>*,.landing .feed li,.landing .needle{animation-play-state:paused!important}'}document.head.appendChild(s)}catch(e){}" }} />
      <div className="loader" ref={box} aria-hidden="true">
        <div className="loader-mark"><i /><b /><b /><b /></div>
        <span className="loader-word">IntentDesk</span>
        <span className="loader-line" />
      </div>
    </>
  )
}
