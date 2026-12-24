'use client';
import {useMemo,useState} from 'react';
import CardArtwork from './CardArtwork';
import './battle-insights.css';
import {deckKey,mapBattleDeck,summarizeBattleLog} from '../../src/domain/battle-analytics.mjs';
import {coachSwaps} from '../../src/domain/coach.mjs';

const pct=n=>n===null?'—':Math.round(n*100)+'%';
const score=r=>r.wins+'W / '+r.losses+'L / '+r.draws+'D';
function DeckNames({deck,cards}){return <div className="battle-card-names">{deck.map(c=><span className="card-thumb" key={c.id}><CardArtwork card={cards.find(x=>x.officialId===c.id)??c}/>{c.name}</span>)}</div>}
function CardStats({rows,total,cards,opponent=false}){
 return <div className="battle-table-wrap"><table className="battle-table"><thead><tr><th>Card</th><th>Games</th><th>{opponent?'Encounter rate':'Usage in sample'}</th><th>{opponent?'Your result against':'Your result with'}</th></tr></thead><tbody>{rows.slice(0,12).map(r=><tr key={r.key}><td className="battle-card-title"><span className="card-thumb"><CardArtwork card={cards.find(c=>c.officialId===r.key)??r}/>{r.name}</span></td><td data-label="Games">{r.games}</td><td data-label={opponent?"Encounter rate":"Usage"}><div className="battle-share"><span>{pct(total?r.games/total:null)}</span><div className="battle-mini-bar" style={{width:(total?r.games/total*100:0)+'%'}}/></div></td><td data-label="Your result">{score(r)}</td></tr>)}</tbody></table></div>
}
function DeckList({rows,selected,onSelect,onLoad,cards,opponent=false}){
 if(!rows.length)return <p className="sub">No eligible decks in this selection.</p>;
 return <div className="battle-decks">{rows.slice(0,opponent?8:rows.length).map(r=>{const ids=mapBattleDeck(r.deck,cards);return <article className={'battle-deck'+(selected===r.key?' chosen':'')} key={r.key}><div className="coach-line"><strong>{r.games} {r.games===1?'battle':'battles'}</strong><span className="battle-result">{score(r)} | {pct(r.winRate)} your wins</span></div><DeckNames deck={r.deck} cards={cards}/><div className="actions">{onSelect&&<button className="btn small ghost" aria-pressed={selected===r.key} onClick={()=>onSelect(r.key)}>Analyze this deck</button>}{ids&&<button className="btn small" onClick={()=>onLoad({name:opponent?'Encountered deck':'Recent battle deck',ids})}>Load base deck</button>}</div></article>})}</div>
}
export default function BattleInsights({cards,towers,onLoad,initialTag=''}){
 const [tag,setTag]=useState(initialTag),[log,setLog]=useState(null),[mode,setMode]=useState(null),[deck,setDeck]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[swapState,setSwapState]=useState(null);
 const report=useMemo(()=>log?summarizeBattleLog(log,cards,{mode,deck}):null,[log,cards,mode,deck]);
 const swapKey=JSON.stringify([log?.fetchedAt,mode,deck,cards.map(c=>[c.id,c.cost,c.strategyAvailable]),towers.map(t=>t.id)]);
 const swaps=swapState?.key===swapKey?swapState:null;
 async function lookup(e){
  e.preventDefault();setBusy(true);setError('');setLog(null);setDeck(null);setMode(null);setSwapState(null);
  try{
   const r=await fetch('/api/v1/game/battlelog',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tag}),cache:'no-store'});
   const body=await r.json();if(!r.ok)throw Error(body.error?.message??'Battle history unavailable.');
   const data=body.data,summary=summarizeBattleLog(data,cards),first=summary.modes[0]?.key??null;
   setLog(data);setMode(first);
  }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 function suggest(){try{const g=report.guidance;const results=coachSwaps(g.ids,cards,towers,{mode:'ranked',arena:10,forms:{}},{focus:g.focus,limit:3});setSwapState({key:swapKey,results})}catch(e){setSwapState({key:swapKey,error:e.message})}}
 return <div className="battle-page">
  <div className="title"><div><h1>Meta insights</h1><p className="sub">Personal battle analytics and the decks you actually encounter.</p></div></div>
  <section className="panel form battle-lookup"><h2>Recent battle history</h2><p className="sub">Enter a public player tag. DeckSmith reads the official recent battle log; no game account sign-in or permanent history storage.</p><form onSubmit={lookup}><label htmlFor="battle-tag">Player tag</label><input id="battle-tag" className="search full" autoComplete="off" required maxLength={16} placeholder="#28YPQGRJ" value={tag} onChange={e=>setTag(e.target.value)}/><button disabled={busy} className="btn primary">{busy?'Fetching recent battles…':'Analyze battle history'}</button></form>{error&&<p className="notice" role="alert">{error}</p>}</section>
  {!log&&<div className="notice">No global meta statistics are available. The dashboard reports only the selected player's recent official battles, not the entire Clash Royale player population.</div>}
  {log&&report&&<>
   <section className="panel battle-overview"><div className="head"><div><h2>{log.tag} — battle overview</h2><p className="sub">{log.source} | {new Date(log.fetchedAt).toLocaleString()}</p></div><span className="count">{log.matches.length}/{log.receivedCount} included</span></div>
    <div className="battle-body"><p className="sub">Excluded: {log.excluded.nonStandard} non-standard battle(s), {log.excluded.malformed} incomplete/unusable, {log.excluded.duplicate} duplicate. Only single-deck 1v1 records with valid crown results are counted.</p>
    <div className="battle-filters"><label>Game mode<select value={mode??''} onChange={e=>{setMode(e.target.value||null);setDeck(null)}}><option value="">All returned modes (mixed)</option>{report.modes.map(m=><option key={m.key} value={m.key}>{m.label} ({m.games})</option>)}</select></label><label>Base deck<select value={deck??''} onChange={e=>setDeck(e.target.value||null)}><option value="">All your base decks</option>{report.decks.map((r,i)=><option key={r.key} value={r.key}>Deck {i+1} — {r.deck.map(c=>c.name).join(', ')} ({r.games})</option>)}</select></label></div>
    <div className="battle-metrics">{[['Games',report.summary.games],['Win rate',pct(report.summary.winRate)],['Wins',report.summary.wins],['Losses',report.summary.losses],['Draws',report.summary.draws]].map(([label,value])=><div className="metric" key={label}><label>{label}</label><strong>{value}</strong></div>)}</div>
    {report.summary.games>0&&<div className="battle-outcomes" aria-label={score(report.summary)}>{[['wins','win'],['losses','loss'],['draws','draw']].map(([key,klass])=>report.summary[key]>0&&<span key={key} className={klass} style={{flex:report.summary[key]}}/>)}</div>}
    <p className="sub">Win rate = wins ÷ included games (draws included). Small recent samples and mixed card levels, special forms or balance patches make comparisons uncertain.</p></div>
   </section>
   {report.summary.games===0?<div className="notice">No eligible battles in this selection. Try a different mode or refresh after playing standard single-deck battles.</div>:<>
   <div className="battle-columns"><section className="panel battle-box"><h2>Your most played base decks</h2><p className="sub">Grouped by the same eight card IDs, regardless of order, levels or special forms.</p><DeckList rows={report.decks} selected={deck} onSelect={setDeck} onLoad={onLoad} cards={cards}/></section>
   <section className="panel battle-box"><h2>Personalized coaching</h2><p className="sub">Based on repeated observed losses for one base deck, in one game mode.</p>
    {report.guidance?<><div className="battle-coaching"><strong>{report.guidance.name}</strong><p>{report.guidance.losses} losses in {report.guidance.games} encounters with this opponent deck signal.</p><p>{report.guidance.gaps.length?'Checklist gaps: '+report.guidance.gaps.join(', ')+'.':'Your current base deck covers the listed checklist; review timing and execution.'}</p><p>{report.guidance.plan}</p></div><p className="sub">Deck signals are heuristic and can overlap. This identifies a review priority, not a causal explanation. Replacement suggestions use standard Ranked planning and do not reproduce historical special forms, event rules or ownership.</p><button className="btn primary" onClick={suggest}>Find suggested replacements</button>{swaps?.error&&<p className="notice">{swaps.error}</p>}{swaps?.results&&<div className="coach-results">{swaps.results.length?swaps.results.map(s=><article className="coach-item" key={s.removed+'-'+s.added}><strong>{s.removedName} → {s.addedName}</strong><p>Improves: {s.gains.join(', ')}</p><p>Trade-offs: {s.losses.join(', ')||'No checklist coverage lost'}</p><button className="btn small" onClick={()=>onLoad({name:'Battle-informed suggestion',ids:s.ids,advanced:s.advanced})}>Load suggestion in builder</button></article>):<p className="sub">No legal single-card improvement found under this checklist.</p>}</div>}</>:<p className="notice">{mode===null?'Select one game mode.':deck===null?'Select a played deck to focus your coaching.':'No repeated loss signal (at least two losses against a recognized opponent pattern) or the base deck is not mapped to the current catalog. More battles may help.'}</p>}
    <h3>Observed opponent deck signals</h3>{report.pressure.length?report.pressure.map(r=><div className="battle-signal" key={r.key}><span>{r.name}</span><b>{r.games} games · {score(r)}</b></div>):<p className="sub">No recognized signals in this selection.</p>}<p className="sub">Patterns may overlap; counts are not additive.</p>
   </section></div>
   <div className="battle-columns"><section className="panel battle-box"><h2>Most encountered opponent cards</h2><p className="sub">Frequency in your selected sample only.</p><CardStats rows={report.opponentCards} cards={cards} total={report.summary.games} opponent/></section><section className="panel battle-box"><h2>Your most used cards</h2><CardStats rows={report.ownCards} cards={cards} total={report.summary.games}/></section></div>
   <section className="panel battle-box"><h2>Frequently encountered opponent decks</h2><p className="sub">Your outcomes against these base-card combinations, not their global win rates.</p><DeckList rows={report.opponentDecks} onLoad={onLoad} cards={cards} opponent/></section>
   <section className="panel battle-box"><h2>Battle history</h2><div className="battle-history">{report.rows.map((m,i)=><article className="battle-entry" key={m.time+'-'+i}><div className="battle-entry-top"><span className={'battle-badge '+m.result}>{m.result==='win'?'Win':m.result==='loss'?'Loss':'Draw'}</span><strong>{m.crowns} – {m.opponentCrowns}</strong><small className="battle-entry-meta"><span>{m.mode} / {m.type}</span><time dateTime={m.time}>{new Date(m.time).toLocaleString()}</time></small></div><div className="battle-entry-deck"><h3>Your deck</h3><DeckNames deck={m.deck} cards={cards}/></div><div className="battle-entry-deck"><h3>Opponent deck</h3><DeckNames deck={m.opponentDeck} cards={cards}/></div></article>)}</div></section>
   </>}
  </>}
 </div>;
}
