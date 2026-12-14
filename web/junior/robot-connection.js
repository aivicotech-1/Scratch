import {SERVICE,RX,TX,packet,FrameReader,firmware,sensorUpdate} from './robot-protocol.js';
export const boards=[{id:'quarky',name:'Quarky',image:'quarky-board.svg'},{id:'wizbot',name:'Wizbot',image:'robots/wizbot-board.svg'}];
export const wizbotModels=[{id:'maxx',name:'Wizbot Maxx',image:'robots/wizbot-maxx-board.svg'},{id:'wizbot',name:'Wizbot',image:'robots/wizbot-board.svg'}];
export const boardLabel=state=>state.board?.id==='wizbot'?state.wizbotModel.name:state.board?.name;
const cancelled=()=>new DOMException('Robot operation cancelled.','AbortError');
const bounded=(promise,ms,message)=>Promise.race([promise,new Promise((_,reject)=>{const id=setTimeout(()=>reject(Error(message)),ms);promise.then(()=>clearTimeout(id),()=>clearTimeout(id));})]);
export class BoardConnection{
 constructor(platform=navigator,storage=localStorage){
  this.platform=platform;this.storage=storage;this.listeners=new Set();this.sensorListeners=new Set();this.epoch=0;this.commandEpoch=0;this.link=null;this.pending=null;this.queue=Promise.resolve();this.writes=Promise.resolve();this.sensors={};
  // Board selection is scoped to this editor session, never restored from storage.
  let model;try{model=storage.getItem('orbit.junior.wizbot.model.v1');}catch{}
  try{storage.removeItem('orbit.junior.board.v1');}catch{}
  this.state={board:null,wizbotModel:wizbotModels.find(m=>m.id===model)||wizbotModels[1],phase:'disconnected',method:null,deviceName:'',message:''};
 }
 subscribe(fn){this.listeners.add(fn);fn(this.state);return()=>this.listeners.delete(fn);}
 onSensors(fn){this.sensorListeners.add(fn);return()=>this.sensorListeners.delete(fn);}
 update(values){Object.assign(this.state,values);this.listeners.forEach(fn=>fn(this.state));}
 async select(id,modelId=this.state.wizbotModel.id){
  if(id===null){await this.disconnect();this.update({board:null,message:''});try{this.storage.removeItem('orbit.junior.board.v1');}catch{}return;}
  const board=boards.find(b=>b.id===id),wizbotModel=wizbotModels.find(m=>m.id===modelId);
  if(!board)throw Error('Unknown board.');if(!wizbotModel)throw Error('Unknown Wizbot model.');
  if(board===this.state.board&&(id!=='wizbot'||wizbotModel===this.state.wizbotModel))return;
  await this.disconnect();this.update({board,wizbotModel,message:''});
  try{this.storage.setItem('orbit.junior.wizbot.model.v1',wizbotModel.id);}catch{}
 }
 cancelCommands(){++this.commandEpoch;this.pending?.reject(cancelled());this.pending=null;this.queue=Promise.resolve();}
 write(bytes,link=this.link){
  const task=this.writes.catch(()=>{}).then(()=>{if(!link||link!==this.link)throw cancelled();return bounded(Promise.resolve(link.write(bytes)),3000,'Board write timed out. Reconnect the device.');});
  this.writes=task.catch(()=>{});return task;
 }
 command(command,data=[],{reply=false,timeout=15000,internal=false,accept=frame=>!(frame.type===4&&String(frame.value).startsWith('FI#'))}={}){
  const epoch=this.commandEpoch,link=this.link;
  const task=this.queue.catch(()=>{}).then(async()=>{
   if(epoch!==this.commandEpoch||link!==this.link)throw cancelled();
   if(!link||(!internal&&this.state.phase!=='connected'))throw Error('Choose and connect your board before running robot blocks.');
   if(!reply){try{await this.write(packet(command,2,data),link);}catch(error){this.disconnect().catch(()=>{});throw error;}return;}
   return new Promise((resolve,reject)=>{
    const finish=(error,value)=>{clearTimeout(timer);if(this.pending===pending)this.pending=null;error?reject(error):resolve(value);};
    const pending={accept,resolve:value=>finish(null,value),reject:error=>finish(error)};
    const timer=setTimeout(()=>{const error=Error('The board did not reply. Reconnect and check its live-mode firmware.');finish(error);this.disconnect().then(()=>this.update({message:error.message})).catch(()=>{});},timeout);
    this.pending=pending;this.write(packet(command,1,data),link).catch(error=>{finish(error);this.disconnect().catch(()=>{});});
   });
  });
  this.queue=task.catch(()=>{});return task;
 }
 receive(frame){
  const update=sensorUpdate(this.state.board.id,frame,this.sensors);
  if(update){const before=this.sensors;this.sensors={...before,stop:false,...update};this.sensorListeners.forEach(fn=>fn(this.sensors,before));return;}
  if(frame.index===0&&this.pending?.accept(frame))this.pending.resolve(frame.value);
 }
 async halt(){
  const hadPending=Boolean(this.pending),link=this.link;this.cancelCommands();
  if(!link||this.state.phase!=='connected')return;
  const task=(async()=>{await this.write(packet(145),link);if(this.state.board.id==='wizbot')await this.write(packet(154),link);
   // Firmware replies have no unique request ID. Close after an interrupted reply.
   if(hadPending)await this.disconnect(false);
  })();this.queue=task.catch(()=>{});return task;
 }
 async disconnect(sendStop=true){
  ++this.epoch;this.cancelCommands();const link=this.link,ready=this.state.phase==='connected';
  if(!link){this.update({phase:'disconnected',method:null,deviceName:''});return;}
  this.update({phase:'disconnecting'});
  try{if(sendStop&&ready)try{await this.write(packet(145),link);if(this.state.board?.id==='wizbot')await this.write(packet(154),link);}catch{}
   if(this.link===link)this.link=null;link.remove();await bounded(Promise.resolve(link.close()),3000,'Device close timed out.');
  }finally{this.sensors={};this.update({phase:'disconnected',method:null,deviceName:'',message:'Disconnected. Reconnect to run robot blocks.'});}
 }
 lost(link){if(!link||this.link!==link)return;this.link=null;++this.epoch;this.cancelCommands();this.sensors={};link.remove();Promise.resolve(link.close()).catch(()=>{});this.update({phase:'disconnected',method:null,deviceName:'',message:'Device disconnected. Reconnect to run robot blocks.'});}
 async connect(method,{showAll=false,baudRate=115200}={}){
  if(!this.state.board)throw Error('Choose a board first.');if(this.state.phase!=='disconnected')return;
  if(!['serial','bluetooth'].includes(method))throw Error('Unknown connection method.');
  const api=this.platform[method];if(!api){this.update({message:'Use Chrome or Edge on localhost or HTTPS for this connection.'});return;}
  const token=++this.epoch,board=this.state.board;let link;
  this.cancelCommands();this.sensors={};this.update({phase:'connecting',method,message:'Choose your '+boardLabel(this.state)+' in the browser device window.'});
  const parser=new FrameReader(board.id,frame=>{if(token===this.epoch)this.receive(frame);});
  try{
   if(method==='serial'){
    const port=await api.requestPort();if(token!==this.epoch)return;await port.open({baudRate});
    if(token!==this.epoch){await port.close();return;}
    if(!port.readable||!port.writable){await port.close();throw Error('This serial port does not provide readable and writable streams.');}
    const reader=port.readable.getReader(),writer=port.writable.getWriter();let readTask;
    const lost=e=>{if(e.target===port||e.port===port)this.lost(link);};
    link={write:data=>writer.write(data),remove:()=>api.removeEventListener('disconnect',lost),close:async()=>{await reader.cancel().catch(()=>{});await readTask;writer.releaseLock();await port.close();}};
    this.link=link;api.addEventListener('disconnect',lost);
    readTask=(async()=>{try{while(this.link===link){const {value,done}=await reader.read();if(done)break;if(value)parser.push(value);}}catch{}finally{reader.releaseLock();if(this.link===link)queueMicrotask(()=>this.lost(link));}})();
    this.update({deviceName:'USB serial port'});
   }else{
    const device=await api.requestDevice(showAll?{acceptAllDevices:true,optionalServices:[SERVICE]}:{filters:[{services:[SERVICE]}]});if(token!==this.epoch)return;
    if(!device.gatt)throw Error('This device does not support Bluetooth GATT.');
    const lost=()=>this.lost(link);let rx,notify;
    link={remove:()=>{device.removeEventListener('gattserverdisconnected',lost);rx?.removeEventListener('characteristicvaluechanged',notify);},close:()=>device.gatt.disconnect()};
    const server=await device.gatt.connect();if(token!==this.epoch){link.close();return;}
    this.link=link;
    const service=await bounded(server.getPrimaryService(SERVICE),7000,'Board service is unavailable.');rx=await bounded(service.getCharacteristic(RX),7000,'Board receive channel is unavailable.');const tx=await bounded(service.getCharacteristic(TX),7000,'Board command channel is unavailable.');
    notify=e=>{const v=e.target.value;parser.push(new Uint8Array(v.buffer,v.byteOffset,v.byteLength));};
    link.write=data=>tx.properties?.writeWithoutResponse&&!tx.properties.write?tx.writeValueWithoutResponse(data):tx.writeValueWithResponse?tx.writeValueWithResponse(data):tx.writeValue(data);
    rx.addEventListener('characteristicvaluechanged',notify);await rx.startNotifications();
    if(token!==this.epoch){link.remove();link.close();return;}
    device.addEventListener('gattserverdisconnected',lost);this.link=link;this.update({deviceName:device.name||board.name});
   }
   this.update({message:'Checking board firmware…'});
   const identity=await this.command(130,[],{reply:true,internal:true,timeout:7000,accept:f=>f.type===4&&typeof f.value==='string'&&f.value.startsWith('FI#')});
   const version=firmware(identity,board.id);if(token!==this.epoch)return;
   this.update({phase:'connected',firmwareVersion:version,message:board.name+' firmware '+version+' ready. Robot blocks can control this board.'});
  }catch(error){
   if(this.link===link)this.link=null;this.cancelCommands();
   if(link){link.remove();try{await link.close();}catch{}}
   if(token!==this.epoch)return;
   const message=error.name==='NotFoundError'?'No device selected.':['NotAllowedError','SecurityError'].includes(error.name)?'Device permission was not granted.':error.message;
   this.update({phase:'disconnected',method:null,deviceName:'',message});
  }
 }
}
