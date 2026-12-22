import {coachReport,coachSwaps,coachGenerate} from '../../../../src/domain/coach.mjs';
import {CARDS,CATALOG_META} from '../../../../src/domain/catalog.mjs';
import {DomainError,validateDeck,analyzeDeck,compareDecks,suggestSwaps,recommendDecks,importText,exportText} from '../../../../src/domain/engine.mjs';
import {randomUUID} from 'node:crypto';
import {gameClient} from '../../../../src/server/clash-royale.mjs';
import {workshopCatalog,analyzeWorkshop,strategyForWorkshop,validWorkshop,importWorkshop,exportWorkshop} from '../../../../src/domain/workshop.mjs';
import {validateAdvancedDeck,towerOptions,normalizeAdvanced,gameDeckLink,importGameDeckLink} from '../../../../src/domain/advanced-deck.mjs';
export const runtime='nodejs';
const routes=new Map([
 ['deck/validate',b=>validateDeck(b.ids,{complete:b.complete===true})],
 ['deck/analyze',b=>analyzeDeck(b.ids,{playstyle:b.playstyle??'any'})],
 ['deck/compare',b=>compareDecks(b.left,b.right,{playstyle:b.playstyle??'any'})],
 ['deck/swaps',b=>suggestSwaps(b.ids,{locked:b.locked,excluded:b.excluded,available:b.available,playstyle:b.playstyle,limit:b.limit})],
 ['deck/recommend',b=>recommendDecks({playstyle:b.playstyle,locked:b.locked,excluded:b.excluded,available:b.available,preferredElixir:b.preferredElixir})],
 ['deck/import',b=>({ids:importText(b.text)})],
 ['deck/export',b=>({text:exportText(b.ids,b.name)})]
]);
const cap=16*1024;
async function parseBody(req){
 if(!req.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new DomainError('UNSUPPORTED_MEDIA_TYPE','Send application/json.',415);
 const length=Number(req.headers.get('content-length'));if(Number.isFinite(length)&&length>cap)throw new DomainError('PAYLOAD_TOO_LARGE','Request exceeds 16 KiB.',413);
 const reader=req.body?.getReader();if(!reader)throw new DomainError('INVALID_JSON','Request must be a JSON object.',400);
 let size=0;const chunks=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap){await reader.cancel();throw new DomainError('PAYLOAD_TOO_LARGE','Request exceeds 16 KiB.',413)}chunks.push(value)}}finally{reader.releaseLock()}
 try{const b=JSON.parse(Buffer.concat(chunks).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b}catch{throw new DomainError('INVALID_JSON','Request must be a JSON object.',400)}
}
function send(data,status,id){return Response.json({...data,requestId:id},{status,headers:{'Cache-Control':'no-store','X-Request-Id':id}})}
function sameLocalOrigin(origin,requestUrl){
 try{
  const supplied=new URL(origin),actual=new URL(requestUrl);
  if(supplied.origin===actual.origin)return true;
  const loopback=new Set(['localhost','127.0.0.1','[::1]']);
  return supplied.protocol===actual.protocol&&supplied.port===actual.port&&loopback.has(supplied.hostname)&&loopback.has(actual.hostname)&&origin===supplied.origin;
 }catch{return false}
}
async function handler(req,context){
 const id=randomUUID();
 try{
  const origin=req.headers.get('origin');if(origin&&!sameLocalOrigin(origin,req.url))throw new DomainError('ORIGIN_NOT_ALLOWED','Cross-origin requests are not accepted.',403);
  const path=(await context.params).path.join('/');
  if(req.method==='GET'&&path==='health')return send({data:{status:'ok',mode:'next-local-mvp',liveGameData:false,officialCatalogConfigured:gameClient.isConfigured(),onlineAccounts:false,externalAI:false}},200,id);
  if(req.method==='GET'&&path==='catalog')return send({data:{cards:CARDS,meta:CATALOG_META}},200,id);
  if(req.method==='GET'&&path==='game/catalog')return send({data:await gameClient.catalog()},200,id);
  if(req.method==='POST'&&path==='game/player'){const body=await parseBody(req);return send({data:await gameClient.player(body.tag)},200,id)}
  if(path==='game/battlelog'){if(req.method!=='POST')throw new DomainError('METHOD_NOT_ALLOWED','Use POST.',405);const body=await parseBody(req);return send({data:await gameClient.battleLog(body.tag)},200,id)}
  if(path.startsWith('game/deck/')){
    if(req.method!=='POST')throw new DomainError('METHOD_NOT_ALLOWED','Use POST.',405);
    const action=path.slice('game/deck/'.length);
    if(!['validate','analyze','compare','swaps','recommend','import','export','advanced-validate','game-link','import-link','coach','coach-swaps','coach-generate'].includes(action))throw new DomainError('NOT_FOUND','API route not found.',404);
    const b=await parseBody(req),catalog=await gameClient.catalog(),cards=workshopCatalog(catalog.cards),engine=strategyForWorkshop(cards),towers=towerOptions(catalog.cards);
    let data;
    if(action==='validate'){const valid=validWorkshop(b.ids,cards,{complete:b.complete===true});data={valid,complete:valid&&b.ids.length===8,errors:valid?[]:['Choose distinct known battle cards.']};}
    else if(action==='coach')data=coachReport(b.ids,cards,towers,b.advanced);
    else if(action==='coach-swaps')data=coachSwaps(b.ids,cards,towers,b.advanced,{focus:b.focus,locked:b.locked,limit:b.limit});
    else if(action==='coach-generate')data=coachGenerate(cards,towers,{style:b.style,locked:b.locked,excluded:b.excluded,preferredElixir:b.preferredElixir,advanced:b.advanced});
    else if(action==='advanced-validate')data=validateAdvancedDeck(b.ids,cards,towers,b.advanced,{complete:b.complete!==false});
    else if(action==='game-link'){const check=validateAdvancedDeck(b.ids,cards,towers,b.advanced);if(!check.valid)throw new DomainError('INVALID_ADVANCED_DECK',check.errors[0].message);data={url:gameDeckLink(b.ids,cards),baseCardsOnly:true,warning:'Select special forms and tower troop in the game after import.'};}
    else if(action==='import-link')data={ids:importGameDeckLink(b.url,cards),baseCardsOnly:true};
    else if(action==='analyze')data={...analyzeWorkshop(b.ids,cards,{playstyle:b.playstyle??'any'}),...(b.advanced!==undefined?{battleSetup:validateAdvancedDeck(b.ids,cards,towers,b.advanced,{complete:false})}:{})};
    else if(action==='compare')data=engine.compareDecks(b.left,b.right,{playstyle:b.playstyle??'any'});
    else if(action==='swaps')data=engine.suggestSwaps(b.ids,{locked:b.locked,excluded:b.excluded,available:b.available,playstyle:b.playstyle,limit:b.limit,candidateAllowed:ids=>validateAdvancedDeck(ids,cards,towers,normalizeAdvanced(b.advanced,ids)).valid});
    else if(action==='recommend')data=engine.recommendDecks({playstyle:b.playstyle,locked:b.locked,excluded:b.excluded,available:b.available,preferredElixir:b.preferredElixir});
    else if(action==='import')data={ids:importWorkshop(b.text,cards)};
    else data={text:exportWorkshop(b.ids,b.name??'DeckSmith deck',cards)};
    return send({data},200,id);
  }
  if(routes.has(path)){if(req.method!=='POST')throw new DomainError('METHOD_NOT_ALLOWED','Use POST.',405);return send({data:routes.get(path)(await parseBody(req))},200,id)}
  throw new DomainError('NOT_FOUND','API route not found.',404);
 }catch(e){if(e instanceof DomainError)return send({error:{code:e.code,message:e.message}},e.status,id);console.error('DeckSmith API error',id,e?.name);return send({error:{code:'SERVER_ERROR',message:'Unexpected server error.'}},500,id)}
}
export const GET=handler;
export const POST=handler;
