import {integer} from './firmata.js';

const pair=n=>[n&127,(n>>7)&127];
const cancelled=()=>new DOMException('Board operation cancelled.','AbortError');
export function byteList(value){
 const items=Array.isArray(value)?value:String(value).trim().split(/[\s,]+/);
 if(!items.length||items.length>24)throw Error('Use 1–24 bytes per transfer.');
 return items.map(n=>integer(n,0,255,'Byte'));
}

// Serialize whole bus transactions, not just individual serial writes. Older
// Firmata I²C replies do not carry request IDs, so a timeout requires reconnect.
export class Peripherals {
 constructor(board){this.board=board;this.queue=Promise.resolve();this.request=0;this.timeout=2500;this.pending=null;this.fault=false;}
 reset(){if(this.pending)this.fault=true;this.pending?.reject(cancelled());this.pending=null;}
 supported(mode){if(!this.board.capabilities?.some(pin=>pin[mode]!==undefined))throw Error(`This firmware does not advertise ${mode===6?'I²C':'SPI'} support.`);}
 run(fn){const epoch=this.board.epoch;const check=()=>{if(epoch!==this.board.epoch)throw cancelled();if(this.fault)throw Error('Reconnect the board after the peripheral timeout.');};const task=this.queue.catch(()=>{}).then(async()=>{check();return fn(async bytes=>{check();await this.board.send(bytes);check();},check);});this.queue=task.catch(()=>{});return task;}
 async reply(send,bytes,match){
  let timer;
  const answer=new Promise((resolve,reject)=>{this.pending={match,resolve,reject};timer=setTimeout(()=>{this.fault=true;reject(Error('No peripheral reply. Check wiring and firmware, then reconnect.'));},this.timeout);});
  // Attach handlers before sending: some transports reply synchronously.
  const result=answer.finally(()=>{clearTimeout(timer);this.pending=null;});result.catch(()=>{});
  try{await send(bytes);return await result;}catch(e){this.pending?.reject(e);await result.catch(()=>{});throw e;}
 }
 feed(command,data){const p=this.pending;if(!p)return;const value=p.match(command,data);if(value!==null)p.resolve(value);}
 i2cWrite(address,data){address=integer(address,8,119,'I²C address');data=byteList(data);this.supported(6);return this.run(async send=>{await send([240,120,0,0,247]);await send([240,118,address,0,...data.flatMap(pair),247]);});}
 i2cRead(address,register,count){address=integer(address,8,119,'I²C address');register=integer(register,-1,255,'Register (-1 for none)');count=integer(count,1,24,'Byte count');this.supported(6);return this.run(async send=>{
  await send([240,120,0,0,247]);
  return this.reply(send,[240,118,address,8,...(register<0?[]:pair(register)),...pair(count),247],(cmd,d)=>{
   if(cmd!==119||d.length!==4+count*2||d[0]!==address||d[1]!==0||d[2]+128*d[3]!==Math.max(0,register))return null;
   const out=[];for(let i=4;i<d.length;i+=2){if(d[i]>127||d[i+1]>1)return null;out.push(d[i]+128*d[i+1]);}return out;
  });
 });}
 spiTransfer(cs,data,speed=1000000,mode=0){cs=this.board.pin(cs,1);data=byteList(data);speed=integer(speed,1,10000000,'SPI speed Hz');mode=integer(mode,0,3,'SPI mode');this.supported(12);return this.run(async send=>{
  // A preceding GPIO command may have released the bus pins in Firmata.
  await send([240,104,0,0,247]);
  const packed=Array.from({length:5},(_,i)=>Math.floor(speed/2**(7*i))&127);await send([240,104,1,0,mode*2+1,...packed,8,1,cs,247]);
  const request=this.request++%128;
  return this.reply(send,[240,104,2,0,request,1,data.length,...data.flatMap(pair),247],(cmd,d)=>{
   if(cmd!==104||d[0]!==5||d[1]!==0||d[2]!==request||d[3]!==data.length||d.length!==4+data.length*2)return null;
   const out=[];for(let i=4;i<d.length;i+=2){if(d[i]>127||d[i+1]>1)return null;out.push(d[i]+128*d[i+1]);}return out;
  });
 });}
}
