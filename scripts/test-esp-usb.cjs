const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {mockESP}=require('./mock-esp.cjs');
const md5=data=>require('node:crypto').createHash('md5').update(data).digest('hex');
const esp=import('../web/boards/esp-serial.mjs');
const steps=[['forever',0,[['digitalWrite',2,1],['wait',500],['pwmWrite',2,0],['wait',500]]]];
globalThis.fetch=async url=>{
 assert.match(url,/^\/boards\/esp\/[a-z0-9-]+\.bin$/);
 return new Response(fs.readFileSync(path.resolve(__dirname,'../web'+url)));
};
test('standalone ESP32 program validates GPIO, PWM resources and nested loops',async()=>{
 const {compileESP}=await esp;
 for(const [model,pin] of [['esp32',6],['s3',19],['c3',18]])
  assert.throws(()=>compileESP([['digitalWrite',pin,1]],model),/Pin|USB/);
 assert.throws(()=>compileESP(Array.from({length:7},(_,i)=>['pwmWrite',i,45]),'c3'),/PWM pins/);
 const code=compileESP([['repeat',4,steps[0][2]]],'esp32'),view=new DataView(code.buffer);
 assert.equal(view.getUint32(0,true),0x314f4242);
 assert.equal(view.getUint32(4,true),6);
 assert.deepEqual([12,18,24,30,36,42].map(i=>code[i]),[4,1,3,2,3,5]);
 assert.equal(view.getUint32(14,true),4);assert.equal(view.getUint32(26,true),500);
});
for(const model of ['esp32','c3','s3'])test('ESP serial protocol, flash verification and repeat upload: '+model,async()=>{
 const {uploadESP,pickESP,compileESP}=await esp;
 const port=await pickESP({requestPort:async()=>mockESP(model,md5)});
 const perform=(port,steps)=>uploadESP({model,steps,port,confirm:true});
 try{await perform(port,steps);}catch(e){console.log('Commands:',port.commands.slice(-15));throw e;}
 assert(port.closed);assert.deepEqual(port.writes,[0x10000,0x90000,0x8000,model==='esp32'?0x1000:0]);
 assert.deepEqual(port.flash.get(0x90000),compileESP(steps,model));
 const next=mockESP(model,md5,'',port.flash);
 await perform(next,[['digitalWrite',2,0]]);
 assert.deepEqual(next.writes,[0x90000]);assert(next.closed);
});
test('ESP upload rejects unsafe or failed transfers',async()=>{
 const {uploadESP}=await esp;
 const port=mockESP('c3',md5);
 await assert.rejects(uploadESP({model:'c3',port,steps}),/Confirm/);assert.equal(port.commands.length,0);
 for(const [model,fault,pattern] of [['esp32','protected',/protected/],['s3','protected',/protected/],['s3','wrong',/found/],['c3','small',/4 MB/],['esp32','corrupt',/incomplete/],['c3','unplug',/incomplete/]]){
  const port=mockESP(model,md5,fault);
  await assert.rejects(uploadESP({model:fault==='wrong'?'c3':model,steps,port,confirm:true}),pattern);
  assert(port.closed);assert.equal(port.writes.length,['corrupt','unplug'].includes(fault)?1:0);
 }
});
