import { onboard } from '../../../../lib/engine/onboard.mjs'
import { deskAccess, deskJson, readJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 120

// Streams one JSON object per line as each onboarding step starts and finishes.
export async function POST(request: Request) {
  const user = await deskAccess(request, { write: true, rate: ['desk-onboard', 10, 600] })
  if (user instanceof Response) return user
  const data = await readJson(request)
  if (data instanceof Response) return data
  if (typeof data.url !== 'string' || !data.url.trim() || data.url.length > 300) return deskJson({ error: 'Enter your website address.' }, 400)
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of onboard(data.url)) controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'))
      } catch {
        controller.enqueue(encoder.encode(JSON.stringify({ status: 'error', message: 'Analysis stopped unexpectedly. Try again.' }) + '\n'))
      }
      controller.close()
    },
  })
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })
}
