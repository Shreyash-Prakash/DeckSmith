import {readFile,readdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const js=['src/domain/catalog.mjs','src/domain/engine.mjs','src/server.mjs','legacy/app.mjs'];
for(const path of js){const result=spawnSync(process.execPath,['--check',path],{stdio:'inherit'});assert.equal(result.status,0,path+' must parse')}
const h=await readFile('legacy/index.html','utf8'),app=await readFile('legacy/app.mjs','utf8');
assert(h.includes('data-theme="dark"'));assert(h.includes('/app.mjs'));
assert(!h.includes('onclick='),'HTML must not use inline scripts');
const matches=[...app.matchAll(/\$\('([A-Za-z][A-Za-z0-9_-]*)'\)/g)].map(x=>x[1]);
const missing=[...new Set(matches)].filter(id=>!h.includes('id="'+id+'"'));
assert.deepEqual(missing,[],'Front-end ID references must exist');
console.log('Static source and UI references validated.');
