// Junior motion units are one 24-pixel step on a 480 × 360 logical stage.
// Keep timing independent of frame rate and of the actor's heading.
export const speedFactor = value => ({slow:2,normal:1,fast:.5})[value] ?? 1;
export const moveDuration = (steps,speed=1) => Math.max(0,steps)*200*speed*speed;
export const turnDuration = (degrees,speed=1) => Math.abs(degrees)*10*speed;
export const hopDuration = steps => Math.max(0,steps)*400;
export const hopOffset = (steps,progress) => steps*(progress<.5?progress*2:(1-progress)*2);
export function wrapPosition(value,axis){
 const period=(axis==='x'?481:361)/24;
 if(value>=0&&value<period)return value;
 return ((value%period)+period)%period;
}
export function randomPosition(where,random=Math.random){
 let x=(Math.round(480*(random()-.5))+240)/24;
 let y=(Math.round(360*(random()-.5))+180)/24;
 if(where==='top edge')y=359/24;
 if(where==='bottom edge')y=1/24;
 if(where==='left edge')x=1/24;
 if(where==='right edge')x=479/24;
 // Retain support for older Orbit projects which offered half-stage positions.
 if(where==='left half')x/=2;
 if(where==='right half')x=10+x/2;
 return {x,y};
}
