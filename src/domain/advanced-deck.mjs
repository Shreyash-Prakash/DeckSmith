import {DomainError} from './engine.mjs';
import {validWorkshop} from './workshop.mjs';

export const ADVANCED_RULES_VERSION='december-2026-slots-v1';
export const MODES=Object.freeze({ranked:'Ranked',trophy:'Trophy Road',challenge:'Standard challenge',friendly:'Friendly battle / private tournament'});
export const DEFAULT_ADVANCED=Object.freeze({mode:'ranked',arena:10,forms:Object.freeze({}),towerId:null});
const evolutionNames=new Set('Witch|Mega Knight|Battle Ram|Lumberjack|Skeleton Barrel|Elite Barbarians|Firecracker|Furnace|Cannon|Baby Dragon|Goblin Barrel|Zap|Skeleton Army|Royal Hogs|Royal Ghost|Tesla|Valkyrie|Inferno Dragon|Mortar|Musketeer|Electro Dragon|Bats|Knight|Giant Snowball|Electro Giant|Wizard|Skeletons|Royal Recruits|Minion Horde|P.E.K.K.A|Executioner|Archers|Princess|Mirror|Goblin Drill|Dart Goblin|Goblin Cage|Royal Giant|Wall Breakers|Barbarians|Hunter|Goblin Giant|Giant|Bomber|Ice Spirit|Archer Queen'.toLowerCase().split('|'));
const heroNames=new Set('Knight|Giant|Mini P.E.K.K.A|Musketeer|Wizard|Ice Golem|Goblins|Mega Minion|Barbarian Barrel|Magic Archer|Balloon|Dark Prince|Bowler|Tombstone|Valkyrie|Berserker|Ice Wizard|Electro Wizard'.toLowerCase().split('|'));
const champions=new Set('Little Prince|Golden Knight|Skeleton King|Mighty Miner|Archer Queen|Goblinstein|Monk|Boss Bandit|Barbarian King'.toLowerCase().split('|'));
const lower=x=>typeof x==='string'?x.toLowerCase():'';
const hasOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
const positive=n=>Number.isSafeInteger(n)&&n>0;
export function cardForms(card){
 const name=lower(card?.name),champion=card?.rarity==='champion'||champions.has(name),official=positive(card?.officialId);
 // API positive level metadata is authoritative. Missing/null fields use the dated published roster;
 // explicit zero is respected. Unconnected editorial cards can still be planned using the dated roster.
 const evo=positive(card?.maxEvolutionLevel)||(card?.maxEvolutionLevel==null&&evolutionNames.has(name));
 const hero=!champion&&(positive(card?.maxHeroLevel)||(card?.maxHeroLevel==null&&heroNames.has(name)));
 return {champion,evolution:evo,hero,source:official?'API and dated roster':'Dated roster'};
}
export function towerOptions(records=[]){
 return Array.isArray(records)?records.filter(r=>r?.kind==='tower-troop'&&positive(r.id)&&typeof r.name==='string'&&r.name.trim()&&r.name.length<=100).map(r=>({id:r.id,name:r.name})):[];
}
export function normalizeAdvanced(value,ids=[]){
 const raw=value&&typeof value==='object'&&!Array.isArray(value)?value:{};
 const mode=hasOwn(MODES,raw.mode)?raw.mode:DEFAULT_ADVANCED.mode;
 const arena=Number.isInteger(raw.arena)&&raw.arena>=1&&raw.arena<=100?raw.arena:DEFAULT_ADVANCED.arena;
 const forms={};if(raw.forms&&typeof raw.forms==='object'&&!Array.isArray(raw.forms))for(const id of ids)if(typeof id==='string'&&hasOwn(raw.forms,id)&&['evolution','hero'].includes(raw.forms[id]))Object.defineProperty(forms,id,{value:raw.forms[id],enumerable:true,writable:true,configurable:true});
 return {mode,arena,forms,towerId:positive(raw.towerId)?raw.towerId:null};
}
export function defaultTower(towers){return towers.find(t=>lower(t.name)==='tower princess')?.id??null;}
export function slotPolicy(mode,arena){
 if(!hasOwn(MODES,mode))return null;
 const progression=mode==='trophy'||mode==='friendly';
 return progression?['evolution','hero','wild'].filter((_,i)=>arena>=[3,5,10][i]):['evolution','hero','wild'];
}
export function validateAdvancedDeck(ids,cards,towers,raw,{complete=true}={}){
 const state=normalizeAdvanced(raw,Array.isArray(ids)?ids:[]),errors=[],warnings=[],assignments=[];
 const error=(code,message)=>errors.push({code,message});
 const warn=(code,message)=>warnings.push({code,message});
 if(!validWorkshop(ids,cards,{complete}))error('INVALID_BASE_DECK',complete?'Select eight distinct known battle cards.':'Select at most eight distinct known battle cards.');
 if(raw!=null&&(typeof raw!=='object'||Array.isArray(raw)))error('INVALID_CONFIGURATION','Invalid advanced deck configuration.');
 if(raw&&hasOwn(raw,'mode')&&!hasOwn(MODES,raw.mode))error('UNSUPPORTED_MODE','This mode is not supported by the published slot rules.');
 if(raw&&hasOwn(raw,'arena')&&(!Number.isInteger(raw.arena)||raw.arena<1||raw.arena>100))error('INVALID_ARENA','Enter a valid arena number.');
 if(raw&&hasOwn(raw,'towerId')&&raw.towerId!==null&&!positive(raw.towerId))error('INVALID_TOWER','Invalid tower troop ID.');
 if(raw?.forms!=null){if(typeof raw.forms!=='object'||Array.isArray(raw.forms))error('INVALID_FORMS','Invalid special form assignment.');else for(const [id,form] of Object.entries(raw.forms)){if(!Array.isArray(ids)||!ids.includes(id)||!['evolution','hero'].includes(form))error('INVALID_FORM','A form must belong to a selected card and be Evolution or Hero.');}}
 const slots=slotPolicy(state.mode,state.arena)??[],requests=[];
 for(const id of Array.isArray(ids)?ids:[]){const card=cards.find(c=>c.id===id);if(!card)continue;const caps=cardForms(card),form=hasOwn(state.forms,id)?state.forms[id]:null;
  if(form==='evolution'&&!caps.evolution)error('EVOLUTION_UNAVAILABLE',card.name+' has no confirmed Evolution.');
  if(form==='hero'&&!caps.hero)error('HERO_UNAVAILABLE',card.name+' has no confirmed Hero form.');
  if(form==='evolution'&&caps.evolution&&caps.champion&&lower(card.name)!=='archer queen')error('CHAMPION_EVOLUTION_UNSUPPORTED','This Champion Evolution has no reviewed slot rule.');
  if(form==='evolution'&&caps.evolution)requests.push({id,name:card.name,form,championEvolution:caps.champion});
  else if(caps.champion)requests.push({id,name:card.name,form:'champion'});
  else if(form==='hero'&&caps.hero)requests.push({id,name:card.name,form});
 }
 const queen=requests.find(r=>r.championEvolution);
 if(queen){if(slots.length!==3)error('CHAMPION_EVOLUTION_LOCKED','Evolved Archer Queen requires all three unlocked special slots.');
  assignments.push({...queen,slot:'champion-evolution'});const others=requests.filter(r=>r!==queen);
  if(others.length>1)error('CHAMPION_EVOLUTION_LIMIT','Evolved Archer Queen leaves room for only one other Evolution, Hero or Champion.');
  if(others.length)assignments.push({...others[0],slot:'wild'});
 }else{
  const remaining=new Set(slots);
  for(const r of requests){const preferred=r.form==='evolution'?'evolution':'hero',slot=remaining.has(preferred)?preferred:remaining.has('wild')?'wild':null;
   if(slot){remaining.delete(slot);assignments.push({...r,slot})}else error('SPECIAL_SLOT_LIMIT',r.name+' cannot fit an available '+(r.form==='evolution'?'Evolution':'Hero/Champion')+' or Wild slot.');
  }
 }
 const towerId=state.towerId??defaultTower(towers);
 const tower=towers.find(t=>t.id===towerId)??null;
 if(!tower&&state.towerId!==null)error('TOWER_UNAVAILABLE','The chosen tower troop is absent from the official catalog.');
 if(!tower)warn('TOWER_UNVERIFIED','Connect to Game Data to choose and verify a tower troop.');
 if(tower&&(state.mode==='trophy'||state.mode==='friendly')){const min={'tower princess':1,'cannoneer':8,'dagger duchess':11,'royal chef':13}[lower(tower.name)];if(min&&state.arena<min)error('TOWER_LOCKED',tower.name+' is listed as unlocking at Arena '+min+'.');}
 warn('OWNERSHIP_UNVERIFIED','Slot rules only; individual card ownership, unlocks, levels and event-specific bans are not verified.');
 return {valid:errors.length===0,complete:validWorkshop(ids,cards,{complete:true}),version:ADVANCED_RULES_VERSION,state,slots,assignments,tower,errors,warnings};
}
export function gameDeckLink(ids,cards){
 if(!validWorkshop(ids,cards,{complete:true}))throw new DomainError('INVALID_DECK','Choose eight distinct battle cards.');
 const officialIds=ids.map(id=>cards.find(c=>c.id===id)?.officialId);
 if(!officialIds.every(positive)||new Set(officialIds).size!==8)throw new DomainError('GAME_LINK_UNAVAILABLE','Load the official catalog before creating a game link.');
 return 'https://link.clashroyale.com/deck/en?deck='+officialIds.join(';');
}
export function importGameDeckLink(text,cards){
 if(typeof text!=='string'||text.length>2000)throw new DomainError('INVALID_GAME_LINK','Enter an official Clash Royale deck link.');
 let u;try{u=new URL(text.trim())}catch{throw new DomainError('INVALID_GAME_LINK','Enter an official Clash Royale deck link.');}
 const val=u.searchParams.getAll('deck');
 if(u.protocol!=='https:'||u.hostname!=='link.clashroyale.com'||u.port||u.username||u.password||!/^\/deck(?:\/[a-z]{2}(?:-[a-z]{2})?)?\/?$/i.test(u.pathname)||val.length!==1||!/^\d{1,15}(;\d{1,15}){7}$/.test(val[0]))throw new DomainError('INVALID_GAME_LINK','Expected an official eight-card link from link.clashroyale.com.');
 const ids=val[0].split(';').map(n=>cards.find(c=>c.officialId===Number(n))?.id);
 if(!validWorkshop(ids,cards,{complete:true}))throw new DomainError('INVALID_GAME_LINK','The link contains duplicate or unavailable battle cards. Load the official catalog first.');
 return ids;
}
export function towerTactics(tower){
 const notes={'tower princess':'Steady, general-purpose defense. Useful when your deck has no strong preference for a specialized tower.','cannoneer':'Heavy single-target shots; include cheap swarm-clearing responses to compensate for its slower cadence.','dagger duchess':'Front-loaded damage can answer short pushes; retain troop defense for prolonged pressure.','royal chef':'Troop level support may benefit durable pushes; cover fast pressure with reliable defensive cards.'};
 return notes[lower(tower?.name)]??'Tactical interaction not reviewed.';
}
