import { dailyFeed } from '../../../../lib/engine/daily.mjs'
import { deskAccess, deskJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  const user = await deskAccess(request)
  if (user instanceof Response) return user
  return deskJson(dailyFeed())
}
