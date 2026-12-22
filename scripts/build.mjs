import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {Script} from 'node:vm';
const read=p=>readFile(p,'utf8');
const [html,css,catalog,engine,app]=await Promise.all(['legacy/index.html','public/styles.css','src/domain/catalog.mjs','src/domain/engine.mjs','legacy/app.mjs'].map(read));
const strip=source=>source.replace(/^import .*?;\r?\n/gm,'').replace(/^export\s+/gm,'');
const combined=[strip(catalog),strip(engine),strip(app)].join('\n;\n');
new Script(combined,{filename:'DeckSmith.html'});
const standalone=html.replace('<link rel="stylesheet" href="/styles.css">','<style>\n'+css+'\n</style>')
 .replace('<script type="module" src="/app.mjs"></script>','<script>\n'+combined.replace(/<\/script/gi,'<\\/script')+'\n</script>');
if(standalone.includes('src="/app.mjs"')||standalone.includes('href="/styles.css"'))throw Error('Standalone build contains unresolved app resources.');
await mkdir('dist',{recursive:true});
await writeFile('dist/DeckSmith.html',standalone);
console.log('Built dist/DeckSmith.html — self-contained local app (no server required).');
