import {DomainError} from '../domain/engine.mjs';
import {workshopCatalog} from '../domain/workshop.mjs';
import {validateAdvancedDeck,towerOptions,normalizeAdvanced} from '../domain/advanced-deck.mjs';

export function cloudConfig(env=process.env){
  const url=env.SUPABASE_URL?.trim(),key=env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if(!url||!key)return null;
  try{const u=new URL(url);if(u.protocol!=='https:'||!(/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname))||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash||!/^(sb_publishable_[A-Za-z0-9_-]+)$/.test(key))return null;return {url:u.origin,key}}catch{return null}
}
export const uuid=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
export function deckInput(body,records){
  const name=typeof body.name==='string'?body.name.trim():'';
  if(!name||name.length>100)throw new DomainError('INVALID_NAME','Enter a deck name of 1–100 characters.');
  const check=validateAdvancedDeck(body.ids,workshopCatalog(records),towerOptions(records),body.advanced);
  if(!check.valid)throw new DomainError('INVALID_DECK',check.errors[0].message);
  return {name,card_ids:body.ids,advanced:{...check.state,towerId:check.tower?.id??check.state.towerId}};
}
export function reactionInput(body){
  if(!uuid(body.id)||typeof body.favourite!=='boolean'||!(body.rating===null||Number.isInteger(body.rating)&&body.rating>=1&&body.rating<=5))throw new DomainError('INVALID_REACTION','Choose a valid deck and rating (1–5 or no rating).');
  return {favourite:body.favourite,rating:body.rating};
}
export function mappedDeck(row){return {id:row.id,name:row.name,ids:row.card_ids,advanced:normalizeAdvanced(row.advanced,row.card_ids),published:row.published??true,savedAt:row.created_at,rating:row.rating_avg==null?null:Number(row.rating_avg),ratingCount:Number(row.rating_count??0),favourite:!!row.favourite,myRating:row.my_rating??null}}
function cloudError(path,response,data){
  const status=response.status,auth=path.startsWith('/auth/v1/'),code=auth?data?.code??data?.error_code:null;
  const authMessages={
    email_not_confirmed:'Confirm your email using the link in your inbox or spam folder, then sign in.',
    email_address_not_authorized:'The email service cannot send to this address yet. Use your project team email or ask the DeckSmith administrator to configure email delivery.',
    invalid_credentials:'Email or password is incorrect. If you just signed up, confirm your email first.',
    over_email_send_rate_limit:'A confirmation email may already have been sent. Check your inbox and spam. The email provider limits delivery; if you need another email, you may need to wait up to an hour.',
  };
  const message=Object.hasOwn(authMessages,code)?authMessages[code]:status===401?'Your session expired. Please sign in again.':status===429?'Too many requests. Wait before trying again.':status===409?'This deck or reaction already exists.':status===403?'You do not have permission for this action.':status===404?'Cloud database setup is incomplete.':status>=500?'Cloud service is temporarily unavailable.':'Cloud request rejected. Check your credentials or input.';
  const error=new DomainError(Object.hasOwn(authMessages,code)?code.toUpperCase():status===429?'CLOUD_RATE_LIMITED':'CLOUD_REQUEST_FAILED',message,status>=500?503:status);
  if(status===429){const raw=response.headers.get('retry-after'),seconds=raw&&/^\d+$/.test(raw)?Number(raw):raw?Math.ceil((Date.parse(raw)-Date.now())/1000):NaN;error.retryAfter=Number.isFinite(seconds)&&seconds>0?Math.min(3600,seconds):60;}
  return error;
}
export async function upstream(config,path,{token,method='GET',body,prefer,fetcher=fetch}={}){
  const headers={apikey:config.key,Accept:'application/json'};
  if(token)headers.Authorization='Bearer '+token;
  if(body!==undefined)headers['Content-Type']='application/json';
  if(prefer)headers.Prefer=prefer;
  let r;try{r=await fetcher(config.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)})}catch{throw new DomainError('CLOUD_UNAVAILABLE','Cloud service is temporarily unavailable. Local decks are unchanged.',503)}
  let data=null;try{data=await r.json()}catch{}
  if(!r.ok)throw cloudError(path,r,data);
  return data;
}
