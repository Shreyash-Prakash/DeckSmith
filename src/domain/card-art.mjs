// Accept only public artwork URLs supplied by the official catalog.
// Validate again in the browser because cached catalog records are local data.
const folders={medium:'cards',evolutionMedium:'cardevolutions',heroMedium:'cardheroes'};
export function officialIcons(raw){
  const result={};
  for(const [key,folder] of Object.entries(folders)){
    const value=raw?.[key];
    if(typeof value!=='string'||value.length>300)continue;
    const pattern=new RegExp('^https://api-assets\\.clashroyale\\.com/'+folder+'/[0-9]+/[A-Za-z0-9_-]+\\.png$');
    if(pattern.test(value))result[key]=value;
  }
  return result;
}
export function cardArtworkCandidates(card,form){
  const icons=officialIcons(card?.iconUrls),special=form==='evolution'?icons.evolutionMedium:form==='hero'?icons.heroMedium:null;
  return [...new Set([special,icons.medium].filter(Boolean))];
}
