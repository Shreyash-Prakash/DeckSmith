'use client';
import {useEffect,useRef,useState} from 'react';
import './cloud-workspace.css';

const empty={configured:null,user:null,decks:[],community:[],favourites:[]};
async function call(body,signal){
 const res=await fetch('/api/cloud',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,signal,cache:'no-store'});
 const json=await res.json();if(!res.ok){const error=Error(json.error?.message||'Cloud service unavailable.');error.retryAfter=Number(json.error?.retryAfter)||0;throw error}return json.data;
}
export function useCloudWorkspace(){
 const [data,setData]=useState(empty),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[failed,setFailed]=useState(false);const lock=useRef(false);
 const [emailRetryUntil,setEmailRetryUntil]=useState(0),[signinRetryUntil,setSigninRetryUntil]=useState(0);
 useEffect(()=>{const c=new AbortController();call(null,c.signal).then(setData).catch(e=>{if(e.name!=='AbortError'){setFailed(true);setMessage(e.message)}});return()=>c.abort()},[]);
 async function act(body,success){
  const emailAction=body?.action==='signup'||body?.action==='resend',signin=body?.action==='signin';
  if(lock.current||emailAction&&Date.now()<emailRetryUntil||signin&&Date.now()<signinRetryUntil)return false;
  lock.current=true;setBusy(true);setMessage('');setFailed(false);
  try{
   const result=await call(body);
   if(result.confirmationRequired){setEmailRetryUntil(Date.now()+(result.retryAfter||60)*1000);setMessage('Check your inbox and spam folder for the confirmation email. Open the link, then sign in.');return result}
   if(result.signedIn||result.signedOut)setData(await call());else setData(result);
   setMessage(success||'');return true;
  }catch(e){
   if(e.retryAfter>0){const until=Date.now()+Math.min(3600,e.retryAfter)*1000;if(emailAction)setEmailRetryUntil(until);if(signin)setSigninRetryUntil(until)}
   setMessage(e.message);setFailed(true);return false;
  }finally{lock.current=false;setBusy(false)}
 }
 return {...data,busy,message,failed,act,emailRetryUntil,signinRetryUntil};
}
export function CloudAccount({cloud}){
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[signup,setSignup]=useState(false),[now,setNow]=useState(0);
 useEffect(()=>{let timer;const until=Math.max(cloud.emailRetryUntil,cloud.signinRetryUntil);const tick=()=>{const t=Date.now();setNow(t);if(t<until)timer=setTimeout(tick,1000)};tick();return()=>clearTimeout(timer)},[cloud.emailRetryUntil,cloud.signinRetryUntil]);
 const emailWait=Math.max(0,Math.ceil((cloud.emailRetryUntil-now)/1000)),signinWait=Math.max(0,Math.ceil((cloud.signinRetryUntil-now)/1000)),wait=signup?emailWait:signinWait;
 async function submit(e){e.preventDefault();const result=await cloud.act({action:signup?'signup':'signin',email,password},signup?'Account created.':'Signed in.');if(result){setPassword('');if(result.confirmationRequired)setSignup(false)}}
 return <section className="panel cloud-panel"><h2>Cloud account</h2>
 {cloud.configured===false?<p className="sub">Cloud storage is not connected yet. Your existing browser-saved decks remain available below.</p>:cloud.configured===null?<p className="sub">{cloud.failed?'Cloud connection failed.':'Checking cloud connection.'}</p>:cloud.user?<><p>Signed in as <strong className="cloud-email">{cloud.user.email}</strong></p><div className="actions"><button className="btn ghost" disabled={cloud.busy} onClick={()=>cloud.act(null,'Cloud collection refreshed.')}>Refresh cloud decks</button><button className="btn ghost" disabled={cloud.busy} onClick={()=>cloud.act({action:'signout'},'Signed out.')}>Sign out</button></div></>:
 <form className="cloud-form" onSubmit={submit}>
 <p className="sub">Sign in to save privately, publish decks and sync across devices.</p>
 <label>Email<input className="search full" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e=>setEmail(e.target.value)}/></label>
 <label>Password<input className="search full" type="password" autoComplete={signup?'new-password':'current-password'} required minLength={8} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)}/></label>
 <div className="actions"><button className="btn primary" disabled={cloud.busy||wait>0} type="submit">{wait>0?`Wait ${wait}s`:signup?'Create account':'Sign in'}</button><button className="btn ghost" type="button" disabled={cloud.busy} onClick={()=>setSignup(v=>!v)}>{signup?'Already have an account?':'Create an account'}</button></div>
 {!signup&&<div className="cloud-verification"><p className="sub">Already registered but haven't confirmed your email? Check your inbox and spam folder first.</p><button className="btn small ghost" type="button" disabled={cloud.busy||emailWait>0||!/^\S+@\S+\.\S+$/.test(email)} onClick={()=>cloud.act({action:'resend',email})}>{emailWait>0?`Resend available in ${emailWait}s`:'Resend confirmation email'}</button></div>}
 </form>}
 {cloud.message&&<p role="status" className={cloud.failed?'notice':'sub'}>{cloud.message}</p>}
 {cloud.configured===null&&cloud.failed&&<button className="btn" disabled={cloud.busy} onClick={()=>cloud.act(null)}>Retry connection</button>}
 </section>;
}
export function CloudDecks({cloud,renderDeck,valid,onLoad,onCompare}){
 const [confirm,setConfirm]=useState(null);
 if(!cloud.user)return null;
 return <section className="cloud-section"><h2>Cloud collection</h2><p className="sub">Private by default. Publish individual decks to make them visible in Explore Decks.</p><div className="tiles">{cloud.decks.length?cloud.decks.map(d=><div className="cloud-deck" key={d.id}>{valid(d)?renderDeck(d):<article className="panel tile"><h3>{d.name}</h3><p>Card metadata is currently unavailable.</p></article>}<div className="cloud-controls"><span className="sub">{d.published?'Published':'Private'}</span><button className="btn small" disabled={cloud.busy} onClick={()=>cloud.act({action:'publish',id:d.id,published:!d.published},d.published?'Deck unpublished.':'Deck published.')}>{d.published?'Unpublish':'Publish'}</button>{confirm===d.id?<><button className="btn small ghost" disabled={cloud.busy} onClick={async()=>{if(await cloud.act({action:'delete',id:d.id},'Cloud deck deleted.'))setConfirm(null)}}>Confirm delete</button><button className="btn small ghost" onClick={()=>setConfirm(null)}>Cancel</button></>:<button className="btn small ghost" disabled={cloud.busy} onClick={()=>setConfirm(d.id)}>Delete cloud deck</button>}</div></div>):<p className="sub">No cloud decks yet. Save a complete deck in the builder or upload a local deck below.</p>}</div><h2>Favourites</h2><CommunityDecks cloud={cloud} decks={cloud.favourites} renderDeck={renderDeck} valid={valid} emptyLabel="No favourite community decks yet."/></section>
}
export function CommunityDecks({cloud,decks=cloud.community,renderDeck,valid,emptyLabel='No published community decks yet.'}){
 if(cloud.configured!==true)return null;
 return <div className="tiles">{decks.length?decks.map(d=><div className="cloud-deck" key={d.id}>{valid(d)?renderDeck(d):<article className="panel tile"><h3>{d.name}</h3><p>Card metadata is currently unavailable.</p></article>}<div className="cloud-controls"><span className="sub">{d.ratingCount?`${d.rating.toFixed(1)}/5 · ${d.ratingCount} rating(s)`:'Not rated yet'}</span>{cloud.user?<><button className="btn small ghost" aria-pressed={d.favourite} disabled={cloud.busy} onClick={()=>cloud.act({action:'react',id:d.id,favourite:!d.favourite,rating:d.myRating},d.favourite?'Removed from favourites.':'Added to favourites.')}>{d.favourite?'★ Favourited':'☆ Favourite'}</button><label className="cloud-rating">Your rating<select aria-label={`Rating for ${d.name}`} value={d.myRating??''} disabled={cloud.busy} onChange={e=>cloud.act({action:'react',id:d.id,favourite:d.favourite,rating:e.target.value?Number(e.target.value):null},'Rating updated.')}><option value="">None</option>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label></>:<span className="sub">Sign in to rate or favourite.</span>}</div></div>):<p className="sub">{emptyLabel}</p>}</div>
}
