import {services,characteristics,extendedMethods} from './microbit-services.js';
export {services} from './microbit-services.js';
const cancelled=()=>new DOMException('Board operation cancelled.','AbortError');
export class Microbit {
 constructor(platform,onLost=()=>{}){this.platform=platform;this.onLost=onLost;this.epoch=0;this.timeout=5000;this.queue=Promise.resolve();this.chars=new Map();this.notifications=new Map();this.resetBuffers();}
 resetBuffers(){this.uartBuffer='';this.uartDecoder=new TextDecoder();this.uartOverflow=false;this.events=[];this.eventOverflow=false;this.notificationError=null;this.calibrationState='Unknown';this.pinOutputs=new Map();}
 async connect(){
  if(!this.platform.bluetooth)throw Error('Bluetooth is unavailable. Use a supported browser and enable Bluetooth.');const token=++this.epoch;
  try{const device=await this.platform.bluetooth.requestDevice({filters:[{namePrefix:'BBC micro:bit'},{namePrefix:'micro:bit'}],optionalServices:Object.values(services)});if(token!==this.epoch)throw cancelled();this.device=device;this.lost=()=>{this.close();this.onLost();};device.addEventListener('gattserverdisconnected',this.lost);const server=await device.gatt.connect();if(token!==this.epoch){device.gatt.disconnect();throw cancelled();}
   for(const [group,id]of Object.entries(services)){let service;try{service=await server.getPrimaryService(id);}catch(e){if(e.name==='NotFoundError')continue;throw e;}for(const [name,[key,char]]of Object.entries(characteristics)){if(key!==group)continue;try{this.chars.set(name,await service.getCharacteristic(char));}catch(e){if(e.name!=='NotFoundError')throw e;}}}
   if(token!==this.epoch)throw cancelled();if(!this.chars.size)throw Error('Enable a supported Bluetooth service in your micro:bit program.');
  }catch(e){this.close();throw e;}
 }
 length(data,min){if(!data||data.byteLength<min)throw Error('Incomplete micro:bit Bluetooth response.');}
 require(name){if(!this.device?.gatt.connected)throw Error('micro:bit is disconnected.');const c=this.chars.get(name);if(!c)throw Error(`Enable the micro:bit ${characteristics[name]?.[0]||name} Bluetooth service and ${name} characteristic in its program.`);return c;}
 enqueue(fn){const token=this.epoch;const check=()=>{if(token!==this.epoch)throw cancelled();if(!this.device?.gatt.connected)throw Error('micro:bit is disconnected.');};
  const task=this.queue.catch(()=>{}).then(async()=>{check();if(this.notificationError){const e=this.notificationError;this.notificationError=null;throw e;}
   const wait=async promise=>{let timer;try{const result=await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>{this.close();this.onLost();reject(Error('Bluetooth operation timed out. Reconnect the micro:bit.'));},this.timeout);})]);check();return result;}finally{clearTimeout(timer);}};
   const io=async(name,bytes)=>{check();const c=this.require(name);return wait(bytes!==undefined?c.writeValueWithResponse(Uint8Array.from(bytes)):c.readValue());};io.check=check;io.wait=wait;return fn(io);
  });this.queue=task.catch(()=>{});return task;
 }
 operation(name,bytes){return this.enqueue(io=>io(name,bytes));}
 async notify(name,handler,io){io.check();if(this.notifications.has(name))return;const c=this.require(name);if(typeof c.startNotifications!=='function')throw Error(`The micro:bit ${name} characteristic does not support notifications.`);const device=this.device;const fn=event=>{if(device!==this.device)return;try{handler(event.target.value);}catch(e){this.notificationError=e;}};c.addEventListener('characteristicvaluechanged',fn);this.notifications.set(name,{c,fn});try{await io.wait(c.startNotifications());}catch(e){c.removeEventListener('characteristicvaluechanged',fn);this.notifications.delete(name);throw e;}}
 text(value){value=String(value);if(!/^[\x20-\x7e]{0,20}$/.test(value))throw Error('micro:bit text supports up to 20 English letters, numbers and punctuation.');return this.operation('text',[...value].map(c=>c.charCodeAt(0)));}
 matrix(value){const bits=String(value).replace(/[\s,]/g,'');if(!/^[01]{25}$/.test(bits))throw Error('Use 25 zeros or ones for the 5 × 5 display, row by row.');return this.operation('matrix',Array.from({length:5},(_,i)=>parseInt(bits.slice(i*5,i*5+5),2)));}
 async button(value){if(!['A','B'].includes(value))throw Error('Choose button A or B.');const data=await this.operation('button'+value);this.length(data,1);return data.getUint8(0)>0;}
 async acceleration(axis){if(!['x','y','z'].includes(axis))throw Error('Choose x, y or z.');const data=await this.operation('acceleration');this.length(data,6);return data.getInt16(['x','y','z'].indexOf(axis)*2,true);}
 async temperature(){const d=await this.operation('temperature');this.length(d,1);return d.getInt8(0);}
 async stop(){++this.epoch;this.notificationError=null;if(!this.device?.gatt.connected)return;return this.enqueue(async io=>{for(const [pin,type]of this.pinOutputs){if(type==='pwm')await io('pinPWM',[pin,0,0,32,78,0,0]);else await io('pinData',[pin,0]);}this.pinOutputs.clear();if(this.chars.has('matrix'))await io('matrix',[0,0,0,0,0]);});}
 close(){++this.epoch;const d=this.device;this.device=null;for(const {c,fn}of this.notifications.values())c.removeEventListener('characteristicvaluechanged',fn);this.notifications.clear();this.chars.clear();if(d){d.removeEventListener('gattserverdisconnected',this.lost);d.gatt.disconnect();}this.queue=Promise.resolve();this.resetBuffers();}
}
Object.assign(Microbit.prototype,extendedMethods);
