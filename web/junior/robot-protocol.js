// Independently implemented Junior board wire protocol. See docs/junior-robots.md.
export const SERVICE=0xf005;
export const RX='5261da01-fa7e-42ab-850b-7c80220097cc';
export const TX='5261da02-fa7e-42ab-850b-7c80220097cc';
export function packet(command,action=2,data=[]){
 if(data.length>252||data.some(n=>!Number.isInteger(n)||n<0||n>255))throw Error('Invalid robot command bytes.');
 return Uint8Array.from([255,85,data.length+3,0,action,command,...data]);
}
export const u16=n=>[n&255,(n>>8)&255];
export function f32(n){const b=new Uint8Array(4);new DataView(b.buffer).setFloat32(0,n,true);return [...b];}
export function ascii(text){if(!/^[\x20-\x7e]*$/.test(text))throw Error('The board display supports English letters, numbers and punctuation.');return [...text].map(c=>c.charCodeAt(0));}
export function firmware(value,board){
 const parts=typeof value==='string'&&value.startsWith('FI#')?value.match(/\d+/g):null;
 if(!parts||parts.length<3||parts[0]+'.'+parts[1]!=='5.1'||parts[2]!==({quarky:'5',wizbot:'11'})[board])throw Error('Compatible '+board+' firmware was not detected. Install its PictoBlox live-mode firmware and reconnect.');
 return parts[0]+'.'+parts[1];
}
export class FrameReader{
 constructor(board,receive){this.board=board;this.receive=receive;this.bytes=[];}
 push(chunk){
  this.bytes.push(...chunk);let b=this.bytes;
  while(b.length>=4){
   if(b[0]!==255||b[1]!==85){b.shift();continue;}
   const type=b[3];let length=({1:1,2:4,3:2,5:4,6:4,7:1,8:this.board==='quarky'?16:14})[type];
   if(type===4){if(b.length<5)break;length=1+b[4];}
   if(length===undefined){b.shift();continue;}
   const end=4+length;if(b.length<end+2)break;
   if(b[end]!==13||b[end+1]!==10){b.shift();continue;}
   const data=Uint8Array.from(b.slice(4,end)),view=new DataView(data.buffer);let value;
   if(type===1||type===7)value=data[0];
   if(type===2||type===5)value=view.getFloat32(0,true);
   if(type===3)value=view.getUint16(0,true);
   if(type===6)value=view.getInt32(0,true);
   if(type===4)value=String.fromCharCode(...data.slice(1));
   const frame={index:b[2],type,data,value};b.splice(0,end+2);this.receive(frame);
  }
  if(b.length>1024)this.bytes=b.slice(-3);
 }
}
export function sensorUpdate(board,frame,previous={}){
 const d=frame.data,bit=(v,n)=>Boolean(v&(1<<n));
 if(frame.type===7)return {checkpoint:Boolean(frame.value),checkpointAt:Date.now()};
 if(frame.type!==8)return null;
 if(board==='quarky'){
  const raw=Array.from({length:5},(_,i)=>bit(d[5],i));
  return {buttons:[bit(d[0],0),bit(d[0],1),bit(d[0],2)],touch:raw.map((v,i)=>v&&Boolean(previous.touchRaw?.[i])),touchRaw:raw,irLeft:bit(d[0],3),irRight:bit(d[0],4),sensorAt:Date.now()};
 }
 if(d[13]===0)return {irLeft:bit(d[0],2),irRight:bit(d[0],5),sensorAt:Date.now()};
 if(d[13]===1||d[13]===2){
  const buttons=[...(previous.buttons||Array(8).fill(false))];
  if(d[13]===1)for(let i=0;i<4;i++)buttons[i]=bit(d[1],i);
  else [6,4,5,7].forEach((index,i)=>buttons[index]=bit(d[1],i));
  return {buttons,buttonAt:Date.now()};
 }
 if(d[13]===3)return {checkpoint:Boolean(d[0]),checkpointAt:Date.now()};
 if(d[13]===4&&d[1]===1)return {stop:true};
 return {};
}
