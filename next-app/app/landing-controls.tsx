'use client'

import { useEffect, useRef, useState } from 'react'
import { Maximize, Minimize, Pause, Play } from 'lucide-react'

export function LandingHeader() {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => {
      if (!button.current?.contains(event.target as Node)) setOpen(false)
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('click', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('click', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <header id="top" className={open ? 'open' : ''} onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
    }}>
      <a className="logo" href="/" translate="no"><i />IntentDesk</a>
      <button className="menu" ref={button} type="button" aria-label="Toggle navigation"
        aria-controls="navigation" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span /><span />
      </button>
      <nav id="navigation" aria-label="Main">
        <a href="#how">How it works</a><a href="#tour">Demo</a>
        <a href="#pricing">Pricing</a><a href="#faq">FAQ</a>
      </nav>
      <a className="cta dark" href="/app">Open dashboard ↗</a>
    </header>
  )
}

const chapters = [
  { label: 'Inbox', at: 0 }, { label: 'Draft reply', at: 2 },
  { label: 'Pipeline', at: 4.6 }, { label: 'Won', at: 8.6 },
]
const clock = (seconds: number) => '0:' + String(Math.floor(seconds)).padStart(2,'0')

function play(video: HTMLVideoElement | null, at?: number) {
  if (!video) return
  if (at !== undefined) video.currentTime = at
  video.play().catch(() => { if (video.error) video.controls = true })
}

export function WatchDemo() {
  return (
    <a className="cta white" href="#tour"
      onClick={() => play(document.querySelector<HTMLVideoElement>('#tour video'), 0)}>
      <Play size={14} fill="currentColor" aria-hidden />Watch demo
    </a>
  )
}

export function Demo() {
  const ref = useRef<HTMLVideoElement>(null)
  const player = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(11)
  const [canExpand, setCanExpand] = useState(false)
  const [expanded, setExpanded] = useState(false)
  useEffect(() => {
    const video = ref.current
    if (!video) return
    setCanExpand(Boolean(document.fullscreenEnabled))
    if (Number.isFinite(video.duration)) setDuration(video.duration)
    const fullscreen = () => setExpanded(document.fullscreenElement === player.current)
    const visibility = () => { if (document.hidden) video.pause() }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && !document.fullscreenElement) video.pause()
    })
    observer.observe(video)
    document.addEventListener('fullscreenchange', fullscreen)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('fullscreenchange', fullscreen)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  function toggle() {
    const video = ref.current
    if (video?.paused) play(video)
    else video?.pause()
  }
  async function expand() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await player.current?.requestFullscreen()
    } catch {
      if (ref.current) ref.current.controls = true
    }
  }
  return (
    <section className="demo" id="tour">
      <h2>From the first post to a paying customer</h2>
      <div className="player" ref={player}>
        <video ref={ref} poster="/tour.jpg" muted playsInline loop preload="metadata"
          aria-label="Illustrative product tour from inbox to won"
          onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onLoadedMetadata={e => setDuration(e.currentTarget.duration)}
          onTimeUpdate={e => setTime(e.currentTarget.currentTime)}>
          <source src="/tour.mp4" type="video/mp4" />
        </video>
        <div className="transport">
          <button className="play" type="button" onClick={toggle} aria-label={playing ? 'Pause demo' : 'Play demo'}>
            {playing ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <input type="range" min={0} max={duration} step={0.1} value={time}
            aria-label="Demo playback position" aria-valuetext={clock(time)}
            onChange={e => {
              const seconds = e.target.valueAsNumber
              setTime(seconds)
              if (ref.current) ref.current.currentTime = seconds
            }} />
          <time>{clock(time)} / {clock(duration)}</time>
          <button type="button" className="expand" onClick={expand}
            aria-label={expanded ? 'Exit full screen' : 'Expand demo'} hidden={!canExpand}>
            {expanded ? <Minimize size={18} /> : <Maximize size={18} />}
          </button>
        </div>
      </div>
      <div className="chapters" role="group" aria-label="Demo chapters">
        {chapters.map(({ label, at }, i) => (
          <button type="button" key={label} data-time={at}
            aria-current={time >= at && time < (chapters[i+1]?.at ?? Infinity)}
            onClick={() => play(ref.current, at)}>{label}</button>
        ))}
      </div>
      <noscript><a href="/tour.mp4">Open video</a></noscript>
    </section>
  )
}
