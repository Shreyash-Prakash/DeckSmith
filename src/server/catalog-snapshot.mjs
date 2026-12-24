import {mkdir,readFile,rename,unlink,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';

// Public catalog metadata only. No tokens, player data or image binaries.
export function createCatalogSnapshotStore(path=resolve(process.cwd(),'.data','official-card-catalog.json')){
  return {
    async read(){
      try{
        // This runtime-only cache is created locally, never bundled with the server.
        const text=await readFile(/*turbopackIgnore: true*/ path,'utf8');
        if(Buffer.byteLength(text)>2*1024*1024)return null;
        const snapshot=JSON.parse(text);
        return snapshot?.version===1&&Number.isSafeInteger(snapshot.at)&&Array.isArray(snapshot.cards)?snapshot:null;
      }catch{return null;}
    },
    async write({at,data}){
      const temporary=path+'.'+randomUUID()+'.tmp';
      try{
        await mkdir(dirname(path),{recursive:true});
        await writeFile(temporary,JSON.stringify({version:1,at,cards:data.cards}),{flag:'wx'});
        await rename(temporary,path);
      }catch{try{await unlink(temporary)}catch{};}
    }
  };
}
