'use client'
import { useEffect,useState,type FormEvent } from 'react'

async function settings(keys?:Record<string,string>){
  const response=await fetch('/api/desk/monitor',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({notifications:keys?'save':'status',keys})})
  const data=await response.json()
  if(!response.ok||data.error)throw Error(data.error||'Notification settings unavailable.')
  return data
}
export default function NotificationSettings({onSuccess}:{onSuccess?:()=>void}){
  const [status,setStatus]=useState<{Slack:boolean;Telegram:boolean}|null>(null)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{settings().then(setStatus).catch(()=>setMessage('Could not load notification settings.'))},[])
  async function save(keys:Record<string,string>,form?:HTMLFormElement){
    setBusy(true)
    try{
      setStatus(await settings(keys))
      setMessage('Notification settings saved.')
      form?.reset()
      onSuccess?.()
    }catch(error){setMessage(error instanceof Error?error.message:'Save failed.')}
    finally{setBusy(false)}
  }
  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    const form=event.currentTarget
    const keys=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,String(v).trim()]))
    void save(keys,form)
  }
  return <section className="panel">
    <h2>Notification destinations</h2>
    <p>Set up your personal alerts. Leave saved credentials blank to keep them unchanged.</p>
    {status&&(['Telegram','Slack'] as const).map(name=><div key={name} className="tools">
      {name} · {status[name]?'Configured':'Not configured'}
      {status[name]&&<button type="button" disabled={busy} onClick={()=>save({remove:name})}>Disconnect {name}</button>}
    </div>)}
    <form onSubmit={submit} autoComplete="off">
      <label>Telegram bot token<input name="token" type="password" autoComplete="new-password" /></label>
      <label>Telegram chat ID<input name="chat" autoComplete="off" /></label>
      <label>Slack incoming webhook<input name="slack" type="password" autoComplete="new-password" /></label>
      <button type="submit" className="primary" disabled={busy}>Save destinations</button>
    </form>
    <p role="status">{message}</p>
  </section>
}
