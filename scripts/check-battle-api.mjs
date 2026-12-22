import {gameClient} from '../src/server/clash-royale.mjs';
const tag=process.argv[2];
if(!tag){console.error('Usage: npm.cmd run api:battles -- "#YOURTAG"');process.exitCode=1}
else try{
 const data=await gameClient.battleLog(tag);
 const wins=data.matches.filter(m=>m.result==='win').length,losses=data.matches.filter(m=>m.result==='loss').length,draws=data.matches.filter(m=>m.result==='draw').length;
 console.log('Official battle history connection successful.');
 console.log('Received: '+data.receivedCount+' | Eligible single-deck 1v1: '+data.matches.length+' | W/L/D: '+wins+'/'+losses+'/'+draws);
 console.log('Excluded: '+JSON.stringify(data.excluded)+' | Fetched '+data.fetchedAt);
}catch(e){console.error('Battle history check failed: '+e.message);process.exitCode=1}
