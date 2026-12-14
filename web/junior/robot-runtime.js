import {ascii,u16,f32} from './robot-protocol.js';
import {robotColors,colorLetters,validateRobotValue,isRobot,robotConditions} from './robot-blocks.js';
import {defaults,driveDirection,servoAngle} from '../boards/calibration.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
export class RobotRuntime{
 constructor(connection){this.connection=connection;this.epoch=0;this.configure({...defaults,speed:100});}
 configure(settings){
  this.settings=settings;this.speed=settings.speed;
  this.stepSpeedPending=this.speed!==100||this.stepSpeedApplied;
 }
 stop(){++this.epoch;return this.connection.halt();}
 require(op){if(!isRobot(op))return;const expected=op.startsWith('q_')?'quarky':'wizbot';if(this.connection.state.phase!=='connected'||this.connection.state.board?.id!==expected)throw Error('Select '+(expected==='quarky'?'Quarky':'Wizbot')+' from Board, then Connect before running this block.');}
 async execute(op,v,extra={}){
  if(op.startsWith('h_'))return this.connection.executeJunior(op,v);
  this.require(op);validateRobotValue(op,v);const epoch=this.epoch,c=this.connection;
  const check=()=>{if(epoch!==this.epoch)throw new DOMException('Robot stopped.','AbortError');this.require(op);};
  const send=async(command,data=[],reply=false,timeout=15000)=>{check();await c.command(command,data,{reply,timeout});check();};
  const rgb=color=>{if(!/^#[0-9a-f]{6}$/i.test(color))throw Error('Choose a valid LED color.');return color.slice(1).match(/../g).map(h=>parseInt(h,16));};
  const n=Number(v),rawDirection=({forward:1,back:2,left:3,right:4})[op.split('_')[1]];
  const direction=rawDirection&&driveDirection(rawDirection,this.settings);
  if(op==='w_when')return;
  if(op==='q_button'||op==='w_button'||op==='q_touch'||op==='w_ir'){
   const s=c.sensors,at=op==='w_button'?s.buttonAt:s.sensorAt;if(!at)throw Error('No board sensor data. Check live-mode firmware and reconnect.');
   if(op==='q_touch')return Boolean(s.touch?.[[15,13,12,14,27].indexOf(n)]);
   if(op==='w_ir'){const [l,r]=String(v).split('-');return Boolean(s.irLeft)===(l==='active')&&Boolean(s.irRight)===(r==='active');}
   return Boolean(s.buttons?.[n-1]);
  }
  if(op==='w_line'){
   c.sensors.checkpoint=false;const start=Date.now();
   while(!c.sensors.checkpoint){check();if(Date.now()-start>60000){await send(145);throw Error('No checkpoint detected within 60 seconds. Check the line and IR calibration.');}await send(151);await wait(c.state.method==='bluetooth'?80:50);}
   await send(145);c.sensors.checkpoint=false;return true;
  }
  if(op==='q_stop'||op==='w_stop'){await send(145);return;}
  if(op==='q_speed'){this.speed=[30,50,100][n-1];return;}
  if(op==='w_speed'){this.speed=n===3?100:50;await send(149,[this.speed]);this.stepSpeedApplied=true;this.stepSpeedPending=false;return;}
  if(op==='q_run'||op==='w_run'){const speed=extra.driveSpeed??this.speed;
   if(!Number.isInteger(speed)||speed<0||speed>100)throw Error('Use a speed from 0 to 100.');
   await send(147,[driveDirection(n,this.settings),speed]);return;}
  if(direction){
   if(op.startsWith('q_'))await send(155,[direction,this.speed,...f32(n)],true,n*1000+10000);
   else {
    if(this.stepSpeedPending&&n>0){
     await send(149,[this.speed]);this.stepSpeedApplied=true;this.stepSpeedPending=false;
    }
    for(let i=0;i<Math.floor(n);i++)await send(15,[direction],true);const fraction=Math.round((n%1)*100);if(fraction)await send(15,[direction+4,fraction],true);}
   return;
  }
  switch(op){
   case 'q_sound':await send(148,ascii(String(v)));break;
   case 'q_color':await send(143,ascii(colorLetters[robotColors.indexOf(v)].repeat(35)));break;
   case 'q_matrix':await send(143,ascii(v));break;
   case 'q_clear':await send(138);break;
   case 'q_emotion':await send(152,[n]);break;
   case 'q_animation':await send(153,[n],true);break;
   case 'q_pattern':{const delay=Number(extra.delay??1);if(!Number.isFinite(delay)||delay<0||delay>65)throw Error('Pattern delay must be between 0 and 65 seconds.');await send(142,[n,...u16(Math.round(delay*1000))],true,20000+delay*1000);break;}
   case 'q_text':{const text=ascii(String(v).slice(0,120)),color=rgb(extra.color||'#ffc800');if(text.length===1)await send(158,[...color,...text]);else if(text.length)await send(156,[3,...color,...text],true,15000+text.length*1500);break;}
   case 'w_grid':await send(19,[0]);break;case 'w_draw':await send(19,[1]);break;
   // Match the Junior send delay so successive LED changes remain visible.
   case 'w_color':{const [r,g,b]=rgb(v);await send(136,[3,100,g,r,b]);await wait(250);check();break;}
   case 'w_off':await send(136,[3,0,0,0,0]);await wait(250);check();break;
   case 'w_motorleft':case 'w_motorright':await send(9,[op==='w_motorleft'?76:82,driveDirection(n,this.settings),this.speed]);break;
   case 'w_angleleft':case 'w_angleright':{let angle=Math.round(n);while(angle>0){const part=Math.min(180,angle);await send(161,[(op==='w_angleleft')!==this.settings.reverseTurns?2:1,part],true);angle-=part;}break;}
   case 'w_arc':{const arcs=[[1,1,50,0,1840],[0,0,0,50,1840],[1,1,0,50,1840],[0,0,50,0,1840],[1,1,60,20,2100],[0,0,20,60,2100],[1,1,20,60,2100],[0,0,60,20,2100]],a=arcs[n-1];await send(157,[...a.slice(0,4),...f32(a[4])],true);break;}
   case 'w_diagonalforward':case 'w_diagonalback':for(let i=0;i<Math.floor(n);i++){const d=op==='w_diagonalforward'?1:0;await send(157,[d,d,50,50,...f32(1555)],true);}break;
   case 'w_calibrate':await send(132,[],true,60000);break;
   case 'w_servo':await send(33,[0,servoAngle(v,this.settings)]);break;
   case 'w_note':{
    // The inspected Junior helper uses this same melody for every tone selector.
    const melody=[330,330,349,330,392,349,0,330,330,349,330,440,392,0,330,330,659,523,494,440,0,349,349,330,330,392,349,0,330,330,349,330,440,392,0,330,330,659,523,494,440,0,587,587,523,440,392,349,0,349,349,330,330,392,349];
    for(const frequency of melody){check();if(frequency)await send(156,[...u16(frequency),...u16(500)],true,5000);else await wait(1000);}break;
   }
   default:if(!robotConditions.has(op))throw Error('Unknown robot block: '+op);
  }
 }
}
