import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

test('preview refuses to rebuild when requested port is already occupied',async()=>{
  const server=createServer();server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const child=spawn(process.execPath,['scripts/preview.mjs','-p',String(server.address().port)],{stdio:['ignore','pipe','pipe']});
    let output='';child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
    const [code]=await once(child,'close');
    assert.equal(code,1);assert.match(output,/already in use/);assert.match(output,/No build files were changed/);
  }finally{await new Promise(resolve=>server.close(resolve))}
});
