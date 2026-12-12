import {strict as assert} from 'node:assert'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {randomUUID} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

async function run(){
  const key=randomUUID()
  const calls:string[]=[]
  const mock=createServer(async(req,res)=>{
    assert.equal(req.headers.authorization,'Bearer '+key)
    calls.push(req.method+' '+req.url)
    res.setHeader('Content-Type','application/json')
    if(req.url==='/api/v1/daily')return res.end(JSON.stringify({topics:[{name:'Reliability'}]}))
    let raw=''
    for await(const chunk of req)raw+=chunk
    const input=JSON.parse(raw)
    if(input.offer==='restricted'){
      res.writeHead(401)
      return res.end(JSON.stringify({debug:key}))
    }
    assert.equal(input.expand,false)
    assert.deepEqual(input.terms,['postgres'])
    return res.end(JSON.stringify({items:[{score:88}],failed:[]}))
  })
  mock.listen(0,'127.0.0.1')
  await once(mock,'listening')
  const address=mock.address()
  assert.ok(address&&typeof address!=='string')
  const client=new Client({name:'signaldesk-smoke',version:'1.0.0'})
  try{
    const transport=new StdioClientTransport({
      command:process.execPath,args:['--import','tsx','mcp/server.ts'],
      env:{SIGNALDESK_URL:'http://127.0.0.1:'+address.port,SIGNALDESK_API_KEY:key},
      cwd:process.cwd()
    })
    await client.connect(transport)
    const names=(await client.listTools()).tools.map(tool=>tool.name)
    assert.deepEqual(names.sort(),['signaldesk_daily','signaldesk_find_leads'])
    const daily=await client.callTool({name:'signaldesk_daily',arguments:{}})
    assert.deepEqual(daily.structuredContent,{topics:[{name:'Reliability'}]})
    const lead=(offer:string,limit=5)=>client.callTool({name:'signaldesk_find_leads',
      arguments:{terms:['postgres'],sources:['GitHub'],offer,limit,minScore:60}})
    const response=await lead('Database monitoring')
    assert.deepEqual(response.structuredContent,{items:[{score:88}],failed:[]})
    const denied=await lead('restricted')
    assert.equal(denied.isError,true)
    assert.equal(JSON.stringify(denied).includes(key),false)
    assert.equal((await lead('Database monitoring',0)).isError,true)
    assert.deepEqual(calls,['GET /api/v1/daily','POST /api/v1/leads','POST /api/v1/leads'])
    console.log('Passed stdio discovery, daily, leads, default expansion, auth failures and invalid input.')
  }finally{
    await client.close()
    mock.close()
  }
}
run().catch(error=>{console.error(error);process.exitCode=1})

