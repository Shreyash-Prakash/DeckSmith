import test from 'node:test';
import assert from 'node:assert/strict';
import {EXAMPLES} from '../src/domain/catalog.mjs';
import {STRATEGY_PROFILES} from '../src/domain/strategy-profiles.mjs';
import {normalizeGameCatalog} from '../src/server/clash-royale.mjs';
import {workshopCatalog} from '../src/domain/workshop.mjs';
import {validateAdvancedDeck,towerOptions} from '../src/domain/advanced-deck.mjs';
import {coachReport,coachSwaps,coachGenerate,recommendForms} from '../src/domain/coach.mjs';
const fixture=normalizeGameCatalog({items:STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??1})),supportItems:[{id:159000000,name:'Tower Princess'}]});
const cards=workshopCatalog(fixture.cards),towers=towerOptions(fixture.cards);
const ids=(...names)=>names.map(n=>cards.find(c=>c.name===n).id);
const row=(report,id)=>report.coverage.find(r=>r.id===id);
test('coach distinguishes temporary air responses and defensive buildings from tank killers',()=>{
 const r=coachReport(ids('Hog Rider','Ice Spirit','Cannon','Fireball','The Log','Skeletons','Knight','Heal Spirit'),cards,towers);
 assert.equal(row(r,'air').status,'missing');assert.equal(row(r,'tank').status,'missing');assert.equal(row(r,'airTank').status,'missing');assert.equal(row(r,'building').status,'covered');assert.equal(row(r,'small').status,'covered');assert.equal(r.matchups.find(m=>m.id==='air').status,'exposed');
});
test('synergy evidence names actual selected cards; matchups have no win-rate claim',()=>{
 const deck=ids('Miner','Poison','Tornado','Executioner','Tesla','Knight','Skeletons','Zap'),r=coachReport(deck,cards,towers);
 assert(r.synergies.some(s=>s.label==='Chip and area denial'));assert(r.synergies.some(s=>s.label==='Grouping and splash'));
 assert(r.synergies.every(s=>s.cards.every(c=>deck.includes(c.id))));assert.equal(r.matchups.length,6);assert(r.matchups.every(m=>!('winRate' in m)));
});
test('partial and variable-cost reports do not invent capabilities',()=>{
 const r=coachReport(ids('Mirror','Hog Rider'),cards,towers);assert.equal(r.complete,false);assert.deepEqual(r.unknown,['Mirror']);assert.equal(r.reviewedCount,1);assert.equal(r.analysis.score,null);assert.equal(r.forms.length,0);
 assert.throws(()=>coachSwaps(ids('Mirror','Hog Rider'),cards,towers),{code:'COACH_REQUIRES_REVIEWED_DECK'});
});
test('targeted swaps improve air coverage and protect explicit locks and special forms',()=>{
 const deck=ids('Hog Rider','Ice Spirit','Cannon','Fireball','The Log','Skeletons','Knight','Heal Spirit'),advanced={forms:{knight:'hero'},mode:'ranked',arena:10};
 const swaps=coachSwaps(deck,cards,towers,advanced,{focus:'air',locked:['hog'],limit:5});assert(swaps.length>0);
 for(const s of swaps){assert(s.ids.includes('hog')&&s.ids.includes('knight'));assert(s.gains.includes('Sustained anti-air')||s.gains.includes('Heavy-air defense')||s.gains.includes('Swarm clearing'));assert(validateAdvancedDeck(s.ids,cards,towers,s.advanced).valid);assert.equal(s.advanced.forms.knight,'hero');assert(!s.losses.includes('Tower pressure'))}
 assert.throws(()=>coachSwaps(deck,cards,towers,advanced,{focus:'bad'}),{code:'INVALID_FOCUS'});
 assert.deepEqual(coachSwaps(deck,cards,towers,advanced,{locked:deck}),[]);
});
test('special recommendations are independent, legal, and honor locked slots',()=>{
 const deck=EXAMPLES[0].ids;
 const forms=recommendForms(deck,cards,towers,{mode:'ranked',arena:10,forms:{knight:'hero'}});assert(forms.length>0);assert(forms.every(s=>s.id!=='knight'&&validateAdvancedDeck(deck,cards,towers,s.advanced).valid));
 assert.deepEqual(recommendForms(deck,cards,towers,{mode:'trophy',arena:1}),[]);
});
test('personalized search preserves locks, exclusions and game mode legality',()=>{
 const plans=coachGenerate(cards,towers,{style:'aggressive',locked:['hog'],excluded:['rocket'],preferredElixir:{min:2.5,max:3.4},advanced:{mode:'trophy',arena:3}});
 assert(plans.length>0);
 for(const p of plans){assert(p.ids.includes('hog')&&!p.ids.includes('rocket'));assert(validateAdvancedDeck(p.ids,cards,towers,p.advanced).valid);assert.equal(p.advanced.mode,'trophy');assert.equal(p.withinRange,p.analysis.averageElixir>=2.5&&p.analysis.averageElixir<=3.4);assert(p.report.complete)}
});
test('coach validates duplicate base cards and bad playstyle',()=>{assert.throws(()=>coachReport(['hog','hog'],cards,towers),{code:'INVALID_DECK'});assert.throws(()=>coachGenerate(cards,towers,{style:'fake'}),{code:'INVALID_STYLE'})});
