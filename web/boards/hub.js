import {firmware} from '../junior/robot-protocol.js';
import {BoardConnection,boardLabel} from '../junior/robot-connection.js';
import {RobotRuntime} from '../junior/robot-runtime.js';
import {calibration,defaults,servoAngle} from './calibration.js';
import {Firmata,integer} from './firmata.js';
import {Microbit} from './microbit.js';
import {MicrobitUSB} from './microbit-usb.js';
import {FirmataWiFi} from './wifi.js';
export const catalogue=[
 {id:'quarky',name:'Quarky',methods:['serial','bluetooth'],help:'Requires compatible Quarky live-mode firmware 5.1.'},
 {id:'wizbot',name:'Wizbot',methods:['serial','bluetooth'],help:'Requires compatible Wizbot live-mode firmware 5.1.'},
 {id:'maxx',name:'Wizbot Maxx',methods:['serial','bluetooth'],help:'Uses the Wizbot live-mode protocol. Maxx hardware compatibility still needs device testing.'},
 {id:'arduino',name:'Arduino',methods:['serial'],help:'First time using USB? Choose Firmware to install StandardFirmata for Uno R3, classic Nano or Mega 2560. Then connect at 57600 baud.'},
 {id:'esp32',name:'ESP32',methods:['serial','wifi'],help:'First time using USB? Choose Firmware to install Blocks Orbit Live Control at 115200 baud. Wi-Fi requires separate TCP Firmata firmware and a local bridge.'},
 {id:'microbit',name:'micro:bit',methods:['serial','bluetooth'],help:'USB: requires existing micro:bit MicroPython firmware; connecting interrupts its running program and sends live commands only. Bluetooth: enable the services you need in the micro:bit program (LED, buttons, sensors, pins, UART and events), then pair it. New advanced controls require Bluetooth. Only enabled services are available.'}
];
export class BoardHub {
 // Preferences are stored separately for each model. A session always opens without a board.
 get defaults(){
  return {...defaults,baudRate:this.id==='arduino'?57600:115200,showAll:false,speed:100,pin:13,scrollDelay:120};
 }
 get preferences(){
  const values={...this.defaults};
  if(!this.id)return values;
  let saved;
  try{saved=JSON.parse(this.legacy.storage.getItem('orbit.board.settings.v1.'+this.id));}catch{}
  const valid=(key,min,max)=>Number.isInteger(saved?.[key])&&saved[key]>=min&&saved[key]<=max;
  if(valid('baudRate',1200,1000000))values.baudRate=saved.baudRate;
  if(valid('pin',0,127))values.pin=saved.pin;
  if(valid('scrollDelay',1,65535))values.scrollDelay=saved.scrollDelay;
  try{Object.assign(values,calibration(saved));}catch{/* Ignore invalid stored limits. */}
  if((this.id==='quarky'?[30,50,100]:[50,100]).includes(saved?.speed))values.speed=saved.speed;
  values.showAll=saved?.showAll===true;
  return values;
 }
 savePreferences(values){
  if(!this.id)throw Error('Select a board first.');
  const merged={...this.preferences,...values};
  const {baudRate,showAll,speed,pin,scrollDelay}=merged;
  const profile=calibration(merged);
  this.legacy.storage.setItem('orbit.board.settings.v1.'+this.id,JSON.stringify({...profile,baudRate,showAll,speed,pin,scrollDelay}));
  if(!this.generic)this.runtime.configure(this.preferences);
 }
 constructor(platform=globalThis.navigator,storage=globalThis.localStorage){this.platform=platform;this.legacy=new BoardConnection(platform,storage);this.runtime=new RobotRuntime(this.legacy);this.listeners=new Set();this.state={...this.legacy.state};this.generic=null;this.selection=null;this.epoch=0;this.error='';this.lastValue='';this.legacy.subscribe(s=>{if(!this.generic&&(!this.selection||['quarky','wizbot','maxx'].includes(this.selection)))this.update({...s});});}
 update(s){Object.assign(this.state,s);if(!this.generic)Object.assign(this.legacy.state,s);this.listeners.forEach(fn=>fn(this.state));}
 subscribe(fn){this.listeners.add(fn);fn(this.state);return()=>this.listeners.delete(fn);}
 onSensors(fn){return this.legacy.onSensors(fn);}
 get sensors(){return this.legacy.sensors;}set sensors(v){this.legacy.sensors=v;}
 get link(){return this.legacy.link;}set link(v){this.legacy.link=v;}
 command(...args){return this.legacy.command(...args);}
 get id(){return this.state.board?.id==='wizbot'&&this.state.wizbotModel.id==='maxx'?'maxx':this.state.board?.id||null;}
 get name(){return boardLabel(this.state)||'None';}
 async select(id,model){if(id==='wizbot'&&model==='maxx')id='maxx';if(id!==null&&!catalogue.some(b=>b.id===id))throw Error('Unknown board.');if(id===this.id)return;await this.disconnect();this.selection=id;this.error='';this.lastValue='';if(!id||['quarky','wizbot','maxx'].includes(id)){this.generic=null;await this.legacy.select(id==='maxx'?'wizbot':id,id==='maxx'?'maxx':model||'wizbot');this.runtime.configure(this.preferences);this.update({...this.legacy.state});}else{await this.legacy.select(null);this.generic=id==='microbit'?new Microbit(this.platform,()=>this.lost()):new Firmata(this.platform,()=>this.lost());this.update({board:catalogue.find(b=>b.id===id),phase:'disconnected',message:'',method:null,deviceName:''});}}
 async connect(method,options={}){if(!this.id)throw Error('Choose a board first.');if(!catalogue.find(b=>b.id===this.id).methods.includes(method))throw Error('This board does not support that connection method.');if(this.state.phase!=='disconnected')return;this.error='';const prefs=this.preferences;if(!this.generic)return this.legacy.connect(method,{baudRate:prefs.baudRate,showAll:prefs.showAll,...options});const token=++this.epoch;this.update({phase:'connecting',method,message:method==='wifi'?'Connecting to the local Wi-Fi bridge…':'Choose your device in the browser connection window.'});try{if(this.id==='microbit'){this.generic=method==='serial'?new MicrobitUSB(this.platform,()=>this.lost()):new Microbit(this.platform,()=>this.lost());await this.generic.connect();}else if(method==='wifi'){this.generic=new FirmataWiFi(this.platform,()=>this.lost());await this.generic.connectNetwork(options.url,options.timeout);}else{if(this.generic instanceof FirmataWiFi)this.generic=new Firmata(this.platform,()=>this.lost());await this.generic.connect(options.baudRate??prefs.baudRate,options.timeout,options.port);}if(token!==this.epoch)throw Error('Connection cancelled.');this.update({phase:'connected',deviceName:this.name,message:'Connected. Firmware capabilities checked.'});}catch(e){if(token===this.epoch){this.error=e.message;this.update({phase:'disconnected',method:null,message:e.message});}throw e;}}
 lost(){++this.epoch;this.error='Device disconnected. Reconnect to continue.';this.update({phase:'disconnected',method:null,deviceName:'',message:this.error});}
 async disconnect(){++this.epoch;if(this.generic){const device=this.generic;this.update({phase:'disconnecting'});try{if(this.state.method)await device.stop().catch(()=>{});await device.close();}finally{this.update({phase:'disconnected',method:null,deviceName:'',message:''});}}else{this.runtime.epoch++;await this.legacy.disconnect();}this.lastValue='';}
 async halt(){this.update({stopRevision:(this.state.stopRevision||0)+1});if(this.generic)return this.generic.stop();return this.runtime.stop();}
 async execute(board,op,args={}){const expected=board==='maxx'?'wizbot':board;try{if(this.state.board?.id!==expected||this.state.phase!=='connected')throw Error(`Select and connect ${catalogue.find(b=>b.id===board)?.name||board} before running this command.`);let result;if(!this.generic){result=await this.runtime.execute(op,args.VALUE,args);}else switch(op){case 'magneticField':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.magneticField(String(args.VALUE));break;case 'heading':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.heading();break;case 'scrollDelay':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.scrollDelay(args.VALUE);break;case 'sensorPeriod':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.sensorPeriod(args.SENSOR,args.VALUE);break;case 'calibrate':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.calibrate();break;case 'calibrationStatus':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.calibrationStatus();break;case 'pinWrite':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.pinWrite(args.PIN,args.VALUE);break;case 'pinRead':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.pinRead(args.PIN);break;case 'pinAnalogRead':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.pinRead(args.PIN,true);break;case 'pinPWM':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.pinPWM(args.PIN,args.VALUE,args.PERIOD);break;case 'uartListen':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.uartListen();break;case 'uartSend':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.uartSend(args.VALUE);break;case 'uartRead':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.uartRead();break;case 'listenEvents':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.listenEvents(args.TYPE,args.VALUE);break;case 'sendEvent':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.sendEvent(args.TYPE,args.VALUE);break;case 'readEvents':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.readEvents();break;case 'eventRequirements':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.eventRequirements();break;case 'deviceInfo':if(this.id!=='microbit'||this.state.method!=='bluetooth')throw Error('This command requires a micro:bit Bluetooth connection.');result=await this.generic.deviceInfo(args.VALUE);break;case 'i2cWrite':result=await this.generic.peripherals.i2cWrite(args.ADDRESS,args.DATA);break;case 'i2cRead':result=await this.generic.peripherals.i2cRead(args.ADDRESS,args.REGISTER,args.COUNT);break;case 'spiTransfer':result=await this.generic.peripherals.spiTransfer(args.PIN,args.DATA,args.SPEED,args.MODE);break;case 'digitalWrite':result=await this.generic.digitalWrite(args.PIN,args.VALUE);break;case 'pwmWrite':result=await this.generic.analogWrite(args.PIN,args.VALUE);break;case 'servoWrite':{
  const prefs=this.preferences;
  const angle=integer(args.VALUE,0,180,'Servo angle');
  result=await this.generic.analogWrite(args.PIN,Number(args.PIN)===prefs.servoPin?servoAngle(angle,prefs):angle,true);
  break;
 }case 'digitalRead':result=await this.generic.read(args.PIN);break;case 'analogRead':result=await this.generic.read(args.PIN,true);break;case 'text':result=await this.generic.text(args.VALUE);break;case 'matrix':result=await this.generic.matrix(args.VALUE);break;case 'button':result=await this.generic.button(String(args.VALUE));break;case 'acceleration':result=await this.generic.acceleration(String(args.VALUE));break;case 'temperature':result=await this.generic.temperature();break;case 'stop':result=await this.generic.stop();break;default:throw Error('Unsupported board command.');}this.error='';this.update({message:''});if(result!==undefined)this.lastValue=result;return result??true;}catch(e){this.error=e.message;this.update({message:e.message});throw e;}}
 async checkConnection(){
  const {phase,method}=this.state;
  if(phase!=='connected')throw Error('Connect a board to check its response.');
  const device=this.generic,token=this.epoch;
  let result;
  if(!device){
   const identity=await this.legacy.command(130,[],{reply:true,timeout:7000,
    accept:f=>f.type===4&&typeof f.value==='string'&&f.value.startsWith('FI#')});
   result='Robot replied · firmware '+firmware(identity,this.state.board?.id);
  }else if(this.id==='microbit'){
   if(method==='serial'||device.chars.has('temperature')){
    result='Temperature response · '+await device.temperature()+' °C';
   }else if(device.chars.has('buttonA')){
    result='Button A response · '+((await device.button('A'))?'pressed':'released');
   }else if(device.chars.has('acceleration')){
    result='Accelerometer response · '+await device.acceleration('x');
   }else{
    if(!device.device?.gatt?.connected)throw Error('Bluetooth disconnected. Reconnect your micro:bit.');
    result='Bluetooth link open. Enable a sensor service to check a reading.';
   }
  }else{
   const previous=device.version;
   await device.send([0xf9]);
   const deadline=Date.now()+3000;
   while(previous===device.version&&token===this.epoch){
    if(Date.now()>deadline)throw Error('No Firmata reply. Check the cable or Wi-Fi bridge, then reconnect.');
    await new Promise(resolve=>setTimeout(resolve,30));
   }
   if(!device.version)throw Error('Firmata disconnected.');
   result='Firmata replied · protocol '+device.version.join('.');
  }
  if(token!==this.epoch||device!==this.generic||this.state.phase!=='connected')throw Error('Connection changed. Check again.');
  return result;
 }
 async drive(board,direction,speed){
  if(!['quarky','wizbot'].includes(board)||this.state.board?.id!==board||this.state.phase!=='connected')
   throw Error('Select and connect the matching robot first.');
  const code=(board==='wizbot'?{FORWARD:1,BACKWARD:2,LEFT:4,RIGHT:3}:{FORWARD:1,BACKWARD:2,LEFT:3,RIGHT:4})[direction];
  if(!Number.isInteger(code)||!Number.isFinite(speed)||speed<0||speed>100)
   throw Error('Use FORWARD, BACKWARD, LEFT or RIGHT and speed 0–100.');
  await this.runtime.execute(board==='quarky'?'q_run':'w_run',String(code),{driveSpeed:Math.round(speed)});
  return true;
 }
 async executeJunior(op,value){const parts=String(value??'').split(',').map(s=>s.trim()),commands={h_write:'digitalWrite',h_pwm:'pwmWrite',h_servo:'servoWrite',h_read:'digitalRead',h_analog:'analogRead',h_text:'text',h_matrix:'matrix',h_button:'button',h_accel:'acceleration',h_temperature:'temperature',h_stop:'stop'};const command=commands[op];if(!command)throw Error('Unknown board command.');return this.execute(this.id,command,{PIN:parts[0],VALUE:['digitalWrite','pwmWrite','servoWrite'].includes(command)?parts[1]:value});}
}
let shared;
export function getBoardHub(){if(!shared){shared=new BoardHub();globalThis.addEventListener?.('pagehide',()=>shared.disconnect().catch(()=>{}));}return shared;}
