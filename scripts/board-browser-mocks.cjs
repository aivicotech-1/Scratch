module.exports=function installBoardMocks(){
 window.boardWrites=[];window.closedPorts=0;
 Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>{
  let controller;return {async open(){this.readable=new ReadableStream({start(c){controller=c;}});this.writable=new WritableStream({write(bytes){boardWrites.push([...bytes]);
 if(window.mockMicrobitUSB){const text=new TextDecoder().decode(bytes);let response='';if(text.includes('\x01'))response='raw REPL; CTRL-B to exit\r\n>';else if(text.endsWith('\x04')){const value=text.includes('ORBIT_MICROBIT')?'ORBIT_MICROBIT':text.includes('temperature()')?'26':text.includes('get_x')?'-1024':text.includes('button_')?'1':'';response='OK'+value+'\r\n\x04\x04>';}if(response)controller.enqueue(new TextEncoder().encode(response));return;}
 if(bytes[1]===118&&bytes[3]===8){const reg=bytes.length===9?[bytes[4],bytes[5]]:[0,0],count=bytes[bytes.length-3]+128*bytes[bytes.length-2];controller.enqueue(Uint8Array.from([240,119,bytes[2],0,...reg,...Array.from({length:count},(_,i)=>[i===0?127:0,1]).flat(),247]));}
 if(bytes[1]===104&&bytes[2]===2)controller.enqueue(Uint8Array.from([240,104,5,0,bytes[4],bytes[6],...Array.from(bytes).slice(7,-1),247]));
 if(bytes[0]===249){const caps=Array.from({length:40},()=>[0,1,1,1,2,10,3,8,4,14,6,1,12,1,127]).flat(),map=Array.from({length:40},(_,i)=>i>=14&&i<20?i-14:127);controller.enqueue(Uint8Array.from([249,2,8,240,108,...caps,247,240,106,...map,247]));}const report=Array.from(bytes).find(x=>(x&240)===192||(x&240)===208);if(report!==undefined)controller.enqueue(Uint8Array.from([(report&240)===192?224|(report&15):144|(report&15),5,4]));}});},async close(){window.closedPorts++;}};
 },addEventListener(){},removeEventListener(){}}});
 Object.defineProperty(navigator,'bluetooth',{configurable:true,value:{requestDevice:async()=>{
  const device={name:'BBC micro:bit',addEventListener(){},removeEventListener(){}};device.gatt={connected:false,async connect(){this.connected=true;return {async getPrimaryService(){return {async getCharacteristic(id){return {async writeValueWithResponse(v){boardWrites.push({id,bytes:[...v]});},async readValue(){const d=new DataView(new ArrayBuffer(6));d.setInt16(0,id.includes('ca4b')?-1024:id.includes('9250')?26:1,true);return d;}};}};}};},disconnect(){this.connected=false;}};return device;
 }}});
};
