import test from 'node:test'
import assert from 'node:assert/strict'
import {
  parseCompetitors,
  inferCompetitorFromTerm,
  mentionsCompetitor,
  switchingReasons,
  analyzeCompetitorSwitch,
  competitorScanQueries
} from '../lib/engine/competitors.mjs'
import { classify } from '../lib/engine/signals.mjs'
import { scan } from '../lib/engine/scan.mjs'

test('parseCompetitors normalizes, deduplicates and bounds competitor lists', () => {
  assert.deepEqual(parseCompetitors(' HubSpot, pipedrive\nhubspot , "Monday.com", x, '), ['HubSpot', 'pipedrive', 'Monday.com'])
  assert.deepEqual(parseCompetitors(['Ahrefs', 'SEMrush', 'ahrefs']), ['Ahrefs', 'SEMrush'])
  assert.deepEqual(parseCompetitors(null), [])
  assert.equal(parseCompetitors('a1,b2,c3,d4,e5,f6,g7', 5).length, 5)
})

test('inferCompetitorFromTerm extracts real competitor names and skips generic words', () => {
  assert.equal(inferCompetitorFromTerm('alternative to HubSpot?'), 'HubSpot')
  assert.equal(inferCompetitorFromTerm('switching from Monday.com'), 'Monday.com')
  assert.equal(inferCompetitorFromTerm('Pipedrive alternatives'), 'Pipedrive')
  assert.equal(inferCompetitorFromTerm('alternative to our tool'), '')
  assert.equal(inferCompetitorFromTerm('alternative to this'), '')
  assert.equal(inferCompetitorFromTerm('CRM software'), '')
})

test('mentionsCompetitor uses token boundaries to avoid substring false positives', () => {
  assert.equal(mentionsCompetitor("HubSpot's renewal quote doubled", 'HubSpot'), true)
  assert.equal(mentionsCompetitor('Monday.com is too clunky for our team', 'Monday.com'), true)
  assert.equal(mentionsCompetitor('We need better search architecture', 'Arc'), false)
  assert.equal(mentionsCompetitor('Internal intercommunication issues', 'Intercom'), false)
  assert.equal(mentionsCompetitor('', 'HubSpot'), false)
})

test('switchingReasons identifies concrete competitor frustration drivers', () => {
  assert.deepEqual(
    switchingReasons('HubSpot price hike doubled our bill and it is missing API support. Looking for alternatives.'),
    ['Pricing / cost', 'Missing features', 'Seeking alternatives']
  )
  assert.deepEqual(
    switchingReasons('Datadog keeps timing out with awful support and is way too bloated for us.'),
    ['Reliability / bugs', 'Support / shutdown', 'Complexity / outgrown']
  )
  assert.deepEqual(
    switchingReasons('I am so frustrated with Salesforce right now.'),
    ['General frustration']
  )
})

test('classify detects competitor switching opportunities, prevents off-topic drops, and tailors replies', () => {
  const recent = new Date(Date.now() - 3600000).toISOString()
  const lead = classify(
    {
      id: 'c1',
      source: 'Reddit',
      title: 'QuickBooks doubled our renewal price',
      excerpt: 'QuickBooks just doubled our renewal price and keeps crashing on exports. Anyone recommend a simpler alternative for 8 people?',
      date: recent,
      term: 'invoicing'
    },
    { terms: ['invoicing'], offer: 'Invoicing for agencies', rivals: 'QuickBooks, FreshBooks' }
  )
  assert.equal(lead.offTopic, false)
  assert.equal(lead.switchingOpportunity, true)
  assert.deepEqual(lead.competitors, ['QuickBooks'])
  assert.ok(lead.switchReasons.includes('Pricing / cost'))
  assert.ok(lead.switchReasons.includes('Seeking alternatives'))
  assert.ok(lead.score >= 70, 'Expected hot lead, got ' + lead.score)
  assert.ok(lead.reply.includes('QuickBooks'))

  const appReview = analyzeCompetitorSwitch(
    {
      source: 'App Reviews',
      author: 'HubSpot CRM · 1★',
      title: 'Too expensive now',
      excerpt: 'They hiked the per-seat price and support ignores our tickets.',
      date: recent
    },
    'HubSpot'
  )
  assert.equal(appReview.isSwitchingOpportunity, true)
  assert.deepEqual(appReview.matchedCompetitors, ['HubSpot'])
})

test('classify blocks neutral comparisons, promos, tutorials and objections from switching opportunities', () => {
  const recent = new Date().toISOString()
  const neutral = classify(
    { id: 'n1', title: 'HubSpot vs Pipedrive', excerpt: 'A breakdown of HubSpot and Pipedrive UI layouts.', date: recent, term: 'HubSpot' },
    { terms: ['HubSpot'], rivals: 'HubSpot, Pipedrive' }
  )
  assert.equal(neutral.switchingOpportunity, false)
  assert.ok(neutral.score < 45)

  const promo = classify(
    { id: 'p1', title: 'HubSpot alternative launch', excerpt: 'We just launched a HubSpot alternative! Try our tool for free today.', date: recent, term: 'HubSpot' },
    { terms: ['HubSpot'], rivals: 'HubSpot' }
  )
  assert.equal(promo.switchingOpportunity, false)
  assert.ok(promo.score < 20)

  const freeOnly = classify(
    { id: 'f1', title: 'Leaving HubSpot', excerpt: 'Switching from HubSpot because it is too expensive, free only please, no budget.', date: recent, term: 'HubSpot' },
    { terms: ['HubSpot'], rivals: 'HubSpot' }
  )
  assert.equal(freeOnly.switchingOpportunity, false)
  assert.ok(freeOnly.score <= 44)
})

test('competitorScanQueries builds source-specific switching queries', () => {
  const hn = competitorScanQueries('HubSpot, Pipedrive', 'HN')
  assert.ok(hn.some(q => q.competitor === 'HubSpot' && q.query === 'alternative to HubSpot' && q.match === 'HubSpot'))
  const x = competitorScanQueries('HubSpot', 'X')
  assert.equal(x.length, 1)
  assert.ok(x[0].query.includes('"HubSpot"') && x[0].query.includes('-filter:retweets'))
  const g2 = competitorScanQueries('HubSpot', 'G2', true)
  assert.equal(g2.length, 1)
  assert.ok(g2[0].query.includes('"HubSpot"') && g2[0].query.includes('"alternative"'))
})

test('scan in competitors mode fetches and classifies switching leads cleanly', async () => {
  const originalFetch = globalThis.fetch
  const recent = new Date(Date.now() - 1800000).toISOString()
  globalThis.fetch = async (url) => {
    const query = new URL(url).searchParams.get('query') || ''
    const hits = query.includes('HubSpot') ? [
      {
        objectID: 'hn-switch-1',
        story_id: 'hn-switch-1',
        title: 'Looking for alternatives to HubSpot after renewal price hike',
        story_text: 'Our team of 10 is switching away from HubSpot because the renewal bill doubled. Any recommendations?',
        author: 'founder1',
        created_at: recent,
        num_comments: 2
      },
      {
        objectID: 'hn-noise-2',
        story_id: 'hn-noise-2',
        title: 'We are hiring a HubSpot administrator',
        story_text: 'Full-time role, apply now.',
        author: 'recruiter1',
        created_at: recent,
        num_comments: 0
      }
    ] : []
    return new Response(JSON.stringify({ hits }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
  try {
    const result = await scan('q=HubSpot&source=HN&mode=competitors&rivals=HubSpot')
    assert.equal(result.items.length, 2)
    const hot = result.items.find(i => i.id === 'hn-switch-1')
    const job = result.items.find(i => i.id === 'hn-noise-2')
    assert.ok(hot)
    assert.equal(hot.term, 'HubSpot')
    assert.equal(hot.switchingOpportunity, true)
    assert.deepEqual(hot.competitors, ['HubSpot'])
    assert.ok(hot.score >= 70)
    assert.ok(job)
    assert.equal(job.switchingOpportunity, false)
    assert.ok(job.score <= 10)
  } finally {
    globalThis.fetch = originalFetch
  }
})
