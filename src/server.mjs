import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {CARDS,CATALOG_META} from './domain/catalog.mjs';
import {DomainError, validateDeck, analyzeDeck, compareDecks, suggestSwaps, recommendDecks, importText, exportText} from './domain/engine.mjs';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const files=new Map([
 ['/',['legacy/index.html','text/html; charset=utf-8']],
 ['/index.html',['legacy/index.html','text/html; charset=utf-8']],
 ['/styles.css',['public/styles.css','text/css; charset=utf-8']],
 ['/app.mjs',['legacy/app.mjs','text/javascript; charset=utf-8']],
 ['/domain/catalog.mjs',['src/domain/catalog.mjs','text/javascript; charset=utf-8']],
 ['/domain/engine.mjs',['src/domain/engine.mjs','text/javascript; charset=utf-8']]
]);
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
const limit=16*1024;
function json(res,status,payload,requestId){res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Request-Id':requestId});res.end(JSON.stringify(payload))}
function send(res,data,requestId,status=200){json(res,status,{data,requestId},requestId)}
async function body(req){if(!String(req.headers['content-type']??'').toLowerCase().startsWith('application/json'))throw new DomainError('UNSUPPORTED_MEDIA_TYPE','Send application/json.',415);
 const chunks=[];let size=0;for await(const c of req){size+=c.length;if(size<=limit)chunks.push(c)}if(size>limit)throw new DomainError('PAYLOAD_TOO_LARGE','Request exceeds 16 KiB.',413);
 try{const o=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(o===null||typeof o!=='object'||Array.isArray(o))throw Error();return o}catch{throw new DomainError('INVALID_JSON','Request must be a JSON object.',400)}}
const allowedHosts=new Set(['localhost','127.0.0.1','[::1]']);
function requestHost(req){let host;try{host=new URL('http://'+req.headers.host).hostname}catch{return false}return allowedHosts.has(host)}
function originAllowed(req){const origin=req.headers.origin;if(!origin)return true;try{const u=new URL(origin);return u.protocol==='http:'&&u.host===req.headers.host}catch{return false}}
const postRoutes=new Map([
 ['/api/v1/deck/validate',b=>validateDeck(b.ids,{complete:b.complete===true})],
 ['/api/v1/deck/analyze',b=>analyzeDeck(b.ids,{playstyle:b.playstyle??'any'})],
 ['/api/v1/deck/compare',b=>compareDecks(b.left,b.right,{playstyle:b.playstyle??'any'})],
 ['/api/v1/deck/swaps',b=>suggestSwaps(b.ids,{locked:b.locked,excluded:b.excluded,available:b.available,playstyle:b.playstyle,limit:b.limit})],
 ['/api/v1/deck/recommend',b=>recommendDecks({playstyle:b.playstyle,locked:b.locked,excluded:b.excluded,available:b.available,preferredElixir:b.preferredElixir})],
 ['/api/v1/deck/import',b=>({ids:importText(b.text)})],
 ['/api/v1/deck/export',b=>({text:exportText(b.ids,b.name)})]
]);
export function createServer(){
 const buckets=new Map();
 function rateLimit(req){const key=req.socket.remoteAddress??'unknown',now=Date.now(),previous=buckets.get(key);let value=previous&&now-previous.start<60_000?previous:{start:now,count:0};value.count++;buckets.set(key,value);if(value.count>120)throw new DomainError('RATE_LIMIT','Too many requests. Wait a minute.',429)}
 const server=http.createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
  const requestId=randomUUID();
  try{
    if(!requestHost(req))throw new DomainError('HOST_NOT_ALLOWED','Local host only.',403);
    const url=new URL(req.url,'http://localhost'),pathname=url.pathname,method=req.method??'GET';
    if(!originAllowed(req))throw new DomainError('ORIGIN_NOT_ALLOWED','Cross-origin requests are not accepted.',403);
    if(pathname.startsWith('/api/')){rateLimit(req);
      if(method==='GET'&&pathname==='/api/v1/health')return send(res,{status:'ok',mode:'local-mvp',liveGameData:false,onlineAccounts:false,externalAI:false},requestId);
      if(method==='GET'&&pathname==='/api/v1/catalog')return send(res,{cards:CARDS,meta:CATALOG_META},requestId);
      if(postRoutes.has(pathname)){if(method!=='POST')throw new DomainError('METHOD_NOT_ALLOWED','Use POST.',405);return send(res,postRoutes.get(pathname)(await body(req)),requestId)}
      throw new DomainError('NOT_FOUND','API route not found.',404)
    }
    if(method!=='GET'&&method!=='HEAD')throw new DomainError('METHOD_NOT_ALLOWED','Use GET.',405);
    if(!files.has(pathname))throw new DomainError('NOT_FOUND','Page not found.',404);
    const [relative,ctype]=files.get(pathname),content=await readFile(resolve(root,relative));
    res.writeHead(200,{...headers,'Content-Type':ctype,'Content-Length':content.length,'Cache-Control':'no-cache','X-Request-Id':requestId});res.end(method==='HEAD'?undefined:content);
  }catch(err){
    if(res.headersSent||res.destroyed)return;
    if(err instanceof DomainError)json(res,err.status,{error:{code:err.code,message:err.message},requestId},requestId);
    else{console.error('Request failed',requestId,err?.name);json(res,500,{error:{code:'SERVER_ERROR',message:'Unexpected server error.'},requestId},requestId)}
  }
 });
 return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||3000);
 if(!Number.isInteger(port)||port<1||port>65535){console.error('PORT must be an integer from 1 to 65535.');process.exitCode=1}
 else {const server=createServer();server.on('error',err=>{console.error('DeckSmith could not start: '+err.message);process.exitCode=1});server.listen(port,'127.0.0.1',()=>console.log('DeckSmith is running at http://localhost:'+port+' (local MVP)'))}
}
