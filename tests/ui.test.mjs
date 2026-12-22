import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import * as catalog from '../src/domain/catalog.mjs';
import * as engine from '../src/domain/engine.mjs';
const source=(await readFile(new URL('../legacy/app.mjs',import.meta.url),'utf8')).replace(/^import .*?;\r?\n/gm,'');
const html=await readFile(new URL('../legacy/index.html',import.meta.url),'utf8');
function mount(storage=new Map(),search=''){
 const nodes=new Map(), root={dataset:{}};
 function el(id){if(!nodes.has(id))nodes.set(id,{id,innerHTML:'',textContent:'',value:'',disabled:false,style:{setProperty(){}},attrs:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},querySelector(){return el('theme-icon')},focus(){},dataset:{}});return nodes.get(id)}
 const location={href:'http://localhost/'+search,search};
 const pageNodes=['builder','coach','explore','saved','learn','meta'].map(page=>({...el('nav-'+page),textContent:page,dataset:{page}}));
 const document={documentElement:root,getElementById:el,querySelectorAll:s=>s==='.nav'?pageNodes:[],querySelector:s=>pageNodes.find(n=>s.includes('"'+n.dataset.page+'"')),addEventListener(){},activeElement:el('body')};
 const context=vm.createContext({...catalog,...engine,document,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},location,URL,URLSearchParams,history:{replaceState(){}},window:{scrollTo(){}},setTimeout(){return 0},clearTimeout(){},console,crypto:{randomUUID:()=>String(Date.now())}});
 vm.runInContext(source,context);
 return {el,root,context,run:s=>vm.runInContext(s,context),store:storage};
}
test('UI runtime mounts, starts dark and remembers light choice',()=>{const store=new Map(),a=mount(store);assert.equal(a.root.dataset.theme,'dark');assert.equal(a.el('count').textContent,'8 / 8 cards');a.el('themeToggle').onclick();assert.equal(a.root.dataset.theme,'light');assert.equal(mount(store).root.dataset.theme,'light')});
test('UI deck reset, undo, invalid selection, card removal and re-add',()=>{const a=mount();a.el('reset').onclick();assert.equal(a.el('count').textContent,'0 / 8 cards');assert.equal(a.el('save').disabled,true);a.el('undo').onclick();assert.equal(a.el('count').textContent,'8 / 8 cards');a.el('deck').onclick({target:{closest:()=>({dataset:{card:'hog'}})}});assert.equal(a.run('ids.length'),7);a.el('catalog').onclick({target:{closest:()=>({dataset:{card:'hog'}})}});assert.equal(a.run('ids.length'),8);a.el('catalog').onclick({target:{closest:()=>({dataset:{card:'miner'}})}});assert.equal(a.run('ids.length'),8)});
test('UI local save, import and comparison flows',()=>{const a=mount();a.el('save').onclick();assert.equal(a.run('saved.length'),1);a.el('import').onclick();a.el('importtext').value='bad';a.el('importapply').onclick();assert(a.el('importerror').textContent.length>0);a.el('importtext').value=catalog.EXAMPLES[1].ids.join(',');a.el('importapply').onclick();assert.equal(a.run('name'),'Imported deck');assert.equal(a.run('ids.length'),8);a.el('optimize').onclick();assert(a.run('comparisonTarget===null || comparisonTarget.ids.length===8'))});
test('UI coach respects card constraints and reports invalid inputs',()=>{const a=mount();a.el('playstyle').value='cycle';a.el('locks').value='Hog Rider';a.el('excluded').value='Rocket';a.el('elixir').value='2.5,3.4';a.el('generate').onclick();assert(a.run('generated.length')>0);assert(a.run('generated.every(d=>d.ids.includes("hog")&&!d.ids.includes("rocket"))'));a.el('excluded').value='Hog Rider';a.el('generate').onclick();assert.equal(a.run('generated.length'),0);assert(a.el('coachstatus').textContent.includes('conflict'))});
test('UI explorer reads link filters and rejects conflicting filters',()=>{const a=mount(new Map(),'?view=explore&include=Hog+Rider');assert(a.el('filterstatus').textContent.includes('1 matching'));a.el('exclude').value='Hog Rider';a.el('exclude').oninput();assert(a.el('filterstatus').textContent.includes('both included and excluded'))});
