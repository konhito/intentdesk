import type { Metadata, Viewport } from 'next'
import { site } from '../lib/site'
import { Demo, LandingHeader, WatchDemo } from './landing-controls'
import { LiveFeed, PageLoader, Reveal } from './landing-motion'
import './landing.css'

const title = 'Reddit Lead Generation & Social Listening | IntentDesk'
const description = 'Find sales leads on Reddit, X and Hacker News. IntentDesk ranks public posts by buying intent so you can read the original conversation and draft a reply.'
const shareImage = { url: new URL('/intentdesk-share.jpg', site), width: 1200, height: 630, alt: 'IntentDesk — Find people already asking for what you make.' }
export const metadata: Metadata = {
  title,
  description,
  metadataBase: site,
  alternates: { canonical: site },
  openGraph: {
    type: 'website',
    title,
    description,
    siteName: 'IntentDesk',
    url: site,
    images: [shareImage],
  },
  twitter: { card: 'summary_large_image', title, description, images: [shareImage] },
}

export const viewport: Viewport = { themeColor: '#f3eee2' }

const schema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'IntentDesk',
  url: site.href,
  image: shareImage.url.href,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any',
  description,
  featureList: ['Customer research', 'Lead ranking by buying intent', 'Reply drafts', 'Slack and Telegram alerts'],
}

const stations = [
  { name: 'Reddit', icon: '/reddit.svg' },
  { name: 'Hacker News', icon: '/ycombinator.svg' },
  { name: 'X', icon: '/x.svg' },
  { name: 'GitHub', icon: '/github.svg' },
  { name: 'Product Hunt', icon: '/producthunt.svg' },
  { name: 'Google Play', icon: '/googleplay.svg' },
]

const feed = [
  { source: 'r/SaaS', icon: '/reddit.svg', age: '2h', score: 92, text: 'Our uptime tool just doubled its price. Anyone switched to something cheaper with Slack alerts?' },
  { source: 'Hacker News', icon: '/ycombinator.svg', age: '5h', score: 81, text: 'Ask HN: what do you use for public status pages these days?' },
  { source: 'X', icon: '/x.svg', age: '9h', score: 64, text: 'need a monitoring setup that doesn’t cost more than my servers. recs?' },
  { source: 'GitHub', icon: '/github.svg', age: '1h', score: 77, text: 'Is there a hosted option? Self-hosting this monitor is eating hours every week.' },
  { source: 'r/startups', icon: '/reddit.svg', age: '3h', score: 88, text: 'We pay $120/mo for uptime checks on 6 sites. Looking for something under $40 before renewal.' },
  { source: 'Google Play', icon: '/googleplay.svg', age: '6h', score: 58, text: '2★ · Alerts arrive 20 minutes late. I wish it sent to Slack instantly.' },
]

const modes = [
  { name: 'Discover', href: '/app#discover', img: '/radio.webp', question: 'I don’t know what to build yet.', body: 'Follow the communities you care about and see which problems keep coming back, plus the workarounds people put up with today.', link: 'Find a problem worth solving' },
  { name: 'Validate', href: '/app#validate', img: '/notebook.webp', question: 'I have an idea. Will anyone pay?', body: 'See what people already pay, what they would spend on a fix and why they might say no, with the original posts behind every signal.', link: 'Test my idea' },
  { name: 'Acquire', href: '/app#acquire', img: '/plane.webp', question: 'I have a product. Where are my customers?', body: 'Enter your website and get real posts ranked by buying intent. Read the context, then reply from your own account.', link: 'Find my customers' },
]

const faq = [
  ['How do I find leads on Reddit and X?', 'Start with a phrase a customer might use, such as “looking for a CRM” or “alternative to HubSpot”. Select Reddit and X, then open the highest-ranked posts to see what each person needs before you reply.'],
  ['What makes a strong lead?', 'Someone who describes a specific problem your offer addresses and shows signs of acting on it. Open the source to check the context before reaching out.'],
  ['Does IntentDesk send messages for me?', 'No. You review each draft and post from your own account. Optional Slack and Telegram alerts are private.'],
  ['Which sources need configuration?', 'Hacker News, GitHub and Reddit archives work without a key. X keyword search needs a configured provider key. Pasted X post links work without one. Review sites and app stores use indexed search through Brave. Coverage and freshness vary by source.'],
  ['Is IntentDesk free?', 'Yes. Every feature is currently free, including lead ranking, AI drafts, scheduled scans and alerts. No payment details are required.'],
  ['Do I need an AI key?', 'No. Without one, IntentDesk scores posts with local rules and gives you a reply template to edit. Add an OpenRouter or OpenAI key for AI ranking and replies written for each post.'],
]

export default function LandingPage() {
  return (
    <div className="landing">
      <PageLoader />
      <Reveal />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      <a className="skip" href="#main">Skip to content</a>
      <LandingHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Someone out there is asking for <em>exactly</em> what you make.</h1>
            <p className="lede">Find people asking for recommendations on Reddit, X and Hacker News. IntentDesk ranks posts by buying intent and helps you draft a personal reply.</p>
            <div className="actions"><a className="cta" href="/start">Find my first leads</a><WatchDemo /></div>
          </div>
          <figure className="hero-art">
            <img src="/hero.webp" width="1448" height="1086" alt="Fox wearing headphones, tuning a desk radio" fetchPriority="high" />
            <LiveFeed posts={feed} sources={stations.length} />
          </figure>
        </section>

        <section className="dial" id="sources" aria-label="Sources IntentDesk searches">
          <div className="band">
            <span className="needle" aria-hidden="true" />
            <ul>
              {stations.map(s => <li key={s.name}><img src={s.icon} width="18" height="18" alt="" />{s.name}</li>)}
            </ul>
          </div>
          <p>Plus review sites and app stores through indexed search.</p>
        </section>

        <section className="modes" id="how" aria-labelledby="modes-title">
          <div className="section-head" data-reveal>
            <h2 id="modes-title">Find problems, test ideas and reach customers from real posts.</h2>
            <p>Already have a product? See how <a href="/reddit-lead-generation">Reddit lead generation</a> works when someone asks for an alternative to a competitor.</p>
          </div>
          <ul className="mode-list">
            {modes.map(m => (
              <li key={m.name} data-reveal>
                <img src={m.img} width="1448" height="1086" loading="lazy" alt="" />
                <h3>{m.question}</h3>
                <div>
                  <p>{m.body}</p>
                  <a href={m.href}>{m.link} in {m.name}<span aria-hidden="true"> →</span></a>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="anatomy" aria-labelledby="anatomy-title">
          <div className="section-head" data-reveal>
            <h2 id="anatomy-title">A lead, not a mention.</h2>
            <p>Keyword alerts tell you someone said a word. IntentDesk reads the post and tells you why it matters.</p>
          </div>
          <div className="lead" data-reveal>
            <article className="post" aria-label="Example post">
              <header><img src="/reddit.svg" width="16" height="16" alt="" /><b>r/SaaS</b><span className="age">2 hours ago</span></header>
              <h3>Looking for a better uptime monitor</h3>
              <p>Our current tool just <mark className="m1">doubled its price</mark>. We need <mark className="m2">Slack alerts and a public status page</mark> for <mark className="m3">under $30 a month</mark>. What would you recommend?</p>
            </article>
            <dl className="notes">
              <div className="n1"><dt>Why it fits</dt><dd>Switching provider after a price rise</dd></div>
              <div className="n2"><dt>What they need</dt><dd>Slack alerts, public status page</dd></div>
              <div className="n3"><dt>Budget</dt><dd>About $30 a month</dd></div>
              <div className="reply"><dt>Suggested reply</dt><dd>How many endpoints do you monitor? Some plans charge per check, so the interval can matter more than the number of sites.</dd></div>
            </dl>
          </div>
          <p className="caption">Example post. You check the original thread and send any reply yourself.</p>
        </section>

        <Demo />

        <section className="alerts" aria-labelledby="alerts-title">
          <img src="/sleep.webp" width="1448" height="1086" loading="lazy" alt="Fox asleep on a stack of binders next to an alarm clock" />
          <div>
            <h2 id="alerts-title">New leads arrive in Slack or Telegram.</h2>
            <p>Schedule a search and get a private alert in Slack or Telegram when a promising post appears. The draft is waiting; the decision stays yours.</p>
            <div className="ping" aria-label="Example alert" data-reveal>
              <span className="dot" aria-hidden="true" />
              <div><b>New lead · Intent 92</b><span>r/SaaS · “Looking for a better uptime monitor”</span></div>
            </div>
          </div>
        </section>

        <section className="faq" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title" data-reveal>Questions, answered plainly.</h2>
          <div>
            {faq.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
          </div>
        </section>

        <section className="closer" aria-labelledby="closer-title">
          <h2 id="closer-title" data-reveal>Stop refreshing feeds. <em>Start replying.</em></h2>
          <a className="cta light" href="/start">Set up your first search</a>
        </section>
      </main>
      <footer>
        <a className="logo" href="#top" translate="no"><i />IntentDesk</a>
        <nav aria-label="Footer"><a href="/app#discover">Discover</a><a href="/app#validate">Validate</a><a href="/app#acquire">Acquire</a></nav>
        <nav aria-label="Support"><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/refunds">Refunds</a><a href="/contact">Contact</a></nav>
      </footer>
    </div>
  )
}
