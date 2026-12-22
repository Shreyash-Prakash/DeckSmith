import { CARDS, getCard, CATALOG_VERSION, RULES_VERSION, ANALYZER_VERSION } from './catalog.mjs';

export const PLAYSTYLES = ['any','cycle','control','beatdown','bait','balanced'];
const ranges = {any:[2.7,4.4],cycle:[2.3,3.4],control:[2.8,3.8],beatdown:[3.7,4.8],bait:[2.7,3.8],balanced:[3,3.8]};
const keys = ['synergy','defense','utility','cycle','flexibility'];
const weights = [.25,.25,.20,.15,.15];
const clamp = n => Math.max(0,Math.min(100,n));
export class DomainError extends Error {
  constructor(code,message,status=422){super(message);this.name='DomainError';this.code=code;this.status=status}
}
export function createStrategyEngine(catalog=CARDS,{extended=false}={}){
const CARDS=catalog;
const lookup=new Map(CARDS.map(c=>[c.id,c]));
const getCard=id=>lookup.get(id);
const standardChampionLimit=ids=>!extended||ids.filter(id=>getCard(id)?.tags?.includes('champion')||getCard(id)?.rarity==='champion').length<=2;
function validateDeck(ids,{complete=false}={}){
  if(!Array.isArray(ids)) return {valid:false,complete:false,errors:['Card IDs must be an array.']};
  const errors=[];
  if(ids.length>8)errors.push('A deck can contain at most eight cards.');
  if(new Set(ids).size!==ids.length)errors.push('Each base card can appear only once.');
  if(ids.some(id=>typeof id!=='string'||!getCard(id)))errors.push('Unknown card in the preview catalog.');
  if(complete&&ids.length!==8)errors.push('Choose exactly eight cards.');
  return {valid:errors.length===0,complete:errors.length===0&&ids.length===8,errors};
}
function failIfInvalid(ids,options){const v=validateDeck(ids,options);if(!v.valid)throw new DomainError('INVALID_DECK',v.errors.join(' '));return v}
function checkStyle(style){if(!PLAYSTYLES.includes(style))throw new DomainError('INVALID_STYLE','Choose a supported playstyle.');return style}
function inferPlaystyle(ids){
  const cs=ids.map(getCard),avg=cs.length?cs.reduce((s,c)=>s+c.cost,0)/cs.length:0;
  if(cs.some(c=>c.role==='Win condition'&&c.tags.includes('tank'))&&avg>=3.5)return 'beatdown';
  if(cs.some(c=>c.role==='Win condition'&&c.tags.includes('bait'))&&cs.filter(c=>c.tags.includes('bait')).length>=2)return 'bait';
  if(cs.some(c=>c.tags.includes('siege')||c.name==='Miner')&&cs.some(c=>c.tags.includes('building')))return 'control';
  if(avg&&avg<3.4)return 'cycle';
  return 'balanced';
}
function analyzeDeck(ids,{playstyle='any'}={}){
  const validation=failIfInvalid(ids);checkStyle(playstyle);
  const cs=ids.map(getCard),n=cs.length;
  const average=n?cs.reduce((s,c)=>s+c.cost,0)/n:null;
  const fourCycle=n>=4?[...cs].sort((a,b)=>a.cost-b.cost).slice(0,4).reduce((s,c)=>s+c.cost,0):null;
  const role=r=>cs.filter(c=>c.role===r);
  const win=role('Win condition'),def=role('Defense'),spells=role('Spell');
  const air=cs.filter(c=>c.air&&c.role!=='Spell'),area=cs.filter(c=>c.tags.includes('area')&&c.role!=='Spell');
  const damage=spells.filter(c=>c.tags.includes('damage')),utility=spells.filter(c=>c.tags.includes('utility'));
  const support=role('Support'),antiTank=cs.filter(c=>c.tags.includes('anti-tank')||c.tags.includes('building'));
  const actualStyle=playstyle==='any'?inferPlaystyle(ids):playstyle;
  const [lo,hi]=ranges[actualStyle], deviation=average===null?0:Math.max(lo-average,0,average-hi);
  const compatible=extended&&((win.some(c=>c.tags.includes('tank'))&&support.some(c=>c.air||c.tags.includes('ranged')))||(win.some(c=>c.tags.includes('bait'))&&cs.filter(c=>c.tags.includes('bait')).length>=2)||(cs.some(c=>c.name==='Tornado')&&area.length));
  const synergy=clamp((win.length?60:0)+Math.min(20,support.length*10)+Math.min(20,def.length*5)-Math.max(0,win.length-2)*10+(compatible?8:0));
  const defense=clamp(Math.min(34,def.length*17)+Math.min(30,air.length*15)+Math.min(18,antiTank.length*18)+Math.min(18,area.length*18)-(extended&&cs.filter(c=>c.tags.includes('swarm')).length>=3?7:0));
  const spellUtility=clamp(Math.min(55,spells.length*28)+(damage.length?22:0)+(utility.length?23:0)-Math.max(0,spells.length-3)*12);
  const costFit=average===null?0:clamp(100-deviation*40);
  const flexibility=clamp(Math.min(40,new Set(cs.map(c=>c.role)).size*10)+Math.min(24,air.length*12)+Math.min(18,area.length*18)+Math.min(18,antiTank.length*18));
  const raw=[synergy,defense,spellUtility,costFit,flexibility];
  const score=validation.complete?Math.round(raw.reduce((s,v,i)=>s+v*weights[i],0)):null;
  const issues=[];
  const add=(code,severity,message,evidence=[])=>issues.push({code,severity,message,evidence});
  if(!validation.complete)add('INCOMPLETE','info','Select eight valid cards to unlock a complete assessment.');
  if(!win.length)add('NO_WIN_CONDITION','warn','Add a clear tower-pressure plan.');else add('WIN_PLAN','good','A clear tower-pressure option is present.',win.map(c=>c.id));
  if(air.length<2)add('AIR_COVERAGE','warn','Consider another troop or building that can respond to air threats.',air.map(c=>c.id));else add('AIR_COVERAGE','good','Multiple independent air responses are present.',air.map(c=>c.id));
  if(!area.length)add('AREA_COVERAGE','warn','Consider non-spell area damage to address groups of troops.');
  if(!antiTank.length)add('HEAVY_THREATS','warn','Consider an anti-tank or building response.');
  if(spells.length<2)add('SPELL_COVERAGE','info','Consider whether a second spell offers useful flexibility.',spells.map(c=>c.id));
  if(extended){
    const reset=cs.filter(c=>c.tags.includes('reset')||c.name==='Zap'||c.name==='Electro Spirit');
    const buildingRemoval=cs.filter(c=>c.tags.includes('building-removal')||['Fireball','Poison','Rocket'].includes(c.name));
    const tanks=win.filter(c=>c.tags.includes('tank')), ranged=cs.filter(c=>c.tags.includes('ranged')||c.air&&c.role!=='Spell'&&c.role!=='Win condition');
    const bait=cs.filter(c=>c.tags.includes('bait')), swarm=cs.filter(c=>c.tags.includes('swarm'));
    if(win.some(c=>c.tags.includes('building-target'))&&!buildingRemoval.length&&!reset.length)add('BUILDING_COUNTER','info','Building-targeting pressure may be easier to stop without removal, reset or a second threat.');
    if(tanks.length&&ranged.length)add('TANK_SUPPORT','good','A tank can protect ranged or anti-air support on a push.',[...tanks,...ranged].map(c=>c.id));
    if(bait.length>=2)add('BAIT_SYNERGY','good','Multiple bait threats may compete for the same defensive spells.',bait.map(c=>c.id));
    if(swarm.length>=3)add('SWARM_VULNERABILITY','warn','Several swarm cards can be vulnerable to area damage and cheap spells.',swarm.map(c=>c.id));
    if(cs.some(c=>c.name==='Tornado')&&area.length)add('TORNADO_SYNERGY','good','Grouping opposing troops can improve the value of area damage.',area.map(c=>c.id));
    if(cs.some(c=>c.tags.includes('siege'))&&!def.length)add('SIEGE_SUPPORT','warn','Siege pressure needs defensive protection and affordable responses.');
    if(cs.filter(c=>c.cost>=5).length>=4)add('HEAVY_HAND','warn','Several expensive cards can make reactive defense difficult.');
    if(reset.length)add('RESET_COVERAGE','good','Reset options can interrupt some charging or ramping attacks.',reset.map(c=>c.id));
  }
  if(deviation>0.35)add('COST_FIT','warn','The average elixir is outside your selected style’s intended range.');
  return {valid:true,complete:validation.complete,score,scoreKind:'strategy-heuristic',dimensions:Object.fromEntries(keys.map((k,i)=>[k,Math.round(raw[i])])),averageElixir:average,fourCardCycle:fourCycle,playstyle:actualStyle,issues,roles:{winCondition:win.length,defense:def.length,airResponses:air.length,spells:spells.length},versions:{catalog:CATALOG_VERSION,rules:RULES_VERSION,analyzer:extended?'base-tactics-2026-12':ANALYZER_VERSION},limitations:['Editorial tactical metadata and heuristic score, not observed win probability.','Base-card preview only; special forms and live balance data are unverified.']};
}
function validatePool(list,field){if(!Array.isArray(list)||list.some(x=>!getCard(x))||new Set(list).size!==list.length)throw new DomainError('INVALID_CONSTRAINT',field+' must contain distinct known card IDs.');return list}
function compareDecks(a,b,{playstyle='any'}={}){
  failIfInvalid(a,{complete:true});failIfInvalid(b,{complete:true});
  const left=analyzeDeck(a,{playstyle}),right=analyzeDeck(b,{playstyle});
  return {left,right,shared:a.filter(x=>b.includes(x)),removed:a.filter(x=>!b.includes(x)),added:b.filter(x=>!a.includes(x)),scoreDelta:right.score-left.score,elixirDelta:Number((right.averageElixir-left.averageElixir).toFixed(2)),dimensionDeltas:Object.fromEntries(keys.map(k=>[k,right.dimensions[k]-left.dimensions[k]]))};
}
function suggestSwaps(ids,{locked=[],excluded=[],available=CARDS.map(c=>c.id),playstyle='any',limit=3,candidateAllowed=()=>true}={}){
  failIfInvalid(ids,{complete:true});validatePool(locked,'locked');validatePool(excluded,'excluded');validatePool(available,'available');checkStyle(playstyle);
  if(locked.some(x=>!ids.includes(x)||excluded.includes(x)))throw new DomainError('INVALID_CONSTRAINT','Locked cards must be in the current deck and not excluded.');
  if(!Number.isInteger(limit)||limit<0||limit>10)throw new DomainError('INVALID_CONSTRAINT','Swap limit must be an integer from 0 through 10.');
  const out=[];
  const eligible=available.filter(x=>!excluded.includes(x)&&!ids.includes(x));
  for(let i=0;i<ids.length;i++){if(locked.includes(ids[i]))continue;
    for(const add of eligible){const next=[...ids];next[i]=add;if(next.some(x=>excluded.includes(x)||!available.includes(x))||!standardChampionLimit(next)||!candidateAllowed(next))continue;const cmp=compareDecks(ids,next,{playstyle});if(cmp.scoreDelta>0)out.push({removed:ids[i],added:add,ids:next,scoreDelta:cmp.scoreDelta,elixirDelta:cmp.elixirDelta,analysis:cmp.right})}
  }
  return out.sort((a,b)=>b.scoreDelta-a.scoreDelta||Math.abs(a.elixirDelta)-Math.abs(b.elixirDelta)||a.added.localeCompare(b.added)).slice(0,Math.max(0,Math.min(10,limit)));
}
function recommendDecks({playstyle='any',locked=[],excluded=[],available=CARDS.map(c=>c.id),preferredElixir,candidateAllowed=()=>true,rankBonus=()=>0}={}){
  checkStyle(playstyle);validatePool(locked,'locked');validatePool(excluded,'excluded');validatePool(available,'available');
  if(!standardChampionLimit(locked)||!candidateAllowed(locked)||locked.length>8||locked.some(x=>excluded.includes(x)||!available.includes(x)))throw new DomainError('INVALID_CONSTRAINT','Locked cards conflict with the available or excluded pool.');
  if(preferredElixir!==undefined&&(!preferredElixir||!Number.isFinite(preferredElixir.min)||!Number.isFinite(preferredElixir.max)||preferredElixir.min<1||preferredElixir.max>10||preferredElixir.min>preferredElixir.max))throw new DomainError('INVALID_CONSTRAINT','Enter an increasing elixir range from 1 to 10.');
  const pool=available.filter(x=>!excluded.includes(x)).sort();
  if(pool.length<8)throw new DomainError('INSUFFICIENT_CARDS','At least eight eligible cards are required.');
  const target=preferredElixir?[preferredElixir.min,preferredElixir.max]:ranges[playstyle];
  const rank=ids=>{const a=analyzeDeck(ids,{playstyle}),avg=a.averageElixir??3.5;const deviation=Math.max(target[0]-avg,0,avg-target[1]);const potential=keys.reduce((s,k,i)=>s+a.dimensions[k]*weights[i],0);return potential-deviation*22+(ids.length===8&&a.playstyle===playstyle?2:0)+rankBonus(ids)};
  let beam=[{ids:[...locked].sort(),rank:0}];
  while(beam[0].ids.length<8){
    const next=new Map();
    for(const state of beam)for(const id of pool){if(state.ids.includes(id))continue;const ids=[...state.ids,id].sort(),key=ids.join('|');if(standardChampionLimit(ids)&&candidateAllowed(ids)&&!next.has(key))next.set(key,{ids,rank:rank(ids)})}
    if(!next.size)return [];
    beam=[...next.values()].sort((a,b)=>b.rank-a.rank||a.ids.join('|').localeCompare(b.ids.join('|'))).slice(0,extended?24:40);
  }
  const chosen=[];
  for(const state of beam){if(!validateDeck(state.ids,{complete:true}).valid)continue;if(chosen.some(d=>d.ids.filter(x=>state.ids.includes(x)).length>6))continue;chosen.push({ids:state.ids,analysis:analyzeDeck(state.ids,{playstyle}),preferenceFit:Math.round(clamp(state.rank))});if(chosen.length===3)break}
  return chosen;
}
return {validateDeck,inferPlaystyle,analyzeDeck,compareDecks,suggestSwaps,recommendDecks};
}
export const {validateDeck,inferPlaystyle,analyzeDeck,compareDecks,suggestSwaps,recommendDecks}=createStrategyEngine();
function failIfInvalid(ids,options){const v=validateDeck(ids,options);if(!v.valid)throw new DomainError('INVALID_DECK',v.errors.join(' '));return v}

export function importText(text){
  if(typeof text!=='string'||text.length>1000)throw new DomainError('INVALID_IMPORT','Paste a list of eight card names (up to 1,000 characters).');
  const names=text.trim().replace(/^[^:\n]{1,100}:\s*/,'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
  const ids=names.map(x=>CARDS.find(c=>c.name.toLowerCase()===x.toLowerCase()||c.id===x.toLowerCase())?.id);
  if(ids.some(x=>!x))throw new DomainError('INVALID_IMPORT','One or more names are not in the preview catalog.');
  failIfInvalid(ids,{complete:true});return ids;
}
export function exportText(ids,name='DeckSmith deck'){failIfInvalid(ids,{complete:true});return String(name).replace(/[\r\n:]/g,' ').slice(0,100)+': '+ids.map(x=>getCard(x).name).join(', ')}
