'use client';
import {useMemo,useState} from 'react';
import {coachReport,coachSwaps,MATCHUPS} from '../../src/domain/coach.mjs';

const statusText={covered:'Covered',limited:'Limited',missing:'Missing',prepared:'Prepared',exposed:'Gaps found'};
const signed=n=>(n>0?'+':'')+n;
export default function CoachReport({draft,cards,towers,onAdvanced,onSwap,compact=false,onOpenCoach}){
 const report=useMemo(()=>coachReport(draft.ids,cards,towers,draft.advanced),[draft.ids,draft.advanced,cards,towers]);
 const [focus,setFocus]=useState('all'),[locked,setLocked]=useState([]),[snapshot,setSnapshot]=useState(null),[error,setError]=useState('');
 const signature=JSON.stringify([draft.ids,draft.advanced,focus,locked,cards.map(c=>[c.id,c.cost,c.strategyAvailable,c.maxEvolutionLevel,c.maxHeroLevel]),towers.map(t=>t.id)]);
 const results=snapshot?.signature===signature?snapshot.results:null;
 const run=()=>{try{setError('');setSnapshot({signature,results:coachSwaps(draft.ids,cards,towers,draft.advanced,{focus,locked:locked.filter(id=>draft.ids.includes(id))})})}catch(e){setError(e.message);setSnapshot(null)}};
 const toggle=id=>{setError('');setLocked(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id])};
 return <section className={'panel coach-report'+(compact?' coach-compact':'')}>
  <div className="head"><div><h2>{compact?'Intelligent coach':'Current deck diagnosis'}</h2><p className="sub">{draft.name} | {report.reviewedCount}/{draft.ids.length} reviewed fixed-cost cards</p></div><span className="tag">RULE-BASED</span></div>
  <div className="coach-body">
   {!report.complete&&<p className="notice">Complete eight cards for a full deck diagnosis and replacement recommendations.</p>}
   {report.unknown.length>0&&<p className="notice">Partial coverage only. {report.unknown.join(', ')} not included in this checklist.</p>}
   <p className="coach-plan">{report.plan}</p>
   <h3>Threat coverage</h3>
   <div className="coach-coverage">{report.coverage.map(r=><div key={r.id} className="coach-item"><div className="coach-line"><strong>{r.label}</strong><span className={'coach-status '+r.status}>{statusText[r.status]}</span></div><small>{r.answers.length?r.answers.map(c=>c.name).join(', '):'No reviewed answer'}</small>{r.status!=='covered'&&!compact&&<p>{r.tip}</p>}</div>)}</div>
   {compact?<button className="btn primary coach-open" onClick={onOpenCoach}>Open full deck coach</button>:<>
   <h3>Card synergy</h3>
   {report.synergies.length?<div className="coach-pairs">{report.synergies.map((r,i)=><div className="coach-item" key={i}><strong>{r.cards.map(c=>c.name).join(' + ')}</strong><small>{r.label}</small><p>{r.reason}</p></div>)}</div>:<p className="sub">No reviewed pairing from the current synergy rules. This does not mean the deck has no synergy.</p>}
   <h3>Archetype matchup checklist</h3><p className="sub">Prepared means listed requirements are covered, not that a matchup is favorable or a win is predicted.</p>
   <div className="coach-matchups">{report.matchups.map(r=><article className="coach-item" key={r.id}><div className="coach-line"><strong>{r.name}</strong><span className={'coach-status '+r.status}>{statusText[r.status]}</span></div><small>{r.threat}</small><ul>{r.checks.map(c=><li key={c.label}><b>{c.label}:</b> {c.answers.length?c.answers.map(a=>a.name).join(', '):'No reviewed answer'} ({statusText[c.status]})</li>)}</ul><p>{r.plan}</p><button className="btn small ghost" onClick={()=>{setFocus(r.id);setSnapshot(null);setError('');document.getElementById('coach-swap-target')?.focus()}}>Target this matchup</button></article>)}</div>
   <h3>Smart replacements</h3><p className="sub">Find one-card changes that reduce coverage gaps. Selected special forms are protected automatically; all other cards may be locked below.</p>
   <label className="coach-label">Target<select id="coach-swap-target" value={focus} onChange={e=>{setFocus(e.target.value);setError('')}}><option value="all">General coverage</option>{MATCHUPS.map(m=><option value={m.id} key={m.id}>{m.name}</option>)}</select></label>
   <div className="coach-locks" aria-label="Protected cards">{draft.ids.map(id=>{const c=cards.find(c=>c.id===id),protectedForm=!!draft.advanced?.forms?.[id];return <button key={id} className={'chip'+(locked.includes(id)||protectedForm?' active':'')} aria-pressed={locked.includes(id)||protectedForm} disabled={protectedForm} onClick={()=>toggle(id)}>{c.name}{protectedForm?' (form locked)':''}</button>})}</div>
   <button className="btn primary" disabled={!report.complete||report.unknown.length>0} onClick={run}>Find targeted replacements</button>
   {error&&<p className="notice" role="status">{error}</p>}
   {results&&<div className="coach-results" role="status">{results.length?results.map(s=><div className="coach-item" key={s.removed+'-'+s.added}><strong>{s.removedName} → {s.addedName}</strong><p>Improves: {s.gains.join(', ')}</p><p>Trade-offs: {s.losses.length?s.losses.join(', '):'No checklist coverage lost'}</p><small>Base strategy score {signed(s.scoreDelta)} | Elixir {signed(s.elixirDelta.toFixed(2))}</small><button className="btn small" onClick={()=>onSwap(s)}>Preview replacement</button></div>):<p className="sub">No legal single-card improvement found for the selected focus and locks.</p>}</div>}
   <h3>Evolution &amp; Hero recommendations</h3><p className="sub">Each suggestion fits your current battle setup independently. Ability strength is not scored.</p>
   {report.forms.length?<div className="coach-pairs">{report.forms.map(r=><div className="coach-item" key={r.id+r.form}><strong>{r.name} — {r.form==='evolution'?'Evolution':'Hero'}</strong><p>{r.reason}</p><button className="btn small" onClick={()=>onAdvanced(r.advanced)}>Apply form</button></div>)}</div>:<p className="sub">No additional eligible form fits the current setup, or deck/setup is incomplete or invalid.</p>}
   </>}
   <p className="sub coach-disclaimer">{report.limitations[0]} {report.limitations[1]}</p>
  </div>
 </section>;
}
