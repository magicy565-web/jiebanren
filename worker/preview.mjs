import {createServer} from 'node:http'
import {Readable} from 'node:stream'
import worker from '../dist/server/index.js'
import {localDB} from './sqlite.mjs'

// One temporary identity, one in-memory database for the managed local preview.
const DB=localDB()
const args=process.argv.slice(2)
const option=(key,fallback)=>args.includes(key)?args[args.indexOf(key)+1]:fallback
const port=Number(option('--port',process.env.PORT||5173))
createServer(async (req,res)=>{
  try {
    const origin=req.headers.origin||'http://'+req.headers.host
    const headers=new Headers(req.headers)
    headers.set('oai-authenticated-user-id','preview-only')
    const request=new Request(new URL(req.url,origin),{
      method:req.method,headers,
      ...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})
    })
    const out=await worker.fetch(request,{DB})
    res.writeHead(out.status,Object.fromEntries(out.headers))
    if(out.body)Readable.fromWeb(out.body).pipe(res)
    else res.end()
  } catch {res.writeHead(500);res.end()}
}).listen(port,option('--host',process.env.SITES_MANAGED_LINUX_CONTAINER==='1'?'0.0.0.0':'127.0.0.1'),()=>console.log('Preview ready on '+port))

