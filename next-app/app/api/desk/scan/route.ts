import { planFor } from '../../../../lib/billing'
import { bestMatches } from '../../../../lib/engine/matches.mjs'
import { scan } from '../../../../lib/engine/scan.mjs'
import { deliverAlerts } from '../../../../lib/scheduler'
import { deskAccess, deskJson, readJson, proRequired } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120
export async function POST(request: Request) {
  const user = await deskAccess(request, { write: true, rate: ['desk-scan', 20, 600] })
  if (user instanceof Response) return user
  const data = await readJson(request)
  if (data instanceof Response) return data
  if (typeof data.query !== 'string') return deskJson({ error: 'Invalid query.' }, 400)
  const free = !!user && (await planFor(user)).plan !== 'pro'
  const params = new URLSearchParams(data.query)
  if (free && (params.has('alert') || params.getAll('source').includes('X'))) return proRequired()
  const { items, failed, alerts: channels } = await scan(data.query, free)
  if (free || data.preview === true) {
    const results = data.preview === true ? bestMatches(items, 30, 3) : items.map((item:object) => ({
      ...item, tier:undefined, score:undefined, why:undefined, scoreCeiling:undefined,
    }))
    return deskJson({ items: results.map((post: object) => ({...post, reply:undefined})), failed, alerts: [] })
  }
  const alerts: string[] = []
  if (channels.length) {
    if (!user) failed.push('Sign in to send Slack or Telegram alerts')
    else { try { alerts.push(...await deliverAlerts(user, items, channels)) } catch { failed.push('Alert delivery unavailable') } }
  }
  return deskJson({ items, failed, alerts })
}
