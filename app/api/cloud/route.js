import {NextResponse} from 'next/server';
import {cloudConfig,deckInput,reactionInput,mappedDeck,upstream,uuid} from '../../../src/server/cloud.mjs';
import {gameClient} from '../../../src/server/clash-royale.mjs';
import {DomainError} from '../../../src/domain/engine.mjs';

export const runtime='nodejs';
const ACCESS='decksmith_access',REFRESH='decksmith_refresh';
const reply=(data,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
function cookies(response,req,session){const secure=new URL(req.url).protocol==='https:';const opts={httpOnly:true,sameSite:'lax',secure,path:'/api/cloud'};response.cookies.set(ACCESS,session?.access_token??'',{...opts,maxAge:session?Math.max(1,Math.min(3600,Number(session.expires_in)||3600)):0});response.cookies.set(REFRESH,session?.refresh_token??'',{...opts,maxAge:session?60*60*24*30:0});return response}
function requireUser(user){if(!user?.id)throw new DomainError('SIGN_IN_REQUIRED','Sign in to use cloud decks.',401)}
async function bodyOf(req){if(!req.headers.get('content-type')?.startsWith('application/json'))throw new DomainError('INVALID_BODY','Send JSON.',415);const reader=req.body?.getReader();if(!reader)throw new DomainError('INVALID_BODY','Send JSON.',400);let size=0;const pieces=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();throw new DomainError('PAYLOAD_TOO_LARGE','Request too large.',413)}pieces.push(value)}}finally{reader.releaseLock()}try{const b=JSON.parse(Buffer.concat(pieces).toString('utf8'));if(!b||typeof b!=='object'||Array.isArray(b))throw Error();return b}catch{throw new DomainError('INVALID_BODY','Send a JSON object.',400)}}
function sameOrigin(req){try{const raw=req.headers.get('origin'),supplied=new URL(raw),actual=new URL(req.url);if(raw!==supplied.origin)return false;if(supplied.origin===actual.origin)return true;const loopback=new Set(['localhost','127.0.0.1','[::1]']);return supplied.protocol===actual.protocol&&supplied.port===actual.port&&loopback.has(supplied.hostname)&&loopback.has(actual.hostname)}catch{return false}}
async function sessionFor(req,config){let token=req.cookies.get(ACCESS)?.value;const refresh=req.cookies.get(REFRESH)?.value;let session=null,user=null;
  if(token){try{user=await upstream(config,'/auth/v1/user',{token})}catch(e){if(e.status!==401&&e.status!==403)throw e;token=null}}
  if(!token&&refresh){try{session=await upstream(config,'/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:refresh}});token=session.access_token;user=session.user}catch(e){if(![400,401,403].includes(e.status))throw e;return {token:null,user:null,session:null,clear:true}}}
  return {token,user,session,clear:!user&&!!(token||refresh)};
}
async function workspace(config,token,user){const community=(await upstream(config,'/rest/v1/rpc/decksmith_community',{token,method:'POST',body:{only_favourites:false}})).map(mappedDeck);
  if(!user)return {configured:true,user:null,decks:[],community,favourites:[]};
  const [own,favourites]=await Promise.all([upstream(config,'/rest/v1/decksmith_decks?owner_id=eq.'+encodeURIComponent(user.id)+'&select=id,name,card_ids,advanced,published,created_at&order=created_at.desc&limit=100',{token}),upstream(config,'/rest/v1/rpc/decksmith_community',{token,method:'POST',body:{only_favourites:true}})]);
  return {configured:true,user:{email:user.email},decks:own.map(mappedDeck),community,favourites:favourites.map(mappedDeck)};
}
async function handler(req){let state;try{
  if(req.method==='POST'&&!sameOrigin(req))throw new DomainError('ORIGIN_NOT_ALLOWED','Cross-origin requests are not accepted.',403);
  const config=cloudConfig();if(!config){if(req.method==='GET')return reply({data:{configured:false,user:null,decks:[],community:[],favourites:[]}});throw new DomainError('CLOUD_NOT_CONFIGURED','Cloud accounts are not configured yet.',503)}
  const b=req.method==='POST'?await bodyOf(req):{};
  if(b.action==='resend'){
    if(typeof b.email!=='string'||b.email.length>254||!/^\S+@\S+\.\S+$/.test(b.email))throw new DomainError('INVALID_EMAIL','Enter a valid email address.');
    await upstream(config,'/auth/v1/resend',{method:'POST',body:{type:'signup',email:b.email.trim()}});
    return reply({data:{confirmationRequired:true,retryAfter:60}});
  }
  if(['signup','signin'].includes(b.action)){
    if(typeof b.email!=='string'||b.email.length>254||!/^\S+@\S+\.\S+$/.test(b.email)||typeof b.password!=='string'||b.password.length<8||b.password.length>128)throw new DomainError('INVALID_CREDENTIALS','Enter an email and a password of 8–128 characters.');
    const data=await upstream(config,b.action==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:{email:b.email.trim(),password:b.password}});
    if(!data?.access_token)return reply({data:{confirmationRequired:true,retryAfter:60}});
    return cookies(reply({data:{signedIn:true}}),req,data);
  }
  state=await sessionFor(req,config);const {token,user}=state;
  if(b.action==='signout'){if(token)await upstream(config,'/auth/v1/logout?scope=local',{token,method:'POST'});return cookies(reply({data:{signedOut:true}}),req,null)}
  if(req.method==='POST'){
    requireUser(user);
    const base='/rest/v1/decksmith_decks';
    if(b.action==='save'){
      const records=await gameClient.catalog().then(d=>d.cards).catch(()=>[]);const payload=deckInput(b,records);
      await upstream(config,base,{token,method:'POST',body:payload,prefer:'return=minimal'});
    }else if(b.action==='publish'||b.action==='delete'){
      if(!uuid(b.id)||b.action==='publish'&&typeof b.published!=='boolean')throw new DomainError('INVALID_DECK','Invalid deck action.');
      const rows=await upstream(config,base+'?id=eq.'+b.id+'&owner_id=eq.'+user.id,{token,method:b.action==='delete'?'DELETE':'PATCH',body:b.action==='publish'?{published:b.published}:undefined,prefer:'return=representation'});
      if(!rows?.length)throw new DomainError('DECK_NOT_FOUND','Deck not found in your account.',404);
    }else if(b.action==='react'){
      const payload=reactionInput(b),url='/rest/v1/decksmith_reactions',query='?deck_id=eq.'+b.id+'&user_id=eq.'+user.id;
      let rows=await upstream(config,url+query,{token,method:'PATCH',body:payload,prefer:'return=representation'});
      if(!rows?.length){try{await upstream(config,url,{token,method:'POST',body:{deck_id:b.id,...payload},prefer:'return=minimal'})}catch(e){if(e.status!==409)throw e;await upstream(config,url+query,{token,method:'PATCH',body:payload,prefer:'return=minimal'})}}
    }else throw new DomainError('UNKNOWN_ACTION','Unknown cloud action.',400);
  }
  const response=reply({data:await workspace(config,token,user)});return state.session||state.clear?cookies(response,req,state.session):response;
}catch(e){const error=e instanceof DomainError?e:new DomainError('CLOUD_ERROR','Unexpected cloud error. Your local decks are unchanged.',500);const response=reply({error:{code:error.code,message:error.message,...(error.retryAfter?{retryAfter:error.retryAfter}:{})}},error.status);if(error.retryAfter)response.headers.set('Retry-After',String(error.retryAfter));return state?.session||state?.clear?cookies(response,req,state.session):response}}
export const GET=handler;
export const POST=handler;
