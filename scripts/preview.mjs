import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

// Check the desired port before building. Rebuilding .next while a previous
// server uses it can leave the browser with HTML pointing at missing chunks.
const args=process.argv.slice(2);
const portText=args.length===0?(process.env.PORT??'3000'):(args.length===2&&['-p','--port'].includes(args[0])?args[1]:'');
const port=Number(portText);
if(!/^\d+$/.test(portText)||!Number.isInteger(port)||port<1||port>65535){console.error('Usage: npm.cmd run preview -- -p 3000');process.exit(1)}
const host='127.0.0.1';
const next=fileURLToPath(new URL('../node_modules/next/dist/bin/next',import.meta.url));
const check=createServer();
try{
  check.listen(port,host);await once(check,'listening');
  await new Promise((resolve,reject)=>check.close(error=>error?reject(error):resolve()));
}catch(error){
  console.error(error.code==='EADDRINUSE'?`Port ${port} is already in use. Stop the existing server with Ctrl+C before rebuilding. No build files were changed.`:`Could not check port ${port}: ${error.code??error.message}`);
  process.exit(1);
}

let child,stopping=false;
const stop=()=>{stopping=true;if(child&&!child.killed)child.kill();};
process.on('SIGINT',stop);
process.on('SIGTERM',stop);
async function run(command){
  child=spawn(process.execPath,[next,...command],{stdio:'inherit',env:process.env});
  const [code]=await once(child,'exit');child=null;return code??1;
}
try{
  const result=await run(['build']);
  process.exitCode=result===0&&!stopping?await run(['start','-H',host,'-p',String(port)]):(stopping?130:result);
}catch(error){console.error(error.message);process.exitCode=1;}
