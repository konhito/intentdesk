import https from 'node:https'
import {lookup} from 'node:dns/promises'
import {isIP} from 'node:net'

export async function readPage(url,depth=0){
  if(depth>4 || url.protocol!=='https:' || url.port || url.username || url.password ||
    !url.hostname.includes('.') || isIP(url.hostname)) throw Error('Use a public HTTPS website')
  const {address}=await lookup(url.hostname,{family:4})
  const [a,b]=address.split('.').map(Number)
  if([0,10,127].includes(a)||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||
    a===192&&[0,168].includes(b)||a===100&&b>=64&&b<128||a===198&&[18,19].includes(b))
    throw Error('Public websites only')
  const response=await new Promise((resolve,reject)=>{
    https.get(url,{family:4,agent:false,lookup:(_,opts,cb)=>cb(null,address,4),
      headers:{'User-Agent':'IntentDesk/1.0','Accept':'text/html'},signal:AbortSignal.timeout(12000)},resolve).on('error',reject)
  })
  if(response.statusCode>=300 && response.statusCode<400 && response.headers.location){
    response.destroy()
    return readPage(new URL(response.headers.location,url),depth+1)
  }
  if(response.statusCode!==200 || !response.headers['content-type']?.includes('text/html')){
    response.destroy()
    throw Error('Website unavailable. Enter the offer manually.')
  }
  response.setEncoding('utf8')
  let html=''
  for await(const chunk of response){
    html+=chunk
    if(html.length>1500000) break
  }
  return html
}
const NAMED={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',rsquo:'’',lsquo:'‘',rdquo:'”',ldquo:'“',ndash:'–',mdash:'—',hellip:'…',copy:'©',reg:'®',trade:'™',middot:'·',bull:'•'}
// Decode HTML character references in one pass, so "&amp;#x27;" stays literal text instead of being decoded twice.
export function decodeEntities(text){
  return String(text).replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi,(match,code)=>{
    if(code[0]==='#'){
      const n=code[1]==='x'||code[1]==='X'?parseInt(code.slice(2),16):Number(code.slice(1))
      return n>0&&n<=0x10ffff&&!(n>=0xd800&&n<=0xdfff)?String.fromCodePoint(n):match
    }
    return NAMED[code.toLowerCase()]??match
  })
}
export async function website(input){
  return profileFromHtml(await readPage(new URL(input.includes('://')?input:'https://'+input)))
}
export function profileFromHtml(html){
  const clean=value=>decodeEntities(value.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim()
  const tags=html.match(/<meta\b[^>]*>/gi)||[]
  const meta=tags.find(tag=>/name=["']description["']/i.test(tag))||''
  const description=meta.match(/content="([^"]+)"/i)?.[1]||meta.match(/content='([^']+)'/i)?.[1]||''
  const headings=[...html.matchAll(/<(title|h1|h2)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map(m=>clean(m[2])).slice(0,18)
  const offer=clean(description||headings.join(' ')).slice(0,360)
  const text=clean(html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')).slice(0,16000)
  const audience=text.match(/\bfor ((?:[\w-]+ ){0,3}(?:founders|teams|developers|marketers|agencies|businesses|creators|shops|startups|designers|users|companies))\b/i)?.[1]||''
  const rivals=[...text.matchAll(/\b(?:vs\.?|alternative to|compare with)\s+([A-Z][\w.-]+)/g)].map(m=>m[1])
  const words=(offer+' '+headings.join(' ')+' '+text).toLowerCase().match(/[a-z][a-z0-9-]{3,}/g)||[]
  const ignore=new Set('your that this from with into have they easy more than their what will about start free pricing using sign trial every first where when right just learn people make most show need help time read only find here like these does which best take website product each ready real other them work works'.split(' '))
  const counts=new Map()
  for(const word of words) if(!ignore.has(word)) counts.set(word,(counts.get(word)||0)+1)
  const keywords=[...counts].sort((a,b)=>b[1]-a[1]).slice(0,12).map(([word])=>word)
  const topics=[
    [/lead(s| generation)|prospect/i,['lead generation','find customers','social listening']],
    [/uptime|downtime/i,['uptime monitoring','status page','outage']],
    [/invoice|invoicing/i,['invoicing','late payments','invoice automation']],
    [/screenshot/i,['screenshot API','web capture','headless browser']],
    [/scheduling|social media/i,['social media management','post scheduling','content calendar']],
    [/database/i,['database','slow queries','database migration']]
  ]
  const suggested=topics.find(([test])=>test.test(offer+' '+headings.join(' ')))?.[1]||[]
  keywords.splice(0,keywords.length,...new Set([...suggested,...keywords]))
  if(!keywords.length) throw Error('No readable copy. Enter your offer manually.')
  return {copy:text.slice(0,5000),offer,audience,rivals:[...new Set(rivals)].slice(0,5).join(', '),keywords}
}


