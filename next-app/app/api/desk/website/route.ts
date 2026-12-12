import { callWorker } from '../../../../lib/worker'
import { deskAccess, readJson } from '../../../../lib/desk'

export const runtime = 'nodejs'
export async function POST(request: Request) {
  const user = await deskAccess(request, { write: true, rate: ['desk-website', 30, 600] })
  if (user instanceof Response) return user
  const data = await readJson(request)
  if (data instanceof Response) return data
  return callWorker('website', { url: data.url, offer: data.offer, analyze: data.analyze === true })
}
