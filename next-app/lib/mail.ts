import nodemailer from 'nodemailer'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

// Account emails. Delivery order: local preview files (dev only), Resend, then SMTP.
const copy = {
  verify: { subject: 'Verify your IntentDesk email', heading: 'Confirm your email', body: 'Confirm this address to finish creating your IntentDesk account.', button: 'Verify email' },
  consume: { subject: 'Sign in to IntentDesk', heading: 'Your sign-in link', body: 'Use this link to sign in to IntentDesk.', button: 'Sign in' },
  reset: { subject: 'Reset your IntentDesk password', heading: 'Reset your password', body: 'Someone asked to reset the password for this account. If it was you, choose a new one below.', button: 'Choose a new password' },
  code: { subject: 'Your IntentDesk sign-in code', heading: 'Your sign-in code', body: 'Enter this code on the sign-in page.', button: '' },
}

export type MailAction = keyof typeof copy

function localPreview(origin: string) {
  return process.env.AUTH_MAIL_PREVIEW === 'true' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname)
}
const resendKey = () => process.env.RESEND_API_KEY?.trim()
const sender = () => (process.env.MAIL_FROM || process.env.SMTP_FROM || '').trim()

export function mailConfigured(origin: string) {
  return localPreview(origin) || Boolean(sender() && (resendKey() || process.env.SMTP_HOST))
}

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

function html(action: MailAction, link: string, code: string, minutes: number) {
  const c = copy[action]
  const cta = code
    ? `<p style="margin:28px 0;font:600 34px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.3em;color:#1b1915">${escape(code)}</p>`
    : `<p style="margin:28px 0"><a href="${escape(link)}" style="display:inline-block;padding:14px 26px;border-radius:999px;background:#1b1915;color:#f3eee2;font-weight:600;text-decoration:none">${escape(c.button)}</a></p>
       <p style="margin:0 0 20px;font-size:13px;color:#6b655a">Or paste this link into your browser:<br><span style="word-break:break-all;color:#1d3fb8">${escape(link)}</span></p>`
  return `<!doctype html><html><body style="margin:0;background:#f3eee2;font:16px/1.55 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#4d4840">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
<tr><td style="padding:0 0 20px;font:600 20px/1 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;letter-spacing:-.04em;color:#1b1915"><span style="color:#d9481a">◉</span> IntentDesk</td></tr>
<tr><td style="background:#fbf8f1;border-radius:18px;padding:32px 28px">
<h1 style="margin:0 0 12px;font:400 30px/1.1 Georgia,serif;color:#1b1915">${escape(c.heading)}</h1>
<p style="margin:0">${escape(c.body)}</p>${cta}
<p style="margin:0;font-size:13px;color:#6b655a">This ${code ? 'code' : 'link'} works once and expires in ${minutes} minutes. If you did not request it, ignore this email: nothing changes.</p>
</td></tr></table></td></tr></table></body></html>`
}

// `secret` is a link token, or the 6-digit code for action "code".
export async function sendAccountMail(origin: string, to: string, action: MailAction, secret: string, minutes: number, next?: string) {
  const { subject, body } = copy[action]
  const code = action === 'code' ? secret : ''
  // Keep the credential in the fragment. Browser navigation never sends it to the server.
  const link = code ? '' : origin + '/account?mode=' + action + (next && next !== '/app' ? '&next=' + encodeURIComponent(next) : '') + '#token=' + secret
  const text = [body, '', code || link, '',
    'This ' + (code ? 'code' : 'link') + ' works once and expires in ' + minutes + ' minutes.',
    'If you did not request this, please ignore this email.'].join('\n')
  if (localPreview(origin)) {
    const folder = join(process.cwd(), 'local-db', 'mail')
    await mkdir(folder, { recursive: true, mode: 0o700 })
    const filename = Date.now() + '-' + randomUUID() + '.json'
    await writeFile(join(folder, filename), JSON.stringify({ to, subject, text, link, code, action }), {
      encoding: 'utf8', flag: 'wx', mode: 0o600,
    })
    return
  }
  return deliver(to, subject, text, html(action, link, code, minutes))
}

export async function deliver(to:string, subject:string, text:string, html?:string, keyId:string=randomUUID()) {
  const key = resendKey()
  if (key) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000), redirect: 'error',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': keyId },
      body: JSON.stringify({ from: sender(), to: [to], subject, text, html }),
    })
    if (!response.ok) throw Error('Resend failed: HTTP ' + response.status)
    return
  }
  const port = Number(process.env.SMTP_PORT || 587)
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: true,
    connectionTimeout: 12000, greetingTimeout: 12000, socketTimeout: 20000,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    disableFileAccess: true,
    disableUrlAccess: true,
  })
  await transport.sendMail({ from: sender(), to: { name: '', address: to }, subject, text, html })
}
