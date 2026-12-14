const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 for(const model of ['Wizbot','Wizbot Maxx']){
 const page=await browser.newPage({viewport:{width:1100,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  // Only accelerate the reference melody's one-second rests, not LED timing.
  const timeout=window.setTimeout.bind(window);window.setTimeout=(fn,ms,...args)=>timeout(fn,ms===1000?0:ms,...args);
  window.commands=[];window.hold=false;let receiver;
  window.emit=bytes=>receiver.enqueue(Uint8Array.from(bytes));
  const port=new EventTarget();port.open=async()=>{port.readable=new ReadableStream({start(c){receiver=c;}});port.writable=new WritableStream({write(bytes){window.commands.push({bytes:[...bytes],at:performance.now()});if(bytes[4]===1){if(bytes[5]===130){const v='FI#5.1#11';queueMicrotask(()=>window.emit([255,85,0,4,v.length,...[...v].map(c=>c.charCodeAt(0)),13,10]));}else if(!window.hold)queueMicrotask(()=>window.emit([255,85,0,1,1,13,10]));}}});};port.close=async()=>{};
  const serial=new EventTarget();serial.requestPort=async()=>port;Object.defineProperty(navigator,'serial',{value:serial});
 });
 await page.route('**/junior/studio.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+`\nexport const audit={read:()=>({project:JSON.parse(JSON.stringify(project)),actors:JSON.parse(JSON.stringify(actors)),mode:wizbotMode,active:active.size}),execute:(op,v)=>robots.execute(op,v),disconnect:()=>boardConnection.disconnect()};`});});
 await page.goto('http://localhost:8601/junior/index.html');await page.evaluate(async()=>window.audit=(await import('./studio.js')).audit);
 const b=name=>page.getByRole('button',{name,exact:true}),param=op=>page.locator('#palette [data-op='+op+'] .param');
 const toolbar=async name=>{
  if(!await b(name).isVisible())await page.locator('.orbit-more > summary').click();
  await b(name).click();
 };
 const choose=async()=>{await toolbar('Board');await page.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:model,exact:true}).click();};
 const connect=async()=>{await toolbar('Connect');await b('Choose serial port').click();await page.waitForFunction(()=>document.querySelector('#connect').dataset.connected==='true');await b('Close Connect to Port').click();};
 await choose();assert.equal(await page.locator('#cats .robot-category-icon').count(),1);assert.equal(await page.locator('#palette .piece').count(),9);
 const menus=await page.evaluate(async()=>{const {robotMenus}=await import('./robot-blocks.js');return {w_when:robotMenus.button,w_color:robotMenus.color,w_note:robotMenus.tone};});
 assert.deepEqual(menus.w_when.map(x=>x.value),['1','2','3','5','4','8','6']);assert.equal(menus.w_color.length,9);assert.equal(menus.w_note.length,6);
 // Every option must select, re-open as selected and survive insertion into a script.
 for(const [op,items] of Object.entries(menus))for(const item of items){
  await param(op).click();await page.locator('.jr-picker').getByRole('button',{name:item.title,exact:true}).click();
  await param(op).click();assert.equal(await page.locator('.jr-picker [aria-pressed=true]').getAttribute('data-value'),item.value);await page.keyboard.press('Escape');
 }
 for(const op of ['w_forward','w_back','w_left','w_right']){
  await param(op).click();await page.locator('.jr-picker input').fill('1.5');await page.locator('.jr-picker input').press('Enter');assert.equal(await param(op).textContent(),'1.5');
  await param(op).click();await page.locator('.jr-picker input').fill('-4');await page.locator('.jr-picker input').press('Enter');assert.equal(await param(op).textContent(),'0');
 }
 // Submenus on placed blocks must update saved project values, not just palette defaults.
 for(const [op,items] of Object.entries(menus)){
  await page.locator('#palette [data-op='+op+'] .glyph').click();
  for(const item of items){
   await page.locator('#scripts [data-op='+op+'] .param').last().click();await page.locator('.jr-picker').getByRole('button',{name:item.title,exact:true}).click();
   const value=await page.evaluate(op=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')).scenes.flatMap(s=>s.sprites).flatMap(a=>a.scripts).flatMap(s=>s.blocks).findLast(b=>b.op===op)?.v,op);assert.equal(String(value),item.value);
  }
 }
 const blockCount=await page.locator('#scripts .piece').count();
 await b('Draw mode').click();assert.equal(await b('Draw mode').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#scripts .piece').count(),blockCount);
 await connect();await page.waitForFunction(()=>window.commands.some(c=>c.bytes[5]===19&&c.bytes[6]===1));
 for(const mode of ['Grid mode','Draw mode']){
  await b(mode).click();await page.waitForFunction(mode=>window.commands.filter(c=>c.bytes[5]===19).at(-1)?.bytes[6]===(mode==='Grid mode'?0:1),mode);
  const results=await page.evaluate(async()=>{
   const capture=async(op,v)=>{const start=commands.length,t=performance.now();await audit.execute(op,v);return {packets:commands.slice(start).map(c=>c.bytes.slice(4)),ms:performance.now()-t};};
   const results={movement:{},colors:{},notes:{}};
   for(const op of ['w_forward','w_back','w_left','w_right'])for(const n of [0,.5,1,2,1.5])results.movement[op+'/'+n]=await capture(op,n);
   const {robotMenus}=await import('./robot-blocks.js');
   for(const c of robotMenus.color)results.colors[c.value]=await capture('w_color',c.value);
   results.off=await capture('w_off');results.stop=await capture('w_stop');
   for(const n of robotMenus.tone)results.notes[n.value]=await capture('w_note',n.value);
   return results;
  });
  for(const [op,d] of [['w_forward',1],['w_back',2],['w_left',3],['w_right',4]])for(const n of [0,.5,1,2,1.5]){
   const expected=Array.from({length:Math.floor(n)},()=>[1,15,d]);if(n%1)expected.push([1,15,d+4,50]);assert.deepEqual(results.movement[op+'/'+n].packets,expected,model+'/'+mode+'/'+op+'/'+n);
  }
  for(const [color,result] of Object.entries(results.colors)){const [r,g,b]=color.slice(1).match(/../g).map(h=>parseInt(h,16));assert.deepEqual(result.packets,[[2,136,3,100,g,r,b]]);assert(result.ms>=220,'LED color must remain visible for the reference 250 ms send delay');}
  assert.deepEqual(results.off.packets,[[2,136,3,0,0,0,0]]);assert(results.off.ms>=220);assert.deepEqual(results.stop.packets,[[2,145]]);
  const melody=[330,330,349,330,392,349,330,330,349,330,440,392,330,330,659,523,494,440,349,349,330,330,392,349,330,330,349,330,440,392,330,330,659,523,494,440,587,587,523,440,392,349,349,349,330,330,392,349];
  for(const result of Object.values(results.notes))assert.deepEqual(result.packets,melody.map(n=>[1,156,n&255,n>>8,244,1]));
 }
 // Every physical-button submenu value fires its own hat once, not on held telemetry.
 const project=await page.evaluate(async()=>{const p=(await import('./blocks.js')).freshProject();p.scenes[0].sprites[0].scripts=['1','2','3','4','5','6','8'].map((v,i)=>({x:20,y:20+i*55,blocks:[{op:'w_when',v},{op:'w_color',v:'#ff0000'}]}));return p;});
 await page.locator('#file').setInputFiles({name:'buttons.orbitjr',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 for(const value of ['1','2','3','4','5','6','8']){
  const bank=Number(value)<=4?1:2,bit=bank===1?Number(value)-1:({5:1,6:2,8:3})[value];
  const frame=[255,85,0,8,0,1<<bit,...Array(11).fill(0),bank,13,10],release=[...frame];release[5]=0;
  const before=await page.evaluate(()=>commands.filter(c=>c.bytes[5]===136).length);await page.evaluate(f=>emit(f),release);await page.evaluate(f=>emit(f),frame);
  await page.waitForFunction(n=>commands.filter(c=>c.bytes[5]===136).length===n+1,before);await page.waitForFunction(()=>audit.read().active===0);await page.evaluate(f=>emit(f),frame);await page.waitForTimeout(30);assert.equal(await page.evaluate(()=>commands.filter(c=>c.bytes[5]===136).length),before+1);
 }
 await page.locator('#cats').getByRole('button',{name:'Wizbot',exact:true}).click();await b('Draw mode').click();await page.evaluate(()=>audit.disconnect());await connect();await page.waitForFunction(()=>commands.filter(c=>c.bytes[5]===19).at(-1)?.bytes[6]===1);
 // Cancel an outstanding motor acknowledgement: queued movement cannot leak through.
 await page.evaluate(()=>{hold=true;window.cancelledRun=audit.execute('w_forward',3).then(()=>false,()=>true);});await page.waitForFunction(()=>commands.at(-1).bytes[5]===15);await b('Stop scripts').click();assert.equal(await page.evaluate(()=>cancelledRun),true);await page.waitForFunction(()=>document.querySelector('#connect').dataset.connected==='false');
 await page.setViewportSize({width:487,height:579});await param('w_note').click();const box=await page.locator('.jr-picker').boundingBox();assert(box.x>=0&&box.x+box.width<=487&&box.y>=0&&box.y+box.height<=579);await page.keyboard.press('Escape');
 assert.deepEqual(errors,[]);console.log('PASS '+model+': Grid/Draw commands, four directions with whole/fractional/zero values, all 7 button choices/events, 9 LED colors/off and timing, all 6 complete melodies, Stop cancellation, offline mode/reconnect, menus/number inputs, narrow layout.');await page.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
