import { hasDatabase, getAuth, authOrigin } from '../../../../lib/auth'
import { monitor, notificationStatus, saveNotifications } from '../../../../lib/scheduler'
import { callWorker } from '../../../../lib/worker'
import { planFor } from '../../../../lib/billing'

export const runtime='nodejs'
export async function POST(request:Request){
  try{
    if(request.headers.get('origin')!==new URL(authOrigin()).origin)return Response.json({error:'Invalid origin'},{status:403})
    const body=await request.text()
    if(body.length>20000)return Response.json({error:'Request too large'},{status:413})
    const data=JSON.parse(body)
    if(!hasDatabase()){
      if(data.notifications)return Response.json({error:'Sign in to configure notifications.'},{status:401})
      return callWorker('monitor',data)
    }
    const session=await getAuth().api.getSession({headers:request.headers})
    if(!session)return Response.json({error:'Sign in to continue.'},{status:401})
    const id=session.user.id
    if((await planFor(id)).plan!=='pro')return Response.json({error:'Scheduled scans and alerts need IntentDesk Pro.',upgrade:true},{status:402})
    if(data.notifications==='status')return Response.json(await notificationStatus(id))
    if(data.notifications==='save')return Response.json(await saveNotifications(id,data.keys))
    return Response.json(await monitor(id,data.settings))
  }catch{
    return Response.json({error:'Unable to access monitor settings.'},{status:503})
  }
}
