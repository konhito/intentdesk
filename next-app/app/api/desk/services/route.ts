import { services } from '../../../../lib/engine/providers.mjs'
import { communities } from '../../../../lib/engine/communities.mjs'
import { notificationStatus } from '../../../../lib/scheduler'
import { deskAccess, deskJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const user = await deskAccess(request)
  if (user instanceof Response) return user
  // Signed in: alert channels come from the user's saved credentials, not server env.
  let channels = { Slack: services.Slack, Telegram: services.Telegram }
  if (user) { try { channels = await notificationStatus(user) } catch { channels = { Slack: false, Telegram: false } } }
  return deskJson({ ...services, ...channels, communities, cloud: !!user, payments: false })
}
