import {robotConditions} from './robot-blocks.js';
// Keep the version-1 flat file format, but expose paired groups to the editor.
export const groupOps = new Set(['repeat','forever','ifkey','ifexpression','ifhandsign',...robotConditions]);
export function groupEnd(blocks,start) {
 let depth=0;
 for(let i=start;i<blocks.length;i++){
  if(groupOps.has(blocks[i].op))depth++;
  if(blocks[i].op==='end'&&--depth===0)return i;
 }
 return blocks.length;
}
export function balanceGroups(blocks) {
 let depth=0;
 const result=[];
 for(const b of blocks){
  if(b.op==='end'){if(!depth)continue;depth--;}
  if(groupOps.has(b.op))depth++;
  result.push(b);
 }
 while(depth-->0)result.push({op:'end'});
 return result;
}
export function selectionEnd(blocks,index) {
 return groupOps.has(blocks[index]?.op)?Math.min(blocks.length,groupEnd(blocks,index)+1):index+1;
}
export function tailEnd(blocks,index){
 const parents=[];
 for(let i=0;i<index;i++){
  if(groupOps.has(blocks[i].op))parents.push(groupEnd(blocks,i));
  while(parents.length&&parents.at(-1)<=i)parents.pop();
 }
 return parents.at(-1)??blocks.length;
}
