import EmbeddedPostgres from 'embedded-postgres'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {randomBytes} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const dir=fileURLToPath(new URL('./data',import.meta.url))
const config=new URL('./.env',import.meta.url)
const secret=()=>randomBytes(36).toString('hex')
if(!existsSync(config)){
  if(existsSync(dir))throw Error('Restore the original local-db/.env before restarting')
  writeFileSync(config,['DATABASE_URL=postgresql://signaldesk:'+secret()+'@127.0.0.1:55439/signaldesk','AUTH_SECRET='+secret(),'CRON_SECRET='+secret(),'APP_URL=http://127.0.0.1:3000',''].join('\n'),{mode:0o600,flag:'wx'})
}
const settings=parseEnv(readFileSync(config,'utf8'))
const url=new URL(settings.DATABASE_URL)
if(url.hostname!=='127.0.0.1'||url.port!=='55439'||url.pathname!=='/signaldesk'||url.username!=='signaldesk')throw Error('Invalid local database address')
const db=new EmbeddedPostgres({databaseDir:dir,password:url.password,port:55439,user:'signaldesk',persistent:true,authMethod:'scram-sha-256',postgresFlags:['-h','127.0.0.1'],initdbFlags:['--encoding=UTF8'],onLog:()=>{},onError:()=>{}})
if(!existsSync(dir+'/PG_VERSION'))await db.initialise()
await db.start()
const client=db.getPgClient('postgres','127.0.0.1')
await client.connect()
if(!(await client.query("SELECT 1 FROM pg_database WHERE datname='signaldesk'")).rowCount)await client.query('CREATE DATABASE signaldesk')
await client.end()
console.log('IntentDesk PostgreSQL ready at 127.0.0.1:55439')

