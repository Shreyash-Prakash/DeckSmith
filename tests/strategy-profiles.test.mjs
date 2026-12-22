import test from 'node:test';
import assert from 'node:assert/strict';
import {STRATEGY_PROFILES,STRATEGY_PROFILE_COUNT,strategyProfile} from '../src/domain/strategy-profiles.mjs';
import {workshopCatalog,analyzeWorkshop,strategyForWorkshop,validWorkshop} from '../src/domain/workshop.mjs';
import {normalizeGameCatalog} from '../src/server/clash-royale.mjs';
const records=STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??(p.name==='Mirror'?1:6)}));
const normalized=normalizeGameCatalog({items:records,supportItems:[{id:123,name:'Tower Fixture'}]});
const cards=workshopCatalog(normalized.cards);
const id=name=>cards.find(c=>c.name===name).id;
test('all 124 published profile names classify, with 122 fixed-cost and two conditional profiles',()=>{
 assert.equal(STRATEGY_PROFILE_COUNT,124);assert.equal(cards.length,124);assert.equal(normalized.profiledCount,124);assert.equal(normalized.analyzableCount,122);assert.equal(normalized.variableCostCount,2);assert.equal(strategyProfile('Unknown card',3),null);assert.equal(strategyProfile('Balloon',4),null);
});
test('newly supported deck gets score, coverage and synergy explanations',()=>{
 const ids=['Balloon','Lumberjack','Freeze','Bowler','Baby Dragon','Tornado','Inferno Dragon','Barbarian Barrel'].map(id);
 const result=analyzeWorkshop(ids,cards);assert.equal(result.strategyAvailable,true);assert(Number.isFinite(result.score));assert(result.issues.some(x=>x.code==='TORNADO_SYNERGY'));assert(result.averageElixir>0);
});
test('full catalog suggestions respect locks and exclusions and produce valid improvements',()=>{
 const engine=strategyForWorkshop(cards); const ids=['Royal Giant','Minion Horde','Minions','Skeleton Army','Goblins','Bats','Barbarians','Skeletons'].map(id);
 const swaps=engine.suggestSwaps(ids,{locked:[ids[0]],excluded:[id('Fireball')],limit:4});assert(swaps.length>0);for(const s of swaps){assert(s.ids.includes(ids[0]));assert(!s.ids.includes(id('Fireball')));assert(validWorkshop(s.ids,cards,{complete:true}));assert(s.scoreDelta>0)}
});
test('full catalog coach includes constrained new cards and excludes variable costs',()=>{
 const engine=strategyForWorkshop(cards),locked=[id('Royal Giant'),id('Fisherman')];const results=engine.recommendDecks({playstyle:'control',locked,excluded:[id('Rocket')]});assert(results.length>0);for(const d of results){assert(locked.every(x=>d.ids.includes(x)));assert(!d.ids.includes(id('Rocket')));assert(!d.ids.includes(id('Mirror')));assert(!d.ids.includes(id('Spirit Empress')));assert.equal(d.ids.length,8);assert(Number.isFinite(d.analysis.score))}
});
test('variable-cost lineup has qualitative guidance but no invented elixir or strategy score',()=>{
 const ids=['Mirror','Spirit Empress','Knight','Fireball','Hog Rider','Skeletons','Cannon','Zap'].map(id),r=analyzeWorkshop(ids,cards);assert.equal(r.complete,true);assert.equal(r.variableCost,true);assert.equal(r.score,null);assert.equal(r.averageElixir,null);assert.equal(r.issues.filter(i=>i.code==='VARIABLE_COST').length,2);assert(r.issues.some(i=>i.message.startsWith('Reviewed fixed-cost cards only')));
});
