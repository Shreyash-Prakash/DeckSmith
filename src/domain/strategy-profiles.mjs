import {CARDS} from './catalog.mjs';

// Original editorial tactical classifications (base forms, December 2026).
// Roles are strategic judgments, not fields supplied by the official API.
// Codes: W win condition, D defense, S support, P spell.
const roles={W:'Win condition',D:'Defense',S:'Support',P:'Spell'};
const rows=[
['Electro Spirit',1,'S',1,'cycle utility reset area'],
['Fire Spirit',1,'S',1,'cycle area'],
['Berserker',2,'D',0,'mini-tank single-target'],
['Bomber',2,'S',0,'area ranged'],
['Giant Snowball',2,'P',1,'utility area damage'],
['Goblins',2,'D',0,'swarm cycle single-target'],
['Spear Goblins',2,'S',1,'swarm cycle ranged bait'],
['Firecracker',3,'S',1,'area ranged bait'],
['Goblin Gang',3,'D',1,'swarm bait'],
['Minions',3,'S',1,'swarm flying'],
['Royal Delivery',3,'P',1,'damage area defensive'],
['Skeleton Barrel',3,'W',0,'pressure bait flying swarm building-target'],
['Mortar',4,'W',0,'siege building area building-target'],
['Skeleton Dragons',4,'S',1,'area flying ranged'],
['Barbarians',5,'D',0,'swarm anti-tank'],
['Minion Horde',5,'D',1,'swarm flying anti-tank bait'],
['Rascals',5,'D',1,'swarm mini-tank ranged bait'],
['Elite Barbarians',6,'D',0,'anti-tank pressure single-target'],
['Royal Giant',6,'W',0,'tank building-target ranged pressure'],
['Royal Recruits',7,'D',0,'swarm split mini-tank'],
['Heal Spirit',1,'S',1,'cycle heal utility'],
['Ice Golem',2,'S',0,'mini-tank tank building-target cycle'],
['Suspicious Bush',2,'W',0,'pressure bait swarm building-target'],
['Tombstone',3,'D',0,'building swarm cycle'],
['Mega Minion',3,'D',1,'flying single-target'],
['Dart Goblin',3,'S',1,'ranged bait pressure'],
['Earthquake',3,'P',0,'damage building-removal area'],
['Elixir Golem',3,'W',0,'tank building-target swarm'],
['Goblin Cage',4,'D',0,'building mini-tank'],
['Goblin Hut',4,'D',0,'building spawner swarm'],
['Battle Ram',4,'W',0,'building-target pressure charge'],
['Bomb Tower',4,'D',0,'building area'],
['Flying Machine',4,'S',1,'flying ranged bait'],
['Minion Giant',4,'W',0,'flying building-target ranged pressure'],
['Battle Healer',4,'S',0,'heal mini-tank'],
['Furnace',4,'S',1,'spawner ranged area'],
['Zappies',4,'D',1,'reset ranged split utility'],
['Goblin Demolisher',4,'S',0,'area ranged pressure'],
['Wizard',5,'S',1,'area ranged'],
['Royal Hogs',5,'W',0,'building-target split swarm pressure'],
['Barbarian Hut',6,'D',0,'building spawner swarm'],
['Elixir Collector',6,'S',0,'building economy'],
['Three Musketeers',9,'S',1,'ranged split anti-tank bait'],
['Barbarian Barrel',2,'P',0,'damage area utility'],
['Wall Breakers',2,'W',0,'building-target pressure cycle'],
['Goblin Curse',2,'P',1,'utility area damage'],
['Rage',2,'P',1,'utility area damage'],
['Skeleton Army',3,'D',0,'swarm anti-tank bait'],
['Vines',3,'P',1,'utility damage area control'],
['Clone',3,'P',0,'utility clone'],
['Tornado',3,'P',1,'utility area control'],
['Dark Prince',4,'D',0,'area mini-tank charge pressure'],
['Freeze',4,'P',1,'utility area control damage'],
['Rune Giant',4,'S',0,'tank building-target buff'],
['Hunter',4,'D',1,'anti-tank area ranged'],
['Goblin Drill',4,'W',0,'pressure bait swarm building'],
['Witch',5,'S',1,'area ranged spawner swarm'],
['Balloon',5,'W',0,'flying building-target pressure'],
['Prince',5,'D',0,'anti-tank charge pressure single-target'],
['Electro Dragon',5,'S',1,'flying reset area'],
['Bowler',5,'D',0,'area control ranged'],
['Executioner',5,'S',1,'area ranged'],
['Cannon Cart',5,'D',0,'ranged building'],
['Void',5,'P',1,'damage area anti-tank'],
['Giant Skeleton',6,'D',0,'tank area control'],
['Lightning',6,'P',1,'damage reset building-removal'],
['Goblin Giant',6,'W',0,'tank building-target pressure'],
['X-Bow',6,'W',0,'siege building ranged'],
['P.E.K.K.A',7,'D',0,'anti-tank tank single-target'],
['Electro Giant',7,'W',0,'tank building-target reset area'],
['Golem',8,'W',0,'tank building-target swarm'],
['Mirror',null,'S',0,'copy variable-cost'],
['Ice Wizard',3,'D',1,'area control ranged'],
['Royal Ghost',3,'D',0,'area mini-tank pressure'],
['Bandit',3,'S',0,'pressure charge single-target'],
['Fisherman',3,'D',0,'control anti-tank displacement'],
['Electro Wizard',4,'D',1,'reset ranged utility'],
['Inferno Dragon',4,'D',1,'anti-tank flying single-target'],
['Phoenix',4,'D',1,'flying single-target'],
['Magic Archer',4,'S',1,'area ranged pressure'],
['Lumberjack',4,'D',0,'anti-tank buff pressure'],
['Night Witch',4,'S',0,'spawner swarm'],
['Mother Witch',4,'S',1,'ranged swarm pressure'],
['Ram Rider',5,'W',0,'building-target pressure control charge'],
['Graveyard',5,'W',0,'pressure swarm bait'],
['Ronin',5,'D',0,'anti-tank single-target pressure'],
['Goblin Machine',5,'D',0,'mini-tank area ranged'],
['Sparky',6,'D',0,'anti-tank area ranged'],
['Spirit Empress',null,'S',0,'variable-cost conditional-air'],
['Mega Knight',7,'D',0,'tank area mini-tank'],
['Lava Hound',7,'W',0,'tank flying building-target swarm'],
['Little Prince',3,'S',1,'champion ranged'],
['Golden Knight',4,'D',0,'champion mini-tank pressure'],
['Skeleton King',4,'D',0,'champion area mini-tank swarm'],
['Mighty Miner',4,'D',0,'champion anti-tank single-target'],
['Archer Queen',5,'S',1,'champion ranged anti-tank'],
['Goblinstein',5,'S',0,'champion tank pressure'],
['Monk',5,'D',0,'champion mini-tank control'],
['Boss Bandit',6,'D',0,'champion pressure single-target'],
['Barbarian King',7,'D',0,'champion tank area'],
];
const profiles=new Map(CARDS.map(c=>[c.name.toLowerCase(),{name:c.name,cost:c.cost,role:c.role,air:c.air,tags:c.tags}]));
for(const [name,cost,role,air,tags] of rows){if(profiles.has(name.toLowerCase()))throw Error('Duplicate strategy profile: '+name);profiles.set(name.toLowerCase(),Object.freeze({name,cost,role:roles[role],air:!!air,tags:Object.freeze(tags.split(' ')),variableCost:cost===null}));}
export const STRATEGY_PROFILE_COUNT=profiles.size;
export const STRATEGY_PROFILES=Object.freeze([...profiles.values()]);
export const STRATEGY_VERSION='base-tactics-2026-12';
export function strategyProfile(name,cost){
  if(typeof name!=='string')return null;
  const p=profiles.get(name.trim().toLowerCase());
  if(!p)return null;
  if(p.variableCost)return p;
  return p.cost===cost?p:null;
}
export function cardTactics(card){
 const tags=new Set(card?.tags??[]),strengths=[],risks=[];
 if(card?.strategyAvailable===false)return {strengths:['Tactical review pending'],risks:[]};
 if(card?.role==='Win condition')strengths.push('Direct tower-pressure plan');
 if(card?.air&&card.role!=='Spell')strengths.push('Responds to flying threats');
 if(tags.has('anti-tank'))strengths.push('Threatens high-health units');
 if(tags.has('area'))strengths.push('Can cover grouped targets');
 if(tags.has('reset'))strengths.push('Can interrupt ramping or charging attacks');
 if(tags.has('building'))strengths.push('Stationary pressure or defensive positioning');
 if(tags.has('swarm'))risks.push('Area damage and small spells');
 if(tags.has('building-target'))risks.push('Defensive buildings or distraction');
 if(tags.has('flying'))risks.push('Anti-air pressure');
 if(tags.has('tank')&&!card.air)risks.push('Dedicated tank killers and air threats');
 if(tags.has('single-target'))risks.push('Multiple small targets');
 if(tags.has('siege'))risks.push('Tanks and building removal');
 if(tags.has('champion'))risks.push('Ability cost and special-slot constraints');
 if(card.variableCost)risks.push('Cost and deployment depend on context');
 if(card.role==='Spell')risks.push('No persistent troop coverage unless the spell spawns a unit');
 return {strengths:strengths.slice(0,3),risks:risks.slice(0,3)};
}
