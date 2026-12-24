import {CARDS,getCard} from './catalog.mjs';
import {createStrategyEngine,DomainError} from './engine.mjs';
import {strategyProfile} from './strategy-profiles.mjs';
import {officialIcons} from './card-art.mjs';

// Browser-side metadata, never a credential or a guessed strategy classification.
export function workshopCatalog(records=[]){
  const cards=new Map(CARDS.map(c=>[c.id,c]));
  if(!Array.isArray(records)||records.length>1000)return [...cards.values()];
  for(const r of records){
    if(r?.kind!=='battle-card'||!Number.isSafeInteger(r.id)||r.id<=0||typeof r.name!=='string'||!r.name.trim()||r.name.length>100)continue;
    const cost=Number.isInteger(r.elixirCost)&&r.elixirCost>=0&&r.elixirCost<=10?r.elixirCost:null;
    const known=getCard(r.editorialId);
    const officialMetadata={officialId:r.id,maxEvolutionLevel:r.maxEvolutionLevel??null,maxHeroLevel:r.maxHeroLevel??null,rarity:r.rarity??null,iconUrls:officialIcons(r.iconUrls)};
    if(known&&known.name.toLowerCase()===r.name.toLowerCase()&&known.cost===cost){cards.set(known.id,{...known,...officialMetadata,strategyAvailable:true});continue;}
    // A changed official cost must not inherit an obsolete strategy rating.
    const old=CARDS.find(c=>c.name.toLowerCase()===r.name.toLowerCase());
    const id=old?.id??'official-'+r.id;
    const profile=strategyProfile(r.name,cost);
    cards.set(id,{id,name:r.name,cost:profile?.variableCost?null:cost,role:profile?.role??'Unreviewed',air:profile?.air??false,tags:profile?.tags??[],variableCost:!!profile?.variableCost,g:r.name.split(/\s+/).map(x=>x[0]).join('').slice(0,2).toUpperCase(),a:'#4389c9',b:'#6352a9',strategyAvailable:!!profile,...officialMetadata});
  }
  return [...cards.values()];
}
export function validWorkshop(ids,cards,{complete=false}={}){
  const known=new Set(cards.map(c=>c.id));
  return Array.isArray(ids)&&ids.length<=8&&(!complete||ids.length===8)&&new Set(ids).size===ids.length&&ids.every(id=>known.has(id));
}
export function strategyForWorkshop(cards){return createStrategyEngine(cards.filter(c=>c.strategyAvailable!==false&&!c.variableCost&&Number.isInteger(c.cost)),{extended:true});}
export function analyzeWorkshop(ids,cards,options={}){
  if(!validWorkshop(ids,cards))throw new DomainError('INVALID_DECK','Deck contains an unknown or duplicated card.');
  const selected=ids.map(id=>cards.find(c=>c.id===id)),knownCost=selected.every(c=>Number.isInteger(c.cost));
  if(selected.every(c=>c.strategyAvailable!==false&&!c.variableCost&&Number.isInteger(c.cost)))return {...strategyForWorkshop(cards).analyzeDeck(ids,options),strategyAvailable:true,variableCost:false};
  const averageElixir=knownCost&&selected.length?selected.reduce((s,c)=>s+c.cost,0)/selected.length:null;
  const fourCardCycle=knownCost&&selected.length>=4?selected.map(c=>c.cost).sort((a,b)=>a-b).slice(0,4).reduce((a,b)=>a+b,0):null;
  const variable=selected.filter(c=>c.variableCost),unknown=selected.filter(c=>c.strategyAvailable===false);
  const fixed=selected.filter(c=>c.strategyAvailable!==false&&!c.variableCost&&Number.isInteger(c.cost));
  const partial=fixed.length?strategyForWorkshop(cards).analyzeDeck(fixed.map(c=>c.id),options).issues.filter(i=>!['INCOMPLETE','COST_FIT'].includes(i.code)).slice(0,5):[];
  return {complete:ids.length===8,strategyAvailable:false,variableCost:variable.length>0,score:null,dimensions:{},averageElixir,fourCardCycle,playstyle:null,issues:[...variable.map(c=>({code:'VARIABLE_COST',severity:'info',message:c.name==='Mirror'?'Mirror copies a previous card; its cost and tactical role depend on that card.':'Spirit Empress has ground and flying deployments at different costs. A single fixed-cost score would be misleading.'})),...unknown.map(c=>({code:'UNKNOWN_PROFILE',severity:'info',message:c.name+' has no verified tactical profile at its current API cost.'})),...partial.map(i=>({...i,message:'Reviewed fixed-cost cards only: '+i.message}))]};
}
export function importWorkshop(text,cards){
  if(typeof text!=='string'||text.length>1000)throw new DomainError('INVALID_IMPORT','Paste eight card names, up to 1,000 characters.');
  const names=text.trim().replace(/^[^:\n]{1,100}:\s*/,'').split(/[,;\n]+/).map(s=>s.trim()).filter(Boolean);
  const ids=names.map(n=>cards.find(c=>c.name.toLowerCase()===n.toLowerCase()||c.id===n.toLowerCase())?.id);
  if(!validWorkshop(ids,cards,{complete:true}))throw new DomainError('INVALID_IMPORT','Choose eight distinct cards from the available catalog.');
  return ids;
}
export function exportWorkshop(ids,name,cards){
  if(!validWorkshop(ids,cards,{complete:true}))throw new DomainError('INVALID_DECK','Choose eight distinct known cards.');
  return String(name).replace(/[\r\n:]/g,' ').slice(0,100)+': '+ids.map(id=>cards.find(c=>c.id===id).name).join(', ');
}
