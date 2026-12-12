import { authOrigin, getAuth, hasDatabase, limit } from './auth'
import { planFor } from './billing'

const loopback = ['127.0.0.1', 'localhost', '[::1]']

export function deskJson(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' } })
}

// Cloud mode (DATABASE_URL set): require a session. Local mode: loopback only,
// so a deployment without a database never exposes provider-spending endpoints.
// Returns the user id ('' in local mode) or an error Response.
export async function deskAccess(request: Request, opts: { write?: boolean, rate?: [string, number, number], pro?: boolean } = {}): Promise<string | Response> {
  if (opts.write) {
    let origin = ''
    try { origin = authOrigin() } catch { return deskJson({ error: 'Server origin misconfigured.' }, 500) }
    if (request.headers.get('origin') !== origin) return deskJson({ error: 'Invalid origin.' }, 403)
  }
  if (!hasDatabase()) {
    if (!loopback.includes(new URL(request.url).hostname)) return deskJson({ error: 'Sign-in unavailable.' }, 503)
    return ''
  }
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return deskJson({ error: 'Sign in to continue.' }, 401)
  if (opts.rate) {
    const [scope, max, seconds] = opts.rate
    try { await limit(scope + ':' + session.user.id, max, seconds) }
    catch { return deskJson({ error: 'Too many requests. Please try again later.' }, 429) }
  }
  if (opts.pro && (await planFor(session.user.id)).plan !== 'pro') return proRequired()
  return session.user.id
}

export const proRequired = () => deskJson({ error: 'This needs IntentDesk Pro.', upgrade: true }, 402)

export async function readJson(request: Request, max = 20000): Promise<Record<string, unknown> | Response> {
  const body = await request.text()
  if (body.length > max) return deskJson({ error: 'Request too large.' }, 413)
  try {
    const data = JSON.parse(body)
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error()
    return data
  } catch { return deskJson({ error: 'Invalid JSON.' }, 400) }
}
