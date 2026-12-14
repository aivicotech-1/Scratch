// Fake development board at the Web Serial boundary. Real esptool-js frames,
// compression, escaping and flash verification run in the unmodified uploader.
function mockESP(model,md5,fault='',flash=new Map()){
 let queue,addr=0,size=0,chunks=[];
 const slip=bytes=>Uint8Array.from([192,...bytes.flatMap(x=>x===192?[219,220]:x===219?[219,221]:[x]),192]);
 const port={
  flash,writes:[],closed:false,commands:[],
  getInfo:()=>({usbVendorId:0x10c4,usbProductId:0xea60}),
  async setSignals(){},async close(){port.closed=true;port.readable=null;port.writable=null;},
  async open(){
   port.readable=new ReadableStream({start(c){queue=c;}});
   port.writable=new WritableStream({async write(frame){
    const raw=[];
    for(let i=1;i<frame.length-1;i++)raw.push(frame[i]===219?(frame[++i]===220?192:219):frame[i]);
    const r=Uint8Array.from(raw),view=new DataView(r.buffer),op=r[1];
    if(r[0]!==0||view.getUint16(2,true)!==r.length-8)throw Error('bad frame');
    port.commands.push(op);
    const u32=i=>view.getUint32(8+i,true);
    const ack=(data=[],value=0)=>queue.enqueue(slip([1,op,data.length+2,0,value&255,(value>>>8)&255,(value>>>16)&255,value>>>24,...data,0,0]));
    if(op===8){for(let i=0;i<8;i++)ack([],1);return;}
    if(op===0x14){
     if(model==='esp32'){queue.enqueue(slip([1,0,2,0,0,0,0,0,1,5]));return;}
     const data=Array(20).fill(0);data[12]=model==='c3'?5:9;
     if(fault==='protected')data[0]=1;
     ack(data);return;
    }
    if(op===10){
     const reg=u32(0);
     let v=0;
     if(reg===0x40001000)v=0x00f01d83;
     if(reg===0x3ff5a000&&fault==='protected')v=1<<20;
     if(reg===0x60002058||reg===0x3ff42080)v=fault==='small'?0x1540ef:0x1640ef;
     ack([],v);return;
    }
    if(op===6){ack();queue.enqueue(slip([79,72,65,73]));return;}
    if(op===0x13){
     const data=flash.get(u32(0))||new Uint8Array(u32(4)).fill(255);
     const hash=md5(data).match(/../g).map(h=>parseInt(h,16));
     if(fault==='corrupt'&&port.writes.length)hash[0]^=1;
     ack(hash);return;
    }
    if(op===0x10){
     addr=u32(12);size=u32(0);chunks=[];port.writes.push(addr);
     if(![0,4096,32768,65536,589824].includes(addr))throw Error('unexpected address');
    }else if(op===0x11){
     if(fault==='unplug')throw Error('Device disconnected');
     if(chunks.length!==u32(4))throw Error('bad sequence');
     chunks.push(r.slice(24,24+u32(0)));
    }else if(op===0x12){
     const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('deflate'));
     const data=new Uint8Array(await new Response(stream).arrayBuffer());
     if(data.length!==size)throw Error('bad compressed data length');
     flash.set(addr,data);
    }else if(![5,7,9,13].includes(op))throw Error('unexpected operation '+op);
    ack();
   }});
  }
 };
 return port;
}
module.exports={mockESP};
