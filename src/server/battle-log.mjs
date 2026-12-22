import {DomainError} from '../domain/engine.mjs';

const safeText=(v,max=100)=>typeof v==='string'&&v.trim()&&v.trim().length<=max?v.trim():null;
const validTag=t=>typeof t==='string'&&/^#[0289PYLQGRJCUV]{3,15}$/.test(t);
const safeCrowns=n=>Number.isInteger(n)&&n>=0&&n<=3?n:null;
function battleDate(raw){
 if(typeof raw!=='string')return null;
 const m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(?:\.(\d{3}))?Z$/.exec(raw);
 if(!m)return null;
 const iso=m[1]+'-'+m[2]+'-'+m[3]+'T'+m[4]+':'+m[5]+':'+m[6]+'.'+(m[7]??'000')+'Z';
 const date=new Date(iso);return Number.isFinite(date.getTime())&&date.toISOString()===iso?iso:null;
}
function baseDeck(raw){
 if(!Array.isArray(raw)||raw.length!==8)return null;
 const cards=raw.map(c=>({id:c?.id,name:safeText(c?.name)}));
 if(cards.some(c=>!Number.isSafeInteger(c.id)||c.id<=0||!c.name)||new Set(cards.map(c=>c.id)).size!==8)return null;
 return cards;
}
// Only retain records with a single participant and a complete, distinct base deck on each side.
// Never forward opponent tags, profile details, or raw payload fields.
export function normalizeBattleLog(payload,requestedTag){
 if(!Array.isArray(payload)||payload.length>200)throw new DomainError('GAME_BAD_DATA','The official battle log has an unexpected shape.',502);
 const matches=[],seen=new Set(),excluded={nonStandard:0,malformed:0,duplicate:0};
 for(const item of payload){
  if(!item||!Array.isArray(item.team)||!Array.isArray(item.opponent)){excluded.malformed++;continue}
  const type=safeText(item.type),mode=safeText(item.gameMode?.name);
  if(item.team.length!==1||item.opponent.length!==1||/duel|boat|2v2|tutorial|training/i.test((type??'')+' '+(mode??''))){excluded.nonStandard++;continue}
  const a=item.team[0],b=item.opponent[0],time=battleDate(item.battleTime),deck=baseDeck(a?.cards),opponentDeck=baseDeck(b?.cards),crowns=safeCrowns(a?.crowns),opponentCrowns=safeCrowns(b?.crowns);
  const modeId=Number.isSafeInteger(item.gameMode?.id)&&item.gameMode.id>0?item.gameMode.id:null;
  if(a?.tag!==requestedTag||!validTag(b?.tag)||b.tag===requestedTag||!time||!deck||!opponentDeck||crowns===null||opponentCrowns===null||!type||(!mode&&!modeId)){excluded.malformed++;continue}
  const modeKey=JSON.stringify([type,modeId??mode]);
  const key=JSON.stringify([time,modeKey,b.tag]);if(seen.has(key)){excluded.duplicate++;continue}seen.add(key);
  matches.push({time,type,mode:mode??'Mode '+modeId,modeKey,deck,opponentDeck,crowns,opponentCrowns,result:crowns>opponentCrowns?'win':crowns<opponentCrowns?'loss':'draw'});
 }
 matches.sort((a,b)=>b.time.localeCompare(a.time));
 return {tag:requestedTag,receivedCount:payload.length,matches,excluded};
}
