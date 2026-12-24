import test from 'node:test';
import assert from 'node:assert/strict';
import {cloudConfig,deckInput,reactionInput,mappedDeck,upstream} from '../src/server/cloud.mjs';
import {EXAMPLES} from '../src/domain/catalog.mjs';
const config={url:'https://example.supabase.co',key:'sb_publishable_example'};
test('cloud config requires official HTTPS URL and publishable key',()=>{
 assert.deepEqual(cloudConfig({SUPABASE_URL:config.url,SUPABASE_PUBLISHABLE_KEY:config.key}),config);
 for(const env of [{},{SUPABASE_URL:'http://example.supabase.co',SUPABASE_PUBLISHABLE_KEY:config.key},{SUPABASE_URL:'https://example.supabase.co.evil.test',SUPABASE_PUBLISHABLE_KEY:config.key},{SUPABASE_URL:config.url,SUPABASE_PUBLISHABLE_KEY:'sb_secret_example'}])assert.equal(cloudConfig(env),null);
});
test('cloud deck validation uses reviewed game rules and strips unexpected ownership',()=>{
 const d=deckInput({name:'  Test deck  ',ids:EXAMPLES[0].ids,owner_id:'other',published:true},[]);
 assert.equal(d.name,'Test deck');assert.equal(d.card_ids.length,8);assert.equal(d.published,undefined);assert.equal(d.owner_id,undefined);
 assert.throws(()=>deckInput({name:'Deck',ids:Array(8).fill(EXAMPLES[0].ids[0])},[]),/distinct/);
 assert.throws(()=>deckInput({name:'',ids:EXAMPLES[0].ids},[]),/name/);
});
test('reactions validate identity, rating and favourite',()=>{
 const id='7c469bd2-9a76-43b3-9be4-e4507e9fbb13';
 assert.deepEqual(reactionInput({id,rating:5,favourite:true}),{rating:5,favourite:true});
 assert.throws(()=>reactionInput({id,rating:6,favourite:true}));assert.throws(()=>reactionInput({id:'other',rating:null,favourite:false}));
});
test('cloud fetch passes caller token and blocks redirects without leaking upstream errors',async()=>{
 let req;const result=await upstream(config,'/rest/v1/test',{token:'token',fetcher:async(url,opts)=>{req={url,opts};return Response.json([{id:1}])}});
 assert.deepEqual(result,[{id:1}]);assert.equal(req.opts.headers.apikey,config.key);assert.equal(req.opts.headers.Authorization,'Bearer token');assert.equal(req.opts.redirect,'error');
 await assert.rejects(upstream(config,'/auth/v1/user',{fetcher:async()=>Response.json({message:'sensitive upstream'}, {status:401})}),e=>e.status===401&&!e.message.includes('sensitive'));
});
test('public deck mapping excludes private identity fields',()=>{
 const d=mappedDeck({id:'1',name:'Test',card_ids:EXAMPLES[0].ids,owner_id:'private',rating_avg:'4.5',rating_count:2});assert.equal(d.owner_id,undefined);assert.equal(d.rating,4.5);assert.equal(d.ratingCount,2);
});
test('auth rate limits provide a safe actionable message and bounded retry delay',async()=>{
 const fetcher=async()=>Response.json({code:'over_email_send_rate_limit',message:'private upstream data'},{status:429,headers:{'Retry-After':'120'}});
 await assert.rejects(upstream(config,'/auth/v1/signup',{fetcher}),e=>e.status===429&&e.code==='OVER_EMAIL_SEND_RATE_LIMIT'&&e.retryAfter===120&&e.message.includes('inbox')&&!e.message.includes('private upstream'));
 await assert.rejects(upstream(config,'/auth/v1/resend',{fetcher:async()=>Response.json({code:'over_email_send_rate_limit'},{status:429})}),e=>e.retryAfter===60);
});
test('email not confirmed and unauthorized email errors are distinguished',async()=>{
 await assert.rejects(upstream(config,'/auth/v1/token?grant_type=password',{fetcher:async()=>Response.json({error_code:'email_not_confirmed'},{status:400})}),e=>e.code==='EMAIL_NOT_CONFIRMED'&&e.message.includes('Confirm your email'));
 await assert.rejects(upstream(config,'/auth/v1/signup',{fetcher:async()=>Response.json({code:'email_address_not_authorized'},{status:400})}),e=>e.code==='EMAIL_ADDRESS_NOT_AUTHORIZED'&&e.message.includes('configure email delivery'));
});
