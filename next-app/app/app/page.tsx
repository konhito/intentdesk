import type { Metadata } from 'next'
import DeskClient from './desk-client'
import '../../lib/engine/desk.css'
import './desk-page.css'

export const metadata: Metadata = { title: 'IntentDesk · Research', robots: { index: false, follow: false } }

export default function Desk() {
  return <>
    <header><a href="/"><b>◒ &nbsp; IntentDesk</b></a><button id="menu" type="button" aria-expanded="false" aria-controls="pages">Menu</button><nav id="pages"></nav><a id="plan" className="plan-link" href="/upgrade" hidden>Free</a><a className="account-link" href="/account">Account &amp; alerts</a></header>
    <main><div id="modes" role="group" aria-label="Research mode"></div><h1></h1><p id="intent"></p>
      <form id="scan">
        <div className="row"><label>Product or idea<input id="offer" placeholder="What problem do you solve?" /></label>
          <label>Search terms · up to 3<input id="terms" required placeholder="postgres, uptime or an X post URL" /></label>
          <button className="primary">Scan conversations</button></div>
        <details><summary id="summary">Sources and alerts</summary>
          <div id="sources"></div><small>GitHub Issues accepts plain keywords. Use the original issue to review project context.</small>
          <label>Subreddits · up to 5<input id="sub" pattern="[A-Za-z0-9_, /]*" placeholder="Parenting, Mommit · blank guesses from the term" /></label>
          <div id="alerts"></div><small>Get up to five new matches per scan scoring 70+ from the last seven days. Fast buyer alerts in Monitor narrow manual and scheduled alerts to buying signals from the last hour. You send every public reply yourself.</small></details></form>
      <div id="status" role="status"></div><section>
        <div className="loading" role="status" aria-busy="true"><p className="loading-label">Loading workspace…</p>
          {[0, 1, 2].map(i => <div className="bone-card" aria-hidden="true" key={i}><span className="bone" style={{ width: '38%' }} /><span className="bone" style={{ width: '92%' }} /><span className="bone" style={{ width: '71%' }} /></div>)}
        </div></section></main>
    <DeskClient />
  </>
}
