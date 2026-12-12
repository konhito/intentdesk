import {createHash,randomBytes} from 'node:crypto'
import {accountNext} from '../../../../lib/destinations'
import {NextRequest,NextResponse} from 'next/server'
import {jwtVerify,SignJWT} from 'jose'
import {authOrigin,hasDatabase,oauthSignIn} from '../../../../lib/auth'

// GitHub OAuth app sign-in. State and PKCE verifier live in a signed, short-lived cookie.
const token=()=>randomBytes(32).toString('base64url')
function config(){
  const id=process.env.GITHUB_CLIENT_ID?.trim()
  const secret=process.env.GITHUB_CLIENT_SECRET?.trim()
  if(!id||!secret||!hasDatabase())throw Error('GitHub unavailable')
  const origin=authOrigin()
  const secure=origin.startsWith('https:')
  return {
    id,secret,origin,callback:origin+'/api/auth/github/callback',
    cookie:(secure?'__Host-':'')+'sd-github',
    attributes:{secure,httpOnly:true,path:'/',sameSite:'lax' as const},
    signingKey:createHash('sha256').update('signaldesk/github/flow/v1\0'+secret).digest()
  }
}
function privateResponse(res:Response){
  res.headers.set('Cache-Control','no-store')
  res.headers.set('Referrer-Policy','no-referrer')
  return res
}
const github=(path:string,accessToken:string)=>fetch('https://api.github.com'+path,{
  cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),
  headers:{Authorization:'Bearer '+accessToken,Accept:'application/vnd.github+json','User-Agent':'IntentDesk','X-GitHub-Api-Version':'2022-11-28'}
})

export async function start(request:NextRequest){
  const next=accountNext(request.nextUrl.searchParams.get('next'))
  let cfg:ReturnType<typeof config>
  try{cfg=config()}catch{
    return NextResponse.json({error:'GitHub sign-in unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}})
  }
  const state=token(),verifier=token()
  const challenge=createHash('sha256').update(verifier).digest('base64url')
  const signed=await new SignJWT({next,state,verifier}).setProtectedHeader({alg:'HS256'})
    .setIssuer(cfg.origin).setAudience('github-flow').setIssuedAt().setExpirationTime('10m').sign(cfg.signingKey)
  const url=new URL('https://github.com/login/oauth/authorize')
  url.search=new URLSearchParams({client_id:cfg.id,redirect_uri:cfg.callback,scope:'read:user user:email',
    state,code_challenge:challenge,code_challenge_method:'S256',allow_signup:'true'}).toString()
  const res=NextResponse.redirect(url,303)
  res.cookies.set(cfg.cookie,signed,{...cfg.attributes,maxAge:600})
  return privateResponse(res)
}

export async function callback(request:NextRequest){
  let cfg:ReturnType<typeof config>
  try{cfg=config()}catch{
    return NextResponse.json({error:'GitHub sign-in unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}})
  }
  let next='/app'
  const failure=()=>NextResponse.redirect(cfg.origin+'/account?error=github&next='+encodeURIComponent(next),303)
  let result:Response
  try{
    const params=request.nextUrl.searchParams
    const code=params.get('code')
    const signed=request.cookies.get(cfg.cookie)?.value
    if(!signed)throw Error()
    const {payload:flow}=await jwtVerify(signed,cfg.signingKey,{algorithms:['HS256'],issuer:cfg.origin,
      audience:'github-flow',requiredClaims:['state','verifier','iat','exp']})
    if(typeof flow.verifier!=='string'||flow.state!==params.get('state'))throw Error()
    next=accountNext(flow.next)
    if(!code||params.has('error'))throw Error()
    const exchange=await fetch('https://github.com/login/oauth/access_token',{
      method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000),
      headers:{Accept:'application/json'},
      body:new URLSearchParams({client_id:cfg.id,client_secret:cfg.secret,code,redirect_uri:cfg.callback,code_verifier:flow.verifier})
    })
    if(!exchange.ok)throw Error()
    const {access_token}=await exchange.json()
    if(typeof access_token!=='string'||!access_token)throw Error()
    const [userResponse,emailResponse]=await Promise.all([github('/user',access_token),github('/user/emails',access_token)])
    if(!userResponse.ok||!emailResponse.ok)throw Error()
    const user=await userResponse.json()
    const emails=await emailResponse.json()
    // Only the primary address, and only once GitHub has verified it.
    const primary=Array.isArray(emails)?emails.find((e:{primary?:boolean,verified?:boolean})=>e.primary&&e.verified):null
    if(!primary||typeof primary.email!=='string'||typeof user.id!=='number')throw Error()
    const name=(typeof user.name==='string'&&user.name.trim()||user.login||primary.email.split('@')[0]).slice(0,80)
    result=await oauthSignIn('github',{id:String(user.id),email:primary.email,name},request,next)
  }catch{result=failure()}
  const output=new NextResponse(result.body,{status:result.status,headers:result.headers})
  output.cookies.set(cfg.cookie,'',{...cfg.attributes,maxAge:0})
  return privateResponse(output)
}
