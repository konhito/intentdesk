import { bestMatches } from '../../../../lib/engine/matches.mjs'
import { scan } from '../../../../lib/engine/scan.mjs'
import { deliverAlerts } from '../../../../lib/scheduler'
import { deskAccess, deskJson, readJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120
export async function POST(request: Request) {
  const user = await deskAccess(request, { write: true, rate: ['desk-scan', 20, 600] })
  if (user instanceof Response) return user
  const data = await readJson(request)
  if (data instanceof Response) return data
  if (typeof data.query !== 'string') return deskJson({ error: 'Invalid query.' }, 400)
  const { items, failed, alerts: channels } = await scan(data.query)
  if (data.preview === true) {
    const results = bestMatches(items, 30, 3)
    return deskJson({ items: results.map((post: object) => ({...post, reply:undefined})), failed, alerts: [] })
  }
  const alerts: string[] = []
  if (channels.length) {
    if (!user) failed.push('Sign in to send Slack or Telegram alerts')
    else { try { alerts.push(...await deliverAlerts(user, items, channels)) } catch { failed.push('Alert delivery unavailable') } }
  }
  return deskJson({ items, failed, alerts })
}
