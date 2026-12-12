import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { db, getAuth, parseBody, AuthError, limit } from './auth'

type Scope = 'leads' | 'daily'
type PublicKey = {
  id:string
  name:string
  suffix:string
  scopes:Scope[]
  created:Date
  expires:Date
  lastUsed:Date | null
  revoked:Date | null
}
const digest = (secret:string) => createHash('sha256').update(secret).digest('hex')
let ready: Promise<void> | undefined

async function store() {
  const client = db()
  ready ??= client.$executeRaw`
    CREATE TABLE IF NOT EXISTS signal_agent_key (
      id text PRIMARY KEY, owner text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
      name text NOT NULL, suffix text NOT NULL, digest text UNIQUE NOT NULL,
      scopes text[] NOT NULL, created timestamptz DEFAULT NOW() NOT NULL,
      expires timestamptz NOT NULL, last_used timestamptz, revoked timestamptz,
      rate_window timestamptz DEFAULT NOW() NOT NULL, hits integer DEFAULT 0 NOT NULL
    )`.then(async()=>{
      await client.$executeRaw`CREATE INDEX IF NOT EXISTS signal_agent_owner ON signal_agent_key (owner,created DESC)`
    }).catch(error=>{ ready=undefined; throw error })
  await ready
  return client
}

export async function authorizeAgent(request:Request, scope:Scope):Promise<string|null> {
  const raw = request.headers.get('authorization')?.match(/^Bearer (sd_[A-Za-z0-9_-]{43})$/i)?.[1]
  if (!raw || (scope!=='leads' && scope!=='daily')) return null
  const client = await store()
  // Check access and charge a single request atomically, including concurrent callers.
  const [row] = await client.$queryRaw<{owner:string}[]>`
    UPDATE signal_agent_key
    SET last_used=NOW(),
        hits=CASE WHEN rate_window <= NOW()-INTERVAL '1 minute' THEN 1 ELSE hits+1 END,
        rate_window=CASE WHEN rate_window <= NOW()-INTERVAL '1 minute' THEN NOW() ELSE rate_window END
    WHERE digest=${digest(raw)} AND ${scope}=ANY(scopes) AND revoked IS NULL AND expires>NOW()
      AND (hits<30 OR rate_window <= NOW()-INTERVAL '1 minute')
    RETURNING owner`
  return row?.owner ?? null
}

export async function listKeys(owner:string) {
  const client = await store()
  return client.$queryRaw<PublicKey[]>`
    SELECT id,name,suffix,scopes,created,expires,last_used AS "lastUsed",revoked
    FROM signal_agent_key WHERE owner=${owner}
    ORDER BY (revoked IS NULL AND expires>NOW()) DESC, created DESC LIMIT 50`
}

const json = (data:unknown,status=200)=>Response.json(data,{
  status, headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'},
})

export async function manageKeys(request:Request) {
  try {
    const session=await getAuth().api.getSession(request)
    if(!session)return json({error:'Sign in to manage agent keys.'},401)
    const owner=session.user.id
    if(request.method==='GET')return json({keys:await listKeys(owner)})
    const body=await parseBody(request)
    const client=await store()
    if(request.method==='DELETE'){
      const id=body.id
      if(typeof id!=='string'||!id||id.length>64)return json({error:'Choose a key to revoke.'},400)
      const count=await client.$executeRaw`
        UPDATE signal_agent_key SET revoked=NOW()
        WHERE owner=${owner} AND id=${id} AND revoked IS NULL`
      if(!count)return json({error:'Key unavailable or already revoked.'},404)
      return json({ok:true})
    }
    if(request.method!=='POST')return json({error:'Unsupported action.'},405)
    await limit('create-key:'+owner, 15, 3600)
    const name=typeof body.name==='string'?body.name.trim():''
    if(!name||name.length>60||/[\u0000-\u001f\u007f]/.test(name))return json({error:'Use 1 to 60 characters for the key name.'},400)
    const scopes=Array.isArray(body.scopes)?[...new Set(body.scopes)]:[]
    if(!scopes.length||scopes.some(s=>s!=='daily'&&s!=='leads'))return json({error:'Choose at least one supported permission.'},400)
    const days=body.days??30
    if(typeof days!=='number'||![7,30,90].includes(days))return json({error:'Choose 7, 30 or 90 days.'},400)
    const secret='sd_'+randomBytes(32).toString('base64url')
    const id=randomUUID()
    const expires=new Date(Date.now()+days*86400000)
    await client.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${owner}, 1))`
      const [active]=await tx.$queryRaw<{total:number}[]>`
        SELECT COUNT(*)::int AS total FROM signal_agent_key
        WHERE owner=${owner} AND revoked IS NULL AND expires>NOW()`
      if(active.total>=12)throw new AuthError('Revoke a key first. You can have 12 active keys.',409)
      await tx.$executeRaw`
        INSERT INTO signal_agent_key (owner,id,name,suffix,digest,scopes,expires)
        VALUES (${owner},${id},${name},${secret.slice(-5)},${digest(secret)},${scopes}::text[],${expires})`
    })
    return json({id,key:secret},201)
  } catch(error){
    if(error instanceof AuthError)return json({error:error.message},error.status)
    return json({error:'Agent keys are unavailable. Please try again.'},503)
  }
}

