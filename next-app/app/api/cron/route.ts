import { timingSafeEqual } from 'node:crypto'
import { runDue } from '../../../lib/scheduler'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
// Up to 4 monitors scan in parallel per tick; a run cut short holds its 15-minute lease, so give it room.
export const maxDuration = 300

// Vercel Cron sends GET with the same Bearer header; local-db/cron.mjs and other schedulers POST.
export async function GET(request:Request){ return POST(request) }
export async function POST(request:Request){
  const secret=process.env.CRON_SECRET
  const auth=Buffer.from(request.headers.get('authorization')||'')
  const expected=Buffer.from('Bearer '+secret)
  if(!secret||secret.length<32||auth.length!==expected.length||!timingSafeEqual(auth,expected))return Response.json({error:'Unauthorized'},{status:401})
  if(!process.env.DATABASE_URL)return Response.json({error:'Database unavailable'},{status:503})
  try{return Response.json(await runDue())}
  catch{return Response.json({error:'Scheduler unavailable'},{status:503})}
}
