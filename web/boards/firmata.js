import {Peripherals} from './peripherals.js';
export const integer=(value,min,max,label)=>{const n=Number(value);if(value===''||!Number.isInteger(n)||n<min||n>max)throw Error(`${label} must be an integer from ${min} to ${max}.`);return n;};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export class Firmata {
 constructor(platform,onLost=()=>{}){this.platform=platform;this.onLost=onLost;this.epoch=0;this.clear();}
 clear(){this.monitor=null;this.peripherals?.reset();this.peripherals=new Peripherals(this);this.buffer=[];this.capabilities=null;this.mapping=null;this.version=null;this.digital=new Map();this.analog=new Map();this.outputs=new Map();this.queue=Promise.resolve();}
 feed(bytes){for(const byte of bytes){if(byte===0xf0){this.buffer=[byte];continue;}if(this.buffer[0]===0xf0){this.buffer.push(byte);if(byte===0xf7){this.sysex(this.buffer.slice(1,-1));this.buffer=[];}else if(this.buffer.length>4096)this.buffer=[];continue;}if(byte>=128)this.buffer=[byte];else if(this.buffer.length)this.buffer.push(byte);if(this.buffer.length===3){const [cmd,a,b]=this.buffer;this.buffer=[];if(cmd===0xf9)this.version=[a,b];else if((cmd&0xf0)===0x90)this.digital.set(cmd&15,a|(b<<7));else if((cmd&0xf0)===0xe0)this.analog.set(cmd&15,a|(b<<7));if(this.monitor?.report===cmd)this.monitor.receive(a|(b<<7));}}}
 sysex([command,...data]){this.peripherals.feed(command,data);if(command===0x6a)this.mapping=data;if(command===0x6c){const pins=[];let modes={};for(let i=0;i<data.length;i++){if(data[i]===127){pins.push(modes);modes={};}else{const mode=data[i],resolution=data[++i];if(resolution===undefined||resolution>32){return;}modes[mode]=resolution;}}if(pins.length)this.capabilities=pins;}}
 async send(bytes){const token=this.epoch,writer=this.writer;if(!writer)throw Error('Connect the board first.');const task=this.queue.catch(()=>{}).then(async()=>{if(token!==this.epoch||writer!==this.writer)throw new DOMException('Board operation cancelled.','AbortError');await writer.write(Uint8Array.from(bytes));if(token!==this.epoch||writer!==this.writer)throw new DOMException('Board operation cancelled.','AbortError');});this.queue=task.catch(()=>{});return task;}
 async connect(baudRate=57600,timeout=10000,selectedPort){if(!this.platform.serial)throw Error('USB serial needs a supported browser such as desktop Chrome or Edge.');const token=++this.epoch;this.clear();let port;
  try{port=selectedPort??await this.platform.serial.requestPort();if(token!==this.epoch)throw Error('Connection cancelled.');await port.open({baudRate:integer(baudRate,1200,1000000,'Baud rate')});if(token!==this.epoch){await port.close();throw Error('Connection cancelled.');}this.port=port;this.reader=port.readable.getReader();this.writer=port.writable.getWriter();const reader=this.reader;
   this.reading=(async()=>{try{while(this.reader===reader){const {value,done}=await reader.read();if(done)break;this.feed(value);}}catch(e){if(this.reader===reader)this.readError=e;}finally{reader.releaseLock();if(this.reader===reader){this.reader=null;this.close().finally(()=>this.onLost());}}})();
   await this.verify(token,timeout,'No compatible Firmata response. Install Firmata firmware for this board and check the baud rate.');
  }catch(e){await this.close();throw e;}
 }
 async verify(token,timeout,message){const end=Date.now()+timeout;while(!this.version||!this.capabilities||!this.mapping){if(token!==this.epoch)throw Error('Board disconnected.');if(Date.now()>end)throw Error(message);await this.send([0xf9,0xf0,0x6b,0xf7,0xf0,0x69,0xf7]);await pause(150);}if(this.version[0]<2)throw Error('Firmata protocol 2 or newer is required.');}
 pin(pin,mode){pin=integer(pin,0,127,'Pin');if(!this.capabilities?.[pin]||this.capabilities[pin][mode]===undefined)throw Error(`Pin ${pin} does not support ${['digital input','digital output','analog input','PWM','servo'][mode]||'this mode'} in this firmware.`);return pin;}
 async digitalWrite(pin,value){pin=this.pin(pin,1);value=integer(value,0,1,'Digital value');await this.send([0xf4,pin,1]);const port=pin>>3,previous=this.outputs.get(port)||0,next=value?previous|(1<<(pin&7)):previous&~(1<<(pin&7));this.outputs.set(port,next);await this.send([0x90|port,next&127,(next>>7)&127]);}
 async analogWrite(pin,value,servo=false){const mode=servo?4:3;pin=this.pin(pin,mode);const max=servo?180:Math.min(65535,2**this.capabilities[pin][mode]-1);value=integer(value,0,max,servo?'Angle':'PWM value');await this.send([0xf4,pin,mode]);const data=[0xf0,0x6f,pin];do{data.push(value&127);value=Math.floor(value/128);}while(value);data.push(0xf7);await this.send(data);}
 // Enable one reporting channel for the dashboard. Do not repeatedly
 // change pin mode, or leave a report enabled after the dashboard closes.
 watchInput(pin,analog,receive,failed){
  if(this.monitor)throw Error('Stop the current monitor first.');
  const key=analog?integer(pin,0,15,'Analog channel'):this.pin(pin,0)>>3;
  const number=analog?this.mapping?.indexOf(key):Number(pin);
  if(number==null||number<0)throw Error('This board does not report that analog channel.');
  const mode=analog?2:0,enable=(analog?0xc0:0xd0)|key;
  this.pin(number,mode);
  const monitor={report:(analog?0xe0:0x90)|key,
   receive:value=>receive(analog?value:(value>>(number&7))&1)};
  this.monitor=monitor;
  this.send([0xf4,number,mode,enable,1]).catch(error=>{
   if(this.monitor===monitor){this.monitor=null;failed(error);}
  });
  return ()=>{
   if(this.monitor!==monitor)return;
   this.monitor=null;
   if(this.writer)this.send([enable,0]).catch(failed);
  };
 }
 async read(pin,analog=false){const token=this.epoch;let key,values;if(analog){key=integer(pin,0,15,'Analog channel');pin=this.mapping?.indexOf(key);if(pin===undefined||pin<0)throw Error('This firmware does not report that analog channel.');this.pin(pin,2);values=this.analog;values.delete(key);await this.send([0xf4,pin,2,0xc0|key,1]);}else{pin=this.pin(pin,0);key=pin>>3;values=this.digital;values.delete(key);await this.send([0xf4,pin,0,0xd0|key,1]);}const end=Date.now()+2500;while(!values.has(key)){if(token!==this.epoch)throw Error('Board operation cancelled.');if(Date.now()>end)throw Error('No sensor reading received from the board.');await pause(20);}return analog?values.get(key):(values.get(key)>>(pin&7))&1;}
 async stop(){
  this.monitor=null;
  ++this.epoch;
  this.peripherals.reset();
  if(this.writer){
   // StandardFirmata can keep digital outputs HIGH across SYSTEM_RESET.
   // Queue LOW for each port we used, including any pending pin writes,
   // before the reset and before a newly started script can send commands.
   const writes=[];
   for(const port of this.outputs.keys())writes.push(this.send([0x90|port,0,0]));
   writes.push(this.send([0xff]));
   await Promise.all(writes);
  }
  this.outputs.clear();
  this.digital.clear();
  this.analog.clear();
 }
 async close(){++this.epoch;this.peripherals.reset();const reader=this.reader,writer=this.writer,port=this.port;this.reader=this.writer=this.port=null;try{if(reader)await reader.cancel().catch(()=>{});await this.reading;if(writer){await writer.abort().catch(()=>{});writer.releaseLock();}if(port)await port.close();}finally{this.clear();}}
}
