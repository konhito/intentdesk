import { alertCandidates, buyerSignal } from './engine/ranking.mjs'
import { Pool } from 'pg'
import { planFor } from './billing'
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from 'node:crypto'
import { authOrigin, db } from './auth'
import { deliver } from './mail'
import { bestMatches } from './engine/matches.mjs'
import { callWorker } from './worker'

const globals = globalThis as typeof globalThis & { signalMonitorDb?: Pool }
let ready: Promise<void> | undefined
async function sql() {
  if (!process.env.DATABASE_URL) throw new Error('Database not configured')
  const pool = globals.signalMonitorDb ??= new Pool({connectionString:process.env.DATABASE_URL,max:4})
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS signal_monitor (
      owner text PRIMARY KEY, state jsonb NOT NULL DEFAULT '{}', credentials text,
      due timestamptz, lease text, lease_until timestamptz
    );
    CREATE INDEX IF NOT EXISTS signal_monitor_due ON signal_monitor (due);
    CREATE TABLE IF NOT EXISTS signal_sent (
      owner text NOT NULL REFERENCES signal_monitor(owner) ON DELETE CASCADE,
      channel text NOT NULL, post text NOT NULL, created timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(owner,channel,post)
    )
  `).then(()=>{}).catch(e=>{ ready=undefined; throw e })
  await ready
  return pool
}
type Keys = { slack?: string, token?: string, chat?: string }
type Item = { id:string, source:string, title:string, date:string, link?:string, score:number, tags?:string[], reply?:string, excerpt?:string }
type State = {
  minutes:number;query:string;latest:null|{items:Item[];failed?:string[];alerts?:string[]};
  nextRun:string|null;lastRun:string|null;error:string;pricingUrls:string[];
  snapshots:Record<string,{copy:string;date:string;url:string}[]>;history:Item[];
  freshBuyers?:boolean;dailyEmail?:boolean;emailNext?:string|null
  weeklyTelegram:boolean;digestNext:string|null;digestLast:string|null;digestError:string
}
const week=7*86400000
const empty:State={minutes:0,query:'',latest:null,nextRun:null,lastRun:null,error:'',pricingUrls:[],snapshots:{},history:[],weeklyTelegram:false,digestNext:null,digestLast:null,digestError:''}
function encryptionKey(id:string) {
  const secret=process.env.AUTH_SECRET
  if(!secret||secret.length<32) throw Error('Missing encryption secret')
  return createHash('sha256').update('signaldesk:alerts:'+id+':'+secret).digest()
}
async function credentials(id:string):Promise<Keys>{
  const pool=await sql()
  const encrypted=(await pool.query('SELECT credentials FROM signal_monitor WHERE owner=$1',[id])).rows[0]?.credentials
  if(!encrypted)return {}
  const data=Buffer.from(encrypted,'base64')
  const cipher=createDecipheriv('aes-256-gcm',encryptionKey(id),data.subarray(0,12))
  cipher.setAuthTag(data.subarray(12,28))
  return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString())
}
export async function notificationStatus(id:string){
  const keys=await credentials(id)
  return {Slack:!!keys.slack,Telegram:!!(keys.token&&keys.chat)}
}
export async function saveNotifications(id:string,input:Keys & { remove?:string }){
  const keys=await credentials(id)
  if(input.remove==='Slack')delete keys.slack
  if(input.remove==='Telegram'){delete keys.token;delete keys.chat}
  if(input.slack){
    if(!/^https:\/\/hooks\.slack\.com\/services\/[\w-]+\/[\w-]+\/[\w-]+$/.test(input.slack))return {error:'Enter a valid Slack incoming webhook.'}
    keys.slack=input.slack
  }
  if(input.token||input.chat){
    if(!/^\d{5,15}:[\w-]{20,100}$/.test(input.token||'')||!/^(-?\d{1,20}|@[\w]{5,32})$/.test(input.chat||''))return {error:'Enter both a valid bot token and a chat ID.'}
    keys.token=input.token;keys.chat=input.chat
  }
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',encryptionKey(id),iv)
  const data=Buffer.concat([cipher.update(JSON.stringify(keys)),cipher.final()])
  const payload=Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')
  const pool=await sql()
  await pool.query('INSERT INTO signal_monitor (owner,credentials) VALUES ($1,$2) ON CONFLICT(owner) DO UPDATE SET credentials=$2',[id,payload])
  return notificationStatus(id)
}
async function send(keys:Keys,channel:string,text:string){
  const telegram=channel==='Telegram'
  const endpoint=telegram?'https://api.telegram.org/bot'+keys.token+'/sendMessage':keys.slack
  if(!endpoint||telegram&&(!keys.chat||!keys.token))throw Error('Missing credentials')
  const body=telegram?{chat_id:keys.chat,text:text.slice(0,3900),link_preview_options:{is_disabled:true}}:
    {blocks:[{type:'section',text:{type:'plain_text',text:text.slice(0,2900)}}]}
  const response=await fetch(endpoint,{method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(8000)})
  if(!response.ok||telegram&&!(await response.json()).ok)throw Error('Delivery failed')
}
function itemLink(item:Item){
  return item.link?.startsWith('https://')?item.link:'https://news.ycombinator.com/item?id='+encodeURIComponent(item.id)
}
export async function deliverAlerts(id:string,items:unknown[],channels:string[],prefs?:unknown,fresh=false):Promise<string[]>{
  if(!channels.length)return []
  const keys=await credentials(id)
  const pool=await sql()
  if(prefs===undefined){
    prefs=(await db().workspace.findUnique({where:{userId:id},select:{data:true}}))?.data??null
    const settings=await monitor(id)
    fresh='freshBuyers' in settings&&settings.freshBuyers===true
  }
  const candidates=alertCandidates(items,prefs,fresh)
  const messages:string[]=[]
  for(const channel of new Set(channels)){
    if(channel!=='Slack'&&channel!=='Telegram')continue
    if(channel==='Slack'?!keys.slack:!keys.token||!keys.chat){messages.push(channel+' requires setup');continue}
    let sent=0
    for(const item of candidates as Item[]){
      const age=Date.now()-Date.parse(item.date)
      if(!(item.id&&age>=0&&age<week&&item.score>=70)||item.tags?.includes('Objection'))continue
      const post=(item.source||'HN')+':'+item.id
      const claimed=await pool.query('INSERT INTO signal_sent(owner,channel,post) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[id,channel,post])
      if(!claimed.rowCount)continue
      try{
        await send(keys,channel,[fresh?'Buying intent · '+buyerSignal(item)+' · '+(item.source||'HN'):'',item.score+'/100 · '+item.title.slice(0,180),item.excerpt?.slice(0,360),item.reply?'Suggested reply · '+item.reply.slice(0,600):'',itemLink(item)].filter(Boolean).join('\n'))
        if(++sent===5)break
      }catch{
        await pool.query('DELETE FROM signal_sent WHERE owner=$1 AND channel=$2 AND post=$3',[id,channel,post])
        messages.push(channel+' delivery failed')
        break
      }
    }
    messages.push(channel+' · '+sent+' sent')
  }
  return messages
}
export async function monitor(id:string,input?:Partial<State>){
  const pool=await sql()
  const previous:State={...empty,...(await pool.query('SELECT state FROM signal_monitor WHERE owner=$1',[id])).rows[0]?.state}
  if(input===undefined)return previous
  const minutes=Number(input.minutes)
  const params=new URLSearchParams(input.query??previous.query)
  if(!Number.isInteger(minutes)||minutes<0||minutes>43200)return {error:'Choose an interval from 0 to 43200 minutes.'}
  if(minutes&&!params.get('q')?.trim())return {error:'Add a keyword first.'}
  const freshBuyers=minutes>0&&input.freshBuyers===true
  if(freshBuyers){
    if(minutes!==5)return {error:'Fast buyer alerts require a five-minute interval.'}
    const connected=await notificationStatus(id)
    if(!params.getAll('alert').some(c=>c==='Slack'&&connected.Slack||c==='Telegram'&&connected.Telegram))
      return {error:'Connect Slack or Telegram in Settings and select it in Setup first.'}
  }
  const query=params.toString()
  const pricingUrls=[...new Set(input.pricingUrls??previous.pricingUrls)].filter(Boolean)
  if(pricingUrls.length>10||pricingUrls.some(url=>!/^https:\/\/[^\s@]+$/.test(url)))return {error:'Use up to 10 public HTTPS URLs.'}
  const weeklyTelegram=minutes>0&&(input.weeklyTelegram??previous.weeklyTelegram)===true
  if(weeklyTelegram&&!(await notificationStatus(id)).Telegram)return {error:'Configure Telegram in settings first.'}
  const nextRun=minutes?new Date(Date.now()+minutes*60000).toISOString():null
  const reset=query!==previous.query
  const dailyEmail=minutes>0&&(input.dailyEmail??previous.dailyEmail)===true
  if(dailyEmail&&minutes>1440)return {error:'Choose a scan interval of one day or less for email.'}
  const emailNext=dailyEmail?(previous.emailNext||new Date(Date.now()+86400000).toISOString()):null
  const state={...(reset?empty:previous),freshBuyers,dailyEmail,emailNext,minutes,query,nextRun,weeklyTelegram,error:'',pricingUrls,
    digestNext:weeklyTelegram?(!reset&&previous.digestNext||new Date(Date.now()+week).toISOString()):null,
    snapshots:Object.fromEntries(pricingUrls.map(url=>[url,previous.snapshots[url]||[]]))}
  await pool.query(`INSERT INTO signal_monitor(owner,state,due) VALUES ($1,$2,$3)
    ON CONFLICT(owner) DO UPDATE SET state=$2,due=$3,lease=NULL,lease_until=NULL`,[id,state,nextRun])
  return state
}
async function run(id:string,state:State,lease:string){
  const pool=await sql()
  const params=new URLSearchParams(state.query)
  const channels=params.getAll('alert')
  params.delete('alert')
  const errors:string[]=[]
  const current=async()=>!!(await pool.query('SELECT 1 FROM signal_monitor WHERE owner=$1 AND lease=$2',[id,lease])).rowCount
  try{
    const result=await callWorker('scan',{query:params.toString()})
    if(!result.ok)throw Error()
    const data=await result.json()
    if(!Array.isArray(data.items))throw Error()
    if(!await current())return
    const workspace=await db().workspace.findUnique({where:{userId:id},select:{data:true}})
    const prefs=workspace?.data as {fit?:Record<string,string>,hidden?:Record<string,unknown>}|null
    const wanted=(item:Item)=>!prefs?.hidden?.[item.id]&&prefs?.fit?.[item.id]!=='False positive'
    data.items=data.items.filter(wanted)
    state.history=state.history.filter(wanted)
    if(!await current())return
    state.latest={items:data.items.slice(0,400),failed:data.failed||[],alerts:await deliverAlerts(id,data.items,channels,prefs??null,state.freshBuyers)}
    errors.push(...(data.failed||[]))
    const recent=new Map<string,Item>()
    for(const row of [...state.history,...data.items] as Item[]){
      if(Date.parse(row.date)>=Date.now()-4*week)recent.set((row.source||'HN')+':'+row.id,row)
    }
    state.history=Array.from(recent.values()).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,600)
    if(state.dailyEmail&&state.emailNext&&Date.parse(state.emailNext)<=Date.now()){
      try{
        const picks:Item[]=bestMatches(state.history,1,5)
        if(picks.length){
          const owner=await db().user.findUnique({where:{id},select:{email:true,emailVerified:true}})
          if(!owner?.emailVerified)throw Error()
          if(!await current())return
          const text=picks.map(p=>[p.score+'/100 · '+(p.source||'HN'),p.title.slice(0,180),itemLink(p)].join('\n')).join('\n\n')
          await deliver(owner.email,'IntentDesk · Daily matches',text+'\n\nTurn off daily email in Monitor: '+authOrigin()+'/app#monitor',undefined,'daily-'+id+'-'+Date.parse(state.emailNext))
        }
        state.emailNext=new Date(Date.now()+86400000).toISOString()
      }catch{errors.push('Daily email failed. Retrying on the next scan.')}
    }
    if(state.weeklyTelegram&&state.digestNext&&Date.parse(state.digestNext)<=Date.now()){
      const posts=state.history.filter(i=>Date.parse(i.date)>=Date.now()-week).sort((a,b)=>b.score-a.score)
      const highlights=posts.slice(0,5).map(i=>i.score+'/100 · '+i.title.slice(0,150)+'\n'+itemLink(i))
      try{
        await send(await credentials(id),'Telegram',['IntentDesk · Weekly opportunities',posts.length+' posts · '+posts.filter(i=>i.score>=70).length+' high intent',...highlights].join('\n\n'))
        state.digestLast=new Date().toISOString()
        state.digestNext=new Date(Date.now()+week).toISOString()
        state.digestError=''
      }catch{state.digestError='Weekly Telegram delivery failed.'}
    }
  }catch{errors.push('Scheduled scan failed. Check worker availability.')}
  for(const url of state.pricingUrls){
    if(!await current())return
    try{
      const response=await callWorker('website',{url,analyze:false})
      const data=await response.json()
      const copy=(data.copy||data.offer||'').slice(0,6000)
      if(!response.ok||!copy)throw Error()
      const records=state.snapshots[url]||[]
      if(records.at(-1)?.copy!==copy)state.snapshots[url]=[...records.slice(-9),{url,copy,date:new Date().toISOString()}]
    }catch{errors.push('Pricing page unavailable: '+url)}
  }
  state.error=errors.join(' · ')
  state.lastRun=new Date().toISOString()
  state.nextRun=new Date(Date.now()+state.minutes*60000).toISOString()
  await pool.query('UPDATE signal_monitor SET state=$2,due=$3,lease=NULL,lease_until=NULL WHERE owner=$1 AND lease=$4',[id,state,state.nextRun,lease])
}
export async function runDue(){
  const pool=await sql()
  const lease=randomUUID()
  const {rows}=await pool.query(`UPDATE signal_monitor SET lease=$1, lease_until=now()+interval '15 minutes'
    WHERE owner IN (SELECT owner FROM signal_monitor WHERE due<=now() AND (lease_until IS NULL OR lease_until<now())
    ORDER BY due LIMIT 4 FOR UPDATE SKIP LOCKED) RETURNING owner,state`,[lease])
  // A lapsed plan pauses scheduled scans; check again in a day.
  const runs=await Promise.allSettled(rows.map(async row=>{
    if((await planFor(row.owner)).plan!=='pro'){
      await pool.query("UPDATE signal_monitor SET due=now()+interval '1 day',lease=NULL,lease_until=NULL WHERE owner=$1 AND lease=$2",[row.owner,lease])
      return
    }
    return run(row.owner,row.state,lease)
  }))
  await pool.query("DELETE FROM signal_sent WHERE created < now()-interval '30 days'")
  return {processed:runs.length,failed:runs.filter(x=>x.status==='rejected').length}
}

