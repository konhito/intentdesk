import {createHash,randomBytes} from 'node:crypto'
import {accountNext} from '../../../../lib/destinations'
import {NextRequest,NextResponse} from 'next/server'
import {createRemoteJWKSet,jwtVerify,SignJWT} from 'jose'
import {authOrigin,googleSignIn,hasDatabase} from '../../../../lib/auth'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'),{timeoutDuration:7000})
const token=()=>randomBytes(32).toString('base64url')
function config(){
  const id=process.env.GOOGLE_CLIENT_ID?.trim()
  const secret=process.env.GOOGLE_CLIENT_SECRET?.trim()
  if(!id||!secret||!hasDatabase())throw Error('Google unavailable')
  const origin=authOrigin()
  const url=new URL(origin)
  const secure=url.protocol==='https:'
  if(!secure&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('HTTPS required')
  return {
    id,secret,origin,callback:origin+'/api/auth/google/callback',
    cookie:(secure?'__Host-':'')+'sd-google',
    attributes:{secure,httpOnly:true,path:'/',sameSite:'lax' as const},
    signingKey:createHash('sha256').update('signaldesk/google/flow/v1\0'+secret).digest()
  }
}
function unavailable(){
  return NextResponse.json({error:'Google sign-in unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}})
}
function privateResponse(res:Response){
  res.headers.set('Cache-Control','no-store')
  res.headers.set('Referrer-Policy','no-referrer')
  return res
}
export async function start(request:NextRequest){
  const next=accountNext(request.nextUrl.searchParams.get('next'))
  let cfg:ReturnType<typeof config>
  try{cfg=config()}catch{return unavailable()}
  const state=token(),nonce=token(),verifier=token()
  const challenge=createHash('sha256').update(verifier).digest('base64url')
  const signed=await new SignJWT({next,state,nonce,verifier}).setProtectedHeader({alg:'HS256'})
    .setIssuer(cfg.origin).setAudience('google-flow').setIssuedAt().setExpirationTime('10m').sign(cfg.signingKey)
  const url=new URL('https://accounts.google.com/o/oauth2/v2/auth')
  url.search=new URLSearchParams({client_id:cfg.id,redirect_uri:cfg.callback,response_type:'code',
    scope:'openid email profile',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'}).toString()
  const res=NextResponse.redirect(url,303)
  res.cookies.set(cfg.cookie,signed,{...cfg.attributes,maxAge:600})
  return privateResponse(res)
}
export async function callback(request:NextRequest){
  let cfg:ReturnType<typeof config>
  try{cfg=config()}catch{return unavailable()}
  let next='/app'
  const failure=()=>NextResponse.redirect(cfg.origin+'/account?error=google&next='+encodeURIComponent(next),303)
  let result:Response
  try{
    const params=request.nextUrl.searchParams
    const code=params.get('code')
    const signed=request.cookies.get(cfg.cookie)?.value
    if(!signed)throw Error()
    const {payload:flow}=await jwtVerify(signed,cfg.signingKey,{algorithms:['HS256'],issuer:cfg.origin,
      audience:'google-flow',requiredClaims:['state','nonce','verifier','iat','exp']})
    if(typeof flow.verifier!=='string'||typeof flow.nonce!=='string'||flow.state!==params.get('state'))throw Error()
    next=accountNext(flow.next)
    if(!code||params.has('error'))throw Error()
    const exchange=await fetch('https://oauth2.googleapis.com/token',{
      method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),
      body:new URLSearchParams({code,code_verifier:flow.verifier,client_id:cfg.id,client_secret:cfg.secret,
        redirect_uri:cfg.callback,grant_type:'authorization_code'})
    })
    if(!exchange.ok)throw Error()
    const {id_token}=await exchange.json()
    if(typeof id_token!=='string')throw Error()
    const {payload}=await jwtVerify(id_token,keys,{
      algorithms:['RS256'],issuer:['https://accounts.google.com','accounts.google.com'],audience:cfg.id,
      requiredClaims:['iat','exp','nonce','sub','email','email_verified'],maxTokenAge:'10m',clockTolerance:10
    })
    if(payload.nonce!==flow.nonce||payload.email_verified!==true||typeof payload.email!=='string'||
      !payload.email.trim()||!payload.sub||typeof payload.sub!=='string'||
      (payload.azp!==undefined&&payload.azp!==cfg.id)||
      (Array.isArray(payload.aud)&&payload.aud.length>1&&payload.azp!==cfg.id))throw Error()
    const name=(typeof payload.name==='string'&&payload.name.trim()||payload.email.split('@')[0]).slice(0,80)
    result=await googleSignIn({sub:payload.sub,email:payload.email,name},request,next)
    if(result.status>=400)result=failure()
  }catch{result=failure()}
  const output=new NextResponse(result.body,{status:result.status,headers:result.headers})
  output.cookies.set(cfg.cookie,'',{...cfg.attributes,maxAge:0})
  return privateResponse(output)
}

