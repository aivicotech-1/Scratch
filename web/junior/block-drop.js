import {selectionEnd,tailEnd} from './structure.js';

// Use the visible connections, including nested openings, rather than the row's
// padded rectangle. The preview and final drop use this same calculation.
export function findBlockDrop(host,blocksByScript,source,x,y,zoom=1){
 const movingEnd=source?tailEnd(blocksByScript[source.script].blocks,source.index):0;
 const allowed=(script,index)=>!source||script!==source.script||index<source.index||index>movingEnd;
 const candidates=[];
 const add=(script,index,cx,cy,height,element,priority=0)=>{
  if(allowed(script,index))candidates.push({script,index,x:cx,y:cy,height,element,priority});
 };
 for(const element of host.querySelectorAll('.piece[data-script][data-index]')){
  const script=+element.dataset.script,index=+element.dataset.index;
  if(source&&script===source.script&&index>=source.index&&index<movingEnd)continue;
  const r=element.getBoundingClientRect(),glyph=element.querySelector(':scope>.glyph').getBoundingClientRect();
  add(script,index,r.left,glyph.top+glyph.height/2,glyph.height,element);
  add(script,selectionEnd(blocksByScript[script].blocks,index),r.right,glyph.top+glyph.height/2,glyph.height,element);
  const body=element.querySelector(':scope>.group-body');
  if(body){
   const b=body.getBoundingClientRect(),children=[...body.children].filter(e=>e.matches('.piece'));
   const last=children.at(-1),lastRect=last?.getBoundingClientRect();
   const cx=lastRect?lastRect.right:b.left+4*zoom,cy=last?last.querySelector(':scope>.glyph').getBoundingClientRect():glyph;
   const end=+body.dataset.end;
   // The opening's edges belong to its contents; don't eject a child after End.
   const inOpening=x>=b.left-9*zoom&&x<=b.right+12*zoom&&y>=b.top-5*zoom&&y<=b.bottom+5*zoom;
   const hit=document.elementFromPoint(x,y)?.closest('.piece[data-script]');
   const onChild=hit&&hit!==element&&body.contains(hit);
   if(inOpening&&!onChild&&allowed(script,end))return {script,index:end,x:cx,y:cy.top+cy.height/2,height:cy.height,element:body};
   add(script,end,cx,cy.top+cy.height/2,cy.height,body,1);
  }
 }
 let best=null,score=Infinity;
 for(const candidate of candidates){
  const dx=Math.abs(x-candidate.x),dy=Math.abs(y-candidate.y);
  if(dx>56*zoom||dy>Math.max(25*zoom,candidate.height*.65))continue;
  const distance=dx+dy*1.4-candidate.priority;
  if(distance<score){score=distance;best=candidate;}
 }
 return best;
}
