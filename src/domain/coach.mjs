import {DomainError,PLAYSTYLES} from './engine.mjs';
import {validWorkshop,strategyForWorkshop,analyzeWorkshop} from './workshop.mjs';
import {cardForms,normalizeAdvanced,validateAdvancedDeck} from './advanced-deck.mjs';

export const COACH_VERSION='coach-2026-12-v1';
const tag=(c,t)=>c.tags?.includes(t);
const named=(c,...names)=>names.includes(c.name);
const reviewed=c=>c.strategyAvailable!==false&&!c.variableCost&&Number.isInteger(c.cost);
const troop=c=>c.role!=='Spell';
const defensiveBuilding=c=>c.role==='Defense'&&tag(c,'building');
const persistentAir=c=>troop(c)&&c.air&&c.cost>=2&&!named(c,'Heal Spirit','Fire Spirit','Electro Spirit','Ice Spirit');
const smallClear=c=>c.role==='Spell'&&named(c,'The Log','Zap','Barbarian Barrel','Arrows','Giant Snowball','Royal Delivery');
const tankStop=c=>troop(c)&&tag(c,'anti-tank');
const areaTroop=c=>troop(c)&&tag(c,'area')&&!tag(c,'cycle')&&c.cost>=2;
const reset=c=>tag(c,'reset')||named(c,'Zap','Electro Spirit','Lightning');
const buildingRemoval=c=>c.role==='Spell'&&(tag(c,'building-removal')||named(c,'Fireball','Poison','Rocket'));
const cheapDefense=c=>troop(c)&&c.cost<=3&&c.role!=='Win condition'&&!named(c,'Heal Spirit');
const win=c=>c.role==='Win condition';
const rules=[
 ['win','Tower pressure',1,win,'Choose a reliable way to damage towers.'],
 ['air','Sustained anti-air',2,persistentAir,'Add a sustained troop or building that targets air; spirits and spells alone are temporary answers.'],
 ['tank','Heavy-unit defense',1,tankStop,'Add a dedicated high-health-unit answer; a distraction building alone is not a tank killer.'],
 ['airTank','Heavy-air defense',1,c=>persistentAir(c)&&tankStop(c),'Consider a dedicated sustained anti-air threat against high-health flying targets.'],
 ['building','Distraction building',1,defensiveBuilding,'Consider a defensive building to pull building-targeting attackers.'],
 ['swarm','Swarm clearing',2,c=>areaTroop(c)||smallClear(c),'Combine repeatable splash and/or an inexpensive clearing spell.'],
 ['small','Cheap clearing spell',1,smallClear,'A cheap clearing spell can preserve elixir against bait.'],
 ['reset','Reset / interruption',1,reset,'A reset can interrupt some ramping or charging attacks.'],
 ['removal','Building removal',1,buildingRemoval,'A removal spell can create openings against defensive buildings.'],
 ['cheap','Cheap defensive responses',2,cheapDefense,'Keep affordable troop or building responses in hand.'],
];
export const MATCHUPS=Object.freeze([
 {id:'air',name:'Air beatdown',threat:'Sustained flying pushes',needs:['air','airTank','swarm'],plan:'Keep sustained anti-air available and avoid giving the opponent one spell target for all your air defenders.'},
 {id:'tank',name:'Ground beatdown',threat:'High-health tanks with support',needs:['tank','building','swarm'],plan:'Separate tank defense from support clearing; avoid committing all your elixir before the push reaches your side.'},
 {id:'cycle',name:'Fast cycle',threat:'Repeated building-targeting pressure',needs:['building','cheap','win'],plan:'Track their main attacker and keep an affordable response. Pressure when their preferred counter is out of cycle.'},
 {id:'bait',name:'Spell bait',threat:'Multiple cheap swarm threats',needs:['small','swarm','cheap'],plan:'Reserve your cheap clearing spell for the important threat and use troops for the other bait cards.'},
 {id:'siege',name:'Siege / control',threat:'Stationary pressure and defensive buildings',needs:['removal','win','cheap'],plan:'Contest the siege placement, avoid overcommitting into defensive buildings, and look for counterpressure windows.'},
 {id:'bridge',name:'Bridge pressure',threat:'Fast split-lane or charging attacks',needs:['cheap','tank','reset'],plan:'Keep elixir available for the opposite lane, and use interruption when it fits the actual charging threat.'}
]);
export const COACH_STYLES=['aggressive',...PLAYSTYLES];
function coverage(cards){return rules.map(([id,label,target,predicate,tip])=>{const answers=cards.filter(predicate).map(c=>({id:c.id,name:c.name}));return {id,label,target,answers,status:answers.length>=target?'covered':answers.length?'limited':'missing',tip}})}
const deficit=(r)=>Math.max(0,r.target-r.answers.length);
function matchups(rows){return MATCHUPS.map(m=>{const checks=m.needs.map(id=>rows.find(r=>r.id===id));const gaps=checks.filter(r=>deficit(r)>0);return {...m,status:gaps.length===0?'prepared':gaps.some(r=>r.status==='missing')?'exposed':'limited',checks:checks.map(r=>({label:r.label,status:r.status,answers:r.answers})),gaps:gaps.map(r=>r.label)}})}
function synergies(cs){
 const out=[];const pair=(a,b,label,reason)=>{if(a&&b&&a.id!==b.id&&!out.some(p=>p.label===label&&p.cards.some(c=>c.id===a.id)&&p.cards.some(c=>c.id===b.id)))out.push({label,reason,cards:[a,b].map(c=>({id:c.id,name:c.name}))})};
 const find=(...names)=>cs.find(c=>named(c,...names));
 pair(find('Miner'),find('Poison'),'Chip and area denial','Pressure a tower while Poison contests defenders and space.');
 pair(find('Hog Rider','Royal Hogs'),find('Earthquake'),'Building-targeting pressure','Earthquake can punish defensive building placements that stop the attacker.');
 pair(find('Graveyard'),find('Poison'),'Graveyard support','Area denial can protect skeleton pressure from grouped defenders.');
 pair(find('Balloon'),find('Freeze'),'Timing-based pressure','Freeze can create a short attack window; reserve enough elixir to defend afterward.');
 const tornado=find('Tornado');for(const c of cs.filter(areaTroop))pair(tornado,c,'Grouping and splash','Grouping enemies can increase the value of repeatable area damage.');
 for(const a of cs.filter(c=>win(c)&&tag(c,'tank')))for(const b of cs.filter(c=>c.role==='Support'&&(tag(c,'ranged')||persistentAir(c))))pair(a,b,'Tank and support','The tank can absorb attention while support troops respond to defenders.');
 const bait=cs.filter(c=>tag(c,'bait'));for(let i=0;i<bait.length;i++)for(let j=i+1;j<bait.length;j++)pair(bait[i],bait[j],'Spell bait','These threats may compete for the same defensive spells; stagger them rather than grouping.');
 return out.slice(0,10);
}
function selectCards(ids,cards){if(!validWorkshop(ids,cards))throw new DomainError('INVALID_DECK','Choose at most eight distinct known battle cards.');return ids.map(id=>cards.find(c=>c.id===id))}
function formReason(c,form){
 if(form==='evolution'&&named(c,'Archer Queen'))return 'A central ranged threat; this Evolution uses two special allowances.';
 if(form==='hero')return win(c)?'A Hero activation on your main attacker may create a pressure window; budget ability elixir.':c.role==='Defense'?'Use the Hero activation for defensive or counterpush timing; reserve ability elixir.':'Plan activation around your main attack or defense; ability value is situational.';
 return win(c)?'Prioritize the Evolution on your primary tower-pressure card.':defensiveBuilding(c)||tankStop(c)||persistentAir(c)?'An Evolution on a recurring defender may support repeated defensive cycles.':'Use this Evolution when the base card is central to your rotation.';
}
export function recommendForms(ids,cards,towers,advanced){
 const chosen=selectCards(ids,cards),state=normalizeAdvanced(advanced,ids);
 const current=validateAdvancedDeck(ids,cards,towers,advanced,{complete:false});
 if(!current.valid||ids.length!==8)return [];
 const result=[];
 for(const c of chosen.filter(reviewed)){
  if(state.forms[c.id])continue;
  const caps=cardForms(c);
  for(const form of ['evolution','hero'])if(caps[form]){
   const next={...state,forms:{...state.forms,[c.id]:form}};
   const check=validateAdvancedDeck(ids,cards,towers,next);
   if(check.valid)result.push({id:c.id,name:c.name,form,reason:formReason(c,form),advanced:next,priority:win(c)?3:defensiveBuilding(c)||tankStop(c)||persistentAir(c)?2:1});
  }
 }
 return result.sort((a,b)=>b.priority-a.priority||a.name.localeCompare(b.name)||a.form.localeCompare(b.form)).slice(0,6).map(({priority,...r})=>r);
}
export function coachReport(ids,cards,towers=[],advanced){
 const selected=selectCards(ids,cards),known=selected.filter(reviewed),unknown=selected.filter(c=>!reviewed(c)),rows=coverage(known),analysis=analyzeWorkshop(ids,cards);
 const attackers=known.filter(win),plan=attackers.length?'Build pressure around '+attackers.map(c=>c.name).join(' / ')+'. Reuse your listed defensive answers before committing to another attack.':'Choose a primary tower-pressure card before building the rest of the lineup.';
 return {version:COACH_VERSION,complete:ids.length===8,reviewedCount:known.length,unknown:unknown.map(c=>c.name),analysis,coverage:rows,synergies:synergies(known),matchups:matchups(rows),plan,forms:recommendForms(ids,cards,towers,advanced),limitations:['Coverage is an editorial checklist, not a matchup prediction or win probability.','Missing answers mean no reviewed matching base-card role; opponents, levels, towers and special abilities are not simulated.','Form recommendations are individually slot-legal and qualitative; applying one may change the remaining options.']};
}
export function coachSwaps(ids,cards,towers=[],advanced,{focus='all',locked=[],limit=3}={}){
 const selected=selectCards(ids,cards);if(ids.length!==8||!selected.every(reviewed))throw new DomainError('COACH_REQUIRES_REVIEWED_DECK','Complete a deck of eight reviewed fixed-cost cards for replacement recommendations.');
 if(!Array.isArray(locked)||new Set(locked).size!==locked.length||locked.some(id=>!ids.includes(id))||!Number.isInteger(limit)||limit<0||limit>10)throw new DomainError('INVALID_CONSTRAINT','Choose valid locked cards and a limit from 0 to 10.');
 if(focus!=='all'&&!MATCHUPS.some(m=>m.id===focus))throw new DomainError('INVALID_FOCUS','Choose a supported matchup.');
 const state=normalizeAdvanced(advanced,ids),before=coverage(selected),engine=strategyForWorkshop(cards),style=engine.inferPlaystyle(ids),base=engine.analyzeDeck(ids,{playstyle:style});
 const check=validateAdvancedDeck(ids,cards,towers,advanced);
 if(!check.valid)throw new DomainError('INVALID_ADVANCED_DECK',check.errors[0].message);
 const relevant=focus==='all'?['win','air','tank','swarm','small','cheap']:MATCHUPS.find(m=>m.id===focus).needs;
 const output=[];
 for(const old of selected){
  if(locked.includes(old.id)||state.forms[old.id])continue;
  for(const add of cards.filter(c=>reviewed(c)&&!ids.includes(c.id))){
   const next=ids.map(id=>id===old.id?add.id:id),nextState=normalizeAdvanced(state,next);
   if(!validateAdvancedDeck(next,cards,towers,nextState).valid)continue;
   const after=coverage(selected.map(c=>c.id===old.id?add:c));
   if(before[0].status==='covered'&&after[0].status!=='covered')continue;
   const gains=after.filter((r,i)=>deficit(r)<deficit(before[i])).map(r=>r.label),losses=after.filter((r,i)=>deficit(r)>deficit(before[i])).map(r=>r.label);
   const focusGain=after.reduce((sum,r,i)=>sum+(relevant.includes(r.id)?deficit(before[i])-deficit(r):0),0);
   if(focusGain<=0)continue;
   const analysis=engine.analyzeDeck(next,{playstyle:style}),scoreDelta=analysis.score-base.score,elixirDelta=Number((analysis.averageElixir-base.averageElixir).toFixed(2));
   output.push({removed:old.id,added:add.id,removedName:old.name,addedName:add.name,ids:next,advanced:nextState,gains,losses,scoreDelta,elixirDelta,rank:focusGain*30+gains.length*5-losses.length*12+scoreDelta-Math.abs(elixirDelta)*4});
  }
 }
 return output.sort((a,b)=>b.rank-a.rank||a.addedName.localeCompare(b.addedName)||a.removedName.localeCompare(b.removedName)).slice(0,limit).map(({rank,...s})=>s);
}
export function coachGenerate(cards,towers=[],{style='aggressive',locked=[],excluded=[],preferredElixir,advanced}={}){
 if(!COACH_STYLES.includes(style))throw new DomainError('INVALID_STYLE','Choose a supported coach preference.');
 if(advanced!=null){const check=validateAdvancedDeck([],cards,towers,{...advanced,forms:{}},{complete:false});if(!check.valid)throw new DomainError('INVALID_ADVANCED_DECK',check.errors[0].message);}
 const lookup=new Map(cards.map(c=>[c.id,c]));
 const engine=strategyForWorkshop(cards),playstyle=style==='aggressive'?'cycle':style,state=normalizeAdvanced(advanced,[]);
 const candidates=engine.recommendDecks({playstyle,locked,excluded,preferredElixir,candidateAllowed:ids=>validateAdvancedDeck(ids,cards,towers,state,{complete:false}).valid,rankBonus:ids=>{
  const cs=ids.map(id=>lookup.get(id));
  const cov=coverage(cs);
  const basics=cov.filter(r=>['win','air','tank','swarm','cheap'].includes(r.id)).reduce((s,r)=>s+Math.min(r.target,r.answers.length),0);
  return basics*2+(style==='aggressive'?Math.min(2,cs.filter(c=>win(c)&&tag(c,'pressure')||win(c)&&c.cost<=4).length)*7:0);
 }});
 return candidates.map(d=>({ ...d,advanced:state,report:coachReport(d.ids,cards,towers,state),withinRange:!preferredElixir||(d.analysis.averageElixir>=preferredElixir.min&&d.analysis.averageElixir<=preferredElixir.max)}));
}
