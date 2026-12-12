import { z } from 'zod'
import { authorizeAgent } from '../../../../lib/keys'
import { hasDatabase } from '../../../../lib/auth'
import { planFor } from '../../../../lib/billing'
import { scan } from '../../../../lib/engine/scan.mjs'
import { prospectQueries } from '../../../../lib/engine/prospect.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

const Body = z.object({
  terms: z.array(z.string().trim().min(1).max(300)).min(1).max(3),
  sources: z.array(z.string().trim().min(1).max(50)).min(1).max(8),
  offer: z.string().trim().min(1).max(500),
  audience: z.string().trim().max(300).optional(),
  limit: z.number().int().min(1).max(100).optional(),
  minScore: z.number().min(0).max(100).optional(),
  expand: z.boolean().default(false)
}).strict()

type Lead = { id: string, score: number, date: string }
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: Request) {
  if (!hasDatabase()) return json({ error: 'Database unavailable.' }, 503)
  const owner = await authorizeAgent(request, 'leads').catch(() => null)
  if (!owner) return json({ error: 'Unauthorized or rate limited.' }, 401)
  if ((await planFor(owner)).plan !== 'pro') return json({ error: 'The leads API needs IntentDesk Pro.', upgrade: '/upgrade' }, 402)
  const text = await request.text()
  if (text.length > 20000) return json({ error: 'Request too large.' }, 413)
  let input: z.infer<typeof Body>
  try { input = Body.parse(JSON.parse(text)) } catch { return json({ error: 'Invalid request.' }, 400) }
  const plan = prospectQueries(input) as Record<string, string[]>
  const runs = await Promise.allSettled(Object.entries(plan).filter(([, queries]) => queries.length).map(([source, queries]) => {
    const params = new URLSearchParams({ q: queries.join(','), offer: input.offer, audience: input.audience || '' })
    params.append('source', source)
    return scan(params.toString())
  }))
  const seen = new Map<string, Lead>()
  const failed: string[] = []
  for (const run of runs) {
    if (run.status === 'rejected') { failed.push('Source unavailable'); continue }
    failed.push(...run.value.failed)
    for (const item of run.value.items as Lead[]) if (!seen.has(item.id)) seen.set(item.id, item)
  }
  const items = [...seen.values()].filter(i => i.score >= (input.minScore ?? 0))
    .sort((a, b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0, input.limit ?? 25)
  return json({ items, failed, queries: plan })
}
