'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {accountRequest} from '../account/account-form'
import styles from '../account/account.module.css'

type Session={id:string;userAgent:string|null;expiresAt:string;createdAt:string}
type Devices={session:Session;sessions:Session[]}
export default function AccountSettings({initialName,hasPassword}:{initialName:string;hasPassword:boolean}){
  const [busy,setBusy]=useState('')
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [devices,setDevices]=useState<Devices|null>(null)
  const [refresh,setRefresh]=useState(0)
  const [password,setPassword]=useState(hasPassword)
  useEffect(()=>{
    const controller=new AbortController()
    fetch('/api/auth/session',{cache:'no-store',signal:controller.signal}).then(async r=>{
      if(r.status===401)return location.replace('/account')
      if(!r.ok)throw Error()
      const data=await r.json()
      if(!data.session||!Array.isArray(data.sessions))throw Error()
      if(!controller.signal.aborted)setDevices(data)
    }).catch(()=>{if(!controller.signal.aborted)setError('Could not load signed-in devices. Refresh this page to retry.')})
    return ()=>controller.abort()
  },[refresh])
  async function run(action:string,data:Record<string,unknown>,confirmation:string){
    if(busy)return
    setBusy(action)
    setError('')
    setMessage('')
    try{
      await accountRequest(action,data)
      if(action==='logout'){location.replace('/account');return}
      if(action==='password')setPassword(true)
      if(action==='revoke'||action==='password')setRefresh(n=>n+1)
      setMessage(confirmation)
      return true
    }catch(e){setError(e instanceof Error?e.message:'Could not save changes.')}
    finally{setBusy('')}
  }
  async function save(e:FormEvent<HTMLFormElement>,action:'profile'|'password'){
    e.preventDefault()
    const form=e.currentTarget
    const success=await run(action,Object.fromEntries(new FormData(form)),action==='profile'?'Profile saved.':'Password updated.')
    if(success&&action==='password')form.reset()
  }
  return <div className={styles.content+' '+styles.settings}>
    <form onSubmit={e=>save(e,'profile')}>
      <h2>Profile</h2>
      <label>Display name<input name="name" defaultValue={initialName} required autoComplete="name" maxLength={80} pattern=".*\S.*"/></label>
      <button type="submit" disabled={!!busy} className={styles.primary}>Save name</button>
    </form>
    <form onSubmit={e=>save(e,'password')}>
      <h2>{password?'Change password':'Set a password'}</h2>
      {password?<label>Current password<input name="currentPassword" required autoComplete="current-password" type="password" maxLength={128}/></label>:<small>Sign in within the last 10 minutes to set your first password.</small>}
      <label>New password<input name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={128}/></label>
      <small>Use 12 to 128 characters.</small>
      <button type="submit" className={styles.primary} disabled={!!busy}>{password?'Update password':'Set password'}</button>
    </form>
    <section>
      <h2>Signed-in devices</h2>
      {!devices&&!error&&<p>Loading sessions…</p>}
      {devices?.sessions.map(s=><div key={s.id} className={styles.device}>
        <div>
          <b>{s.id===devices.session.id?'This device':'Other session'}</b>
          <small>{s.userAgent||'Browser unknown'}</small>
          <small>Signed in {new Date(s.createdAt).toLocaleString()}</small>
        </div>
        {s.id!==devices.session.id&&<button className={styles.secondary} disabled={!!busy} onClick={()=>run('revoke',{sessionId:s.id},'Session revoked.')}>Revoke</button>}
      </div>)}
      {devices?.sessions.some(s=>s.id!==devices.session.id)&&<button disabled={!!busy} className={styles.secondary} onClick={()=>run('revoke',{},'Signed out other devices.')}>Sign out all other devices</button>}
      <button className={styles.link} disabled={!!busy} onClick={()=>run('logout',{},'')}>Sign out</button>
    </section>
    {message&&<p className={styles.success} role="status">{message}</p>}
    {error&&<p className={styles.error} role="alert">{error}</p>}
  </div>
}

