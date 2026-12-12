// Renders video/tour.html to public/tour.mp4 (and public/tour.jpg poster).
// Needs Chrome and ffmpeg on PATH. Frames are piped straight into ffmpeg; nothing is written but the outputs.
// Usage: node video/render-tour.mjs [--seconds 11] [--fps 30]
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? Number(process.argv[i + 1]) : fallback }
const SECONDS = arg('--seconds', 11), FPS = arg('--fps', 30), W = 1440, H = 900
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
const page = pathToFileURL(path.join(here, 'tour.html')).href
const outDir = path.join(here, '..', 'public')
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome'].find(p => p && fs.existsSync(p))
if (!chromePath) throw new Error('Chrome not found; set CHROME_PATH')

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tour-chrome-'))
const chrome = spawn(chromePath, ['--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--allow-file-access-from-files', `--window-size=${W},${H}`, 'about:blank'], { stdio: 'ignore' })
const cleanup = () => { try { chrome.kill() } catch {} ; setTimeout(() => fs.rmSync(profile, { recursive: true, force: true }), 500) }
process.on('exit', cleanup)

async function devtoolsPort() {
  const file = path.join(profile, 'DevToolsActivePort')
  for (let i = 0; i < 100; i++) {
    if (fs.existsSync(file)) { const [port] = fs.readFileSync(file, 'utf8').split('\n'); if (port) return port }
    await new Promise(r => setTimeout(r, 100))
  }
  throw new Error('Chrome did not start')
}

const port = await devtoolsPort()
const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail })
let id = 0
const pending = new Map(), events = []
ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id && pending.has(m.id)) { const { ok, fail } = pending.get(m.id); pending.delete(m.id); m.error ? fail(new Error(m.error.message)) : ok(m.result) } else if (m.method) events.push(m.method) }
const send = (method, params = {}) => new Promise((ok, fail) => { const n = ++id; pending.set(n, { ok, fail }); ws.send(JSON.stringify({ id: n, method, params })) })
const evaluate = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'page error'); return r.result.value }

await send('Page.enable')
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false })
await send('Page.navigate', { url: page })
for (let i = 0; i < 200 && !events.includes('Page.loadEventFired'); i++) await new Promise(r => setTimeout(r, 50))
await evaluate('document.fonts.ready.then(() => document.fonts.size)')
await evaluate(`Promise.all([...document.images].map(i => i.complete ? 1 : new Promise(r => i.onload = i.onerror = r)))`)

const shot = async (t, format = 'jpeg', quality = 95) => {
  await evaluate(`render(${t}); new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))`)
  return Buffer.from((await send('Page.captureScreenshot', { format, quality })).data, 'base64')
}

fs.writeFileSync(path.join(outDir, 'tour.jpg'), await shot(3.4, 'jpeg', 86))

const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(outDir, 'tour.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] })
const frames = Math.round(SECONDS * FPS)
for (let f = 0; f < frames; f++) {
  const buf = await shot(f / FPS)
  if (!ffmpeg.stdin.write(buf)) await new Promise(r => ffmpeg.stdin.once('drain', r))
  if (f % 30 === 0) process.stdout.write(`frame ${f}/${frames}\r`)
}
ffmpeg.stdin.end()
const code = await new Promise(r => ffmpeg.on('close', r))
ws.close()
console.log(code === 0 ? `\nwrote public/tour.mp4 (${frames} frames) and public/tour.jpg` : `\nffmpeg exited ${code}`)
process.exit(code)
