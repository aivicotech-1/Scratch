// Advance rainbow color by distance, so drawing speed does not change the result.
export function drawPenLine(context,actor,x,y){
 const startX=actor.x*40,startY=600-actor.y*40,endX=x*40,endY=600-y*40;
 const dx=endX-startX,dy=endY-startY,distance=Math.hypot(dx,dy);
 if(!actor.down||!distance)return;
 context.lineWidth=actor.width||5;
 const rainbow=actor.ink==='random'; // Retain the saved value used by existing projects.
 // Overlapping round ends avoid antialiased seams between animation frames.
 context.lineCap='round';
 const steps=rainbow?Math.ceil(distance/4):1,hue=actor.inkHue||0;
 for(let i=0;i<steps;i++){
  const from=i/steps,to=(i+1)/steps;
  const x1=startX+dx*from,y1=startY+dy*from,x2=startX+dx*to,y2=startY+dy*to;
  if(rainbow){
   const gradient=context.createLinearGradient(x1,y1,x2,y2);
   gradient.addColorStop(0,`hsl(${(hue+distance*from*2)%360} 100% 50%)`);
   gradient.addColorStop(1,`hsl(${(hue+distance*to*2)%360} 100% 50%)`);
   context.strokeStyle=gradient;
  }else context.strokeStyle=actor.ink;
  context.beginPath();context.moveTo(x1,y1);context.lineTo(x2,y2);context.stroke();
 }
 if(rainbow)actor.inkHue=(hue+distance*2)%360;
}
