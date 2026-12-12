import {headers} from 'next/headers'
import {redirect} from 'next/navigation'
import {getAuth,hasDatabase} from '../../lib/auth'
import NotificationSettings from '../../components/notification-settings'
import AccountSettings from './settings-form'
import BillingCard from './billing-card'
import {planFor} from '../../lib/billing'
import styles from '../account/account.module.css'

export const dynamic='force-dynamic'
export const metadata={title:'Settings | IntentDesk',robots:{index:false,follow:false}}
export default async function Settings(){
  if(!hasDatabase())redirect('/account')
  let current
  try{current=await getAuth().api.getSession({headers:await headers()})}catch{redirect('/account')}
  if(!current)redirect('/account?next=/settings')
  const {user}=current
  let plan:Awaited<ReturnType<typeof planFor>>={plan:'free',status:'none',payments:false,manage:false}
  try{plan=await planFor(user.id)}catch{}
  return <main className={styles.page}>
    <div className={styles.wide}>
      <div className={styles.nav}>
        <a href="/" className={styles.brand}>IntentDesk</a>
        <a href="/account">Account</a><a href="/app">Workspace ↗</a>
      </div>
      <h1>Account settings</h1>
      <p>{user.email} · {user.emailVerified?'Verified':'Unverified'}</p>
      <BillingCard {...plan}/>
      <AccountSettings initialName={user.name} hasPassword={user.hasPassword}/>
      <NotificationSettings/>
    </div>
  </main>
}


