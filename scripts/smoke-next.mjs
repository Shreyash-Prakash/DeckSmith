import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {EXAMPLES} from '../src/domain/catalog.mjs';
const fetchLocal=(url,options={})=>fetch(url,{...options,signal:options.signal??AbortSignal.timeout(6000)});
const socket=createServer();socket.listen(0,'127.0.0.1');await once(socket,'listening');const port=socket.address().port;await new Promise(resolve=>socket.close(resolve));
const child=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:'1'},stdio:['ignore','pipe','pipe']});
let log='';child.stdout.on('data',d=>log+=d);child.stderr.on('data',d=>log+=d);const base='http://127.0.0.1:'+port;
try{
  let health;
  for(let i=0;i<40;i++){try{health=await fetchLocal(base+'/api/v1/health',{signal:AbortSignal.timeout(1000)});if(health.ok)break}catch{}if(child.exitCode!==null)throw Error('Next server exited: '+log);await new Promise(r=>setTimeout(r,250))}
  assert(health?.ok,'Next server did not start: '+log);
  const healthData=(await health.json()).data;assert.equal(healthData.mode,'next-local-mvp');assert.equal(typeof healthData.officialCatalogConfigured,'boolean');
  console.log('Health passed; verifying rendered page and assets.');
  const page=await fetchLocal(base);assert.equal(page.status,200);const html=await page.text();assert(html.includes('Deck workshop')&&html.replace(/<!--.*?-->/g,'').includes('8 / 8 cards')&&html.includes('data-theme="dark"'));
  assert(!html.includes('/_next/static/chunks/webpack-hot-middleware')&&!html.includes('react-refresh')&&!html.includes('turbopack-hot-reloader'),'Production preview must not load development hot-reload scripts');
  assert.equal(page.headers.get('x-content-type-options'),'nosniff');
  const assets=[...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map(m=>m[1]);assert(assets.length>0);
  let workspaceCss='';
  for(const asset of new Set(assets)){const r=await fetchLocal(base+asset);assert.equal(r.status,200,asset);if(asset.endsWith('.css'))workspaceCss+=await r.text()}
  for(const selector of ['.advanced-controls','.coach-line','.battle-page','.game-card-details','.shell .sidebar','.card-artwork','data-artwork'])assert(workspaceCss.includes(selector),'Missing workspace layout style: '+selector);
  assert(html.includes('data-artwork="fallback"'),'Server-rendered fallback artwork state missing');
  const elixirAsset=['elixir.png','elixir.webp'].find(name=>existsSync('public/icons/'+name));
  if(elixirAsset){
    const elixir=await fetchLocal(base+'/icons/'+elixirAsset);
    assert.equal(elixir.status,200);
    assert.equal(elixir.headers.get('content-type'),'image/'+elixirAsset.split('.').at(-1));
    assert.deepEqual(Buffer.from(await elixir.arrayBuffer()),readFileSync('public/icons/'+elixirAsset));
    assert(html.includes('/icons/'+elixirAsset),'Elixir artwork not passed to workspace');
    for(const selector of ['.elixir-badge','.elixir-icon'])assert(workspaceCss.includes(selector),'Missing elixir artwork layout: '+selector);
    console.log('Elixir artwork served intact and configured in the workspace.');
  }
  console.log('Static assets passed; verifying API routes.');
  const r=await fetchLocal(base+'/api/v1/deck/analyze',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:EXAMPLES[0].ids})});assert.equal(r.status,200);assert((await r.json()).data.score>=0);
  const bad=await fetchLocal(base+'/api/v1/deck/analyze',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({ids:['not-a-card']})});assert.equal(bad.status,422);
  assert(html.includes('Game Data'));
  assert(html.includes('Battle setup')&&html.includes('Special card forms')&&html.includes('Tower troop')&&html.includes('Game mode'),'Advanced setup did not render');
  assert(html.includes('Intelligent coach')&&html.includes('Threat coverage'),'Coach summary did not render');
  const badHistory=await fetchLocal(base+'/api/v1/game/battlelog',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tag:'invalid.example'})});assert.equal(badHistory.status,422);
  const invalidPlayer=await fetchLocal(base+'/api/v1/game/player',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tag:'https://invalid.example/'})});assert.equal(invalidPlayer.status,422);
  if(!healthData.officialCatalogConfigured){const missingKey=await fetchLocal(base+'/api/v1/game/catalog');assert.equal(missingKey.status,503);assert.equal((await missingKey.json()).error.code,'GAME_NOT_CONFIGURED')}
  const cloud=await fetchLocal(base+'/api/cloud');assert.equal(cloud.headers.get('cache-control'),'no-store');
  if(cloud.ok){const state=(await cloud.json()).data;assert.equal(typeof state.configured,'boolean');assert.equal(state.user,null);assert.deepEqual(state.decks,[]);
    if(!state.configured){const unavailable=await fetchLocal(base+'/api/cloud',{method:'POST',headers:{origin:base,'content-type':'application/json'},body:JSON.stringify({action:'save'})});assert.equal(unavailable.status,503);assert.equal((await unavailable.json()).error.code,'CLOUD_NOT_CONFIGURED')}}
  const blocked=await fetchLocal(base+'/api/cloud',{method:'POST',headers:{origin:'https://unrelated.example','content-type':'application/json'},body:JSON.stringify({action:'signout'})});assert.equal(blocked.status,403);
  console.log('PASS: Next production server, prerendered workspace and advanced setup, dark default, static assets, API analysis, invalid-deck and game API configuration responses.');
}finally{if(child.exitCode===null){const closed=once(child,'close');child.kill();await Promise.race([closed.catch(()=>{}),new Promise(resolve=>{const timer=setTimeout(resolve,3000);timer.unref()})])}}
