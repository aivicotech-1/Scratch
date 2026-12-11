import {integer} from './firmata.js';
export const uuid=short=>`e95d${short}-251d-470a-a062-fa1922dfa9a8`;
const uart=part=>`6e40000${part}-b5a3-f393-e0a9-e50e24dcca9e`;
export const services={led:uuid('d91d'),button:uuid('9882'),acceleration:uuid('0753'),temperature:uuid('6100'),magnetometer:uuid('f2d8'),pins:uuid('127b'),uart:uart(1),events:uuid('93af'),information:'device_information'};
export const characteristics={
 matrix:['led',uuid('7b77')],text:['led',uuid('93ee')],scrollDelay:['led',uuid('0d2d')],
 buttonA:['button',uuid('da90')],buttonB:['button',uuid('da91')],acceleration:['acceleration',uuid('ca4b')],accelerationPeriod:['acceleration',uuid('fb24')],temperature:['temperature',uuid('9250')],temperaturePeriod:['temperature',uuid('1b25')],
 magnetometer:['magnetometer',uuid('fb11')],heading:['magnetometer',uuid('9715')],magnetometerPeriod:['magnetometer',uuid('386c')],calibration:['magnetometer',uuid('b358')],
 pinData:['pins',uuid('8d00')],pinAD:['pins',uuid('5899')],pinIO:['pins',uuid('b9fe')],pinPWM:['pins',uuid('d822')],
 uartRX:['uart',uart(3)],uartTX:['uart',uart(2)],eventRX:['events',uuid('9775')],eventTX:['events',uuid('5404')],eventFilter:['events',uuid('23c4')],eventRequirements:['events',uuid('b84c')],
 model:['information','model_number_string'],firmware:['information','firmware_revision_string'],manufacturer:['information','manufacturer_name_string']
};
const u16=n=>[n&255,n>>>8&255];
const pinNumber=value=>integer(value,0,16,'Edge pin (P0–P16)');
const axisIndex=axis=>{const i=['x','y','z'].indexOf(axis);if(i<0)throw Error('Choose x, y or z.');return i;};
export const extendedMethods={
 magneticField(axis){const i=axisIndex(axis);return this.operation('magnetometer').then(d=>{this.length(d,6);return d.getInt16(i*2,true);});},
 heading(){return this.operation('heading').then(d=>{this.length(d,2);return d.getUint16(0,true);});},
 scrollDelay(value){return this.operation('scrollDelay',u16(integer(value,1,65535,'Scroll delay ms')));},
 sensorPeriod(sensor,value){if(!['acceleration','magnetometer','temperature'].includes(sensor))throw Error('Choose acceleration, magnetometer or temperature.');value=integer(value,1,65535,'Period ms');if(sensor!=='temperature'&&![1,2,5,10,20,80,160,640].includes(value))throw Error('Sensor period must be 1, 2, 5, 10, 20, 80, 160 or 640 ms.');return this.operation(sensor+'Period',u16(value));},
 calibrate(){return this.enqueue(async io=>{await this.notify('calibration',d=>{this.length(d,1);this.calibrationState=['Unknown','Calibrating','Calibrated','Calibration failed'][d.getUint8(0)]||'Unknown';},io);this.calibrationState='Calibrating';await io('calibration',[1]);return 'Calibration requested. Follow the micro:bit display.';});},
 calibrationStatus(){this.require('calibration');return this.calibrationState||'Unknown';},
 async configurePin(io,pin,analog,input){
  // The runtime uses 32-bit masks. Preserve other configured pins.
  for(const [name,enabled]of [['pinAD',analog],['pinIO',input]]){const data=await io(name);this.length(data,4);let mask=data.getUint32(0,true);mask=enabled?mask|(1<<pin):mask&~(1<<pin);await io(name,[mask&255,mask>>>8&255,mask>>>16&255,mask>>>24&255]);}
 },
 pinWrite(pin,value){pin=pinNumber(pin);value=integer(value,0,1,'Digital value');return this.enqueue(async io=>{await this.configurePin(io,pin,false,false);await io('pinData',[pin,value]);this.pinOutputs.set(pin,'digital');});},
 pinRead(pin,analog=false){pin=pinNumber(pin);if(analog&&![0,1,2,3,4,10].includes(pin))throw Error('Analog inputs are P0, P1, P2, P3, P4 and P10.');return this.enqueue(async io=>{await this.configurePin(io,pin,analog,true);this.pinOutputs.delete(pin);const data=await io('pinData');if(data.byteLength%2)throw Error('Invalid micro:bit pin response.');for(let i=0;i<data.byteLength;i+=2)if(data.getUint8(i)===pin)return data.getUint8(i+1);throw Error('The micro:bit did not report the requested pin.');});},
 pinPWM(pin,value,period=20000){pin=pinNumber(pin);value=integer(value,0,1023,'PWM value');period=integer(period,256,1000000,'PWM period µs');return this.enqueue(async io=>{this.require('pinPWM');if(this.pinOutputs.get(pin)!=='pwm'&&[...this.pinOutputs.values()].filter(v=>v==='pwm').length>=2)throw Error('Use at most two PWM pins at once.');await this.configurePin(io,pin,true,false);await io('pinPWM',[pin,...u16(value),period&255,period>>>8&255,period>>>16&255,period>>>24&255]);this.pinOutputs.set(pin,'pwm');});},
 uartListen(){return this.enqueue(io=>this.notify('uartTX',d=>{this.uartBuffer+=this.uartDecoder.decode(d,{stream:true});if(this.uartBuffer.length>4096){this.uartBuffer=this.uartBuffer.slice(-4096);this.uartOverflow=true;}},io));},
 uartSend(value){const data=new TextEncoder().encode(String(value));if(data.length>1024)throw Error('Send up to 1024 UTF-8 bytes at a time.');return this.enqueue(async io=>{await this.notify('uartTX',d=>{this.uartBuffer+=this.uartDecoder.decode(d,{stream:true});if(this.uartBuffer.length>4096){this.uartBuffer=this.uartBuffer.slice(-4096);this.uartOverflow=true;}},io);for(let offset=0;offset<data.length;offset+=20)await io('uartRX',data.slice(offset,offset+20));});},
 async uartRead(){await this.uartListen();if(this.uartOverflow){this.uartOverflow=false;this.uartBuffer='';throw Error('UART receive buffer overflow. Read messages more often.');}const text=this.uartBuffer;this.uartBuffer='';return text;},
 listenEvents(type=0,value=0){type=integer(type,0,65535,'Event type');value=integer(value,0,65535,'Event value');return this.enqueue(async io=>{await this.notify('eventRX',d=>{if(d.byteLength%4)throw Error('Invalid micro:bit event data.');for(let i=0;i<d.byteLength;i+=4){this.events.push([d.getUint16(i,true),d.getUint16(i+2,true)]);if(this.events.length>128){this.events.shift();this.eventOverflow=true;}}},io);await io('eventFilter',[...u16(type),...u16(value)]);});},
 sendEvent(type,value){return this.operation('eventTX',[...u16(integer(type,0,65535,'Event type')),...u16(integer(value,0,65535,'Event value'))]);},
 readEvents(){this.require('eventRX');if(!this.notifications.has('eventRX'))throw Error('Start event listening before reading events.');if(this.eventOverflow){this.eventOverflow=false;this.events=[];throw Error('Event buffer overflow. Read events more often.');}const events=this.events;this.events=[];return events;},
 eventRequirements(){return this.operation('eventRequirements').then(d=>{if(d.byteLength%4)throw Error('Invalid micro:bit event requirements.');return Array.from({length:d.byteLength/4},(_,i)=>[d.getUint16(i*4,true),d.getUint16(i*4+2,true)]);});},
 deviceInfo(field){if(!['model','firmware','manufacturer'].includes(field))throw Error('Choose model, firmware or manufacturer.');return this.operation(field).then(d=>new TextDecoder().decode(d).replace(/\0+$/,''));}
};
