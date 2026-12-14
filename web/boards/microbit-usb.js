const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const cancelled=()=>new DOMException('Board operation cancelled.','AbortError');

// Live commands in the existing MicroPython interpreter. No files, firmware,
// persistent programs or flash memory are written by this transport.
export class MicrobitUSB {
 constructor(platform,onLost=()=>{}){this.platform=platform;this.onLost=onLost;this.epoch=0;this.queue=Promise.resolve();this.buffer='';this.timeout=5000;}
 check(token){if(token!==this.epoch||!this.writer)throw cancelled();}
 async write(text,token){this.check(token);await this.writer.write(new TextEncoder().encode(text));this.check(token);}
 async until(predicate,token){const end=Date.now()+this.timeout;while(true){this.check(token);if(predicate(this.buffer))return;if(Date.now()>end)throw Error('No MicroPython response. Check that micro:bit MicroPython firmware is installed and reconnect.');await pause(10);}}
 async enter(token){this.buffer='';await this.write('\r\x03\x03\x02\x01',token);await this.until(s=>s.includes('raw REPL; CTRL-B to exit\r\n>'),token);this.buffer='';}
 async raw(code,token){this.buffer='';await this.write(code+'\x04',token);await this.until(s=>s.startsWith('OK')&&s.endsWith('\x04\x04>')||s.startsWith('OK')&&s.split('\x04').length>=3&&s.endsWith('>'),token);const parts=this.buffer.slice(2).split('\x04');this.buffer='';if(parts[1].trim())throw Error('micro:bit: '+parts[1].trim());return parts[0].trim();}
 async connect(options){
  if(!this.platform.serial)throw Error('USB serial needs desktop Chrome or Edge.');const token=++this.epoch;let port;
  try{port=await this.platform.serial.requestPort(options);if(token!==this.epoch)throw cancelled();await port.open({baudRate:115200});if(token!==this.epoch){await port.close();throw cancelled();}this.port=port;this.reader=port.readable.getReader();this.writer=port.writable.getWriter();const reader=this.reader,decoder=new TextDecoder();
   this.reading=(async()=>{try{while(this.reader===reader){const {value,done}=await reader.read();if(done)break;this.buffer+=decoder.decode(value,{stream:true});if(this.buffer.length>65536)throw Error('MicroPython response is too large.');}}catch(e){this.readError=e;}finally{reader.releaseLock();if(this.reader===reader){this.reader=null;this.close().finally(()=>this.onLost());}}})();
   await this.enter(token);const result=await this.raw("import microbit as _orbit_mb\nprint('ORBIT_MICROBIT')",token);if(result!=='ORBIT_MICROBIT')throw Error('The selected device is not a compatible micro:bit MicroPython interpreter.');
  }catch(e){await this.close();throw e;}
 }
 command(code){const token=this.epoch;const task=this.queue.catch(()=>{}).then(async()=>{this.check(token);try{return await this.raw(code,token);}catch(e){if(e.name!=='AbortError'&&token===this.epoch&&!e.message.startsWith('micro:bit:')){await this.close();this.onLost();}throw e;}});this.queue=task.catch(()=>{});return task;}
 text(value){value=String(value);if(value.length>20||/[^\x20-\x7e]/.test(value))throw Error('Use up to 20 ASCII characters.');return this.command(`_orbit_mb.display.scroll(${JSON.stringify(value)}, wait=False)`);}
 matrix(value){const bits=String(value).replace(/[\s,]/g,'');if(!/^[01]{25}$/.test(bits))throw Error('Use exactly 25 zeros or ones.');const rows=bits.match(/.{5}/g).map(row=>row.replace(/1/g,'9')).join(':');return this.command(`_orbit_mb.display.show(_orbit_mb.Image('${rows}'))`);}
 async button(value){if(!['A','B'].includes(value))throw Error('Choose button A or B.');return (await this.command(`print(int(_orbit_mb.button_${value.toLowerCase()}.is_pressed()))`))==='1';}
 async acceleration(axis){if(!['x','y','z'].includes(axis))throw Error('Choose axis x, y or z.');return this.number(`_orbit_mb.accelerometer.get_${axis}()`);}
 async temperature(){return this.number('_orbit_mb.temperature()');}
 async number(expression){const value=await this.command(`print(${expression})`);if(!/^-?\d+$/.test(value))throw Error('Invalid micro:bit sensor response.');return Number(value);}
 async stop(){if(!this.writer)return;const token=++this.epoch;const task=this.queue.catch(()=>{}).then(async()=>{await this.enter(token);await this.raw('_orbit_mb.display.clear()',token);});this.queue=task.catch(()=>{});return task;}
 async close(){++this.epoch;const reader=this.reader,writer=this.writer,port=this.port;this.reader=this.writer=this.port=null;if(reader)await reader.cancel().catch(()=>{});await this.reading;if(writer){await writer.abort().catch(()=>{});writer.releaseLock();}if(port)await port.close();this.buffer='';this.queue=Promise.resolve();}
}
