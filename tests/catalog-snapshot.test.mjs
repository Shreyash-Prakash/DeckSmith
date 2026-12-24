import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,unlink,rmdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createCatalogSnapshotStore} from '../src/server/catalog-snapshot.mjs';
import {createGameClient} from '../src/server/clash-royale.mjs';

test('official artwork metadata survives process restarts and API rejection, without credentials',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'decksmith-catalog-'));
  const path=join(folder,'catalog.json'),store=createCatalogSnapshotStore(path);
  const url='https://api-assets.clashroyale.com/cards/300/fixture.png';
  let time=10000;
  const options={getToken:()=> 'test-private-token',clock:()=>time,snapshotStore:store};
  try{
    const first=createGameClient({...options,fetcher:async()=>Response.json({items:[{id:26000000,name:'Knight',elixirCost:3,iconUrls:{medium:url}}]})});
    assert.equal((await first.catalog()).state,'fresh');
    assert(!((await readFile(path,'utf8')).includes('test-private-token')));
    time+=1000;
    const second=createGameClient({...options,fetcher:async()=>new Response('',{status:403})});
    const fallback=await second.catalog();
    assert.equal(fallback.state,'stale');assert.equal(fallback.cards[0].iconUrls.medium,url);assert.match(fallback.warning,/allowed public IP/);
    assert.equal((await second.catalog()).state,'stale');
    time+=24*60*60*1000;
    const expired=createGameClient({...options,fetcher:async()=>new Response('',{status:403})});
    await assert.rejects(expired.catalog(),{code:'GAME_ACCESS_DENIED'});
  }finally{await unlink(path).catch(()=>{});await rmdir(folder);}
});
