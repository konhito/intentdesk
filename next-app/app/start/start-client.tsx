'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import styles from './start.module.css'

type StepId = 'visit' | 'pages' | 'story' | 'understand' | 'plan' | 'communities'
type StepState = { status: 'waiting' | 'start' | 'done' | 'error'; note?: string; ai?: boolean }
type Profile = {
  url?: string; name: string; category: string; summary: string; buyers: string[]; competitors: string[]
  subreddits: string[]; keywords: string[]; topics: string[]; surface: string[]; ignore: string[]
  capabilities: string[]; problems: string[]; pricing: string; integrations: string[]; exclude: string
  ownAccounts: string; keywordPosts?: Record<string, number>; droppedKeywords?: string[]; redditChecked?: boolean
  offer?: string; audience?: string; rivals?: string
}
type Found = {
  visit?: { url: string; host: string; title: string; description: string }
  pages?: { pages: { label: string; path: string; ok: boolean }[] }
  story?: { pages: number; words: number }
  understand?: { name: string; category: string; summary: string; buyers: string[]; competitors: string[] }
  plan?: { phrases: string[]; subreddits: string[] }
  communities?: { checked: boolean; subreddits: string[]; dropped: string[] }
}

const STEPS: { id: StepId; label: string; working: string; ai?: boolean }[] = [
  { id: 'visit', label: 'Visit your website', working: 'Opening your homepage' },
  { id: 'pages', label: 'Find your key pages', working: 'Looking for pricing, features and about pages' },
  { id: 'story', label: 'Read your product story', working: 'Reading every page we found' },
  { id: 'understand', label: 'Understand your business', working: 'Working out what you sell and who buys it', ai: true },
  { id: 'plan', label: 'Plan where to listen', working: 'Choosing communities and the phrases buyers use', ai: true },
  { id: 'communities', label: 'Check the communities', working: 'Searching past Reddit posts for each phrase' },
]
const WORKING: Record<StepId, [string, string]> = {
  visit: ['Visiting your website', 'Reading your homepage title and description.'],
  pages: ['Finding your key pages', 'Pricing, features and about pages say the most about who buys.'],
  story: ['Reading your product story', 'Collecting the copy from every page we found.'],
  understand: ['Understanding your business', 'Working out what you sell, who buys it and who you compete with.'],
  plan: ['Planning the listening strategy', 'Choosing communities and the exact phrases your buyers use when they need you.'],
  communities: ['Checking the communities on Reddit', 'Searching past posts for each phrase, to keep the ones your buyers really write.'],
}
const SOURCES = [
  { id: 'HN', label: 'Hacker News', note: 'Every new post and comment', icon: '/ycombinator.svg' },
  { id: 'Reddit', label: 'Reddit', note: 'Communities below', icon: '/reddit.svg' },
  { id: 'X', label: 'X', note: 'Buyer phrases and mentions', icon: '/x.svg' },
  { id: 'GitHub', label: 'GitHub Issues', note: 'Feature requests and bugs', icon: '/github.svg' },
]
const emptySteps = () => Object.fromEntries(STEPS.map(s => [s.id, { status: 'waiting' }])) as Record<StepId, StepState>
const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const clean = (list: string[]) => [...new Set(list.map(s => s.trim()).filter(Boolean))]

function noteFor(id: StepId, found: Found, profile: Profile | null): string {
  if (id === 'visit' && found.visit) return 'Read ' + found.visit.host
  if (id === 'pages' && found.pages) { const n = found.pages.pages.filter(p => p.ok).length; return n ? 'Found ' + n + ' key page' + (n > 1 ? 's' : '') : 'Homepage only' }
  if (id === 'story' && found.story) return 'Read ' + found.story.pages + ' page' + (found.story.pages > 1 ? 's' : '') + ' · ' + found.story.words.toLocaleString('en-US') + ' words'
  if (id === 'understand' && found.understand) return 'Understood ' + found.understand.name
  if (id === 'plan' && found.plan) return 'Wrote ' + found.plan.phrases.length + ' phrases · named ' + found.plan.subreddits.length + ' communities'
  if (id === 'communities' && found.communities) return found.communities.checked ? 'Kept ' + (profile?.subreddits.length ?? found.communities.subreddits.length) + ' communities' : 'Reddit search unavailable; kept your plan'
  return ''
}

export default function StartClient({ initialUrl }: { initialUrl: string }) {
  const [phase, setPhase] = useState<'website' | 'review' | 'live'>('website')
  const [url, setUrl] = useState(initialUrl)
  const [running, setRunning] = useState(false)
  const [steps, setSteps] = useState(emptySteps)
  const [found, setFound] = useState<Found>({})
  const [profile, setProfile] = useState<Profile | null>(null)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(0)
  const [account, setAccount] = useState<{ mode: string; user?: string; id?: string } | null>(null)
  const [services, setServices] = useState<Record<string, unknown>>({})
  const [sources, setSources] = useState(['HN', 'Reddit'])
  const [saving, setSaving] = useState(false)
  const [matches, setMatches] = useState<{id:string; title:string; link?:string; term:string; source?:string; date:string; why:string}[]>([])
  const started = useRef(0)

  useEffect(() => {
    fetch('/api/workspace', { cache: 'no-store' }).then(r => r.json()).then(v => { if (v.mode === 'cloud' && !v.user) { location.href = '/account?next=/start'; return } setAccount({ mode: v.mode, user: v.user?.email, id: v.user?.id }) }).catch(() => setError('Could not check your account. Reload to retry.'))
    fetch('/api/desk/services', { cache: 'no-store' }).then(r => r.ok ? r.json() : {}).then((v: Record<string, unknown>) => {
      setServices(v)
      if (v.X) setSources(s => [...new Set([...s, 'X'])])
    }).catch(() => {})
  }, [])
  useEffect(() => {
    if (!running) return
    const t = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 250)
    return () => clearInterval(t)
  }, [running])

  async function analyze(e?: FormEvent) {
    e?.preventDefault()
    if (running || !url.trim()) return
    setRunning(true); setError(''); setSteps(emptySteps()); setFound({}); setProfile(null); setElapsed(0)
    started.current = Date.now()
    try {
      const response = await fetch('/api/desk/onboard', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) })
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}))
        throw Error(data.error || 'Could not start the analysis (' + response.status + ').')
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += value
        const lines = buffer.split('\n'); buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          const event = JSON.parse(line)
          if (event.done) {
            const p = event.profile
            setProfile({
              url: p.url, name: p.name || '', category: p.category || '', summary: p.summary || p.offer || '', buyers: p.buyers || [],
              competitors: p.competitors || [], subreddits: p.subreddits || [], keywords: p.keywords || [], topics: p.topics || [],
              surface: p.surface || [], ignore: p.ignore || [], capabilities: p.capabilities || [], problems: p.problems || [],
              pricing: p.pricing || '', integrations: p.integrations || [], exclude: p.exclude || '', ownAccounts: '',
              keywordPosts: p.keywordPosts, droppedKeywords: p.droppedKeywords, redditChecked: p.redditChecked,
            })
            continue
          }
          if (event.status === 'error') {
            setError(event.message || 'Analysis failed.')
            if (event.step) setSteps(s => ({ ...s, [event.step]: { status: 'error', note: event.message } }))
            continue
          }
          setSteps(s => ({ ...s, [event.step]: { status: event.status, ai: event.ai } }))
          if (event.data) setFound(f => ({ ...f, [event.step]: event.data }))
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.')
    } finally {
      setRunning(false)
    }
  }

  async function goLive() {
    if (!profile) return
    setSaving(true); setError('')
    const keywords = clean(profile.keywords)
    const subreddits = clean(profile.subreddits.map(s => s.replace(/^\/?r\//i, '')))
    const patch = {
      offer: profile.summary.slice(0, 500),
      terms: keywords.slice(0, 3).join(', '),
      sub: sources.includes('Reddit') ? subreddits.slice(0, 5).join(', ') : '',
      sources,
      profile: {
        url: profile.url, name: profile.name, category: profile.category, offer: profile.summary.slice(0, 400),
        audience: profile.buyers.join('; ').slice(0, 200), buyers: clean(profile.buyers), rivals: clean(profile.competitors).join(', '),
        competitors: clean(profile.competitors), exclude: profile.exclude, keywords, keywordPosts: profile.keywordPosts,
        droppedKeywords: profile.droppedKeywords, redditChecked: profile.redditChecked, subreddits, topics: clean(profile.topics),
        surface: clean(profile.surface), ignore: clean(profile.ignore), capabilities: clean(profile.capabilities),
        problems: clean(profile.problems), pricing: profile.pricing, integrations: clean(profile.integrations), ownAccounts: profile.ownAccounts,
        onboarded: new Date().toISOString(),
      },
    }
    try {
      if (!account) throw Error('Still checking your session. Try again in a moment.')
      const merge = (base: Record<string, unknown>) => ({ ...base, ...patch, profile: { ...((base.profile as object) || {}), ...patch.profile } })
      if (account.mode === 'cloud') {
        const current = await fetch('/api/workspace', { cache: 'no-store' }).then(r => r.json())
        if (!current.user) throw Error('Sign in again to save your workspace.')
        const next = merge(current.workspace || {})
        const saved = await fetch('/api/workspace', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspace: next }) })
        if (!saved.ok) throw Error('Could not save to your account. Try again.')
        try { localStorage.desk = JSON.stringify({ ...next, deskOwner: account.id }) } catch {}
      } else {
        let base = {}
        try { base = JSON.parse(localStorage.desk || '{}'); delete (base as Record<string, unknown>).deskOwner } catch {}
        localStorage.desk = JSON.stringify(merge(base))
      }
      if (!pro) {
        const query = new URLSearchParams({q:patch.terms, sub:patch.sub, offer:patch.offer, audience:patch.profile.audience, exclude:profile.exclude, own:profile.ownAccounts})
        for (const source of sources) query.append('source',source)
        const response = await fetch('/api/desk/scan', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({query:query.toString(), preview:true})})
        const result = await response.json()
        if (!response.ok) throw Error(result.error || 'Could not load the preview.')
        setMatches(result.items)
        if (result.failed.length) setError(result.failed.join(' · '))
        setPhase('live')
        setSaving(false)
        scrollTo(0,0)
        return
      }
      location.href = '/app?scan=1#inbox'
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.')
      setSaving(false)
    }
  }

  const pro = services.plan === 'pro'
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setProfile(p => p ? { ...p, [key]: value } : p)
  const current = STEPS.find(s => steps[s.id].status === 'start')
  const finished = !!profile && !running
  const stepIndex = phase === 'website' ? 1 : phase === 'review' ? 2 : 3
  const listening = [...(sources.includes('HN') ? ['Hacker News'] : []), ...(sources.includes('Reddit') ? (profile?.subreddits ?? found.communities?.subreddits ?? found.plan?.subreddits ?? []).map(s => 'r/' + s) : []), ...(sources.includes('X') ? ['X'] : []), ...(sources.includes('GitHub') ? ['GitHub Issues'] : [])]

  return <div className={styles.page}>
    <header className={styles.top}>
      <a href="/" className={styles.brand} translate="no"><i />IntentDesk</a>
      <ol className={styles.stepper} aria-label="Setup progress">
        {['Account', 'Website', 'Review', pro ? 'First scan' : 'Preview'].map((label, i) => (
          <li key={label} className={i < stepIndex ? styles.past : i === stepIndex ? styles.now : ''} aria-current={i === stepIndex ? 'step' : undefined}>
            <span>{i < stepIndex ? <Check /> : i + 1}</span><em>{label}</em>
          </li>
        ))}
      </ol>
      <span className={styles.who}>{account?.mode === 'cloud' && account.user ? account.user : 'Local workspace'}</span>
    </header>

    {phase === 'website' && <main className={styles.grid}>
      <aside className={styles.rail}>
        {found.visit ? <div className={styles.site}><span className={styles.mark} aria-hidden="true">{(found.understand?.name || found.visit.host).charAt(0).toUpperCase()}</span><div><b>{found.understand?.name || found.visit.host}</b><small>{found.visit.host}</small></div></div>
          : <form className={styles.urlForm} onSubmit={analyze}>
            <label htmlFor="site">Your website</label>
            <input id="site" name="url" type="text" inputMode="url" autoComplete="url" spellCheck={false} placeholder="yourcompany.com" value={url} onChange={e => setUrl(e.target.value)} required />
            <button className={styles.primary} disabled={running || !url.trim()}>{running ? 'Reading…' : 'Read my website'}</button>
            <small>We read your public pages only. Nothing is posted anywhere.</small>
            <a className={styles.explore} href="/app#discover">No product yet? Explore what people struggle with →</a>
          </form>}
        <ol className={styles.timeline}>
          {STEPS.map(s => {
            const st = steps[s.id]
            return <li key={s.id} className={styles[st.status]}>
              <span className={styles.dot}>{st.status === 'done' ? <Check /> : st.status === 'error' ? '!' : null}</span>
              <div><b>{s.label}{s.ai && <em className={styles.ai} title={services.AI ? 'Uses AI' : 'AI key not set: uses local rules'}>{services.AI ? 'AI' : 'Local'}</em>}</b>
                <small>{st.status === 'start' ? s.working : st.status === 'error' ? st.note : st.status === 'done' ? noteFor(s.id, found, profile) : 'Waiting'}</small></div>
            </li>
          })}
        </ol>
        {(running || elapsed > 0) && <p className={styles.elapsed}>{clock(elapsed)} elapsed</p>}
        {error && !running && <div className={styles.error} role="alert">{error}<button type="button" onClick={() => { setFound({}); setSteps(emptySteps()); setError(''); setElapsed(0) }}>Try another address</button></div>}
      </aside>

      <section className={styles.cards} aria-live="polite">
        {!found.visit && !running && <Card title="What happens next"><p className={styles.lead}>We read your homepage and key pages, work out who buys from you, then pick the communities and phrases where those buyers ask for help. It takes about a minute.</p></Card>}
        {found.visit && <Card title="Your homepage"><h2>{found.visit.title || found.visit.host}</h2>{found.visit.description && <p>{found.visit.description}</p>}</Card>}
        {found.pages && <Card title="Pages we’re reading"><div className={styles.chips}><span className={`${styles.chip} ${styles.ok}`}><Check />Homepage <small>/</small></span>{found.pages.pages.map(p => <span key={p.path} className={`${styles.chip} ${p.ok ? styles.ok : styles.off}`}>{p.ok && <Check />}{p.label} <small>{p.path}</small></span>)}</div></Card>}
        {found.understand && <Card title="What you do">
          <h2>{found.understand.name}{found.understand.category && <span className={styles.tag}>{found.understand.category}</span>}</h2>
          <p>{found.understand.summary}</p>
          {found.understand.buyers.length > 0 && <><h3>Who buys</h3><ul className={styles.pills}>{found.understand.buyers.map(b => <li key={b}>{b}</li>)}</ul></>}
          {found.understand.competitors.length > 0 && <><h3>Competes with</h3><div className={styles.chips}>{found.understand.competitors.map(c => <span key={c} className={`${styles.chip} ${styles.rival}`}>{c}</span>)}</div></>}
        </Card>}
        {found.plan && <Card title="Where we’ll listen">
          <div className={styles.chips}>{listening.map(name => <span key={name} className={styles.chip}><SourceIcon name={name} />{name}</span>)}</div>
          <h3>Listening for</h3>
          <div className={styles.chips}>{(profile?.keywords ?? found.plan.phrases).map(p => <span key={p} className={`${styles.chip} ${styles.phrase}`}>{p}{profile?.keywordPosts?.[p] ? <small>{profile.keywordPosts[p]} posts</small> : null}</span>)}</div>
        </Card>}
        {current && <div className={styles.working}><p><Spark />{WORKING[current.id][0]}</p><small>{WORKING[current.id][1]}</small></div>}
        {finished && <div className={styles.next}>
          <div><b>Your listening plan is ready.</b><small>{services.AI ? 'Review it, change anything, then start monitoring.' : 'Without an AI key the plan comes from your page’s own words. Review it carefully, or add an OpenRouter or OpenAI key for a personalised plan.'}</small></div>
          <button className={styles.primary} onClick={() => { setPhase('review'); scrollTo(0, 0) }}>Review and edit</button>
        </div>}
      </section>
    </main>}

    {phase === 'live' && <main className={styles.review}>
      <div className={styles.reviewHead}>
        <h1>{matches.length ? 'Conversations worth reading' : 'No strong matches yet'}</h1>
        <p>{matches.length ? 'Up to three matches from the past 30 days. Open a post to read the full discussion.' : 'Try a shorter phrase or broaden the communities you search.'}</p>
      </div>
      {matches.map(item => <Section key={(item.source || 'HN') + item.id} title={item.source || 'Hacker News'} note={new Date(item.date).toLocaleDateString()}>
        <h2><a href={item.link?.startsWith('https://') ? item.link : 'https://news.ycombinator.com/item?id=' + encodeURIComponent(item.id)} target="_blank" rel="noopener noreferrer">{item.title} ↗</a></h2>
        <p>“{item.term}” · {item.why}</p>
      </Section>)}
      {error && <p role="status">{error}</p>}
      <div className={styles.bar}>
        <button className={styles.secondary} onClick={() => { setError(''); setPhase('review') }}>Edit search</button>
        <a href="/app#discover">Continue free</a>
        <a className={styles.primary} href="/upgrade?feature=Monitoring&next=%2Fapp%3Fupgraded%3D1%26scan%3D1%23inbox">View Pro monitoring</a>
      </div>
    </main>}
    {phase === 'review' && profile && <main className={styles.review}>
      <div className={styles.reviewHead}>
        <h1>Here’s {profile.name || 'your business'}, as the market sees it.</h1>
        <p>Everything below steers what IntentDesk finds for you. Edit anything before your first scan.</p>
      </div>

      <Section title="Your company">
        <div className={styles.two}>
          <Field label="Company name"><input value={profile.name} onChange={e => set('name', e.target.value)} autoComplete="organization" /></Field>
          <Field label="Category"><input value={profile.category} onChange={e => set('category', e.target.value)} placeholder="Uptime monitoring" autoComplete="off" /></Field>
        </div>
        <Field label="What you do" hint="The AI judge reads this first"><textarea rows={3} value={profile.summary} onChange={e => set('summary', e.target.value)} /></Field>
      </Section>

      <Section title="Your market">
        <Field label="Who you sell to"><ListEditor items={profile.buyers} onChange={v => set('buyers', v)} placeholder="Add a buyer segment…" /></Field>
        <Field label="Competitors" hint="People comparing these are your buyers"><Chips items={profile.competitors} onChange={v => set('competitors', v)} placeholder="Add a competitor…" tone="rival" /></Field>
      </Section>

      <Section title="Where we’ll listen">
        <div className={styles.sources}>
          {SOURCES.map(s => {
            const needsKey = s.id === 'X' && !services.X
            const on = sources.includes(s.id)
            return <label key={s.id} className={`${styles.source} ${on ? styles.sourceOn : ''}`}>
              <input type="checkbox" checked={on} disabled={needsKey} onChange={() => setSources(v => on ? v.filter(x => x !== s.id) : [...v, s.id])} />
              <img src={s.icon} alt="" width="18" height="18" /><span><b>{s.label}</b><small>{needsKey ? pro ? 'Needs an X API key' : 'Requires Pro' : s.id === 'Reddit' ? profile.subreddits.length + ' communities' : s.note}</small></span>
            </label>
          })}
        </div>
        <Field label="Reddit communities" hint={profile.redditChecked ? 'Ranked by how often your buyers’ phrases appear in each' : 'Reddit could not be checked, so these are suggestions'}>
          <Chips items={profile.subreddits} onChange={v => set('subreddits', v.map(x => x.replace(/^\/?r\//i, '')))} placeholder="Add a subreddit…" prefix="r/" />
        </Field>
        <Field label="Your official accounts" hint="Your own posts never count as leads"><input value={profile.ownAccounts} onChange={e => set('ownAccounts', e.target.value)} placeholder="@yourbrand, u/yourname" autoComplete="off" spellCheck={false} /></Field>
      </Section>

      <Section title="What we’ll listen for">
        <Field label="Topics"><Chips items={profile.topics} onChange={v => set('topics', v)} placeholder="Add a topic…" /></Field>
        <Field label="Buyer phrases" hint="What people write when they need you. The first 3 run in every scan.">
          <Chips items={profile.keywords} onChange={v => set('keywords', v)} placeholder="Add a phrase…" tone="phrase" counts={profile.keywordPosts} />
        </Field>
        <Field label="Exclude phrases" hint="Posts containing these are skipped"><input value={profile.exclude} onChange={e => set('exclude', e.target.value)} placeholder="hiring, course, tutorial" autoComplete="off" /></Field>
      </Section>

      <Section title="How the AI judges a lead" note={profile.surface.length + ' signals to surface · ' + profile.ignore.length + ' to ignore'}>
        <div className={styles.two}>
          <Field label="Surface it when someone…"><ListEditor items={profile.surface} onChange={v => set('surface', v)} placeholder="Add a signal…" /></Field>
          <Field label="Ignore it when…"><ListEditor items={profile.ignore} onChange={v => set('ignore', v)} placeholder="Add a rule…" /></Field>
        </div>
        {!services.AI && <p className={styles.hint}>These rules guide AI ranking. Add an OpenRouter or OpenAI key to turn it on; until then, local scoring is used.</p>}
      </Section>

      <Section title="More product context" note="Capabilities, problems solved, pricing, integrations">
        <div className={styles.two}>
          <Field label="What it does"><ListEditor items={profile.capabilities} onChange={v => set('capabilities', v)} placeholder="Add a capability…" /></Field>
          <Field label="Problems it solves"><ListEditor items={profile.problems} onChange={v => set('problems', v)} placeholder="Add a problem…" /></Field>
        </div>
        <div className={styles.two}>
          <Field label="Pricing"><input value={profile.pricing} onChange={e => set('pricing', e.target.value)} placeholder="From $9 a month" autoComplete="off" /></Field>
          <Field label="Integrations"><Chips items={profile.integrations} onChange={v => set('integrations', v)} placeholder="Add an integration…" /></Field>
        </div>
      </Section>

      <div className={styles.bar}>
        <button className={styles.secondary} onClick={() => { setPhase('website'); scrollTo(0, 0) }}>Back</button>
        <span>{!pro && <><s>$20</s> <b>$5/month</b> launch price · cancel any time · </>}{clean(profile.keywords).length ? 'First scan: ' + clean(profile.keywords).slice(0, 3).join(', ') : 'Add at least one buyer phrase'}</span>
        <button className={styles.primary} disabled={saving || !clean(profile.keywords).length || !sources.length} onClick={goLive}>{saving ? (pro ? 'Starting…' : 'Finding matches…') : pro ? 'Run first scan' : 'Preview free leads'}</button>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
    </main>}
  </div>
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return <article className={styles.card}><p className={styles.label}>{title}</p>{children}</article>
}
function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return <section className={styles.section}><div className={styles.sectionHead}><h2>{title}</h2>{note && <small>{note}</small>}</div>{children}</section>
}
function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <div className={styles.field}><p className={styles.fieldLabel}>{label}{hint && <small>{hint}</small>}</p>{children}</div>
}
function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = useState('')
  const add = () => { if (draft.trim()) { onChange([...items, draft.trim()]); setDraft('') } }
  return <div className={styles.list}>
    {items.map((item, i) => <div key={i} className={styles.listRow}>
      <input value={item} aria-label={placeholder.replace('Add', 'Edit').replace('…', '')} onChange={e => onChange(items.map((x, j) => j === i ? e.target.value : x))} />
      <button type="button" aria-label={'Remove ' + item} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
    </div>)}
    <div className={styles.listRow}><input value={draft} placeholder={placeholder} aria-label={placeholder.replace('…', '')} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><button type="button" onClick={add} aria-label="Add">+</button></div>
  </div>
}
function Chips({ items, onChange, placeholder, tone, prefix = '', counts }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; tone?: 'rival' | 'phrase'; prefix?: string; counts?: Record<string, number> }) {
  const [draft, setDraft] = useState('')
  const add = () => { const v = draft.split(',').map(s => s.trim()).filter(Boolean); if (v.length) { onChange(clean([...items, ...v])); setDraft('') } }
  return <div className={styles.chipEditor}>
    {items.map(item => <span key={item} className={`${styles.chip} ${tone ? styles[tone] : ''}`}>{prefix}{item}{counts?.[item] ? <small>{counts[item]}</small> : null}
      <button type="button" aria-label={'Remove ' + prefix + item} onClick={() => onChange(items.filter(x => x !== item))}>×</button></span>)}
    <input value={draft} placeholder={placeholder} aria-label={placeholder.replace('…', '')} onChange={e => setDraft(e.target.value)} onBlur={add} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add() } }} />
  </div>
}
function SourceIcon({ name }: { name: string }) {
  const src = name.startsWith('r/') ? '/reddit.svg' : name === 'Hacker News' ? '/ycombinator.svg' : name === 'X' ? '/x.svg' : '/github.svg'
  return <img src={src} alt="" width="14" height="14" />
}
function Check() {
  return <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
function Spark() {
  return <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 1.5v3M8 11.5v3M1.5 8h3M11.5 8h3M3.4 3.4l2 2M10.6 10.6l2 2M3.4 12.6l2-2M10.6 5.4l2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
}
