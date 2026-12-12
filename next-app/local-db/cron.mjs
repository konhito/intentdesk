// Run from next-app with node --env-file=local-db/.env local-db/cron.mjs
const origin=process.env.APP_URL
const secret=process.env.CRON_SECRET
if(origin!=='http://127.0.0.1:3000'||!secret||secret.length<32)throw Error('Expected local development settings')
let stopping=false
let retry
function stop(){stopping=true;clearTimeout(retry)}
process.on('SIGINT',stop)
process.on('SIGTERM',stop)
async function tick(){
  try{
    const response=await fetch(origin+'/api/cron',{
      method:'POST',headers:{Authorization:'Bearer '+secret},redirect:'error',signal:AbortSignal.timeout(600000)
    })
    if(!response.ok)console.warn('Scheduler responded HTTP '+response.status)
    else{
      const result=await response.json()
      if(result.processed)console.log('Processed '+result.processed+' scheduled monitors, '+result.failed+' failures')
    }
  }catch{console.warn('Scheduler unreachable. Retrying in one minute.')}
  if(!stopping)retry=setTimeout(tick,60000)
}
await tick()

