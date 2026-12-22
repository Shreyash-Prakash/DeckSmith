import {CARDS,EXAMPLES,getCard,CATALOG_META} from '/domain/catalog.mjs';
import {analyzeDeck,validateDeck,suggestSwaps,recommendDecks,compareDecks,importText,exportText,inferPlaystyle} from '/domain/engine.mjs';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const appKeys={draft:'decksmith.v1.draft',saved:'decksmith.v1.saved',theme:'decksmith.v1.theme'};
const labels={any:'Any',cycle:'Cycle',control:'Control',beatdown:'Beatdown',bait:'Bait',balanced:'Balanced'};
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
const start=read(appKeys.draft,null);
let ids=start&&validateDeck(start.ids).valid?[...start.ids]:[...EXAMPLES[0].ids],name=start&&typeof start.name==='string'?start.name.slice(0,100):EXAMPLES[0].name;
let filter='All',past=[],saved=read(appKeys.saved,[]),generated=[],comparisonTarget=null,comparisonAction=null;
if(!Array.isArray(saved))saved=[];
saved=saved.filter(d=>d&&typeof d.name==='string'&&typeof d.id==='string'&&validateDeck(d.ids,{complete:true}).valid).slice(0,100);
const examples=EXAMPLES.map(d=>({...d,ids:[...d.ids]}));
function card(c,mode){const selected=ids.includes(c.id),tag=mode==='mini'?'div':'button';return '<'+tag+' class="card '+(selected&&mode==='library'?'selected':'')+'" '+(mode==='mini'?'':'type="button" data-card="'+c.id+'" aria-label="'+esc(c.name+(mode==='deck'?', remove':selected?', selected':', add'))+'"')+'><div class="art" style="--a:'+c.a+';--b:'+c.b+'"><span class="cost">'+c.cost+'</span><span class="glyph" aria-hidden="true">'+esc(c.g)+'</span>'+(mode==='deck'?'<span class="mark">×</span>':mode==='library'&&selected?'<span class="mark">✓</span>':'')+'</div><span class="name">'+esc(c.name)+'</span>'+(mode==='library'?'<small class="role-label">'+esc(c.role)+'</small>':'')+'</'+tag+'>'}
function remember(){past.push({ids:[...ids],name});if(past.length>40)past.shift()}
function persistDraft(){write(appKeys.draft,{name,ids})}
function render(){
  const m=analyzeDeck(ids);$('decktitle').value=name;$('count').textContent=ids.length+' / 8 cards';
  $('deck').innerHTML=ids.map(id=>card(getCard(id),'deck')).join('')+Array.from({length:8-ids.length},()=>'<div class="empty"><strong>+</strong><small>Empty slot</small></div>').join('');
  $('avg').innerHTML=m.averageElixir!==null?m.averageElixir.toFixed(1)+' <em>◆</em>':'—';$('cycle').innerHTML=m.fourCardCycle!==null?m.fourCardCycle+' <em>◆</em>':'—';$('style').textContent=ids.length?labels[m.playstyle]:'—';
  $('status').textContent=m.complete?'Deck complete · Click a card to remove it':'Select '+(8-ids.length)+' more card(s)';
  $('score').textContent=m.score??'—';$('ring').style.setProperty('--score',m.score??0);$('rating').textContent=m.score===null?'Incomplete deck':m.score>=85?'Strong coverage':m.score>=70?'Room to refine':'Needs attention';
  const keys=[['synergy','Win condition & synergy'],['defense','Defense'],['utility','Spell utility'],['cycle','Cost fit'],['flexibility','Flexibility']];
  $('bars').innerHTML=keys.map(([k,x])=>'<div class="bar"><div class="bar-label"><span>'+x+'</span><b>'+(m.complete?m.dimensions[k]:'—')+'</b></div><div class="track"><div class="fill '+(m.dimensions[k]<70?'low':'')+'" style="width:'+(m.complete?m.dimensions[k]:0)+'%"></div></div></div>').join('');
  const issues=m.complete?m.issues.filter(i=>i.severity!=='good').concat(m.issues.filter(i=>i.severity==='good')).slice(0,5):m.issues.slice(0,1);
  $('findings').innerHTML=issues.map(i=>'<div class="finding '+(i.severity==='good'?'good':'')+'"><i>'+(i.severity==='good'?'✓':'!')+'</i><span>'+esc(i.message)+'</span></div>').join('');
  $('optimize').disabled=!m.complete;$('save').disabled=!m.complete;$('copy').disabled=!m.complete;$('undo').disabled=past.length===0;
  catalog();persistDraft();
}
function catalog(){const q=$('search').value.toLowerCase().trim();const found=CARDS.filter(c=>(filter==='All'||c.role===filter)&&c.name.toLowerCase().includes(q));$('cardcount').textContent=found.length+' / '+CATALOG_META.cardCount+' cards';$('catalog').innerHTML=found.map(c=>card(c,'library')).join('')||'<p class="sub">No matching cards.</p>'}
let toastTimer;function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2400)}
const pages=['builder','coach','explore','saved','learn','meta'];let currentPage='builder';
function syncUrl(){try{const u=new URL(location.href);u.searchParams.set('view',currentPage);for(const [key,id] of [['q','exploresearch'],['include','include'],['exclude','exclude']]){const v=$(id).value.trim();if(currentPage==='explore'&&v)u.searchParams.set(key,v);else u.searchParams.delete(key)}history.replaceState(null,'',u)}catch{}}
function go(page,{updateUrl=true,scroll=true}={}){if(!pages.includes(page))page='builder';currentPage=page;document.querySelectorAll('.screen').forEach(e=>e.classList.toggle('active',e.id===page));document.querySelectorAll('.nav').forEach(e=>{e.classList.toggle('active',e.dataset.page===page);if(e.dataset.page===page)e.setAttribute('aria-current','page');else e.removeAttribute('aria-current')});$('crumb').textContent=document.querySelector('[data-page="'+page+'"]').textContent.replace(/^[◇✦⌕▤◫◈]/,'');if(page==='saved')showSaved();if(page==='explore')explore();if(page==='builder')render();if(updateUrl)syncUrl();if(scroll)window.scrollTo(0,0)}
function chooseFilter(f){filter=f;document.querySelectorAll('.chip').forEach(e=>{e.classList.toggle('active',e.dataset.filter===f);e.setAttribute('aria-pressed',String(e.dataset.filter===f))});catalog()}
document.querySelectorAll('.nav').forEach(e=>e.onclick=()=>go(e.dataset.page));document.querySelectorAll('.chip').forEach(e=>e.onclick=()=>chooseFilter(e.dataset.filter));$('search').oninput=catalog;
$('decktitle').oninput=e=>{name=e.target.value.slice(0,100);persistDraft()};$('decktitle').onblur=()=>{if(!name.trim()){name='Untitled deck';$('decktitle').value=name;persistDraft()}};
$('catalog').onclick=e=>{const b=e.target.closest('[data-card]');if(!b)return;const id=b.dataset.card;if(ids.includes(id))return toast('Already selected');if(ids.length>=8)return toast('Remove a card first');remember();ids.push(id);render()};
$('deck').onclick=e=>{const b=e.target.closest('[data-card]');if(b){remember();ids=ids.filter(id=>id!==b.dataset.card);render()}};
$('reset').onclick=()=>{remember();ids=[];name='Untitled deck';render()};$('undo').onclick=()=>{const d=past.pop();if(!d)return toast('Nothing to undo');ids=d.ids;name=d.name;render()};
$('save').onclick=()=>{if(!validateDeck(ids,{complete:true}).valid)return toast('Complete your deck first');
  if(saved.length>=100)return toast('Local collection is full (100 decks)');
  const cleanName=name.trim()||'Untitled deck';
  if(saved.some(d=>d.name===cleanName&&d.ids.join()===ids.join()))return toast('This deck is already saved');
  saved.push({id:globalThis.crypto?.randomUUID?.()??'local-'+Date.now()+'-'+Math.random().toString(36).slice(2),name:cleanName,ids:[...ids],desc:'Private local deck',savedAt:new Date().toISOString()});
  toast(write(appKeys.saved,saved)?'Saved in My Decks':'Saved for this session; browser storage unavailable');
};
$('copy').onclick=async()=>{try{const text=exportText(ids,name);try{await navigator.clipboard.writeText(text);toast('Deck copied as text')}catch{const a=document.createElement('textarea');a.value=text;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();toast(ok?'Deck copied as text':'Clipboard unavailable')}}catch(e){toast(e.message)}};
function namesToIds(text){const values=text.split(',').map(s=>s.trim()).filter(Boolean);const mapped=values.map(s=>CARDS.find(c=>c.name.toLowerCase()===s.toLowerCase()||c.id===s.toLowerCase())?.id);if(mapped.includes(undefined))throw Error('One or more card names are not in the editorial catalog.');return [...new Set(mapped)]}
function tile(d,i,source){const m=analyzeDeck(d.ids);return '<article class="panel tile"><div class="mini">'+d.ids.map(id=>card(getCard(id),'mini')).join('')+'</div><h3>'+esc(d.name)+'</h3><p>'+esc(d.desc||'Local deck')+'</p><p style="color:#e6c4a3">◆ '+m.averageElixir.toFixed(1)+' elixir · '+m.score+' strategy score</p><div class="actions"><button class="btn small" data-source="'+source+'" data-index="'+i+'" data-action="load">Open in builder</button><button class="btn small ghost" data-source="'+source+'" data-index="'+i+'" data-action="compare">Compare</button>'+(source==='saved'?'<button class="btn small ghost" data-source="saved" data-index="'+i+'" data-action="delete">Delete</button>':'')+'</div></article>'}
function explore(){try{const q=$('exploresearch').value.toLowerCase().trim(),inc=namesToIds($('include').value),exc=namesToIds($('exclude').value);
  if(inc.some(x=>exc.includes(x)))throw Error('A card cannot be both included and excluded.');
  const list=examples.map((d,i)=>({d,i})).filter(({d})=>(d.name+' '+d.ids.map(id=>getCard(id).name).join(' ')).toLowerCase().includes(q)&&inc.every(id=>d.ids.includes(id))&&exc.every(id=>!d.ids.includes(id)));
  $('filterstatus').textContent=list.length+' matching editorial decks';
  $('exploregrid').innerHTML=list.map(({d,i})=>tile(d,i,'examples')).join('')||'<p class="sub">No matching decks. Try relaxing your filters.</p>';
 }catch(e){$('filterstatus').textContent=e.message;$('exploregrid').innerHTML=''}
}
function showSaved(){$('savedgrid').innerHTML=saved.map((d,i)=>tile(d,i,'saved')).join('')||'<article class="panel tile"><h2>No saved decks yet</h2><p>Build a lineup, then select Save deck.</p><button class="btn" data-go="builder">Go to builder</button></article>'}
for(const id of ['exploresearch','include','exclude'])$(id).oninput=()=>{explore();syncUrl()};
$('clearFilters').onclick=()=>{for(const id of ['exploresearch','include','exclude'])$(id).value='';explore();syncUrl()};
$('generate').onclick=()=>{try{const style=$('playstyle').value,locked=namesToIds($('locks').value),excluded=namesToIds($('excluded').value),range=$('elixir').value.split(',').map(Number),preferredElixir=$('elixir').value?{min:range[0],max:range[1]}:undefined;
  $('coachstatus').textContent='Searching eligible combinations…';
  generated=recommendDecks({playstyle:style,locked,excluded,preferredElixir}).map((d,i)=>({name:labels[style]+' candidate '+(i+1),ids:d.ids,desc:'Rule-based recommendation. Preference fit: '+d.preferenceFit+'.'}));
  $('coachstatus').textContent=generated.length?generated.length+' valid suggestions. The score is a heuristic, not a win rate.':'No legal deck found within search limits.';
  $('coachresults').innerHTML=generated.map((d,i)=>tile(d,i,'generated')).join('');
 }catch(e){$('coachstatus').textContent=e.message;$('coachresults').innerHTML='';generated=[]}};
function renderComparison(a,b,context){const cmp=compareDecks(a.ids,b.ids,{playstyle:inferPlaystyle(a.ids)});comparisonTarget=b;comparisonAction=context;
 $('modaltitle').textContent=context==='swap'?'Preview a smart swap':'Compare decks';$('modaldesc').textContent='Strategy score change '+(cmp.scoreDelta>=0?'+':'')+cmp.scoreDelta+' · Average elixir change '+(cmp.elixirDelta>=0?'+':'')+cmp.elixirDelta.toFixed(2)+'. Shared cards: '+cmp.shared.length+'/8. Both evaluated against the current deck style.';
 $('comparison').innerHTML=[{d:a,m:cmp.left},{d:b,m:cmp.right}].map(({d,m})=>'<div class="tile"><h3>'+esc(d.name)+' · '+m.score+'</h3><p>'+m.averageElixir.toFixed(1)+' average elixir</p><div class="mini" style="margin-top:12px">'+d.ids.map(id=>card(getCard(id),'mini')).join('')+'</div><p>'+Object.entries(m.dimensions).map(([k,v])=>esc(k)+': '+v).join(' · ')+'</p></div>').join('');
 $('apply').textContent=context==='swap'?'Apply swap':'Load compared deck';openModal('modal','close');
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-source]');if(b){const src=b.dataset.source,list=src==='saved'?saved:src==='generated'?generated:examples,d=list[Number(b.dataset.index)];if(d){
  if(b.dataset.action==='delete'&&src==='saved'){saved=saved.filter(x=>x.id!==d.id);write(appKeys.saved,saved);showSaved();toast('Removed from My Decks')}
  else if(b.dataset.action==='compare'){if(ids.length!==8)return toast('Complete your current deck before comparing');renderComparison({ids:[...ids],name},{ids:[...d.ids],name:d.name},'compare')}
  else{remember();ids=[...d.ids];name=d.name;go('builder');toast('Deck loaded')}
 }}
 const g=e.target.closest('[data-go]');if(g)go(g.dataset.go);const l=e.target.closest('[data-learn]');if(l){go('builder');$('search').value='';chooseFilter(l.dataset.learn)}
});
let activeModal=null,previousFocus=null;
function openModal(id,focusId){activeModal=$(id);previousFocus=document.activeElement;activeModal.classList.add('open');$(focusId).focus()}
function closeModal(){if(!activeModal)return;activeModal.classList.remove('open');activeModal=null;comparisonTarget=null;comparisonAction=null;previousFocus?.focus()}
$('optimize').onclick=()=>{try{const suggestions=suggestSwaps(ids,{playstyle:inferPlaystyle(ids)});if(!suggestions.length)return toast('No positive single swap found under this preview rubric.');const s=suggestions[0];renderComparison({ids:[...ids],name:'Current deck'},{ids:s.ids,name:'Replace '+getCard(s.removed).name+' → '+getCard(s.added).name},'swap')}catch(e){toast(e.message)}};
$('close').onclick=closeModal;$('apply').onclick=()=>{if(comparisonTarget){const target=comparisonTarget,action=comparisonAction;remember();ids=[...target.ids];if(action!=='swap')name=target.name;closeModal();go('builder');toast(action==='swap'?'Swap applied — undo anytime':'Compared deck loaded')}};
$('import').onclick=()=>{$('importtext').value='';$('importerror').textContent='';openModal('importModal','importtext')};$('importclose').onclick=closeModal;
$('importapply').onclick=()=>{try{const next=importText($('importtext').value);remember();ids=next;name='Imported deck';closeModal();render();toast('Deck imported')}catch(e){$('importerror').textContent=e.message}};
for(const id of ['modal','importModal'])$(id).onclick=e=>{if(e.target===$(id))closeModal()};
document.addEventListener('keydown',e=>{if(!activeModal)return;if(e.key==='Escape'){closeModal();return}if(e.key==='Tab'){const f=[...activeModal.querySelectorAll('button:not(:disabled),input,textarea,select,[tabindex="0"]')];if(!f.length)return;if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f.at(-1).focus()}else if(!e.shiftKey&&document.activeElement===f.at(-1)){e.preventDefault();f[0].focus()}}});
const themeToggle=$('themeToggle');
function applyTheme(theme,save=false){const valid=theme==='light'?'light':'dark';document.documentElement.dataset.theme=valid;themeToggle.setAttribute('aria-checked',String(valid==='dark'));$('themeLabel').textContent=valid==='dark'?'Dark':'Light';themeToggle.querySelector('.theme-icon').textContent=valid==='dark'?'☾':'☀';if(save)write(appKeys.theme,valid)}
applyTheme(read(appKeys.theme,'dark'));themeToggle.onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true);
try{const params=new URLSearchParams(location.search);$('exploresearch').value=params.get('q')||'';$('include').value=params.get('include')||'';$('exclude').value=params.get('exclude')||'';go(params.get('view')||'builder',{updateUrl:false,scroll:false})}catch{go('builder',{updateUrl:false,scroll:false})}
