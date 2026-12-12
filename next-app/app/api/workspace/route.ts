import { authOrigin, db, getAuth, hasDatabase } from '../../../lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

async function workspace(request: Request) {
  const write = request.method === 'PUT'
  if (!hasDatabase()) {
    return write ? json({ error: 'Use browser storage in local mode.' }, 503)
      : json({ mode: 'local', workspace: null, user: null })
  }
  try {
    const auth = getAuth()
    if (write && request.headers.get('origin') !== authOrigin())
      return json({ error: 'Invalid origin.' }, 403)
    const session = await auth.api.getSession({ headers: request.headers })
    if (!session) return json({ mode: 'cloud', user: null, error: 'Sign in to continue.' }, 401)
    const { id, email, name } = session.user
    if (!write) {
      const [row] = await Promise.all([
        db().workspace.findUnique({ where: { userId: id } }),
        db().$executeRaw`INSERT INTO workspace_day(owner) VALUES (${id}) ON CONFLICT DO NOTHING`
          .catch(() => console.warn('Workspace activity unavailable')),
      ])
      return json({ mode: 'cloud', user: { id, email, name }, workspace: row?.data ?? null })
    }
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
      return json({ error: 'Expected JSON.' }, 415)

    const limit = 4 * 1024 * 1024
    const reader = request.body?.getReader()
    if (!reader) return json({ error: 'Missing workspace.' }, 400)
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        return json({ error: 'Workspace exceeds 4 MiB.' }, 413)
      }
      chunks.push(value)
    }
    let data
    try {
      data = JSON.parse(Buffer.concat(chunks).toString('utf8'))?.workspace
    } catch {
      return json({ error: 'Invalid JSON.' }, 400)
    }
    if (!data || typeof data !== 'object' || Array.isArray(data))
      return json({ error: 'Expected a workspace object.' }, 400)
    await db().workspace.upsert({
      where: { userId: id }, create: { userId: id, data }, update: { data },
    })
    return json({ ok: true })
  } catch {
    return json({ error: 'Account storage unavailable. Try again later.' }, 503)
  }
}

export { workspace as GET, workspace as PUT }
