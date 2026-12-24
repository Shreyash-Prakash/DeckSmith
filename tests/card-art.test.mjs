import test from 'node:test';
import assert from 'node:assert/strict';
import {officialIcons,cardArtworkCandidates} from '../src/domain/card-art.mjs';
import {normalizeGameCatalog,normalizePlayer} from '../src/server/clash-royale.mjs';
import {workshopCatalog} from '../src/domain/workshop.mjs';

const base='https://api-assets.clashroyale.com/cards/300/fixture.png';
const evo='https://api-assets.clashroyale.com/cardevolutions/300/fixture.png';
const hero='https://api-assets.clashroyale.com/cardheroes/300/fixture.png';
const card={id:26000000,name:'Knight',elixirCost:3,iconUrls:{medium:base,evolutionMedium:evo,heroMedium:hero,unexpected:'https://example.com/secret'}};
test('official images survive catalog normalization, local workshop merge and player lookup',()=>{
  const normalized=normalizeGameCatalog({items:[card],supportItems:[{id:159000000,name:'Tower Princess',iconUrls:{medium:base}}]});
  assert.deepEqual(normalized.cards.find(c=>c.id===card.id).iconUrls,{medium:base,evolutionMedium:evo,heroMedium:hero});
  assert.equal(normalized.cards.find(c=>c.kind==='tower-troop').iconUrls.medium,base);
  const knight=workshopCatalog(normalized.cards).find(c=>c.id==='knight');
  assert.deepEqual(cardArtworkCandidates(knight,'evolution'),[evo,base]);
  assert.deepEqual(cardArtworkCandidates(knight,'hero'),[hero,base]);
  assert.deepEqual(cardArtworkCandidates(knight),[base]);
  assert.equal(normalizePlayer({tag:'#28YPQGRJ',name:'Fixture',currentDeck:[card]},'#28YPQGRJ').currentDeck[0].iconUrls.medium,base);
});
test('unsafe, missing and incorrect-form image URLs are discarded',()=>{
  for(const value of ['javascript:alert(1)','http://api-assets.clashroyale.com/cards/300/a.png','https://api-assets.clashroyale.com.evil.test/cards/300/a.png',base+'?secret=test',evo,'https://api-assets.clashroyale.com/cards/300/a.svg',null])assert.deepEqual(officialIcons({medium:value}),{});
  assert.deepEqual(cardArtworkCandidates({iconUrls:{medium:base}},'hero'),[base]);
  assert.deepEqual(cardArtworkCandidates({}),[]);
  assert.deepEqual(workshopCatalog([{...card,kind:'battle-card',iconUrls:{medium:'https://evil.test/card.png'}}]).find(c=>c.id==='knight').iconUrls,{});
});
