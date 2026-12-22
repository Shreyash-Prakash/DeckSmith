import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeBattleLog} from '../src/server/battle-log.mjs';
import {createGameClient,normalizeGameCatalog} from '../src/server/clash-royale.mjs';
import {STRATEGY_PROFILES} from '../src/domain/strategy-profiles.mjs';
import {workshopCatalog} from '../src/domain/workshop.mjs';
import {deckKey,mapBattleDeck,summarizeBattleLog} from '../src/domain/battle-analytics.mjs';
const tag='#28YPQGRJ',opponent='#C0G20PR2';
const fixture=normalizeGameCatalog({items:STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??1}))});
const cards=workshopCatalog(fixture.cards);
const deck=(...names)=>names.map(name=>{const c=cards.find(x=>x.name===name);return {id:c.officialId,name:c.name,level:15,privateField:'unused'}});
const own=deck('Hog Rider','Knight','Ice Spirit','Musketeer','Cannon','Fireball','The Log','Skeletons');
const air=deck('Lava Hound','Balloon','Baby Dragon','Mega Minion','Tombstone','Arrows','Zap','Miner');
const match=(n=1,changes={})=>({type:'ranked',battleTime:'20261222T1900'+String(n).padStart(2,'0')+'.000Z',gameMode:{id:1,name:'Ranked'},team:[{tag,crowns:1,cards:own}],opponent:[{tag:opponent,crowns:2,cards:air,secret:'not forwarded'}],...changes});
test('battle log accepts only complete single-deck 1v1, sorts and strips fields',()=>{
 const a=match(1),b=match(2,{team:[{tag,crowns:3,cards:[...own].reverse()}]}),duel=match(3,{type:'riverRaceDuel'}),two=match(4,{team:[a.team[0],a.team[0]]}),bad=match(5,{battleTime:'20260230T190005.000Z'}),invalid=match(6,{team:[{tag,crowns:1,cards:Array(8).fill(own[0])}]});
 const r=normalizeBattleLog([a,b,duel,two,bad,invalid,a],tag);
 assert.equal(r.receivedCount,7);assert.deepEqual(r.excluded,{nonStandard:2,malformed:2,duplicate:1});
 assert.deepEqual(r.matches.map(m=>m.result),['win','loss']);assert.equal(r.matches[0].time,'2026-12-22T19:00:02.000Z');
 assert(!JSON.stringify(r).includes(opponent));assert(!JSON.stringify(r).includes('privateField'));assert(!JSON.stringify(r).includes('secret'));
});
test('invalid shapes and mismatch of player identity are not counted',()=>{
 assert.throws(()=>normalizeBattleLog({},tag),{code:'GAME_BAD_DATA'});
 const r=normalizeBattleLog([match(1,{team:[{tag:opponent,crowns:2,cards:own}]}),match(2,{opponent:[{tag:opponent,crowns:null,cards:air}]})],tag);
 assert.equal(r.matches.length,0);assert.equal(r.excluded.malformed,2);
});
test('battle client encodes tag and uses fixed official endpoint and bearer, not raw private fields',async()=>{
 const c=createGameClient({getToken:()=>'test-only-key',fetcher:async(url,options)=>{assert.equal(url,'https://api.clashroyale.com/v1/players/%2328YPQGRJ/battlelog');assert.equal(options.headers.Authorization,'Bearer test-only-key');return Response.json([match()])}});
 await assert.rejects(c.battleLog('https://invalid.example'),{code:'INVALID_PLAYER_TAG'});
 const log=await c.battleLog(tag);assert.equal(log.source,'Supercell official API');assert.equal(log.matches.length,1);assert(!JSON.stringify(log).includes('test-only-key'));
});
test('battle history shares rate limit with profile lookups',async()=>{
 const c=createGameClient({getToken:()=>'test-only-key',clock:()=>1000,fetcher:async()=>Response.json([])});
 for(let i=0;i<10;i++)await c.battleLog(tag);
 await assert.rejects(c.battleLog(tag),{code:'GAME_LOCAL_RATE_LIMIT'});
 await assert.rejects(c.player(tag),{code:'GAME_LOCAL_RATE_LIMIT'});
});
test('sample rates are exact including draws, mode and deck filters, and group deck order',()=>{
 const wins=match(2,{team:[{tag,crowns:3,cards:[...own].reverse()}]}),draw=match(3,{team:[{tag,crowns:2,cards:own}]}),other=match(4,{type:'friendly',gameMode:{id:2,name:'Friendly'}});
 const log=normalizeBattleLog([match(),wins,draw,other],tag),r=summarizeBattleLog(log,cards);
 assert.deepEqual(r.summary,{games:4,wins:1,losses:2,draws:1,winRate:0.25});
 assert.equal(r.decks.length,1);assert.equal(r.opponentCards[0].games,4);assert.equal(r.opponentDecks[0].games,4);assert.equal(r.modes.length,2);
 const filtered=summarizeBattleLog(log,cards,{mode:log.matches.find(m=>m.type==='ranked').modeKey,deck:deckKey(own)});
 assert.equal(filtered.summary.games,3);assert.equal(filtered.summary.winRate,1/3);assert.equal(filtered.guidance,null);
});
test('battle coaching requires repeated losses on same deck and mode; supports IDs only',()=>{
 const log=normalizeBattleLog([match(1),match(2),match(3)],tag),mode=log.matches[0].modeKey;
 const r=summarizeBattleLog(log,cards,{mode,deck:deckKey(own)});
 assert.equal(r.guidance.focus,'air');assert.equal(r.guidance.losses,3);assert.equal(r.guidance.ids.length,8);assert(r.guidance.gaps.includes('Sustained anti-air'));
 assert.equal(summarizeBattleLog(log,cards,{deck:deckKey(own)}).guidance,null);
 assert.equal(summarizeBattleLog(log,cards,{mode}).guidance,null);
 assert.equal(mapBattleDeck(own,cards.slice(0,1)),null);
});
test('empty history has no fictitious win rate or guidance',()=>{
 const r=summarizeBattleLog(normalizeBattleLog([],tag),cards);
 assert.equal(r.summary.games,0);assert.equal(r.summary.winRate,null);assert.equal(r.guidance,null);assert.deepEqual(r.opponentCards,[]);
});
