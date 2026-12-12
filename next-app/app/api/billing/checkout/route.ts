import { billingConfigured, checkoutUrl } from '../../../../lib/billing'
import { authOrigin, getAuth, hasDatabase, limit } from '../../../../lib/auth'
import { deskJson, readJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Starts a Dodo Payments checkout for Pro and returns its URL.
export async function POST(request: Request) {
  if (request.headers.get('origin') !== authOrigin()) return deskJson({ error: 'Invalid origin.' }, 403)
  if (!hasDatabase()) return deskJson({ error: 'Payments open soon. Your account stays on Free until then.' }, 503)
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return deskJson({ error: 'Sign in to upgrade.' }, 401)
  if (!billingConfigured(session.user.id)) return deskJson({ error: 'Checkout is unavailable.' }, 403)
  try { await limit('billing:' + session.user.id, 10, 600) } catch { return deskJson({ error: 'Too many requests. Please try again later.' }, 429) }
  const data = await readJson(request, 2000)
  if (data instanceof Response) return data
  const next = typeof data.next === 'string' && /^\/(app|start|settings)(?:[/?#]|$)/.test(data.next) ? data.next : '/app#inbox'
  try {
    const { id, email, name } = session.user
    return deskJson({ url: await checkoutUrl({ id, email, name }, next) })
  } catch {
    return deskJson({ error: 'Checkout is unavailable right now. Try again in a minute.' }, 502)
  }
}
