import {MATCHUPS,coachReport} from './coach.mjs';
import {validWorkshop} from './workshop.mjs';
export const BATTLE_ANALYTICS_VERSION='recent-battles-v1';
export const MIN_LOSS_SIGNAL=2;
export const deckKey=deck=>deck.map(c=>c.id).sort((a,b)=>a-b).join(',');
export function mapBattleDeck(deck,cards){
 const ids=deck.map(c=>cards.find(x=>x.officialId===c.id)?.id);
 return validWorkshop(ids,cards,{complete:true})?ids:null;
}
const tally=()=>({games:0,wins:0,losses:0,draws:0});
function count(row,result){row.games++;if(result==='win')row.wins++;else if(result==='loss')row.losses++;else if(result==='draw')row.draws++}
const finalize=row=>({...row,winRate:row.games?row.wins/row.games:null});
function ranked(map){return [...map.values()].map(finalize).sort((a,b)=>b.games-a.games||b.wins-a.wins||String(a.key).localeCompare(String(b.key)))}
function groupDeck(map,deck,result){const key=deckKey(deck);if(!map.has(key))map.set(key,{key,deck,...tally()});count(map.get(key),result)}
function groupCard(map,c,result){if(!map.has(c.id))map.set(c.id,{key:c.id,name:c.name,...tally()});count(map.get(c.id),result)}
function pressureTags(deck,cards){
 const cs=deck.map(c=>cards.find(x=>x.officialId===c.id));
 // Explicit observed deck signals, not a trained archetype classifier. Multiple can coexist.
 const names=deck.map(c=>c.name.toLowerCase()),has=(...list)=>list.some(n=>names.includes(n));
 const signals=[];
 if(has('lava hound','balloon'))signals.push('air');
 if(has('golem','giant','goblin giant','electro giant','elixir golem'))signals.push('tank');
 if(has('goblin barrel','skeleton barrel','goblin drill')&&cs.filter(c=>c?.tags?.includes('bait')).length>=2)signals.push('bait');
 if(has('x-bow','mortar'))signals.push('siege');
 if(has('battle ram','ram rider','bandit','elite barbarians','royal ghost')&&cs.filter(c=>c?.tags?.includes('pressure')||c?.tags?.includes('charge')).length>=2)signals.push('bridge');
 if(cs.every(c=>c&&Number.isInteger(c.cost))&&cs.reduce((s,c)=>s+c.cost,0)/8<=3.5&&has('hog rider','royal hogs','wall breakers','battle ram'))signals.push('cycle');
 return signals;
}
export function summarizeBattleLog(log,cards,{mode=null,deck=null}={}){
 const all=log.matches,modeMap=new Map();
 for(const m of all){if(!modeMap.has(m.modeKey))modeMap.set(m.modeKey,{key:m.modeKey,label:m.mode+' / '+m.type,games:0});modeMap.get(m.modeKey).games++}
 const scoped=all.filter(m=>mode===null||m.modeKey===mode);
 const decks=new Map();for(const m of scoped)groupDeck(decks,m.deck,m.result);
 const rows=scoped.filter(m=>deck===null||deckKey(m.deck)===deck);
 const summary=tally(),opponentDecks=new Map(),opponentCards=new Map(),signals=new Map(),ownCards=new Map();
 for(const m of rows){
  count(summary,m.result);groupDeck(opponentDecks,m.opponentDeck,m.result);
  for(const c of m.opponentDeck)groupCard(opponentCards,c,m.result);
  for(const c of m.deck)groupCard(ownCards,c,m.result);
  for(const id of pressureTags(m.opponentDeck,cards)){const match=MATCHUPS.find(x=>x.id===id);if(!signals.has(id))signals.set(id,{key:id,name:match.name,...tally()});count(signals.get(id),m.result)}
 }
 const pressure=ranked(signals).sort((a,b)=>b.losses-a.losses||b.games-a.games||a.key.localeCompare(b.key));
 const chosen=decks.get(deck??'');
 const target=mode!==null&&deck!==null&&chosen?pressure.find(s=>s.losses>=MIN_LOSS_SIGNAL)??null:null;
 const ids=chosen?mapBattleDeck(chosen.deck,cards):null;
 const report=ids?coachReport(ids,cards,[],undefined):null;
 const focus=target?report?.matchups.find(m=>m.id===target.key):null;
 const guidance=target&&focus?{focus:target.key,name:target.name,losses:target.losses,games:target.games,gaps:focus.gaps,plan:focus.plan,ids}:null;
 return {version:BATTLE_ANALYTICS_VERSION,summary:finalize(summary),modes:[...modeMap.values()].sort((a,b)=>b.games-a.games||a.label.localeCompare(b.label)),decks:ranked(decks),opponentDecks:ranked(opponentDecks),opponentCards:ranked(opponentCards),ownCards:ranked(ownCards),pressure,guidance,rows,mode,deck};
}
