import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { db, limit } from '../../../lib/auth'

export const metadata = {
  title: 'Contact · IntentDesk',
  description: 'Contact IntentDesk support about your account, subscription, billing or a problem with the product.',
  alternates: { canonical: '/contact' },
}

async function submit(data:FormData) {
  'use server'
  const email=String(data.get('email')||'').trim().toLowerCase()
  const message=String(data.get('message')||'').trim()
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!message||message.length>3000) redirect('/contact?status=invalid')
  try {
    await limit('contact:'+ (await headers()).get('x-real-ip'),10,3600)
    await limit('support:'+email,4,3600)
    await db().supportRequest.create({data:{email,message}})
  } catch { redirect('/contact?status=retry') }
  redirect('/contact?status=sent')
}

export default async function Contact({searchParams}:{searchParams:Promise<{status?:string}>}) {
  const {status}=await searchParams
  return <><h1>Contact IntentDesk</h1>
    {status==='sent' ? <p role="status">We received your request. Keep an eye on your email for a reply.</p> : <form action={submit}>
      <p>Tell us what happened. For billing questions, include your order ID. Leave out passwords, sign-in codes and card details.</p>
      {status && <p role="alert">{status==='invalid'?'Check your email and message.':'Unable to save your request. Try again later.'}</p>}
      <label>Reply email<input type="email" name="email" required maxLength={254}/></label>
      <label>Message<textarea name="message" rows={6} required maxLength={3000}/></label>
      <button>Send request</button>
    </form>}
  </>
}
