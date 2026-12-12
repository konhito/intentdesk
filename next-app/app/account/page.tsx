import {headers} from 'next/headers'
import {getAuth,hasDatabase} from '../../lib/auth'
import {accountNext} from '../../lib/destinations'
import AccountForm from './account-form'
import styles from './account.module.css'

export const dynamic='force-dynamic'
export const metadata={title:'Account | IntentDesk',robots:{index:false,follow:false},referrer:'no-referrer' as const}

export default async function Account({searchParams}:{searchParams:Promise<{mode?:string;error?:string;next?:string}>}){
  const local=!hasDatabase()
  let unavailable=false
  let email:string|null=null
  const params=await searchParams
  if(!local){
    try{
      const session=await getAuth().api.getSession({headers:await headers()})
      email=session?.user.email??null
    }catch{unavailable=true}
  }
  const google=Boolean(process.env.GOOGLE_CLIENT_ID?.trim()&&process.env.GOOGLE_CLIENT_SECRET?.trim())
  const github=Boolean(process.env.GITHUB_CLIENT_ID?.trim()&&process.env.GITHUB_CLIENT_SECRET?.trim())
  return <main className={styles.page}>
    <section className={styles.content}>
      <a href="/" className={styles.brand}>IntentDesk</a>
      {local?<><h1>Local workspace</h1>
        <p>Your workspace stays in this browser. Accounts and cross-device sync are unavailable in local mode.</p>
        <a className={styles.primary} href="/app">Open workspace</a>
      </>:unavailable?<><h1>Account unavailable</h1>
        <p>We couldn’t check your session. Try again in a moment.</p>
        <a href="/account" className={styles.primary}>Retry</a>
      </>:<AccountForm next={accountNext(params.next)} signedIn={email} initial={typeof params.mode==='string'?params.mode:'login'} google={google} github={github} providerError={typeof params.error==='string'?params.error:''}/>}
    </section>
  </main>
}

