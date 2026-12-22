export const CATALOG_VERSION = 'editorial-preview-1';
export const RULES_VERSION = 'standard-base-preview-1';
export const ANALYZER_VERSION = 'heuristic-1';
const rows = [
['hog','Hog Rider',4,'Win condition',0,'H','#bf8154','#714735', ['pressure','building-target']],
['ice','Ice Spirit',1,'Support',1,'✦','#91d1e0','#3e709f', ['cycle','utility']],
['musk','Musketeer',4,'Defense',1,'M','#8c8ace','#464571', ['single-target','anti-air']],
['cannon','Cannon',3,'Defense',0,'●','#839a9f','#414b61', ['building','single-target']],
['fireball','Fireball',4,'Spell',1,'✹','#d98c58','#8c4033', ['damage','area']],
['log','The Log',2,'Spell',0,'≋','#ac8055','#67503b', ['utility','area']],
['skeletons','Skeletons',1,'Support',0,'☷','#a1acbb','#556179', ['cycle','swarm']],
['knight','Knight',3,'Defense',0,'K','#b5b2aa','#5b6379', ['mini-tank','single-target']],
['archers','Archers',3,'Defense',1,'A','#b881a8','#74436c', ['anti-air','single-target']],
['valk','Valkyrie',4,'Defense',0,'V','#c38b6b','#7b473e', ['mini-tank','area']],
['tesla','Tesla',4,'Defense',1,'ϟ','#83bfcc','#486888', ['building','anti-air']],
['arrows','Arrows',3,'Spell',1,'↗','#84a3c3','#425b89', ['area','damage']],
['giant','Giant',5,'Win condition',0,'G','#c19e70','#7a5b45', ['tank','building-target']],
['miner','Miner',3,'Win condition',0,'M','#94a7a6','#486266', ['pressure','utility']],
['poison','Poison',4,'Spell',1,'✣','#c3b46e','#71794a', ['damage','area']],
['bats','Bats',2,'Support',1,'⋈','#aa9ad0','#665386', ['anti-air','swarm']],
['baby','Baby Dragon',4,'Support',1,'D','#8fbf90','#3d775d', ['anti-air','area']],
['zap','Zap',2,'Spell',1,'ϟ','#9eb9df','#536fa8', ['utility','area']],
['mini','Mini P.E.K.K.A',4,'Defense',0,'P','#7aa4b8','#3a5b7c', ['single-target','anti-tank']],
['barrel','Goblin Barrel',3,'Win condition',0,'B','#a2bb75','#547346', ['pressure','bait']],
['inferno','Inferno Tower',5,'Defense',1,'△','#d39062','#8e5041', ['building','anti-tank','anti-air']],
['rocket','Rocket',6,'Spell',1,'▲','#bf7885','#714560', ['damage','area']],
['princess','Princess',3,'Support',1,'P','#a295d0','#5e5290', ['anti-air','area','bait']],
['guards','Guards',3,'Defense',0,'▣','#93a0ac','#506579', ['swarm','single-target']]
];
export const CARDS = Object.freeze(rows.map(([id,name,cost,role,air,g,a,b,tags]) => Object.freeze({id,name,cost,role,air:!!air,g,a,b,tags:Object.freeze(tags)})));
const byId = new Map(CARDS.map(c=>[c.id,c]));
export const getCard = id => byId.get(id);
export const EXAMPLES = Object.freeze([
  {name:'Pressure Cycle',desc:'Fast pressure, economical cycle and versatile responses.',ids:['hog','ice','musk','cannon','fireball','log','skeletons','knight']},
  {name:'Control Grid',desc:'Flexible defense and controlled counter-pressure.',ids:['miner','poison','tesla','knight','archers','ice','log','bats']},
  {name:'Heavy Push',desc:'Heavy pressure backed by supporting troops.',ids:['giant','musk','baby','mini','fireball','zap','bats','valk']},
  {name:'Barrel Bait',desc:'Multiple pressure tools and a defensive anchor.',ids:['barrel','princess','knight','inferno','rocket','log','ice','guards']}
].map(d=>Object.freeze({...d,ids:Object.freeze(d.ids)})));
export const CATALOG_META = Object.freeze({version:CATALOG_VERSION,rulesVersion:RULES_VERSION,source:'Editorial demonstration seed; not live or complete',isLive:false,mode:'standard-base-preview',cardCount:CARDS.length});
