import { applyEvent, verifyWebhook } from '../../../../lib/billing'
import { hasDatabase } from '../../../../lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Dodo Payments webhook. Signed per Standard Webhooks; each event id is applied once.
export async function POST(request: Request) {
  const body = await request.text()
  if (body.length > 200000) return new Response('Too large', { status: 413 })
  if (!verifyWebhook(request.headers, body)) return new Response('Invalid signature', { status: 401 })
  if (!hasDatabase()) return new Response('No database', { status: 503 })
  let event
  try { event = JSON.parse(body) } catch { return new Response('Invalid JSON', { status: 400 }) }
  try {
    const result = await applyEvent(request.headers.get('webhook-id') || '', event)
    return Response.json({ ok: true, result })
  } catch {
    return new Response('Retry later', { status: 500 })
  }
}
