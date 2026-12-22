import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from '../src/server.mjs';
import {EXAMPLES} from '../src/domain/catalog.mjs';
import {once} from 'node:events';
const server=createServer();
let base;
test.before(async()=>{server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port});
test.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve))});
async function post(path,data){return fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)})}
test('health, index, styles and modules served with secure headers',async()=>{const r=await fetch(base+'/api/v1/health');assert.equal(r.status,200);assert.equal((await r.json()).data.liveGameData,false);for(const path of ['/','/styles.css','/app.mjs','/domain/engine.mjs','/domain/catalog.mjs']){const response=await fetch(base+path);assert.equal(response.status,200,path);assert(response.headers.get('content-security-policy'));assert((await response.text()).length>500)}});
test('catalog and deck API response shapes',async()=>{const cat=await fetch(base+'/api/v1/catalog');const {data}=await cat.json();assert(data.cards.length>=24);assert.equal(data.meta.isLive,false);const r=await post('/api/v1/deck/analyze',{ids:EXAMPLES[0].ids});assert.equal(r.status,200);const result=await r.json();assert(result.data.score>=0&&result.data.score<=100);assert(result.requestId)});
test('invalid deck/request errors not server error',async()=>{const r=await post('/api/v1/deck/analyze',{ids:['unknown']});assert.equal(r.status,422);assert.equal((await r.json()).error.code,'INVALID_DECK');const bad=await fetch(base+'/api/v1/deck/analyze',{method:'POST',headers:{'content-type':'application/json'},body:'not-json'});assert.equal(bad.status,400);const wrong=await fetch(base+'/api/v1/deck/analyze',{method:'POST',body:'abc'});assert.equal(wrong.status,415)});
test('recommend, compare, import, export and swaps are callable',async()=>{const ids=EXAMPLES[0].ids;for(const [route,payload] of [['recommend',{playstyle:'cycle',locked:['hog']}],['compare',{left:ids,right:ids}],['import',{text:ids.join(',')}],['export',{ids,name:'Test'}],['swaps',{ids}]]){const r=await post('/api/v1/deck/'+route,payload);assert.equal(r.status,200,route);assert((await r.json()).data!==undefined)}});
test('unknown paths, invalid method, private files, cross-origin and oversized body fail safely',async()=>{for(const path of ['/missing','/package.json','/src/server.mjs','/docs/PRODUCT_REQUIREMENTS.md','/api/v1/missing'])assert.equal((await fetch(base+path)).status,404);assert.equal((await fetch(base+'/api/v1/deck/analyze')).status,405);const origin=await fetch(base+'/api/v1/catalog',{headers:{Origin:'https://example.invalid'}});assert.equal(origin.status,403);const big=await post('/api/v1/deck/import',{text:'a'.repeat(17000)});assert.equal(big.status,413)});
