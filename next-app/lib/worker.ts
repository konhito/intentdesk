// In-process replacement for the old root server.mjs worker. Returns Responses so
// callers (scheduler, routes) keep the same contract they had over HTTP.
import { scan } from './engine/scan.mjs'
import { website } from './engine/website.mjs'
import { suggestProfile } from './engine/providers.mjs'
import { groundInReddit } from './engine/grounding.mjs'
import { ideaTerms } from './engine/idea.mjs'

type Job = 'scan' | 'website' | 'monitor'

export async function callWorker(job: Job, data: Record<string, unknown>): Promise<Response> {
  try {
    if (job === 'scan') {
      if (typeof data.query !== 'string' || data.query.length > 20000) return Response.json({ error: 'Invalid query.' }, { status: 400 })
      return Response.json(await scan(data.query))
    }
    if (job === 'website') {
      const url = String(data.url || '').trim()
      const idea = String(data.offer || '').trim().slice(0, 1500)
      if (!url && !idea) return Response.json({ error: 'Enter a website or describe your product.' }, { status: 400 })
      const page = url ? await website(url) : { offer: idea, copy: idea, keywords: ideaTerms(idea) }
      if (!data.analyze) return Response.json(page)
      const profile = await suggestProfile(page)
      // Without AI, phrases come from the page or idea text; grounding still drops the unused ones.
      const grounded = await groundInReddit(profile.keywords || [], profile.subreddits || [])
      return Response.json({ ...profile, keywords: grounded.keywords.map(k => k.phrase), keywordPosts: Object.fromEntries(
        grounded.keywords.filter(k => k.posts).map(k => [k.phrase, k.posts])), droppedKeywords: grounded.dropped,
        subreddits: grounded.subreddits.slice(0, 10), redditChecked: grounded.checked })
    }
    return Response.json({ error: 'Monitoring needs the database. Start local-db and sign in.' })
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Worker failed.' }, { status: 502 })
  }
}
