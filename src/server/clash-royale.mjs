import {normalizeBattleLog} from './battle-log.mjs';
import {CARDS} from '../domain/catalog.mjs';
import {DomainError} from '../domain/engine.mjs';
import {strategyProfile} from '../domain/strategy-profiles.mjs';
import {officialIcons} from '../domain/card-art.mjs';
import {createCatalogSnapshotStore} from './catalog-snapshot.mjs';
const BASE='https://api.clashroyale.com/v1';
const MAX_BYTES=2*1024*1024;
const TTL=10*60*1000, STALE_TTL=24*60*60*1000;
const editorialByName=new Map(CARDS.map(c=>[c.name.toLowerCase(),c]));
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const optionalInt=(x,min,max)=>integer(x,min,max)?x:null;
const cleanName=x=>typeof x==='string'&&x.trim()&&x.length<=100?x.trim():null;
const cardIdentity=x=>{if(!x||!integer(x.id,1,Number.MAX_SAFE_INTEGER)||!cleanName(x.name))throw new DomainError('GAME_BAD_DATA','The official API returned an unexpected card record.',502);return {id:x.id,name:cleanName(x.name)}};
function normalizeCard(raw,kind){
  const {id,name}=cardIdentity(raw),cost=kind==='battle-card'?optionalInt(raw.elixirCost,0,10):null;
  const editor=kind==='battle-card'?editorialByName.get(name.toLowerCase()):null;
  const matched=editor&&cost===editor.cost?editor:null;
  const profile=kind==='battle-card'?strategyProfile(name,cost):null;
  const rarity=['common','rare','epic','legendary','champion'].includes(raw.rarity)?raw.rarity:null;
  return {id,name,kind,rarity,elixirCost:cost,maxLevel:optionalInt(raw.maxLevel,1,100),maxEvolutionLevel:optionalInt(raw.maxEvolutionLevel,0,100),maxHeroLevel:optionalInt(raw.maxHeroLevel,0,100),editorialId:matched?.id??null,role:profile?.role??null,strategyAvailable:!!profile&&!profile.variableCost,variableCost:!!profile?.variableCost,iconUrls:officialIcons(raw.iconUrls)};
}
export function normalizeGameCatalog(payload){
  if(!payload||!Array.isArray(payload.items)||!payload.items.length||payload.items.length>1000||(payload.supportItems!==undefined&&!Array.isArray(payload.supportItems))||(payload.supportItems?.length??0)>1000)throw new DomainError('GAME_BAD_DATA','The official API catalog has an unexpected shape.',502);
  const cards=[...payload.items.map(c=>normalizeCard(c,'battle-card')),...(payload.supportItems??[]).map(c=>normalizeCard(c,'tower-troop'))];
  if(new Set(cards.map(c=>c.id)).size!==cards.length)throw new DomainError('GAME_BAD_DATA','The official API catalog contains duplicate card IDs.',502);
  return {cards:cards.sort((a,b)=>a.kind.localeCompare(b.kind)||a.name.localeCompare(b.name)),battleCardCount:payload.items.length,towerTroopCount:payload.supportItems?.length??0,analyzableCount:cards.filter(c=>c.strategyAvailable).length,profiledCount:cards.filter(c=>c.strategyAvailable||c.variableCost).length,variableCostCount:cards.filter(c=>c.variableCost).length};
}
export function normalizePlayerTag(value){
  if(typeof value!=='string')throw new DomainError('INVALID_PLAYER_TAG','Enter a valid player tag.',422);
  const t=value.trim().toUpperCase().replace(/^#/,'');
  if(!/^[0289PYLQGRJCUV]{3,15}$/.test(t))throw new DomainError('INVALID_PLAYER_TAG','Use a Clash Royale player tag, for example #28YPQGRJ.',422);
  return '#'+t;
}
export function normalizePlayer(raw,requestedTag){
  if(!raw||typeof raw.tag!=='string'||raw.tag.toUpperCase()!==requestedTag||!cleanName(raw.name))throw new DomainError('GAME_BAD_DATA','The official API returned an unexpected player profile.',502);
  if(raw.currentDeck!==undefined&&!Array.isArray(raw.currentDeck))throw new DomainError('GAME_BAD_DATA','The player deck has an unexpected shape.',502);
  if((raw.currentDeck?.length??0)>100)throw new DomainError('GAME_BAD_DATA','The player deck is unexpectedly large.',502);
  const deck=(raw.currentDeck??[]).map(c=>{const x=normalizeCard(c,'battle-card');return {...x,level:optionalInt(c.level,1,100),evolutionLevel:optionalInt(c.evolutionLevel,0,100)}});
  const known=deck.map(c=>c.editorialId);
  // The import action intentionally maps base names only; the UI warns that special forms and levels are omitted.
  const basePreview=deck.length===8&&known.every(Boolean)&&new Set(known).size===8;
  return {tag:requestedTag,name:cleanName(raw.name),trophies:optionalInt(raw.trophies,0,1000000),experienceLevel:optionalInt(raw.expLevel,1,1000),currentDeck:deck,canImportBasePreview:basePreview,editorialDeck:basePreview?known:null};
}
function errorForStatus(status){
  if(status===401||status===403)return new DomainError('GAME_ACCESS_DENIED','The official API rejected access. Check the key and its allowed public IP.',502);
  if(status===404)return new DomainError('GAME_NOT_FOUND','The requested game record was not found.',404);
  if(status===429)return new DomainError('GAME_RATE_LIMIT','The official API is rate-limiting requests. Try again later.',503);
  return new DomainError('GAME_UNAVAILABLE','The official API is temporarily unavailable.',503);
}
async function readJson(response){
  if(!response.body)throw new DomainError('GAME_BAD_DATA','The official API returned an empty response.',502);
  const declared=Number(response.headers.get('content-length'));if(Number.isFinite(declared)&&declared>MAX_BYTES)throw new DomainError('GAME_BAD_DATA','The official API response is unexpectedly large.',502);
  const reader=response.body.getReader();const chunks=[];let size=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw new DomainError('GAME_BAD_DATA','The official API response is unexpectedly large.',502)}chunks.push(value)}}finally{reader.releaseLock()}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new DomainError('GAME_BAD_DATA','The official API did not return valid JSON.',502)}
}
export function createGameClient({getToken=()=>process.env.CLASH_ROYALE_API_KEY,fetcher=globalThis.fetch,clock=()=>Date.now(),snapshotStore=null}={}){
  let cache=null,inflight=null,cachedToken=null,lastAttempt=0,playerWindowAt=0,playerCalls=0;
  function token(){const key=getToken();if(typeof key!=='string'||!key.trim()||key.includes('PASTE_'))throw new DomainError('GAME_NOT_CONFIGURED','Official API key not configured. Add CLASH_ROYALE_API_KEY to .env.local and restart DeckSmith.',503);return key.trim()}
  async function request(path,key){
    let response;try{response=await fetcher(BASE+path,{method:'GET',headers:{Authorization:'Bearer '+key,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8000)})}catch{throw new DomainError('GAME_UNREACHABLE','Could not reach the official API. Check your internet connection and server environment.',503)}
    if(!response.ok)throw errorForStatus(response.status);
    return readJson(response);
  }
  async function catalog(){
    const key=token(),now=clock();
    if(cachedToken!==key){cache=null;inflight=null;lastAttempt=0;cachedToken=key}
    if(cache&&!cache.stale&&now-cache.at<TTL)return {...cache.data,source:'Supercell official API',fetchedAt:new Date(cache.at).toISOString(),state:'cached'};
    if(inflight)return inflight;
    if(cache&&now-cache.at<STALE_TTL&&lastAttempt&&now-lastAttempt<30_000)return {...cache.data,source:'Supercell official API',fetchedAt:new Date(cache.at).toISOString(),state:'stale',warning:'Previous API fetch failed. Showing the last valid snapshot.'};
    lastAttempt=now;
    const task=(async()=>{try{
      const data=normalizeGameCatalog(await request('/cards',key)),at=clock();
      if(cachedToken===key){cache={data,at};try{await snapshotStore?.write({data,at})}catch{/* Persistence must not block a successful live fetch. */}}
      return {...data,source:'Supercell official API',fetchedAt:new Date(at).toISOString(),state:'fresh'};
    }catch(e){
      if(!cache&&snapshotStore&&cachedToken===key){
        try{
          const saved=await snapshotStore.read(),age=clock()-saved?.at;
          if(saved&&age>=0&&age<STALE_TTL&&saved.cards.every(c=>c?.kind==='battle-card'||c?.kind==='tower-troop')){
            const data=normalizeGameCatalog({items:saved.cards.filter(c=>c.kind==='battle-card'),supportItems:saved.cards.filter(c=>c.kind==='tower-troop')});
            cache={data,at:saved.at,stale:true};
          }
        }catch{/* Ignore damaged/expired snapshots. */}
      }
      if(cache&&cachedToken===key&&clock()-cache.at<STALE_TTL){cache.stale=true;return {...cache.data,source:'Supercell official API',fetchedAt:new Date(cache.at).toISOString(),state:'stale',warning:'Live fetch failed. Showing the previous valid snapshot. '+e.message};}
      throw e;
    }})();
    inflight=task;
    try{return await task}finally{if(inflight===task)inflight=null}
  }
  function lookupBudget(){const now=clock();if(now-playerWindowAt>=60_000){playerCalls=0;playerWindowAt=now}if(++playerCalls>10)throw new DomainError('GAME_LOCAL_RATE_LIMIT','Player and battle history lookup limit reached. Try again in a minute.',429);}
  async function player(value){const tag=normalizePlayerTag(value),key=token();lookupBudget();return {...normalizePlayer(await request('/players/'+encodeURIComponent(tag),key),tag),source:'Supercell official API',fetchedAt:new Date(clock()).toISOString()}}
  async function battleLog(value){const tag=normalizePlayerTag(value),key=token();lookupBudget();return {...normalizeBattleLog(await request('/players/'+encodeURIComponent(tag)+'/battlelog',key),tag),source:'Supercell official API',fetchedAt:new Date(clock()).toISOString()}}
  return {catalog,player,battleLog,isConfigured:()=>{try{token();return true}catch{return false}}};
}
export const gameClient=createGameClient({snapshotStore:createCatalogSnapshotStore()});
