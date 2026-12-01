// Tobi artwork from the public PictoBlox GUI bundle. See art/tobi/PROVENANCE.md.
export const tobiCostumes = [
 ['standing','Tobi'],['walking-1','Tobi walking 1'],['walking-2','Tobi walking 2'],
 ['walking-3','Tobi walking 3'],['mouth-closed','Tobi mouth closed'],['jump','Tobi Jump']
].map(([builtin,name])=>({builtin,name,icon:'🐻'}));
export const isTobiPose = value => tobiCostumes.some(c=>c.builtin===value);
export const tobiImage = pose => isTobiPose(pose)?'./art/tobi/'+pose+'.svg':null;
export function characterCostumes(a){
 if(a.costumes?.length)return a.costumes;
 if(a.icon==='🐻'&&!a.image&&!a.asset)return tobiCostumes.map(c=>({...c}));
 return [{name:a.name,icon:a.icon,image:a.image,asset:a.asset,builtin:a.builtin}];
}
export function applyCostume(a,c){Object.assign(a,{icon:c.icon||'',image:c.image,asset:c.asset,builtin:c.builtin});}
export function sameCostume(a,c){
 const pose=o=>o.builtin||(o.icon==='🐻'&&!o.image&&!o.asset?'standing':undefined);
 return a.asset===c.asset&&a.image===c.image&&(a.icon||'')===(c.icon||'')&&pose(a)===pose(c);
}
