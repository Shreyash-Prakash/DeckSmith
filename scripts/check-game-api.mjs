import {gameClient} from '../src/server/clash-royale.mjs';
import {workshopCatalog} from '../src/domain/workshop.mjs';
import {cardForms} from '../src/domain/advanced-deck.mjs';
try{
  const data=await gameClient.catalog();
  if(data.state==='stale'){console.error(data.warning);process.exitCode=1;}
  else console.log('Official Clash Royale API connection successful.');
  console.log('Battle cards: '+data.battleCardCount+' | Tower troops: '+data.towerTroopCount+' | Strategy-compatible: '+data.analyzableCount);
  console.log('Tactical profiles: '+data.profiledCount+' | Variable-cost profiles: '+data.variableCostCount);
  console.log('Official artwork: '+data.cards.filter(c=>c.iconUrls?.medium).length+'/'+data.cards.length+' base icons | '+data.cards.filter(c=>c.iconUrls?.evolutionMedium).length+' Evolution icons | '+data.cards.filter(c=>c.iconUrls?.heroMedium).length+' Hero icons');
  const missing=data.cards.filter(c=>c.kind==='battle-card'&&!c.strategyAvailable&&!c.variableCost);
  if(missing.length)console.log('Review needed: '+missing.map(c=>c.name+' ('+(c.elixirCost??'unknown cost')+')').join(', '));
  const currentIds=new Set(data.cards.filter(c=>c.kind==='battle-card').map(c=>c.id));
  const capabilities=workshopCatalog(data.cards).filter(c=>currentIds.has(c.officialId)).map(cardForms);
  console.log('Special-form eligibility (API + dated roster): '+capabilities.filter(c=>c.evolution).length+' Evolutions | '+capabilities.filter(c=>c.hero).length+' Heroes | '+capabilities.filter(c=>c.champion).length+' Champions');
  console.log('API positive form fields: '+data.cards.filter(c=>c.kind==='battle-card'&&c.maxEvolutionLevel>0).length+' Evolution | '+data.cards.filter(c=>c.kind==='battle-card'&&c.maxHeroLevel>0).length+' Hero');
  console.log('Source: '+data.source+' | Fetched '+data.fetchedAt);
}catch(e){console.error('API check failed: '+e.message);process.exitCode=1}
