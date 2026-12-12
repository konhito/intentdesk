import { accountNext } from './destinations'
import { PrismaClient, type Prisma } from '@prisma/client'
import { createHash, createHmac, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from 'node:crypto'
import { mailConfigured, sendAccountMail, type MailAction } from './mail'

const globals = globalThis as typeof globalThis & { signalDb?: PrismaClient }
export const hasDatabase = () => Boolean(process.env.DATABASE_URL?.trim())
export function db() {
  if (!hasDatabase()) throw new Error('Database unavailable')
  return globals.signalDb ??= new PrismaClient()
}

export function authOrigin() {
  const url = new URL(process.env.AUTH_ORIGIN || process.env.APP_URL || 'http://127.0.0.1:3000')
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw Error('HTTPS is required')
  return url.origin
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const secret = () => randomBytes(32).toString('base64url')
const cookieName = () => authOrigin().startsWith('https:') ? '__Host-signaldesk' : 'signaldesk-local'
const lifetime = 14 * 86400
const responseHeaders = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: responseHeaders })
const success = () => json({ ok: true })
const invalidLink = 'This link is invalid or expired. Request a new one.'
export class AuthError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}
function setCookie(response: Response, token = '') {
  const flags = '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + (token ? lifetime : 0)
  response.headers.set('Set-Cookie', cookieName() + '=' + token + flags +
    (authOrigin().startsWith('https:') ? '; Secure' : ''))
  return response
}

type HeadersLike = Pick<Headers, 'get'>
function sessionToken(headers: HeadersLike) {
  const prefix = cookieName() + '='
  const raw = headers.get('cookie')?.split(';').map(c => c.trim()).find(c => c.startsWith(prefix))?.slice(prefix.length)
  return raw && /^[\w-]{43}$/.test(raw) ? hash(raw) : null
}

type Tx = Prisma.TransactionClient
const sessionFields = { id: true, createdAt: true, expiresAt: true, userAgent: true } as const

async function getSession({ headers }: { headers: HeadersLike }) {
  const token = sessionToken(headers)
  if (!token) return null
  const row = await db().session.findUnique({
    where: { token },
    select: { ...sessionFields, user: { select: {
      id: true, name: true, email: true, emailVerified: true, image: true, createdAt: true,
      accounts: { where: { providerId: 'credential', password: { not: null } }, select: { id: true }, take: 1 },
    } } },
  })
  if (!row || row.expiresAt <= new Date() || !row.user.emailVerified) return null
  const { user: { accounts, ...user }, ...session } = row
  return { user: { ...user, hasPassword: accounts.length > 0 }, session }
}

async function issueSession(tx: Tx, userId: string, request: Request) {
  const old = sessionToken(request.headers)
  if (old) await tx.session.deleteMany({ where: { token: old } })
  const token = secret()
  await tx.session.create({ data: {
    id: randomUUID(), userId, token: hash(token), expiresAt: new Date(Date.now() + lifetime * 1000),
    userAgent: request.headers.get('user-agent')?.slice(0,256),
  } })
  return token
}

const asText = (value: unknown) => typeof value === 'string' ? value : ''
function normalizeEmail(value: unknown) {
  const email = asText(value).trim().toLowerCase()
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_{|}~-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(email)) {
    throw new AuthError('Enter a valid email address.')
  }
  return email
}
function cleanName(value: unknown) {
  const name = asText(value).trim()
  if (!name || name.length > 80 || /[\u0000-\u001f\u007f]/.test(name)) throw new AuthError('Enter a name of 1 to 80 characters.')
  return name
}
function newPassword(value: unknown) {
  const password = asText(value)
  if (password.length < 12 || password.length > 128) throw new AuthError('Use 12 to 128 characters for your password.')
  return password
}

// scrypt N=2^15, r=8, p=3. Bound server-side memory even if a stored hash is malformed.
const algorithm = 'scrypt-v1'
function derive(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key))
  })
}
export async function encodePassword(password: string) {
  const salt = randomBytes(16)
  const key = await derive(password, salt)
  return [algorithm, salt.toString('hex'), key.toString('hex')].join('$')
}
async function matches(password: string, encoded?: string | null) {
  const [kind, salt, key] = (encoded || '').split('$')
  const valid = kind === algorithm && /^[a-f0-9]{32}$/.test(salt) && /^[a-f0-9]{128}$/.test(key)
  const candidate = await derive(password.slice(0,128), valid ? Buffer.from(salt,'hex') : Buffer.alloc(16))
  return valid && password.length <= 128 && timingSafeEqual(candidate, Buffer.from(key,'hex'))
}

export async function limit(scope: string, max: number, seconds: number) {
  const bucket = Math.floor(Date.now() / (seconds * 1000))
  const expiresAt = new Date((bucket + 1) * seconds * 1000)
  const key = hash(scope + ':' + bucket)
  const [row] = await db().$queryRaw<Array<{hits:number}>>`
    INSERT INTO "auth_throttle" ("key", "hits", "expiresAt") VALUES (${key}, 1, ${expiresAt})
    ON CONFLICT ("key") DO UPDATE SET hits = auth_throttle.hits + 1 RETURNING hits`
  if (row.hits > max) throw new AuthError('Too many requests. Please try again later.',429)
}

export async function parseBody(req: Request): Promise<Record<string, unknown>> {
  if (req.headers.get('origin') !== authOrigin() || req.headers.get('sec-fetch-site') === 'cross-site') {
    throw new AuthError('Invalid request origin.',403)
  }
  if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new AuthError('JSON required.',415)
  }
  const reader = req.body?.getReader()
  if (!reader) return {}
  const parts: Uint8Array[] = []
  let bytes = 0
  for (;;) {
    const {done,value} = await reader.read()
    if (done) break
    bytes += value.length
    if (bytes > 8192) {
      await reader.cancel()
      throw new AuthError('Request too large.',413)
    }
    parts.push(value)
  }
  try {
    const body = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error()
    return body
  } catch { throw new AuthError('Invalid request.') }
}

type Challenge = { next?: string, email: string, userId?: string, name?: string, password?: string }
const minutes = { verify: 60, consume: 15, reset: 20, code: 10 }
const credential = (userId: string) => ({ providerId_accountId: { providerId:'credential', accountId:userId } })
const passwordAccount = (userId: string, password: string) => ({
  id: randomUUID(), userId, accountId: userId, providerId: 'credential', password,
})
async function sendChallenge(action: MailAction, payload: Challenge) {
  const token = secret()
  const identifier = action + ':' + payload.email
  const expiresAt = new Date(Date.now() + minutes[action] * 60000)
  const id = hash(token)
  await db().verification.create({ data: { id, identifier, value: JSON.stringify(payload), expiresAt } })
  try {
    await sendAccountMail(authOrigin(), payload.email, action, token, minutes[action], payload.next)
  } catch {
    await db().verification.deleteMany({ where:{id} })
    throw new AuthError('Email delivery is unavailable. Please try again later.',503)
  }
}

async function startEmailFlow(action: string, body: Record<string,unknown>) {
  const email = normalizeEmail(body.email)
  const next = accountNext(body.next)
  await limit('mail:' + email, 7, 900)
  if (!mailConfigured(authOrigin())) throw new AuthError('Account email delivery is not configured.',503)
  const user = await db().user.findUnique({ where:{email} })
  if (action === 'signup') {
    const name = cleanName(body.name)
    const password = await encodePassword(newPassword(body.password))
    // Do not reserve an email or create credentials until its owner proves control.
    if (!user) await sendChallenge('verify', {email, name, password, next})
  } else if (action === 'resend' && !user) {
    const pending = await db().verification.findFirst({
      where:{identifier:'verify:' + email, expiresAt:{gt:new Date()}}, orderBy:{createdAt:'desc'},
    })
    if (pending) await sendChallenge('verify', JSON.parse(pending.value))
  } else if (user?.emailVerified) {
    if (action === 'magic') await sendChallenge('consume', {email,userId:user.id,next})
    if (action === 'code') await sendCode(email,user.id)
    if (action === 'forgot') await sendChallenge('reset', {email,userId:user.id,next})
  }
  return success()
}

// Six-digit sign-in codes. Only a keyed hash is stored; a code dies after 5 wrong guesses,
// one use, a newer code, or 10 minutes.
const codeHash = (email: string, code: string) =>
  createHmac('sha256', process.env.AUTH_SECRET || 'signaldesk-dev').update('login-code\0' + email + '\0' + code).digest('hex')
async function sendCode(email: string, userId: string) {
  const code = String(randomInt(0, 1000000)).padStart(6, '0')
  const id = randomUUID()
  await db().verification.deleteMany({ where:{ identifier:'code:' + email } })
  await db().verification.create({ data:{ id, identifier:'code:' + email,
    value:JSON.stringify({ email, userId, hash:codeHash(email, code), misses:0 }),
    expiresAt:new Date(Date.now() + minutes.code * 60000) } })
  try {
    await sendAccountMail(authOrigin(), email, 'code', code, minutes.code)
  } catch {
    await db().verification.deleteMany({ where:{id} })
    throw new AuthError('Email delivery is unavailable. Please try again later.',503)
  }
}

async function codeLogin(body: Record<string,unknown>, request: Request) {
  const email = normalizeEmail(body.email)
  const code = asText(body.code).replace(/\s/g, '')
  const wrong = 'That code is incorrect or expired. Request a new one.'
  await limit('code-try:' + email, 8, 900)
  if (!/^\d{6}$/.test(code)) throw new AuthError(wrong)
  const pending = await db().verification.findFirst({
    where:{ identifier:'code:' + email, expiresAt:{ gt:new Date() } }, orderBy:{ createdAt:'desc' },
  })
  if (!pending) throw new AuthError(wrong)
  const payload = JSON.parse(pending.value) as { userId:string, hash:string, misses:number }
  const ok = timingSafeEqual(Buffer.from(codeHash(email, code), 'hex'), Buffer.from(payload.hash, 'hex'))
  if (!ok) {
    if (payload.misses + 1 >= 5) await db().verification.deleteMany({ where:{ id:pending.id } })
    else await db().verification.updateMany({ where:{ id:pending.id },
      data:{ value:JSON.stringify({ ...payload, misses:payload.misses + 1 }) } })
    throw new AuthError(wrong)
  }
  const token = await db().$transaction(async tx => {
    await lockEmail(tx, email)
    const claimed = await tx.verification.deleteMany({ where:{ id:pending.id, expiresAt:{ gt:new Date() } } })
    if (!claimed.count) throw new AuthError(wrong)
    const user = await tx.user.findUnique({ where:{ email } })
    if (!user?.emailVerified || user.id !== payload.userId) throw new AuthError(wrong)
    return issueSession(tx, user.id, request)
  })
  return setCookie(success(), token)
}

async function changeCredential(tx: Tx, userId: string, email: string, password: string) {
  await tx.account.upsert({
    where: credential(userId), create:passwordAccount(userId,password), update:{ password },
  })
  await tx.session.deleteMany({ where:{userId} })
  await tx.verification.deleteMany({ where:{identifier:{in:['reset:'+email,'consume:'+email,'code:'+email]}} })
}

async function finishEmailFlow(action: MailAction, body: Record<string,unknown>, request: Request) {
  const raw = asText(body.token)
  if (!/^[\w-]{43}$/.test(raw)) throw new AuthError(invalidLink)
  const id = hash(raw)
  const pending = await db().verification.findUnique({ where:{id} })
  if (!pending || pending.expiresAt <= new Date() || !pending.identifier.startsWith(action+':')) {
    throw new AuthError(invalidLink)
  }
  const payload: Challenge = JSON.parse(pending.value)
  const {email} = payload
  if (action === 'verify') {
    await limit('verify:'+email, 8, 900)
    if (!await matches(asText(body.password),payload.password)) throw new AuthError('Enter the password used to register.')
  }
  const encoded = action === 'reset' ? await encodePassword(newPassword(body.password)) : ''
  const token = await db().$transaction(async tx => {
    // Serialize all token redemption and password changes for the same email.
    await lockEmail(tx,email)
    const claimed = await tx.verification.deleteMany({ where:{id, expiresAt:{gt:new Date()}} })
    if (!claimed.count) throw new AuthError(invalidLink)
    if (action === 'verify') {
      if (!payload.name || !payload.password || await tx.user.findUnique({ where:{email} })) throw new AuthError(invalidLink)
      const userId = randomUUID()
      await tx.user.create({ data:{ id:userId,email,name:payload.name,emailVerified:true } })
      await tx.account.create({ data:passwordAccount(userId,payload.password) })
      await tx.verification.deleteMany({ where:{identifier:pending.identifier} })
      return issueSession(tx,userId,request)
    }
    const user = await tx.user.findUnique({where:{email}})
    if (!user?.emailVerified || user.id !== payload.userId) throw new AuthError(invalidLink)
    if (action === 'reset') await changeCredential(tx,user.id,email,encoded)
    return issueSession(tx,user.id,request)
  })
  return setCookie(success(),token)
}

async function lockEmail(tx: Tx, email: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email}, 0))`
}

async function login(body: Record<string,unknown>, req: Request) {
  const email = normalizeEmail(body.email)
  await limit('login:'+email, 10, 900)
  const user = await db().user.findUnique({where:{email}})
  const account = user ? await db().account.findUnique({where:credential(user.id)}) : null
  const invalid = 'Check your email and password. If you joined with Google or GitHub, use that button or request an email code.'
  if (!await matches(asText(body.password),account?.password) || !user || !account) {
    throw new AuthError(invalid,401)
  }
  if (!user.emailVerified) throw new AuthError('Confirm your email first. Contact support if you no longer have your verification link.',401)
  const token = await db().$transaction(async tx=>{
    await lockEmail(tx,email)
    const latest = await tx.account.findUnique({where:credential(user.id)})
    if (!latest || latest.password !== account.password) throw new AuthError(invalid,401)
    return issueSession(tx,user.id,req)
  })
  return setCookie(success(),token)
}

export type OAuthProvider = 'google' | 'github'
// Email must already be verified by the provider. Accounts are keyed by the provider's user id.
export async function oauthSignIn(provider:OAuthProvider, profile:{id:string,email:string,name:string}, request:Request, next:string) {
  const redirect = (path:string) => new Response(null,{status:303,headers:{...responseHeaders,Location:authOrigin()+path}})
  try {
    const email = normalizeEmail(profile.email)
    if (!profile.id || profile.id.length > 255) throw new AuthError('Invalid identity.')
    const token = await db().$transaction(async tx=>{
      await lockEmail(tx,email)
      const account = await tx.account.findUnique({
        where:{providerId_accountId:{providerId:provider,accountId:profile.id}}, include:{user:true},
      })
      if (account) {
        if (!account.user.emailVerified) throw new AuthError('Account not verified.')
        return issueSession(tx,account.userId,request)
      }
      // Never link an existing account by email alone.
      if (await tx.user.findUnique({where:{email}})) throw new AuthError('linked')
      const user = await tx.user.create({data:{
        id:randomUUID(),email,emailVerified:true,name:cleanName(profile.name?.slice(0,80) || email.split('@')[0]),
        accounts:{create:{id:randomUUID(),providerId:provider,accountId:profile.id}},
      }})
      return issueSession(tx,user.id,request)
    })
    return setCookie(redirect(next),token)
  } catch (error) {
    return redirect('/account?error=' + (error instanceof AuthError && error.message === 'linked' ? 'exists' : provider) + '&next=' + encodeURIComponent(next))
  }
}
export const googleSignIn = (profile:{sub:string,email:string,name:string}, request:Request, next:string) =>
  oauthSignIn('google', {id:profile.sub,email:profile.email,name:profile.name}, request, next)

async function handle(request:Request) {
  const action = new URL(request.url).pathname.replace(/^\/api\/auth\//,'').replace(/\/$/,'')
  if (request.method === 'GET' && action === 'session') {
    const current = await getSession(request)
    if (!current) return json({user:null,session:null,sessions:[]})
    const sessions = await db().session.findMany({
      where:{userId:current.user.id,expiresAt:{gt:new Date()}},select:sessionFields,orderBy:{createdAt:'desc'},
    })
    return json({...current,sessions})
  }
  if (request.method !== 'POST') return json({error:'Unknown account action.'},404)
  const body = await parseBody(request)
  if (action === 'logout') {
    const token = sessionToken(request.headers)
    if (token) await db().session.deleteMany({where:{token}})
    return setCookie(success())
  }
  // Trust client addresses only when a controlled reverse proxy overwrites this header.
  const address = process.env.AUTH_TRUST_PROXY === 'true' ? request.headers.get('x-real-ip') : null
  await limit('requests:'+(address || 'all'),address?45:250,60)
  if (Math.random()<.04) {
    const expiresAt={lt:new Date()}
    await db().$transaction([
      db().verification.deleteMany({where:{expiresAt}}),
      db().session.deleteMany({where:{expiresAt}}),
      db().authThrottle.deleteMany({where:{expiresAt}}),
    ])
  }
  if (action === 'login') return login(body,request)
  if (['signup','forgot','magic','resend','code'].includes(action)) return startEmailFlow(action,body)
  if (action === 'code-login') return codeLogin(body,request)
  if (action==='verify'||action==='consume'||action==='reset') return finishEmailFlow(action,body,request)
  const current = await getSession(request)
  if (!current) throw new AuthError('Sign in to continue.',401)
  const {user,session} = current
  if (action === 'profile') {
    await db().user.update({where:{id:user.id},data:{name:cleanName(body.name)}})
    return success()
  }
  if (action === 'revoke') {
    const id = asText(body.sessionId)
    await db().session.deleteMany({where:{userId:user.id,id:id || {not:session.id}}})
    return id===session.id ? setCookie(success()) : success()
  }
  if (action === 'password') {
    await limit('password:'+user.id,7,900)
    const account = await db().account.findUnique({where:credential(user.id)})
    if (account?.password) {
      if (!await matches(asText(body.currentPassword),account.password)) throw new AuthError('Current password is incorrect.')
    } else if (Date.now()-session.createdAt.getTime()>600000) throw new AuthError('Sign in again to add a password.')
    const password = await encodePassword(newPassword(body.password))
    const token = await db().$transaction(async tx=>{
      await lockEmail(tx,user.email)
      const active = await tx.session.findUnique({where:{id:session.id}})
      if (!active || active.expiresAt<=new Date()) throw new AuthError('Sign in again.',401)
      await changeCredential(tx,user.id,user.email,password)
      return issueSession(tx,user.id,request)
    })
    return setCookie(success(),token)
  }
  throw new AuthError('Unknown account action.',404)
}

export async function authHandler(request:Request) {
  try {
    if (!hasDatabase()) throw new AuthError('Account storage is unavailable.',503)
    return await handle(request)
  } catch (error) {
    if (error instanceof AuthError) return json({error:error.message},error.status)
    return json({error:'Account service is unavailable. Please try again later.'},503)
  }
}

export const getAuth = () => ({api:{getSession},handler:authHandler})

