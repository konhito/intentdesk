import { authorizeAgent } from '../../../../lib/keys'
import { hasDatabase } from '../../../../lib/auth'
import { dailyFeed } from '../../../../lib/engine/daily.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: Request) {
  if (!hasDatabase()) return Response.json({ error: 'Database unavailable.' }, { status: 503 })
  const owner = await authorizeAgent(request, 'daily').catch(() => null)
  if (!owner) return Response.json({ error: 'Unauthorized or rate limited.' }, { status: 401 })
  return Response.json(dailyFeed(), { headers: { 'Cache-Control': 'no-store' } })
}
