import { assist } from '../../../../lib/engine/providers.mjs'
import { deskAccess, deskJson, readJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export async function POST(request: Request) {
  const user = await deskAccess(request, { write: true, rate: ['desk-assist', 30, 600], pro: true })
  if (user instanceof Response) return user
  const data = await readJson(request)
  if (data instanceof Response) return data
  try { return deskJson(await assist(data)) }
  catch (error) { return deskJson({ error: error instanceof Error ? error.message : 'AI unavailable.' }) }
}
