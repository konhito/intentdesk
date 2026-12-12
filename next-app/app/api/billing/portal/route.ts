import { portalUrl } from '../../../../lib/billing'
import { authOrigin, getAuth, hasDatabase } from '../../../../lib/auth'
import { deskJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Opens the Dodo customer portal: change card, see invoices, cancel.
export async function POST(request: Request) {
  if (request.headers.get('origin') !== authOrigin()) return deskJson({ error: 'Invalid origin.' }, 403)
  if (!hasDatabase()) return deskJson({ error: 'Billing is not set up.' }, 503)
  const session = await getAuth().api.getSession({ headers: request.headers })
  if (!session) return deskJson({ error: 'Sign in to continue.' }, 401)
  try { return deskJson({ url: await portalUrl(session.user.id) }) }
  catch { return deskJson({ error: 'Billing portal is unavailable right now.' }, 502) }
}
