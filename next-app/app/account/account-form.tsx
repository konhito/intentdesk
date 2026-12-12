'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import styles from './account.module.css'

const labels={
  login:'Sign in',signup:'Create account',forgot:'Send reset link',reset:'Reset password',
  verify:'Verify email',resend:'Resend verification',magic:'Email me a sign-in link',consume:'Continue sign-in',
  code:'Email me a code','code-login':'Sign in with code'
}
type Mode=keyof typeof labels
const tips:Record<Mode,string>={
  login:'Continue your research in your saved workspace.',
  signup:'Save your research and access it across devices.',
  forgot:'Enter your account email to request a password reset.',
  reset:'Choose a new password for your account.',
  verify:'Enter the password you chose at signup to confirm this address.',
  resend:'Request a fresh verification link for your account.',
  magic:'Enter your email to receive a one-time sign-in link.',
  consume:'Continue only if you requested this sign-in link.',
  code:'We will email you a 6-digit code. No password needed.',
  'code-login':'Enter the 6-digit code from your email. It expires in 10 minutes.'
}
export async function accountRequest(action:string,data:Record<string,unknown>={}){
  const response=await fetch('/api/auth/'+action,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),cache:'no-store'
  })
  if(!response.ok){
    const body=await response.json().catch(()=>null)
    throw Error(response.status===429?'Too many attempts. Please wait and try again.':
      response.status>=500?'Account service unavailable. Please try again.':body?.error||'Check your details and try again.')
  }
}
const providerErrors:Record<string,string>={
  google:'Google sign-in did not finish. Try again or use email.',
  github:'GitHub sign-in did not finish. Make sure your GitHub email is verified, then try again.',
  exists:'This email is linked to another sign-in method. Enter that address to sign in with a one-time code.',
}
export default function AccountForm({next,initial,google,github,providerError,signedIn}:{next:string;initial:string;google:boolean;github:boolean;providerError:string;signedIn:string|null}){
  const modeName=Object.hasOwn(labels,initial)?initial as Mode:'login'
  const [mode,setMode]=useState<Mode>(providerError==='exists'?'code':modeName)
  const [email,setEmail]=useState('')
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState(providerErrors[providerError]||'')
  const token=useRef('')
  const needsToken=['verify','reset','consume'].includes(mode)
  const credential=mode==='login'||mode==='signup'
  const providers=credential&&(google||github)
  const returnQuery = next === '/app' ? '' : 'next='+encodeURIComponent(next)
  const providerQuery = returnQuery ? '?'+returnQuery : ''
  useEffect(()=>{
    if(!['verify','reset','consume'].includes(modeName))return
    const fragment=new URLSearchParams(location.hash.slice(1))
    if(fragment.has('token')){
      token.current=fragment.get('token')||''
      history.replaceState(history.state,'',location.pathname+location.search)
    }
    if(!token.current)setError('This link is incomplete. Request a new email below.')
  },[modeName])
  function change(target:Mode){
    setMode(target)
    setError('')
    setMessage('')
    token.current=''
    const query=new URLSearchParams(returnQuery)
    if(target!=='login')query.set('mode',target==='code-login'?'code':target)
    history.replaceState(history.state,'','/account'+(query.size?'?'+query:''))
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(busy)return
    const data=Object.fromEntries(new FormData(e.currentTarget))
    if(needsToken){
      if(!token.current){setError('Request a fresh link below.');return}
      data.token=token.current
    }
    setBusy(true)
    setError('')
    setMessage('')
    try{
      await accountRequest(mode,{...data,next})
      if(mode==='code'){
        change('code-login')
        setMessage('If '+email+' has an account, a 6-digit code is on its way.')
      }else if(['signup','resend','forgot','magic'].includes(mode)){
        change('login')
        setMessage(mode==='signup'?'New here? Check your email to finish signup. Already registered? Sign in or request a code.':'If the address is eligible, a fresh link will arrive shortly.')
      }else{
        token.current=''
        location.replace(next)
      }
    }catch(err){
      setError(err instanceof Error?err.message:'Connection interrupted. Try again.')
    }finally{setBusy(false)}
  }
  const newPassword=mode==='signup'||mode==='reset'
  return <>
    {signedIn&&!needsToken?<><h1>Your account</h1><p>Signed in as {signedIn}</p>
      <a href={next} className={styles.primary}>{next==='/app'?'Open workspace':'Continue'}</a>
      <a href="/settings" className={styles.link}>Account settings</a>
      <button type="button" disabled={busy} className={styles.link} onClick={async()=>{
        setBusy(true)
        try{await accountRequest('logout');location.replace('/account')}catch{setError('Could not sign out. Try again.');setBusy(false)}
      }}>Sign out</button></>:<>
    <form key={mode} onSubmit={submit}>
      <h1>{labels[mode]}</h1>
      <p>{tips[mode]}</p>
      {message&&<p role="status" className={styles.success}>{message}</p>}
      {providers&&<div className={styles.providers}>
        {google&&<a className={styles.secondary} href={'/api/auth/google'+providerQuery}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 2.9-2.2 5.4-4.7 7.1l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C.9 16.5 0 20.1 0 24s.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>Continue with Google</a>}
        {github&&<a className={styles.secondary} href={'/api/auth/github'+providerQuery}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.4 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8 0 3.2.9.8 1.3 1.9 1.3 3.2 0 4.6-2.8 5.6-5.5 5.9.5.4.9 1 .9 2.2v3.3c0 .3.1.7.8.6A12 12 0 0 0 12 .3"/></svg>Continue with GitHub</a>}
        <div className={styles.divider}>or use email</div></div>}
      {mode==='signup'&&<label>Name<input name="name" required autoComplete="name" maxLength={80} pattern=".*\S.*"/></label>}
      {!needsToken&&<label>Email<input name="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} readOnly={mode==='code-login'}/></label>}
      {mode==='code-login'&&<label>Code<input name="code" className={styles.code} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus placeholder="000000"/></label>}
      {(credential||newPassword||mode==='verify')&&<label>{newPassword?'New password':'Password'}
        <input name="password" type="password" autoComplete={newPassword?'new-password':'current-password'} required minLength={12} maxLength={128}/>
      </label>}
      {newPassword&&<small>Use 12 to 128 characters.</small>}
      <button type="submit" className={styles.primary} disabled={busy}>{busy?'Please wait…':labels[mode]}</button>
    </form>
    {mode==='login'&&<div className={styles.options}>
      <button type="button" disabled={busy} onClick={()=>change('code')}>Email me a code</button>
      <button type="button" disabled={busy} onClick={()=>change('forgot')}>Forgot password?</button>
      <button type="button" disabled={busy} onClick={()=>change('resend')}>Resend verification</button>
    </div>}
    {mode==='code-login'&&<button type="button" className={styles.link} disabled={busy} onClick={()=>change('code')}>Send a new code</button>}
    {needsToken&&<button type="button" className={styles.link} disabled={busy} onClick={()=>change(mode==='reset'?'forgot':mode==='consume'?'magic':'resend')}>Request a new link</button>}
    <button type="button" className={styles.link} disabled={busy} onClick={()=>change(mode==='login'?'signup':'login')}>{mode==='login'?'New to IntentDesk? Create an account':'Back to sign in'}</button>
    </>}
    <small><a href="/terms">Terms</a> · <a href="/privacy">Privacy</a> · <a href="/contact">Support</a></small>
    {error&&<p className={styles.error} role="alert">{error}</p>}
  </>
}

