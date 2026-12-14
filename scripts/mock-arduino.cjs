// Simulated serial adapter shared by the node tests and the isolated browser.
function mockArduino(failure=''){
 let queue,offset=0;
 const flash=new Uint8Array(32768).fill(255);
 const port={
  flash,writes:0,reads:0,closed:false,started:false,
  getInfo:()=>({usbVendorId:failure==='wrongUSB'?1:0x2341,usbProductId:0x43}),
  async open({baudRate}){port.baudRate=baudRate;},
  async setSignals(s){port.ready=s.dataTerminalReady;},
  async close(){port.closed=true;},
  readable:new ReadableStream({start(c){queue=c;}}),
  writable:new WritableStream({write(frame){
   if(frame.at(-1)!==0x20||!port.ready)throw Error('Invalid frame');
   const [op,lo,hi]=frame;
   let bytes=[];
   if(op===0x30){if(failure==='unplug'){queue.close();return;}}
   else if(op===0x50)port.started=true;
   else if(op===0x75)bytes=[30,149,failure==='wrongChip'?14:15];
   else if(op===0x55)offset=(lo+256*hi)*2;
   else if(op===0x64||op===0x74){
    if(!port.started||lo!==0||hi!==128||frame[3]!==0x46||offset+128>30720)throw Error('Invalid page');
    if(op===0x64){
     if(frame.length!==133||offset!==128*port.writes++)throw Error('Bad flash offset');
     flash.set(frame.slice(4,-1),offset);
    }else{
     bytes=Array.from(flash.slice(offset,offset+128));port.reads++;
     if(failure==='corrupt')bytes[10]^=1;
    }
    offset+=128;
   }else if(op!==0x51)throw Error('Unexpected command');
   queue.enqueue(Uint8Array.of(0x14,...bytes.slice(0,4)));
   queue.enqueue(Uint8Array.of(...bytes.slice(4),0x10));
  }})
 };
 return port;
}
function mockMega(failure=''){
 let queue,offset=0;
 const flash=new Uint8Array(253952).fill(255);
 const port={
  flash,writes:0,reads:0,closed:false,
  getInfo:()=>({usbVendorId:0x2341,usbProductId:0x42}),
  async open({baudRate}){if(baudRate!==115200)throw Error('Baud rate');},
  async setSignals(s){port.ready=s.dataTerminalReady;},
  async close(){port.closed=true;},
  readable:new ReadableStream({start(c){queue=c;}}),
  writable:new WritableStream({write(frame){
   const xor=f=>f.reduce((a,b)=>a^b,0);
   if(frame[0]!==27||frame[4]!==14||xor(frame)||frame[2]*256+frame[3]!==frame.length-6||!port.ready)throw Error('Bad STK500v2 frame');
   const body=frame.slice(5,-1),op=body[0];
   const reply=[op,0];
   if(op===1)reply.push(8,...new TextEncoder().encode('AVRISP_2'));
   else if(op===27)reply.push([30,152,failure==='wrongChip'?2:1][body[4]],0);
   else if(op===6)offset=new DataView(body.buffer).getUint32(1)*2;
   else if(op===19||op===20){
    if(body[1]!==1||body[2]!==0||offset+256>flash.length)throw Error('Invalid page');
    if(op===19){
     if(body.length!==266||offset!==256*port.writes++)throw Error('Bad flash offset');
     flash.set(body.slice(10),offset);
    }else{
     reply.push(...flash.slice(offset,offset+256),0);port.reads++;
     if(failure==='corrupt')reply[10]^=1;
    }
    offset+=256;
   }else if(op!==16&&op!==17)throw Error('Unexpected command');
   const packet=[27,frame[1],reply.length>>8,reply.length&255,14,...reply];
   packet.push(xor(packet)^(op===27&&failure==='checksum'?1:0));
   queue.enqueue(Uint8Array.from(packet.slice(0,3)));
   queue.enqueue(Uint8Array.from(packet.slice(3)));
  }})
 };
 return port;
}
module.exports={mockArduino,mockMega};
