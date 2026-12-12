import type { Metadata, Viewport } from 'next'
import { Demo, LandingHeader, WatchDemo } from './landing-controls'
import { LiveFeed, PageLoader, Reveal } from './landing-motion'
import './landing.css'


const site = new URL(process.env.SITE_URL || 'https://intentdesk.tech')
const shareImage = { url: new URL('/intentdesk-share.jpg', site), width: 1200, height: 630, alt: 'IntentDesk — Find people already asking for what you make.' }
export const metadata: Metadata = {
  title: 'Find Leads on Reddit and X | IntentDesk Social Listening',
  description: 'Find people asking for product recommendations on Reddit, X and Hacker News. IntentDesk ranks leads by buying intent and helps you draft a personal reply.',
  metadataBase: site,
  alternates: { canonical: site },
  openGraph: {
    type: 'website',
    title: 'IntentDesk | Find customers already asking for you',
    description: 'Spot buying intent in public conversations, read the original post and decide who to reply to first.',
    url: site,
    images: [shareImage],
  },
  twitter: { card: 'summary_large_image', images: [shareImage] },
}

export const viewport: Viewport = { themeColor: '#f3eee2' }

const schema = { '@context': 'https://schema.org', '@type': 'WebApplication', name: 'IntentDesk', applicationCategory: 'BusinessApplication', operatingSystem: 'Web', description: 'Social listening for founders to find and prioritize sales leads from public discussions.' }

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
  ['Which sources need configuration?', 'Hacker News, GitHub and Reddit archives work without a key. X search uses TwitterAPI.io. Review sites and app stores use indexed search through Brave. Coverage and freshness vary by source.'],
  ['What is free and what is Pro?', 'Discover and Validate are free. Pro is $5 a month at launch (regular price $20) and adds everything for finding customers: the lead inbox, reply drafts, pipeline, scheduled scans and alerts. Cancel any time.'],
  ['Do I need an AI key?', 'No. Without one, IntentDesk scores posts with local rules and gives you a reply template to edit. Add an OpenRouter or OpenAI key for AI ranking and replies written for each post.'],
]

export default function LandingPage() {
  return (
    <div className="landing">
      <PageLoader />
      <Reveal />
      <script type="application/ld+json">{JSON.stringify(schema)}</script>
      <a className="skip" href="#main">Skip to content</a>
      <LandingHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <h1 id="hero-title">Someone out there is asking for <em>exactly</em> what you make.</h1>
            <p className="lede">IntentDesk listens to Reddit, X, Hacker News and more for people describing the problem you solve, ranks them by buying intent and helps you write a reply worth sending.</p>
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
            <p>One desk for three moments: before you build, before you charge, and when you need customers.</p>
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

        <section className="pricing" id="pricing" aria-labelledby="pricing-title">
          <div className="section-head">
            <h2 id="pricing-title" data-reveal>Explore free. Pay when you want customers.</h2>
            <p>Research problems and test ideas at no cost. Upgrade when you are ready to find the people asking for what you sell.</p>
          </div>
          <div className="plans">
            <article className="plan">
              <h3>Free</h3>
              <p className="amount"><b>$0</b><span>forever</span></p>
              <ul>
                <li>Discover: daily pain points from real posts</li>
                <li>Validate: test an idea against what people say</li>
                <li>Competitor and roadmap research</li>
              </ul>
              <a className="cta ghost" href="/app#discover">Start exploring</a>
            </article>
            <article className="plan pro">
              <h3>Pro <em>Launch price</em></h3>
              <p className="amount"><s aria-label="Regular price 20 dollars">$20</s><b>$5</b><span>per month</span></p>
              <ul>
                <li>Everything in Free</li>
                <li>Guided setup from your website</li>
                <li>Lead inbox with scores and AI reply drafts</li>
                <li>Pipeline from first reply to won</li>
                <li>Scheduled scans with Slack and Telegram alerts</li>
              </ul>
              <a className="cta" href="/upgrade">Get Pro for $5</a>
              <small>Cancel any time from your settings. Payments by Dodo Payments.</small>
            </article>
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
