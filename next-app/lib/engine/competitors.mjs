const WEB_SOURCES = new Set([
  'Brave', 'Product Hunt', 'Peerlist', 'Chrome Store', 'G2', 'Capterra', 'App Store', 'Google Play', 'Indie Hackers', 'Jobs'
])
const COMMUNITIES = new Set(['Stack Overflow', 'Shopify', 'n8n', 'Discourse', 'DEV Community'])

const GENERIC_TERMS = new Set([
  'a', 'an', 'the', 'our', 'my', 'your', 'their', 'this', 'that', 'it', 'them', 'tool', 'tools',
  'app', 'apps', 'software', 'platform', 'service', 'product', 'system', 'solution', 'current', 'existing'
])

const REASON_RULES = [
  ['Pricing / cost', /\b(?:price\s*(?:hike|increase|doubled|went up)|too (?:expensive|pricey)|overpaying|pricing is (?:insane|ridiculous|crazy|absurd|high|steep|awful|terrible)|cheaper\s+(?:alternative|option|replacement|version|tool|solution)|bill\s+doubled|renewal\s+(?:cost|quote|price)|per[- ]seat|pricing\s+(?:changes?|tiers?|model)|cost\s+(?:too much|a fortune))\b/i],
  ['Missing features', /\b(?:missing\s+(?:[\w-]+\s+){0,2}(?:features?|support|integrations?|exports?|webhooks?|api)|doesn['’]t\s+(?:support|have|let|allow|integrate)|lacks?\b|feature\s+(?:gap|request)|can['’]t\s+(?:do|export|sync|integrate)|no\s+(?:way to|support for|api|integrations?))\b/i],
  ['Reliability / bugs', /\b(?:broken|unreliable|keeps?\s+(?:breaking|failing|crashing|dropping|timing out|losing)|downtime|outages?|buggy|slow\s+(?:as|performance|ui|dashboard)|data\s+loss)\b/i],
  ['Support / shutdown', /\b(?:(?:terrible|awful|bad|unresponsive|useless|slow|nonexistent|zero|no)\s+(?:customer\s+)?support|support\s+(?:team\s+)?(?:ignores?|never|won['’]t|is\s+(?:awful|terrible|useless|slow)|took\s+days|ghosted)|sunset(?:ting|ted)?|discontinued|abandoned|shut(?:ting)?\s+down|unmaintained|deprecated)\b/i],
  ['Complexity / outgrown', /\b(?:bloated|too\s+(?:complex|complicated|heavy)|steep\s+learning\s+curve|outgrown|clunky|overkill|hard\s+to\s+use|pain\s+to\s+(?:set up|configure|maintain))\b/i],
  ['Seeking alternatives', /\b(?:alternatives?\s+(?:to|for)|looking\s+(?:for|to\s+replace|to\s+switch)|switching\s+(?:from|away|off)|switch\s+(?:from|away|off)|moving\s+(?:away\s+from|off)|migrating\s+(?:from|off|away\s+from)|ditch(?:ing|ed)?|replace\s+(?:our|my|the)|any\s+(?:good\s+)?(?:recs?|recommendations|suggestions)|who\s+(?:do|are)\s+you\s+using|recommend\s+(?:a|an|something))\b/i]
]

const FRUSTRATION_RE = /\b(?:frustrat\w*|tired of|sick of|fed up|nightmare|hate|annoyed with|painful|struggling with|regret|cancel(?:l)?ed|stopped using|left for)\b/i
const ALT_TERM_PREFIX = /^(?:alternatives?\s+(?:to|for)|switching\s+(?:from|off|away from)|moving\s+(?:off|away from)|migrating\s+(?:from|off|away from)|replace|ditching|leaving)\s+(.+)$/i
const ALT_TERM_SUFFIX = /^(.+?)\s+alternatives?$/i

const escapeRegExp = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function parseCompetitors(input, max = 10) {
  const raw = Array.isArray(input) ? input : String(input || '').split(/[,\n]+/)
  const seen = new Set()
  const list = []
  for (const entry of raw) {
    const clean = String(entry || '').trim().replace(/^["']+|["']+$/g, '').trim()
    if (clean.length < 2 || !/[\p{L}\p{N}]/u.test(clean)) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    list.push(clean)
    if (list.length >= max) break
  }
  return list
}

export function inferCompetitorFromTerm(term) {
  const clean = String(term || '').trim()
  if (!clean) return ''
  const candidate = (clean.match(ALT_TERM_PREFIX)?.[1] || clean.match(ALT_TERM_SUFFIX)?.[1] || '')
    .trim().replace(/[?.!,;:]+$/, '').trim()
  if (candidate.length < 2) return ''
  const firstWord = candidate.toLowerCase().split(/\s+/)[0]
  if (GENERIC_TERMS.has(candidate.toLowerCase()) || GENERIC_TERMS.has(firstWord)) return ''
  return candidate
}

export function mentionsCompetitor(text, name) {
  const clean = String(name || '').trim()
  const source = String(text || '')
  if (!clean || !source) return false
  const pattern = new RegExp('(?:^|[^\\p{L}\\p{N}])' + escapeRegExp(clean) + '(?=$|[^\\p{L}\\p{N}])', 'iu')
  return pattern.test(source)
}

export function switchingReasons(text) {
  const source = String(text || '')
  if (!source) return []
  const reasons = []
  for (const [label, regex] of REASON_RULES) {
    if (regex.test(source)) reasons.push(label)
  }
  if (!reasons.some(r => r !== 'Seeking alternatives') && FRUSTRATION_RE.test(source)) {
    reasons.unshift('General frustration')
  }
  return reasons
}

export function analyzeCompetitorSwitch(item, competitorsInput, context = {}) {
  const configured = parseCompetitors(competitorsInput ?? context.rivals ?? context.competitors)
  const inferred = inferCompetitorFromTerm(item?.term)
  const candidates = parseCompetitors([
    ...configured,
    ...(item?.competitor ? [item.competitor] : []),
    ...(inferred ? [inferred] : [])
  ])
  const body = [
    item?.title,
    item?.excerpt || item?.text,
    item?.source === 'App Reviews' ? item?.author : ''
  ].filter(Boolean).join(' ')
  const matchedCompetitors = candidates.filter(name => mentionsCompetitor(body, name))
  const reasons = switchingReasons(body)
  const hasAlternativeRequest = reasons.includes('Seeking alternatives') ||
    Boolean(item?.tags?.some(t => t === 'Seeking options' || t === 'Switching'))
  const hasFrustration = reasons.some(r => r !== 'Seeking alternatives') || FRUSTRATION_RE.test(body) ||
    Boolean(item?.tags?.some(t => ['Pain', 'Churn', 'Pricing', 'Feature gap', 'Discontinued'].includes(t)))
  const isSwitchingOpportunity = matchedCompetitors.length > 0 && (hasAlternativeRequest || hasFrustration)
  return {
    matchedCompetitors,
    reasons,
    hasAlternativeRequest,
    hasFrustration,
    isSwitchingOpportunity
  }
}

export function competitorReplyTemplate(competitor, reasons = []) {
  const first = reasons.find(r => r !== 'Seeking alternatives') || ''
  if (first === 'Pricing / cost') {
    return 'What are you paying for ' + competitor + ' right now, and which features do you actually need if you switch?'
  }
  if (first === 'Missing features') {
    return 'Which missing feature in ' + competitor + ' is slowing you down most, and how are you working around it today?'
  }
  if (first === 'Reliability / bugs') {
    return 'What broke in ' + competitor + ', and what would a replacement need to guarantee before you move?'
  }
  if (first === 'Support / shutdown') {
    return 'How much of your workflow depends on ' + competitor + ', and what data would need to migrate cleanly?'
  }
  if (first === 'Complexity / outgrown') {
    return 'Which parts of ' + competitor + ' feel like overkill for your team, and what do you use every week?'
  }
  return 'What would you need to keep from ' + competitor + ' to make switching worthwhile?'
}

export function competitorScanQueries(competitorsInput, source, isWeb = false) {
  const names = parseCompetitors(competitorsInput, 5)
  if (!names.length) return []
  const queries = []
  for (const name of names) {
    if (source === 'X' || source === 'Twitter') {
      queries.push({
        competitor: name,
        query: '"' + name + '" ("alternative" OR "switching from" OR "moving away" OR "too expensive" OR "frustrated" OR "replace") -filter:retweets'
      })
    } else if (isWeb || WEB_SOURCES.has(source)) {
      queries.push({
        competitor: name,
        query: '"' + name + '" ("alternative" OR "switching" OR "frustrated" OR "too expensive" OR "missing")'
      })
    } else if (source === 'HN' || source === 'Hacker News') {
      queries.push({ competitor: name, query: 'alternative to ' + name, match: name })
      if (names.length <= 3) queries.push({ competitor: name, query: 'switching from ' + name, match: name })
      queries.push({ competitor: name, query: name, match: name })
    } else if (source === 'Reddit') {
      if (names.length <= 3) queries.push({ competitor: name, query: name + ' alternative' })
      queries.push({ competitor: name, query: name })
    } else if (source === 'GitHub' || source === 'GitHub Issues') {
      queries.push({ competitor: name, query: name + ' alternative' })
      queries.push({ competitor: name, query: name })
    } else if (source === 'App Reviews' || COMMUNITIES.has(source)) {
      queries.push({ competitor: name, query: name })
    } else {
      queries.push({ competitor: name, query: name })
    }
  }
  return queries
}
