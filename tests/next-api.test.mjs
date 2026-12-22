import test from 'node:test';
import assert from 'node:assert/strict';
import {GET,POST} from '../app/api/v1/[...path]/route.js';
import {EXAMPLES} from '../src/domain/catalog.mjs';
import {gameClient,normalizeGameCatalog} from '../src/server/clash-royale.mjs';
import {STRATEGY_PROFILES} from '../src/domain/strategy-profiles.mjs';
import {workshopCatalog} from '../src/domain/workshop.mjs';
import {importGameDeckLink} from '../src/domain/advanced-deck.mjs';
const url='http://localhost:3000/api/v1/';
const ctx=path=>({params:Promise.resolve({path:path.split('/')})});
const request=(path,body,headers={})=>new Request(url+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
test('Next route health and catalog handlers',async()=>{const h=await GET(new Request(url+'health'),ctx('health'));assert.equal(h.status,200);assert.equal((await h.json()).data.mode,'next-local-mvp');const r=await GET(new Request(url+'catalog'),ctx('catalog'));assert.equal((await r.json()).data.cards.length,24)});
test('Next route delegates analysis and recommendation to shared engine',async()=>{let r=await POST(request('deck/analyze',{ids:EXAMPLES[0].ids}),ctx('deck/analyze'));assert.equal(r.status,200);assert.equal((await r.json()).data.scoreKind,'strategy-heuristic');r=await POST(request('deck/recommend',{playstyle:'cycle',locked:['hog']}),ctx('deck/recommend'));const {data}=await r.json();assert(data.length>0&&data.every(d=>d.ids.includes('hog')))});
test('Next route rejects malformed requests and cross-origin input',async()=>{const cases=[
 [request('deck/analyze',{ids:['bogus']}),'deck/analyze',422],
 [request('deck/recommend',{locked:['hog'],excluded:['hog']}),'deck/recommend',422],
 [request('deck/analyze',{ids:[]},{Origin:'https://example.invalid'}),'deck/analyze',403],
 [request('deck/import',{text:'a'.repeat(17000)}),'deck/import',413],
 [new Request(url+'deck/analyze',{method:'POST',body:'oops'}),'deck/analyze',415],
 [new Request(url+'deck/analyze',{method:'POST',headers:{'content-type':'application/json'},body:'invalid'}),'deck/analyze',400]
 ];for(const [req,p,status] of cases){const r=await POST(req,ctx(p));assert.equal(r.status,status,p);assert((await r.json()).error.code)}});
test('official workshop route validates and analyzes expanded cards without accepting client metadata',async()=>{
 const original=gameClient.catalog;
 const fixture=normalizeGameCatalog({items:STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??1}))});
 const cards=workshopCatalog(fixture.cards),ids=['Balloon','Lumberjack','Freeze','Bowler','Baby Dragon','Tornado','Inferno Dragon','Barbarian Barrel'].map(name=>cards.find(c=>c.name===name).id);
 gameClient.catalog=async()=>fixture;
 try{const r=await POST(request('game/deck/analyze',{ids,cards:[{id:ids[0],cost:0}]}),ctx('game/deck/analyze'));assert.equal(r.status,200);const {data}=await r.json();assert(data.strategyAvailable&&data.score!==null&&data.averageElixir>3);const bad=await POST(request('game/deck/analyze',{ids:['fake-official-id']}),ctx('game/deck/analyze'));assert.equal(bad.status,422)}finally{gameClient.catalog=original}
});
test('advanced server routes validate slots and round-trip a base game link',async()=>{
 const original=gameClient.catalog;
 const fixture=normalizeGameCatalog({items:STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??1})),supportItems:[{id:159000000,name:'Tower Princess'}]});
 const cards=workshopCatalog(fixture.cards),ids=EXAMPLES[0].ids;
 gameClient.catalog=async()=>fixture;
 try{const advanced={mode:'ranked',arena:10,forms:{knight:'hero',skeletons:'evolution'},towerId:159000000};const valid=await POST(request('game/deck/advanced-validate',{ids,advanced}),ctx('game/deck/advanced-validate'));assert.equal(valid.status,200);assert((await valid.json()).data.valid);
 const share=await POST(request('game/deck/game-link',{ids,advanced}),ctx('game/deck/game-link'));assert.equal(share.status,200);const {data}=await share.json();assert(data.baseCardsOnly);assert.deepEqual(importGameDeckLink(data.url,cards),ids);
 const imported=await POST(request('game/deck/import-link',{url:data.url}),ctx('game/deck/import-link'));assert.deepEqual((await imported.json()).data.ids,ids);
 const invalid=await POST(request('game/deck/game-link',{ids,advanced:{...advanced,mode:'trophy',arena:1}}),ctx('game/deck/game-link'));assert.equal(invalid.status,422);
 }finally{gameClient.catalog=original}
});
test('coach route serves an official-catalog diagnosis and validated targeted replacements',async()=>{
 const original=gameClient.catalog;
 const fixture=normalizeGameCatalog({items:STRATEGY_PROFILES.map((p,i)=>({id:26000000+i,name:p.name,elixirCost:p.cost??1})),supportItems:[{id:159000000,name:'Tower Princess'}]});
 gameClient.catalog=async()=>fixture;
 try{
 const r=await POST(request('game/deck/coach',{ids:EXAMPLES[0].ids,cards:[{id:'hog',cost:0}]}),ctx('game/deck/coach'));assert.equal(r.status,200);const {data}=await r.json();assert.equal(data.reviewedCount,8);assert(data.analysis.averageElixir>2);assert.equal(data.matchups.length,6);
 const swaps=await POST(request('game/deck/coach-swaps',{ids:EXAMPLES[0].ids,focus:'air',locked:['hog']}),ctx('game/deck/coach-swaps'));assert.equal(swaps.status,200);assert((await swaps.json()).data.every(s=>s.ids.includes('hog')));
 const bad=await POST(request('game/deck/coach',{ids:['nonexistent']}),ctx('game/deck/coach'));assert.equal(bad.status,422);
 }finally{gameClient.catalog=original}
});
test('battlelog route uses normalized player tag via the server client and rejects GET',async()=>{
 const original=gameClient.battleLog;
 gameClient.battleLog=async tag=>{assert.equal(tag,'#28YPQGRJ');return {matches:[],receivedCount:0,excluded:{duplicate:0,malformed:0,nonStandard:0}}};
 try{const r=await POST(request('game/battlelog',{tag:'#28YPQGRJ'}),ctx('game/battlelog'));assert.equal(r.status,200);assert.deepEqual((await r.json()).data.matches,[]);const bad=await GET(new Request(url+'game/battlelog'),ctx('game/battlelog'));assert.equal(bad.status,405)}finally{gameClient.battleLog=original}
});
test('local loopback alias is accepted but other hosts and ports remain blocked',async()=>{
 const path='deck/analyze',body={ids:EXAMPLES[0].ids};
 for(const [origin,status] of [['http://127.0.0.1:3000',200],['http://127.0.0.1:3001',403],['https://127.0.0.1:3000',403],['http://evil.example:3000',403]]){const r=await POST(request(path,body,{Origin:origin}),ctx(path));assert.equal(r.status,status,origin)}
});
