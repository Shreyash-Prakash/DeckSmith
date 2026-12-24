import {cloudConfig,upstream} from '../src/server/cloud.mjs';

// Read-only connection check. Never log credentials or user/deck records.
const config=cloudConfig();
if(!config){console.error('Supabase is not configured. Check SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env.local.');process.exit(1)}
try{
  const community=await upstream(config,'/rest/v1/rpc/decksmith_community',{method:'POST',body:{only_favourites:false}});
  const decks=await upstream(config,'/rest/v1/decksmith_decks?select=id&limit=1');
  if(!Array.isArray(community)||!Array.isArray(decks))throw Error('Unexpected response format.');
  console.log('Supabase connection successful.');
  console.log('Community API: OK | Public deck reads: OK');
  console.log('Published decks returned:',community.length);
}catch(e){
  console.error('Supabase connection check failed:',e.code??'CHECK_FAILED',e.message);
  console.error('Verify your internet connection, project status and database migration.');
  process.exitCode=1;
}
